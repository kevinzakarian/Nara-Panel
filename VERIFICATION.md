# NARA Panel 1.14.11.7 verification

The domain routing regression sends an IPv4 address over SOCKS to a loopback server. A keyword reject rule must block matching HTTP Host and TLS SNI values while an unrelated hostname reaches the same address. Additional checks cover manual Sniff precedence, disabled rules, ordering, inline sets, logical groups, custom ports and the indicator in the routing list. The loopback test does not contact an external WireGuard endpoint.

## Previous release 1.14.11.6

The Linux suite covers network test limits, tagged HTTPS and DNS requests, WireGuard import and export, tunnel accounting, multi-server transfer over isolated TLS connections, profile validation with Sing-box, link revocation, load selection, monitoring transitions and staged update behavior. Rolling update tests simulate node responses. Browser tests use jsdom. No production servers are updated by these checks.

## Previous release 1.14.11.5

The Linux suite exercises role boundaries, isolated sessions, CSRF, password rotation, immediate revocation, draft replay, stable IDs, denied actions, stale revisions and browser-based review. Real-core tests cover a rejected batch preserving the working process, one launch for combined network changes, and different restart decisions for active and unused TLS certificates. The browser tests use jsdom.

## Previous release 1.14.11.4

Linux checks include schedule catch-up, rotation, private file permissions, administrative verification, download restrictions, simulated remote failures, alert transitions, redacted history and retention. Browser tests use jsdom to check RTL, service-page language persistence, table actions, localized filtering, client sorting and the schedule form. The automated suite uses simulated provider responses and needs no external storage credentials.

## Previous release 1.14.11.3

The Linux release checks cover managed Snell 5 and 6 transfers and per-client counters, delayed activation with a real client, quota exhaustion and recovery, schedule persistence and rollback, template CRUD and permissions, subscription auto-detection, token revocation, QR payloads and bulk defaults. The pinned core remains Sing-box 1.14.11.

On Ubuntu ARM64, Mihomo v1.19.36 accepted generated classic Clash and Mihomo YAML in configuration-test mode. Happ coverage checks the subscription response and decoded URI content. No device-level Happ test was performed.

## Previous release 1.14.11.2

The release gate is the [Linux build and test workflow](https://github.com/kevinzakarian/Nara-Panel/actions/workflows/core-release.yml) on Ubuntu amd64 and arm64 plus [prebuilt installation and migration checks](https://github.com/kevinzakarian/Nara-Panel/actions/workflows/verify-prebuilt.yml) for the same revision. The compatible core remains 1.14.11.

Tests cover profile review and cancellation, real Sing-box configuration checks, atomic rule ordering, secret preservation on clone, URL inference, destination test limits, error handling, static routing estimates and private listener isolation. A separate manual smoke test used the pinned core with a direct destination and an unreachable SOCKS destination. The first returned HTTPS timing, exit IP, country and ASN. The second failed without falling back to direct. Automated tests do not depend on the public IP service.

## Previous release 1.14.11.1

The following results apply separately to each local ARM64 environment tested on 23 December 2026 (UTC).

- Ubuntu 24.04.5 VM with Python 3.12.3, grpcio 1.86.1, Node.js 24.24.0 and Caddy 2.6.2.
- macOS with Python 3.12.16, grpcio 1.86.1, OpenSSL 3.5.10, Node.js 26.15.0 and Caddy 2.11.9. The system Python 3.9 and LibreSSL are outside the supported requirements.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Python unittest | 373 | 0 | 0 |
| Node.js test runner | 189 | 0 | 0 |
| Total | 562 | 0 | 0 |

## Runtime and upgrade checks

- Built the macOS arm64 accounting core from [Sing-box v1.14.11](https://github.com/SagerNet/sing-box/tree/dd41fd809165ededc39f55d8017713cc7a223b30) with Go 1.27.1, upstream platform tags and `with_v2ray_api`. Go module verification passed. The configuration schema and English field help were regenerated from the matching official binary and source.
- Tests used local accounts and loopback listeners for real connection, quota, accounting, presence, configuration and HTTPS checks. The full Python run took 176.171 seconds on Ubuntu and 166.937 seconds on macOS.
- A separate launch check used isolated databases and both HTTP listeners. The installer accepted a healthy running core and an intentionally stopped core. It rejected a missing executable when the database required autostart.
- Regression tests cover loss of readiness, an incorrect panel version, failed restore after final traffic collection, SQLite transaction failure, preservation of both message queues, disabled legacy CCM and OCM records, and numeric route delays.
- Calendar tests cover Tehran, Kathmandu, St. John's and UTC across a shared week and month boundary. New data in fractional-offset zones uses 15-minute long-term buckets. For older data, a boundary can be reconstructed while five-minute samples remain. An older UTC hourly total alone cannot reveal the exact split.
- Both Linux builds were cross-compiled with accounting, QUIC and the matching Cronet library. Each local archive passed the installer checks for SHA-256, ELF architecture, upstream revision and payload hashes. Extracted binaries and libraries matched their respective build outputs.
- A systemd upgrade in the Ubuntu VM from panel 1.14.4.1 to 1.14.11.1 with a pre-provisioned 1.14.11 core preserved test user usage. The panel and subscription listeners and the running core passed checks after installation.
- The bundled Docker image built on Linux arm64. A non-root container with all capabilities dropped loaded Cronet and served the panel health endpoint and subscription listener.
- Shell syntax, `git diff --check` and GitHub Actions syntax checks with actionlint 1.7.12 passed.

## Reproduction

Use a Python virtual environment with `requirements.txt`, a matching platform build of the accounting core, Caddy, OpenSSL and the Node dependencies. Set both executable paths to local files before running the commands.

```sh
export SING_BOX_TEST_BINARY=/absolute/path/to/sing-box
export NARA_TEST_CADDY_BINARIES=/absolute/path/to/caddy
export NARA_TEST_PYTHON="$PWD/.venv/bin/python"
export PYTHONDONTWRITEBYTECODE=1
.venv/bin/python -m unittest discover -s tests -t . -v
npm ci --ignore-scripts
npm test
```

## Linux release checks

The [GitHub Actions release run](https://github.com/kevinzakarian/Nara-Panel/actions/runs/51433062162) built the pinned core on Ubuntu 24.04 for amd64 and arm64. On each architecture, 373 Python tests and 189 Node tests passed without skips. The Python run took 184.306 seconds on amd64 and 188.723 seconds on arm64.

The release archives come from the native builds. The executable and Cronet SHA-256 values for each architecture matched the corresponding local cross-build. The panel manifest pins the full native archives, including their build metadata.

The systemd job verified a live SQLite WAL backup, a panel upgrade, a forced core startup failure, restoration of the previous binary and a successful retry with unchanged settings. The SSH migration job rejected a changed host key, then verified installation on a fresh destination, quotas, URLs, subscription readiness and preservation of the source.

Each native archive also passed 182 runtime and integration tests in a separate Python 3.12 Debian Bookworm container without Go or Git. Both containers loaded the matching Cronet library before running the tests.

## Installer follow-up

An additional test from a private home directory exposed a late Python import during an existing installation. The installer now reads saved inbound ports using a read-only SQLite connection under the database owner's identity. Reinstalling from that directory in the Ubuntu VM succeeded with the original entry settings, running core and unchanged usage counter. A separate regression test verifies that port checks accept connections left in TIME_WAIT after the old process stops and still reject ports with a live listener. The final suite includes 375 Python and 189 Node tests. The [panel release notes](https://github.com/kevinzakarian/Nara-Panel/releases/tag/v1.14.11.1) link the final workflows.

The real core tests allocate distinct ports for the fixtures and private connection monitor. This prevents an intermittent collision when a fixture allocated a port before the core was listening.
