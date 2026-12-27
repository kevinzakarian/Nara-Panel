import copy
import json
import ipaddress
import os
import re
import shutil
import secrets
import sqlite3
import socket
import subprocess
import threading
import time
import tempfile
from pathlib import Path
from . import probes, plans
from . import stats, presence
from .config import build_config, client_config, eligible, initial_state, require, validate


def atomic_write(path, content):
    path = Path(path)
    descriptor, temporary = tempfile.mkstemp(prefix='.' + path.name + '-', dir=path.parent)
    try:
        with os.fdopen(descriptor, 'w', encoding='utf-8') as file:
            file.write(content)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


_CORE_SECTIONS = {
    'dns server': 'DNS resolver', 'dns.servers': 'DNS resolver',
    'dns rule': 'DNS rule', 'dns.rules': 'DNS rule',
    'inbound': 'Inbound', 'inbounds': 'Inbound',
    'outbound': 'Outbound', 'outbounds': 'Outbound',
    'route rule': 'Traffic rule', 'route.rules': 'Traffic rule',
}


def core_validation_hint(stderr):
    """Translate known core diagnostics without returning any logged values."""
    for line in reversed(stderr[-16000:].splitlines()):
        line = re.sub(r'\x1b\[[0-9;]*m', '', line)
        fatal = re.match(r'^FATAL\[\d+\]\s+(.+)', line)
        if not fatal:
            continue
        detail = fatal[1]
        initialized = re.fullmatch(r'initialize ([a-z. ]+)\[([0-9]{1,5})\]: (.+)', detail)
        if initialized and initialized[1] in _CORE_SECTIONS:
            section, index, reason = initialized.groups()
            location = f'{_CORE_SECTIONS[section]} #{int(index) + 1}: '
            if section == 'dns server' and reason == 'missing domain resolver for domain server address':
                return location + 'Server is a hostname. Set Domain Resolver to a separate bootstrap resolver, or use an IP address in Server.'
            if reason == 'TLS required':
                return location + 'Enable TLS for this protocol. For an inbound, select or configure a TLS certificate.'
            if reason == 'missing certificate':
                return location + 'TLS Certificate is missing. Select a certificate profile or provide the certificate in the TLS settings.'
            if reason == 'missing key':
                return location + 'TLS Private key is missing. Provide the private key that belongs to the certificate.'
            if reason.startswith('parse x509 key pair:'):
                return location + 'TLS Certificate and Private key must be valid PEM and form a matching pair.'
            if section == 'outbound' and reason.startswith('unknown socks version:'):
                return location + 'Choose a supported SOCKS version in Version.'
            if section in ('inbound', 'outbound') and reason.startswith('unknown method:'):
                return location + 'Choose a supported encryption method in Method.'
        if detail.startswith('decode config ') and ': json: unknown field ' in detail:
            return 'A configuration field is unsupported by this Sing-box version. Review the advanced options or JSON for the record you edited.'
        break
    return ''


class Runtime:
    def __init__(self, store, binary="sing-box", stats_port=10085):
        self.store, self.binary, self.stats_port = store, binary, stats_port
        self.lock = threading.RLock()
        self.process = None
        self.log_file = None
        self.active = store.get("active")
        self.baseline = {}
        self.last_stats = None
        self.stats_error = ""
        self.failures = 0
        self.error = ""
        self.started = None
        self.shutdown = threading.Event()
        self.run_dir = store.directory / "runtime"
        self.run_dir.mkdir(exist_ok=True, mode=0o700)
        self.generation = None
        self._build_cache = None
        self._eligible_clients = None
        with socket.socket() as listener:
            listener.bind(('127.0.0.1', 0))
            self.presence_port = listener.getsockname()[1]
            with socket.socket() as probe:
                probe.bind(('127.0.0.1', 0))
                self.probe_port = probe.getsockname()[1]
        self.probe_secret = secrets.token_urlsafe(32)
        self.presence_secret = secrets.token_urlsafe(32)
        self.presence_counts = {}
        self.presence_checked = None
        self.presence_error = ''

    @property
    def running(self):
        process = self.process
        return process is not None and process.poll() is None

    def build_info(self):
        binary = shutil.which(self.binary)
        if not binary:
            return {"version": None, "tags": []}
        try:
            stamp = Path(binary).stat().st_mtime_ns
            if self._build_cache and self._build_cache[0] == stamp:
                return self._build_cache[1]
            lines = subprocess.run([binary, "version"], capture_output=True, text=True, timeout=5).stdout.splitlines()
            info = {"version": lines[0], "tags": next((line[6:].strip().split(",") for line in lines if line.startswith("Tags: ")), [])}
            self._build_cache = (stamp, info)
            return info
        except (OSError, subprocess.SubprocessError, IndexError):
            return {"version": None, "tags": []}

    def version(self):
        return self.build_info()["version"]

    def collect(self):
        counters = stats.query(self.stats_port)
        deltas, inbound_deltas = [], []
        inbound_ids = {row['tag']: row['id'] for row in (self.active or {}).get('inbounds', [])}
        for name, value in counters.items():
            parts = name.split(">>>")
            if len(parts) != 4 or parts[0] not in ("user", "inbound") or parts[2] != "traffic":
                continue
            direction = {"uplink": "upload", "downlink": "download"}.get(parts[3])
            if not direction:
                continue
            previous = self.baseline.get(name, 0)
            require(value >= previous, "Traffic counter reset unexpectedly")
            if value > previous:
                if parts[0] == 'user' and parts[1].startswith('client-'):
                    deltas.append((parts[1][7:], direction, value - previous))
                elif parts[0] == 'inbound' and parts[1] in inbound_ids:
                    inbound_deltas.append((inbound_ids[parts[1]], direction, value - previous))
        zone = (self.active or {}).get("settings", {}).get("time_zone", "UTC")
        self.store.add_traffic(deltas, inbound_deltas, zone=zone, active=self.active if self.started else None)
        self.baseline = counters
        self.last_stats = time.time()
        self.stats_error = ""
        self.failures = 0

    def collect_presence(self):
        try:
            self.presence_counts = presence.query(self.presence_port, self.presence_secret)
            self.presence_checked = time.time()
            self.presence_error = ''
        except Exception:
            self.presence_error = 'Live connection status is unavailable'

    def presence_status(self):
        fresh = self.running and self.presence_checked is not None and time.time() - self.presence_checked < 20 and not self.presence_error
        return {'available': bool(fresh), 'checked_at': self.presence_checked,
                'counts': dict(self.presence_counts) if fresh else {},
                'running': self.running}

    def with_presence(self, config):
        services = config.setdefault('services', [])
        require(not any(row.get('tag') == '__nara_presence' for row in services),
                'A service conflicts with the private connection monitor')
        reserved = {self.stats_port}
        for key in ('services', 'inbounds', 'endpoints'):
            reserved.update(row['listen_port'] for row in config.get(key, []) if isinstance(row.get('listen_port'), int))

        def private_port(preferred):
            # During validation the old core may still own the preferred port.
            # Only a successful launch may change the live monitor addresses.
            if preferred not in reserved and self.running:
                return preferred
            for attempt in range(32):
                with socket.socket() as listener:
                    try:
                        listener.bind(('127.0.0.1', preferred if not attempt and preferred not in reserved else 0))
                    except OSError:
                        continue
                    candidate = listener.getsockname()[1]
                    if candidate not in reserved:
                        return candidate
            raise ValueError("Cannot allocate a private core listener")

        monitor = private_port(self.presence_port)
        reserved.add(monitor)
        probe = private_port(self.probe_port)
        services.append({'type': 'api', 'tag': '__nara_presence', 'listen': '127.0.0.1',
                         'listen_port': monitor, 'secret': self.presence_secret, 'dashboard': False,
                         'access_control_allow_origin': ['http://localhost'], 'access_control_allow_private_network': False})
        return probes.configure(config, probe, self.probe_secret)

    def traffic_totals(self, refresh=False):
        """One serialized sample keeps bot, portal and quota accounting consistent."""
        with self.lock:
            if refresh and self.running and time.time() - (self.last_stats or 0) >= 1:
                try:
                    self.collect()
                except Exception:
                    self.stats_error = "Could not refresh traffic statistics; showing last recorded usage"
            return self.store.totals()

    def prepare(self, state, totals=None):
        validate(state)
        require(all((i.get("config", {}).get("listen_port") if i.get("mode") == "native" else i.get("port")) != self.stats_port for i in state["inbounds"]), "An inbound cannot use the statistics API port")
        require(shutil.which(self.binary), "Sing-box core is not installed or is not in PATH")
        import uuid
        generation = self.run_dir / uuid.uuid4().hex
        generation.mkdir(mode=0o700)
        try:
            for t in state["tls"]:
                atomic_write(generation / (t["id"] + ".crt"), t["certificate"])
                atomic_write(generation / (t["id"] + ".key"), t["private_key"])
            usage = self.store.totals() if totals is None else totals
            # Check inactive and unassigned inbounds too, without opening their ports.
            checked_config = self.with_presence(build_config(state, usage, generation, self.stats_port, check_all=True))
            self.check_config(checked_config, generation, "server configuration")
            managed = [i for i in state["inbounds"] if i.get("mode") != "native"]
            if managed:
                probe = copy.deepcopy(state)
                probe["inbounds"] = copy.deepcopy(managed)
                probe["settings"]["server_address"] = probe["settings"].get("server_address") or "127.0.0.1"
                for inbound in probe["inbounds"]:
                    inbound["enabled"] = True
                user = {"id": "validation", "uuid": "00000000-0000-4000-8000-000000000001",
                        "password": "validation-only-not-a-real-user", "enabled": True,
                        "inbound_ids": [i["id"] for i in probe["inbounds"]]}
                self.check_config(client_config(probe, user, {}), generation, "client export")
            config = self.with_presence(build_config(state, usage, generation, self.stats_port))
            atomic_write(generation / "config.json", json.dumps(config, indent=2))
            return generation, config
        except Exception:
            shutil.rmtree(generation, ignore_errors=True)
            raise

    def check_config(self, config, generation, label):
        path = generation / "check.json"
        atomic_write(path, json.dumps(config, indent=2))
        checked = subprocess.run([self.binary, "check", "-c", str(path)],
                                 capture_output=True, text=True, timeout=30)
        if checked.returncode:
            # Diagnostics may contain credentials. Keep them in the private directory.
            with open(self.store.directory / "core.log", "a", opener=lambda p, f: os.open(p, f, 0o600)) as log:
                log.write("Validation failed (" + label + "):\n" + checked.stderr[-16000:] + "\n")
            hint = core_validation_hint(checked.stderr)
            message = "Sing-box rejected the " + label + " settings. "
            if hint:
                message += hint + " "
            raise ValueError(message + "Previous settings were kept; details are in the private core.log.")
        path.unlink(missing_ok=True)

    def launch(self, generation, *, defer_accounting=False):
        try:
            with socket.create_connection(("127.0.0.1", self.stats_port), timeout=.3):
                raise ValueError("The statistics port is already in use")
        except (ConnectionRefusedError, TimeoutError):
            pass
        candidate = json.loads((generation / "config.json").read_text())
        monitor = next(r["listen_port"] for r in candidate["services"] if r.get("tag") == "__nara_presence")
        probe = next(r["listen_port"] for r in candidate["inbounds"] if r.get("tag") == probes.INBOUND)
        log_path = self.store.directory / "core.log"
        if log_path.exists() and log_path.stat().st_size > 2_000_000:
            log_path.unlink()
        self.log_file = open(log_path, "a", opener=lambda p, f: os.open(p, f, 0o600))
        self.started = None
        self.process = subprocess.Popen([self.binary, "run", "-c", str(generation / "config.json")],
                                        stdout=self.log_file, stderr=self.log_file, start_new_session=True)
        self.baseline = {}
        deadline = time.monotonic() + 6
        while time.monotonic() < deadline:
            require(self.running, "Core exited during startup; check ports and certificates")
            try:
                if defer_accounting:
                    # Probe without writing candidate usage into the previous workspace.
                    # The first normal collection includes all bytes since launch.
                    stats.query(self.stats_port)
                else:
                    self.collect()
                time.sleep(.15)
                require(self.running, "Core exited during startup")
                self.presence_port, self.probe_port = monitor, probe
                self.started = time.time()
                return
            except Exception:
                time.sleep(0.15)
        raise ValueError("Core statistics API is unavailable; build sing-box with with_v2ray_api")

    def stop(self, collect=True):
        if self.running:
            if collect:
                try:
                    self.collect()
                except Exception:
                    self.stats_error = "Final traffic statistics could not be collected before stopping"
            self.process.terminate()
            try:
                self.process.wait(timeout=8)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=3)
        if self.log_file:
            self.log_file.close()
            self.log_file = None
        self.process = None
        self.presence_counts = {}
        self.presence_checked = None

    def apply(self, state, persist=True, save=False, reset_client=None, restore=None):
        with self.lock:
            if self.running:
                self.collect()  # Keep the working core when accounting is unavailable.
            def usage():
                if restore is not None:
                    return restore[0]
                totals = self.store.totals()
                if reset_client:
                    for client_id in reset_client if isinstance(reset_client, list) else [reset_client]:
                        totals[client_id] = {"upload": 0, "download": 0}
                return totals
            if restore is None:
                plans.reconcile(state, self.active)
            generation, config = self.prepare(state, usage())
            old = self.generation
            was_running = self.running
            # Link rotation, notes, public URL, and equivalent edits need no restart.
            if save and was_running and old and not reset_client and restore is None:
                expected = self.with_presence(build_config(state, usage(), old, self.stats_port))
                # An unreferenced certificate can wait for the next generation.
                # Compare every file the running configuration actually reads.
                def strings(value):
                    if isinstance(value, str):
                        yield value
                    elif isinstance(value, (dict, list)):
                        for child in value.values() if isinstance(value, dict) else value:
                            yield from strings(child)
                referenced = set(strings(expected))
                certificates_match = all((old / (t["id"] + suffix)).exists() and
                    (old / (t["id"] + suffix)).read_text() == t[key]
                    for t in state["tls"] for suffix, key in ((".crt", "certificate"), (".key", "private_key"))
                    if str(old / (t["id"] + suffix)) in referenced)
                if certificates_match and expected == json.loads((old / "config.json").read_text()):
                    try:
                        self.store.commit_configuration(state, save=True)
                        self.active = copy.deepcopy(state)
                    finally:
                        shutil.rmtree(generation, ignore_errors=True)
                    self.error = ""
                    return {"running": True, "inbounds": sum(row.get("tag") != probes.INBOUND for row in config["inbounds"]), "restarted": False}
            self.stop()
            try:
                if restore is None:
                    plans.reconcile(state, self.active)
                # Final counters can cross a quota boundary while validation runs.
                config = self.with_presence(build_config(state, usage(), generation, self.stats_port))
                atomic_write(generation / "config.json", json.dumps(config, indent=2))
                self.launch(generation, defer_accounting=restore is not None)
                if persist:
                    self.store.commit_configuration(state, save=save, reset_client=reset_client, restore=restore)
            except Exception as exc:
                self.stop(collect=False)
                shutil.rmtree(generation, ignore_errors=True)
                self.error = str(exc)
                if was_running and old and self.active:
                    old_config = self.with_presence(build_config(self.active, self.store.totals(), old, self.stats_port))
                    atomic_write(old / "config.json", json.dumps(old_config, indent=2))
                    try:
                        self.launch(old)
                    except Exception:
                        self.stop(collect=False)
                        self.error += "; rollback also failed"
                self.store.audit("Configuration apply failed; previous settings retained")
                raise ValueError(self.error)
            self.generation = generation
            self._eligible_clients = frozenset(config["experimental"]["v2ray_api"]["stats"]["users"])
            self.active = copy.deepcopy(state)
            self.error = ""
            self.failures = 0
            for child in self.run_dir.iterdir():
                if child != generation and child.is_dir():
                    shutil.rmtree(child, ignore_errors=True)
            self.store.audit("Configuration applied and core started")
            return {"running": True, "inbounds": sum(row.get("tag") != probes.INBOUND for row in config["inbounds"]), "restarted": True}

    def reset_workspace(self, admin):
        with self.lock:
            state = initial_state()
            previous = self.store.get("state")
            state["revision"] = previous["revision"] + 1
            state["settings"]["public_url"] = previous["settings"]["public_url"]
            identity = {key: admin[key] for key in ("username", "password")}
            generation = self.generation
            was_running = self.running
            removed = Path(tempfile.mkdtemp(prefix=".reset-", dir=self.store.directory))
            moved = []
            created_run_dir = False
            try:
                self.stop(collect=False)
                for path in (self.run_dir, self.store.directory / "core.log",
                             self.store.directory / "backups", self.store.directory / "access-result.json"):
                    if path.exists() or path.is_symlink():
                        path.rename(removed / path.name)
                        moved.append(path)
                self.run_dir.mkdir(mode=0o700)
                created_run_dir = True
                self.store.reset_workspace(state, identity)
            except Exception:
                if created_run_dir:
                    self.run_dir.rmdir()
                for path in reversed(moved):
                    (removed / path.name).rename(path)
                removed.rmdir()
                if was_running and generation and not self.running:
                    self.launch(generation)
                raise
            self.active = self.generation = self._eligible_clients = None
            self.started = self.last_stats = None
            self.error = self.stats_error = self.presence_error = ""
            self.failures = 0
            self.baseline = {}
            shutil.rmtree(removed, ignore_errors=True)
            return state["revision"]

    def status(self):
        return {"running": self.running, "version": self.version(), "tags": self.build_info()["tags"], "started": self.started,
                "policy_updated": (self.active or {}).get("policy_updated"),
                "active_revision": self.active.get("revision") if self.active else None,
                "last_stats": self.last_stats, "stats_error": self.stats_error, "presence": self.presence_status(),
                "error": self.error, "stats_port": self.stats_port}

    def worker(self):
        with self.lock:
            if self.store.get("autostart") and self.active:
                try:
                    self.store.add_traffic([], active=self.active)
                    self.apply(self.active)
                except Exception as exc:
                    self.error = str(exc)
        while not self.shutdown.wait(5):
            with self.lock:
                try:
                    from .traffic import sample_host
                    sample_host(self.store)
                except (OSError, ValueError, sqlite3.Error):
                    pass
                if not self.running:
                    if self.process is not None:
                        self.error = "Core exited unexpectedly; review settings and start it again"
                        self.store.audit(self.error)
                        self.stop(collect=False)
                    continue
                try:
                    self.collect()
                except Exception:
                    self.failures += 1
                    self.stats_error = "Could not collect client traffic statistics"
                    if self.failures >= 3:
                        self.stop(collect=False)
                        self.error = "Core stopped because traffic accounting was unavailable; this prevents bypassing traffic limits"
                        self.store.audit(self.error)
                    continue
                self.collect_presence()
                try:
                    self.enforce_limits()
                except Exception:
                    # A failed eligibility check must not leave an unmanaged live core.
                    self.stop(collect=False)
                    self.error="Core stopped because account limits could not be verified; check the private panel data and restart the core"
                    self.store.audit(self.error)

    def enforce_limits(self):
        """Only rebuild when eligibility changes, not after every traffic sample."""
        if not self.active or not self.generation:
            return
        if self._eligible_clients is None:
            actual=json.loads((self.generation / 'config.json').read_text())
            self._eligible_clients=frozenset(actual['experimental']['v2ray_api']['stats']['users'])
        totals=self.store.totals()
        expected=frozenset('client-'+client['id'] for client in self.active['clients'] if eligible(client,totals))
        if expected != self._eligible_clients:
            try:
                self.apply(self.active)
            except Exception as exc:
                self.stop(collect=False)
                self.error=str(exc)


def cpu_model():
    def valid_model(value):
        return value and value != '-' and not value.isdigit()

    try:
        records = [line.split(':', 1) for line in Path('/proc/cpuinfo').read_text(errors='replace').splitlines() if ':' in line]
        for key in ('model name', 'Processor'):
            for name, value in records:
                if name.strip() == key and valid_model(value.strip()):
                    return value.strip()
    except OSError:
        pass
    if os.uname().sysname == 'Linux':
        try:
            value = subprocess.run(['lscpu', '--json'], capture_output=True, text=True, timeout=2, env={**os.environ, 'LC_ALL':'C'})
            if value.returncode == 0:
                for field in json.loads(value.stdout).get('lscpu', []):
                    if field.get('field') == 'Model name:':
                        model = (field.get('data') or '').strip()
                        if valid_model(model):
                            return model
        except (OSError, subprocess.SubprocessError, ValueError, TypeError, AttributeError):
            pass
    if os.uname().sysname == 'Darwin':
        try:
            value = subprocess.run(['/usr/sbin/sysctl', '-n', 'machdep.cpu.brand_string'], capture_output=True, text=True, timeout=2)
            if value.returncode == 0:
                return value.stdout.strip() or None
        except (OSError, subprocess.SubprocessError):
            pass
    return None


def interface_addresses():
    """Assigned interface addresses, never inferred from a third-party service."""
    try:
        process = subprocess.run(['ip', '-j', 'address', 'show', 'up'], capture_output=True, text=True, timeout=2)
        if process.returncode:
            return None, None
        addresses = []
        for interface in json.loads(process.stdout):
            if interface.get('ifname') == 'lo':
                continue
            for entry in interface.get('addr_info', []):
                if set(entry.get('flags', [])) & {'tentative', 'dadfailed', 'deprecated'} or entry.get('preferred_life_time') == 0:
                    continue
                address = ipaddress.ip_address(entry['local'])
                if not (address.is_loopback or address.is_link_local or address.is_multicast or address.is_unspecified):
                    addresses.append(address)
        ordered = sorted(set(addresses), key=lambda address: (not address.is_global, address.version, int(address)))
        return [str(a) for a in ordered if a.version == 4], [str(a) for a in ordered if a.version == 6]
    except FileNotFoundError:
        # Older minimal Linux installs may not yet include iproute2.
        if os.uname().sysname == 'Linux':
            try:
                process = subprocess.run(['hostname', '-I'], capture_output=True, text=True, timeout=2)
                if process.returncode == 0:
                    addresses = {ipaddress.ip_address(value) for value in process.stdout.split()}
                    addresses = sorted((a for a in addresses if not (a.is_loopback or a.is_link_local or a.is_multicast or a.is_unspecified)), key=lambda a: (not a.is_global, a.version, int(a)))
                    return [str(a) for a in addresses if a.version == 4], [str(a) for a in addresses if a.version == 6]
            except (OSError, subprocess.SubprocessError, ValueError):
                pass
        return None, None
    except (OSError, subprocess.SubprocessError, ValueError, TypeError, KeyError, AttributeError):
        return None, None


class Metrics:
    def __init__(self):
        self.previous_cpu = None
        self.previous_net = None
        self.samples = []
        self.hardware = {'cpu_model': None, 'ipv4': None, 'ipv6': None}
        self.hardware_at = None

    def read(self, directory):
        result = {"hostname": socket.gethostname(), "platform": os.uname().sysname,
                  "cpu_percent": None, "memory_total": None, "memory_used": None,
                  "uptime": None, "rx_rate": None, "tx_rate": None,
                  "load": list(os.getloadavg()), "cpu_count": os.cpu_count()}
        now = time.monotonic()
        if self.hardware_at is None or now - self.hardware_at >= 60:
            ipv4, ipv6 = interface_addresses()
            self.hardware = {'cpu_model': cpu_model(), 'ipv4': ipv4, 'ipv6': ipv6}
            self.hardware_at = now
        result.update(self.hardware)
        disk = shutil.disk_usage(directory)
        result.update(disk_total=disk.total, disk_used=disk.used)
        try:
            lines = Path("/proc/stat").read_text().splitlines()
            cpu = [int(x) for x in lines[0].split()[1:9]]
            total, idle = sum(cpu), cpu[3] + cpu[4]
            if self.previous_cpu:
                delta = total - self.previous_cpu[0]
                result["cpu_percent"] = round(100 * (1 - (idle - self.previous_cpu[1]) / delta), 1) if delta else 0
            self.previous_cpu = total, idle
            mem = {l.split(":")[0]: int(l.split()[1]) * 1024 for l in Path("/proc/meminfo").read_text().splitlines()}
            result.update(memory_total=mem["MemTotal"], memory_used=mem["MemTotal"] - mem["MemAvailable"],
                          uptime=float(Path("/proc/uptime").read_text().split()[0]))
            rx = tx = 0
            for line in Path("/proc/net/dev").read_text().splitlines()[2:]:
                interface, values = line.split(":")
                if interface.strip() == "lo":
                    continue
                values = values.split()
                rx += int(values[0])
                tx += int(values[8])
            now = time.time()
            if self.previous_net:
                elapsed = max(now - self.previous_net[0], .001)
                result.update(rx_rate=max(0, (rx - self.previous_net[1]) / elapsed),
                              tx_rate=max(0, (tx - self.previous_net[2]) / elapsed))
                self.samples.append({"at": now, "rx": result["rx_rate"], "tx": result["tx_rate"]})
                self.samples = self.samples[-120:]
            self.previous_net = now, rx, tx
        except (OSError, KeyError, ValueError):
            pass  # Missing Linux metrics remain null; never substitute demonstration values.
        result["samples"] = self.samples
        return result
