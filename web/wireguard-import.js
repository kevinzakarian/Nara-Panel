'use strict';

const endpointProfileLimit = 128 * 1024;
const wireGuardProfileFields = {
  interface: new Set(['address', 'privatekey', 'listenport', 'mtu']),
  peer: new Set(['publickey', 'presharedkey', 'endpoint', 'allowedips', 'persistentkeepalive']),
};
const wireGuardSkippedFields = new Map([
  ['dns', 'DNS'], ['table', 'Table'], ['saveconfig', 'SaveConfig'], ['fwmark', 'FwMark'],
  ['preup', 'PreUp'], ['postup', 'PostUp'], ['predown', 'PreDown'], ['postdown', 'PostDown'],
]);

function wireGuardSections(text) {
  const peers = [], skipped = new Set();
  let local, section, fields;
  for (const [index, raw] of text.split(/\r\n?|\n/).entries()) {
    const line = raw.split('#', 1)[0].trim();
    if (!line || line.startsWith(';')) continue;
    const header = /^\[\s*(interface|peer)\s*\]$/i.exec(line);
    if (header) {
      section = header[1].toLowerCase();
      if (section === 'interface') {
        if (local) throw new Error('A WireGuard profile must contain just one [Interface] section.');
        local = fields = new Map();
      } else {
        if (!local) throw new Error('Put [Interface] before the [Peer] sections.');
        fields = new Map();
        peers.push(fields);
      }
      continue;
    }
    const assignment = /^([a-z][\w-]*)\s*=\s*(.*)$/i.exec(line);
    if (!fields || !assignment) throw new Error(`Invalid WireGuard syntax on line ${index + 1}.`);
    const [, name, value] = assignment;
    const key = name.toLowerCase();
    if (!wireGuardProfileFields[section].has(key)) {
      skipped.add(wireGuardSkippedFields.get(key) || 'unrecognized settings');
      continue;
    }
    const multiple = key === 'address' || key === 'allowedips';
    if (!multiple && fields.has(key)) throw new Error(`Duplicate setting on line ${index + 1}.`);
    if (multiple) {
      const values = fields.get(key) || [];
      for (const part of value.split(',')) values.push(part.trim());
      fields.set(key, values);
    } else {
      fields.set(key, value);
    }
  }
  if (!local || !peers.length) throw new Error('The profile needs [Interface] and at least one [Peer] section.');
  return {local, peers, skipped: [...skipped]};
}

function wireGuardInteger(value, label, min, max) {
  const number = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(`${label} must be between ${min} and ${max}.`);
  }
  return number;
}

function wireGuardKey(value, label) {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(value || '')) {
    throw new Error(`${label} must be a base64 WireGuard key.`);
  }
  return value;
}

function wireGuardIPVersion(value) {
  if (/^[\da-f.:]+$/i.test(value) && value.includes(':')) {
    // The URL parser validates IPv6 literals including IPv4-mapped forms.
    try { new URL(`http://[${value}]/`); return 6; } catch { return 0; }
  }
  const octets = value.split('.');
  return octets.length === 4 && octets.every(part => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255) ? 4 : 0;
}

function wireGuardPrefixes(values, label) {
  if (!values?.length) throw new Error(`${label} requires at least one IP prefix.`);
  return values.map(value => {
    const [ip, prefix, ...extra] = value.split('/');
    const version = wireGuardIPVersion(ip);
    if (!version || extra.length) throw new Error(`${label} contains an invalid IP prefix.`);
    const bits = version === 4 ? 32 : 128;
    return `${ip}/${prefix === undefined ? bits : wireGuardInteger(prefix, label + ' prefix length', 0, bits)}`;
  });
}

function wireGuardPeerAddress(value, label) {
  const ipv6 = /^\[([^\]]+)\]:(\d+)$/.exec(value);
  const host = /^([a-z\d_](?:[a-z\d_.-]*)):(\d+)$/i.exec(value);
  if (ipv6 && wireGuardIPVersion(ipv6[1]) === 6) {
    return {address: ipv6[1], port: wireGuardInteger(ipv6[2], label + ' port', 1, 65535)};
  }
  if (host && (!/^[\d.]+$/.test(host[1]) || wireGuardIPVersion(host[1]) === 4)) {
    return {address: host[1], port: wireGuardInteger(host[2], label + ' port', 1, 65535)};
  }
  throw new Error(`${label} must use host:port or [IPv6]:port.`);
}

function parseWireGuardProfile(text) {
  if (text.length > endpointProfileLimit) throw new Error('Choose a WireGuard profile no larger than 128 KiB.');
  const {local, peers, skipped} = wireGuardSections(text);
  const config = {
    type: 'wireguard',
    system: false,
    address: wireGuardPrefixes(local.get('address'), '[Interface] Address'),
    private_key: wireGuardKey(local.get('privatekey'), '[Interface] PrivateKey'),
    peers: peers.map((fields, index) => {
      const label = `Peer ${index + 1}`;
      const peer = {
        public_key: wireGuardKey(fields.get('publickey'), label + ' PublicKey'),
        allowed_ips: wireGuardPrefixes(fields.get('allowedips'), label + ' AllowedIPs'),
      };
      if (fields.has('endpoint')) Object.assign(peer, wireGuardPeerAddress(fields.get('endpoint'), label + ' Endpoint'));
      if (fields.has('presharedkey')) peer.pre_shared_key = wireGuardKey(fields.get('presharedkey'), label + ' PresharedKey');
      if (fields.has('persistentkeepalive')) {
        const value = fields.get('persistentkeepalive');
        peer.persistent_keepalive_interval = value.toLowerCase() === 'off' ? 0 : wireGuardInteger(value, label + ' PersistentKeepalive', 0, 65535);
      }
      return peer;
    }),
  };
  if (local.has('listenport')) config.listen_port = wireGuardInteger(local.get('listenport'), 'ListenPort', 0, 65535);
  if (local.has('mtu')) config.mtu = wireGuardInteger(local.get('mtu'), 'MTU', 1, 65535);
  return {config, skipped};
}

function endpointImportTag(filename, existing, fallback) {
  const base = filename.replace(/\.(conf|ovpn)$/i, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
    .slice(0, 48).replace(/^[-_]+|[-_]+$/g, '') || fallback;
  let tag = base;
  for (let index = 2; existing.has(tag); index++) tag = `${base}-${index}`;
  return tag;
}

function importWireGuardProfile() {
  importEndpointProfile('WireGuard', 'conf', parseWireGuardProfile);
}

function importEndpointProfile(kind, extension, parse) {
  const inputName = kind.toLowerCase() + '_profile';
  openModal(`Import ${kind} profile`, `Load a .${extension} file into a new endpoint for review.`,
    `<label>${kind} configuration<input type="file" name="${inputName}" accept=".${extension}" required></label>` +
    '<p class="note">The file is read in this browser. Endpoint settings are sent to the server only when you save.</p>',
    async form => {
      const file = form.elements[inputName].files[0];
      if (!file) throw new Error(`Choose a ${kind} .${extension} file.`);
      if (file.size > endpointProfileLimit) throw new Error(`Choose a ${kind} profile no larger than 128 KiB.`);
      let content;
      try { content = await file.text(); } catch { throw new Error(`Could not read the ${kind} file.`); }
      if (!$('#modal').open || form !== $('#modal-form')) return false;
      const {config, skipped} = parse(content);
      const references = coreReferences();
      config.tag = endpointImportTag(file.name, new Set([...references.inbound, ...references.outbound]), kind.toLowerCase());
      const notice = 'Review the imported fields before saving.' +
        (skipped.length ? ' Skipped settings include ' + skipped.join(', ') + '.' : '') +
        (skipped.includes('DNS') ? ' Configure DNS separately in the DNS workspace.' : '');
      editCoreRecord('endpoints', {}, config, notice);
      return false;
    }, 'Review fields');
  $('#modal-form').dataset.busyLabel = 'Reading file…';
}

function importOpenVPNProfile() {
  importEndpointProfile('OpenVPN', 'ovpn', parseOpenVPNProfile);
}

// Allow only client settings that map directly to endpoint fields. Never
// expand paths, includes, plugin directives or commands from a profile.
function parseOpenVPNProfile(text) {
  if (text.length > endpointProfileLimit || text.includes('\0')) throw Error('Invalid or oversized OpenVPN profile.');
  const tls = {}, config = {type:'openvpn-client', system:false, tls};
  const remotes = [], skipped = new Set(), blocks = new Set();
  let network = 'udp', port = 1194, direction;
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const number = value => wireGuardInteger(value, 'OpenVPN number', 1, 65535);
  function protocol(value) {
    const name = value.replace(/^(tcp[46]?)-client$/, '$1');
    if (!/^(tcp|udp)[46]?$/.test(name)) throw Error('Unsupported OpenVPN protocol.');
    return name;
  }
  for (let i=0; i<lines.length; i++) {
    const line = lines[i].trim();
    if (!line || /^[#;]/.test(line)) continue;
    const block = /^<([\w-]+)>$/.exec(line);
    if (block) {
      const name = block[1], start = ++i;
      while (i<lines.length && lines[i].trim() !== '</'+name+'>') i++;
      if (i===lines.length || i===start || blocks.has(name)) throw Error('Invalid or repeated OpenVPN block.');
      blocks.add(name);
      const body = lines.slice(start,i);
      if (['ca','cert','key'].includes(name)) {
        tls[({ca:'certificate',cert:'client_certificate',key:'client_key'})[name]] = body;
      } else if (['tls-auth','tls-crypt','tls-crypt-v2'].includes(name)) {
        if (tls.control_wrap) throw Error('Conflicting OpenVPN control keys.');
        tls.control_wrap = {type:name.replaceAll('-','_'),key:body};
      } else if (name==='auth-user-pass') {
        if (body.length!==2) throw Error('Expected two inline credential lines.');
        [config.username,config.password] = body;
      } else if (name==='peer-fingerprint') tls.peer_fingerprint = body;
      else skipped.add('unsupported inline blocks');
      continue;
    }
    if (line.startsWith('<')) throw Error('Invalid OpenVPN inline block.');
    const [key,a,b,c] = line.replace(/^--/,'').replace(/\s+[#;].*$/,'').split(/\s+/);
    switch (key) {
      case 'client': case 'tls-client': case 'nobind': case 'pull': break;
      case 'dev': if (!/^tun\d*$/.test(a)) throw Error('Only TUN profiles are supported.'); break;
      case 'remote':
        if (!a || !/^[\w.:-]+$/.test(a)) throw Error('Invalid OpenVPN remote.');
        remotes.push({server:a,server_port:b?number(b):null,network:c?protocol(c):null});
        break;
      case 'remote-random': config.remote_random=true; break;
      case 'proto': network=protocol(a||''); break;
      case 'port': case 'rport': port=number(a); break;
      case 'tun-mtu': config.mtu=number(a); break;
      case 'auth': config.auth=a; break;
      case 'data-ciphers': case 'ncp-ciphers': config.data_ciphers=(a||'').split(':'); break;
      case 'cipher': config.data_ciphers_fallback ??= a; break;
      case 'data-ciphers-fallback': config.data_ciphers_fallback=a; break;
      case 'remote-cert-tls': tls.remote_certificate_tls=a; break;
      case 'verify-x509-name':
        if (!a || c || /["']/.test(a)) throw Error('Use a simple OpenVPN certificate name.');
        tls.server_name=a; tls.server_name_type=b||'subject'; break;
      case 'peer-fingerprint': (tls.peer_fingerprint??=[]).push(a); break;
      case 'tls-version-min': tls.version_min=a; break;
      case 'tls-version-max': tls.version_max=a; break;
      case 'key-direction':
        if (!['0','1'].includes(a)) throw Error('Invalid key direction.');
        direction=a==='1'?'client':'server'; break;
      case 'route-nopull': config.route_no_pull=true; break;
      case 'keepalive': config.ping_interval=number(a)+'s'; config.ping_restart=number(b)+'s'; break;
      case 'auth-user-pass': skipped.add('auth-user-pass (enter credentials manually)'); break;
      case 'ca': case 'cert': case 'key': case 'tls-auth': case 'tls-crypt': case 'tls-crypt-v2':
        if (a!=='[inline]') skipped.add(key+' (external file, supply inline material)');
        break;
      case 'secret': case 'server': throw Error('Choose a TLS client profile.');
      case 'up': case 'down': case 'plugin': case 'script-security': case 'config': skipped.add('scripts, plugins or includes'); break;
      case 'dhcp-option': skipped.add('DNS'); break;
      default: skipped.add('other unsupported options');
    }
  }
  if (!remotes.length) throw Error('OpenVPN requires a remote server.');
  for (const remote of remotes) {
    remote.network ??= network;
    remote.server_port ??= port;
  }
  if (remotes.length===1) Object.assign(config,remotes[0]);
  else config.servers=remotes;
  if (direction && tls.control_wrap?.type==='tls_auth') tls.control_wrap.direction=direction;
  if (tls.peer_fingerprint) tls.peer_fingerprint=tls.peer_fingerprint.map(value=>{
    const hex=(value||'').replaceAll(':','').toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(hex)) throw Error('Invalid SHA-256 peer fingerprint.');
    return hex;
  });
  if (!tls.certificate && !tls.peer_fingerprint) skipped.add('missing CA or peer fingerprint (review trust settings)');
  return {config,skipped:[...skipped]};
}
