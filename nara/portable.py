"""Versioned data-only backups; restore retains destination identity and entry URLs."""
import copy
import datetime as dt
import json
from pathlib import Path
import re
import secrets
import time
from . import __version__, notifications, traffic, client_delivery
from .config import require, validate, host
from .runtime import atomic_write

MAX_BYTES = 12*1024*1024
ADDRESS_FIELDS = ('server_address', 'public_url', 'subscription_url')


def document(store):
    with store.connect() as db:
        state = json.loads(db.execute("SELECT value FROM kv WHERE key='state'").fetchone()[0])
        for key in ADDRESS_FIELDS:
            state['settings'].pop(key, None)
        client_ids={row['id'] for row in state.get('clients',[])}
        totals = {row[0]: {'upload': row[1], 'download': row[2]} for row in db.execute('SELECT id,upload,download FROM traffic') if row[0] in client_ids}
        def value(key, default):
            row = db.execute('SELECT value FROM kv WHERE key=?', (key,)).fetchone()
            return json.loads(row[0]) if row else default
        return {'format': 'nara-portable', 'schema': 1, 'panel_version': __version__, 'created_at': time.time(),
                'state': state, 'traffic': totals, 'telegram': value('telegram', None),'client_delivery':value('client_delivery',None),
                'traffic_settings': value('traffic_settings', traffic.DEFAULTS),
                'managed_lifetime': value('managed_lifetime', sum(x['upload']+x['download'] for x in totals.values())),
                'panel_traffic_baseline': value('panel_traffic_baseline', 0)}


NAME = re.compile(r"nara-[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}\.json")


def snapshot(store, *, scheduled=False, keep=10):
    value = document(store)
    encoded = json.dumps(value, ensure_ascii=False).encode()
    require(len(encoded)<=MAX_BYTES, 'Backup exceeds the 12 MiB portable limit')
    directory = store.directory/'backups'
    require(not directory.is_symlink(), 'Invalid backup directory')
    directory.mkdir(mode=0o700, exist_ok=True); directory.chmod(0o700)
    if scheduled:
        directory = directory/'scheduled'
        require(not directory.is_symlink(), 'Invalid scheduled backup directory')
        directory.mkdir(mode=0o700, exist_ok=True)
        directory.chmod(0o700)
    filename = 'nara-'+dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+secrets.token_hex(4)+'.json'
    path = directory/filename
    atomic_write(path, encoded.decode()); path.chmod(0o600)
    copies = (p for p in directory.glob('nara-*.json') if NAME.fullmatch(p.name) and p != path
              and not p.is_symlink() and p.is_file())
    for old in sorted(copies, key=lambda x: x.stat().st_mtime_ns, reverse=True)[keep-1:]:
        if old.is_file() and not old.is_symlink():old.unlink()
    return {'backup': value, 'filename': filename, 'path': str(path), 'size': len(encoded)}


def prepare(value, destination):
    require(isinstance(value, dict) and value.get('format')=='nara-portable' and type(value.get('schema')) is int and value['schema']==1, 'Unsupported NARA backup format')
    require(len(json.dumps(value,ensure_ascii=False).encode())<=MAX_BYTES, 'Backup exceeds the 12 MiB portable limit')
    require(isinstance(value.get('state'), dict), 'Backup has no panel settings')
    state = copy.deepcopy(value['state'])
    require(isinstance(state.get('settings'), dict), 'Backup settings are invalid')
    # The destination determines all three public identities. Never import the source URLs.
    for key in ADDRESS_FIELDS:
        state['settings'][key] = destination['settings'].get(key, '')
    state['revision'] = destination['revision']+1
    validate(state)
    totals = value.get('traffic', {})
    require(isinstance(totals, dict) and len(totals)<=1000, 'Invalid client traffic backup')
    ids = {row['id'] for row in state['clients']}
    totals = {key: row for key, row in totals.items() if key in ids}
    for row in totals.values():
        require(isinstance(row, dict) and set(row)=={'upload','download'} and all(type(x) is int and 0<=x<=10**18 for x in row.values()), 'Invalid traffic counters')
    conf = traffic.validate(value.get('traffic_settings', traffic.DEFAULTS))
    # NIC names and monthly server usage belong to the destination, not the source.
    conf['interface'] = ''
    telegram = value.get('telegram')
    require(telegram is None or isinstance(telegram, dict), 'Invalid Telegram backup settings')
    if telegram is not None:
        telegram = notifications.validate_settings({**telegram, 'enabled': False}, {'bot_token':'','chat_id':'','events':[],'summary_hour':9,'summary_minute':0,'enabled':False})
    delivery=value.get('client_delivery')
    require(delivery is None or isinstance(delivery,dict),'Invalid client delivery backup settings')
    if delivery is not None:client_delivery.validate({**delivery,'smtp_enabled':False,'bot_enabled':False})
    for key in ('managed_lifetime','panel_traffic_baseline'):
        require(type(value.get(key,0)) is int and 0<=value.get(key,0)<=10**18, 'Invalid panel traffic baseline')
    return state, totals, conf, telegram


def preview(store, value):
    state, totals, _, _ = prepare(value, store.get('state'))
    return {'clients': len(state['clients']), 'inbounds': len(state['inbounds']), 'dns': len(state['dns_servers']),
            'tls': len(state['tls']), 'created_at': value.get('created_at'), 'panel_version': value.get('panel_version'),
            'retained': ['Destination panel/subscription URLs and server address', 'Administrator, 2FA, API keys and browser sessions', 'Host traffic accounting and chart history'],
            'note': 'Replaces proxy settings and client quota counters. Telegram delivery is disabled until reviewed. Historical charts are not included.'}


def restore(store, runtime, value, server_address=None):
    with runtime.lock:
        state, totals, conf, telegram = prepare(value, store.get('state'))
        if server_address is not None:
            host(server_address)
            state['settings']['server_address']=server_address
        # Core validation precedes the backup and every mutation.
        staging, _ = runtime.prepare(state, totals)
        import shutil
        shutil.rmtree(staging, ignore_errors=True)
        settings = {
            'traffic_settings': conf,
            'telegram': {**(telegram if telegram is not None else notifications.settings(store)), 'enabled': False},
            'client_delivery': client_delivery.validate({
                **(value.get('client_delivery') or client_delivery.settings(store)),
                'smtp_enabled': False, 'bot_enabled': False,
            }),
            'managed_lifetime': value.get('managed_lifetime', 0),
            'panel_traffic_baseline': value.get('panel_traffic_baseline', 0),
        }
        was_running = runtime.running
        previous = runtime.active
        try:
            if was_running:
                runtime.stop()
            # Include the final collection in the snapshot. Leave all live records
            # untouched until the replacement core passes its startup checks.
            before = snapshot(store)
            runtime.apply(state, save=True, restore=(totals, settings))
        except Exception:
            if was_running and not runtime.running:
                runtime.apply(previous, persist=False)
            raise
        store.audit('Portable backup restored; destination URLs and administrator retained')
        return {'ok':True, 'backup_path':before['path'], 'revision':state['revision']}
