const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');
const {JSDOM} = require('jsdom');

const fixture = JSON.parse(execFileSync(process.env.NARA_TEST_PYTHON || 'python3', [
  '-c', 'import json; from nara import native; from nara.config import initial_state; print(json.dumps([native.payload(), initial_state()]))',
]));
const fixtureKey = byte => Buffer.alloc(32, byte).toString('base64');
const profile = `[Interface]
PrivateKey = ${fixtureKey(1)}
Address = 10.19.0.2/32
Address = fd00:1::2/128
ListenPort = 0
MTU = 1280
DNS = 192.0.2.53
PostUp = printf PLACEHOLDER_HOOK

[Peer]
PublicKey = ${fixtureKey(2)}
PresharedKey = ${fixtureKey(3)}
Endpoint = [2001:db8::9]:51820
AllowedIPs = 0.0.0.0/0, ::/0
PersistentKeepalive = 25

[Peer]
PublicKey = ${fixtureKey(4)}
AllowedIPs = 192.0.2.8
PersistentKeepalive = off
`;

function app() {
  const dom = new JSDOM('<div id="content"></div><dialog id="modal"><div id="modal-body"></div></dialog><div id="toasts"></div>', {
    runScripts: 'outside-only', url: 'http://localhost/Test/#core',
  });
  const w = dom.window;
  w.structuredClone = structuredClone;
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; };
  const src = fs.readFileSync('web/app.js', 'utf8');
  w.eval(['core-editor.js', 'routing.js', 'wireguard-import.js'].map(name => fs.readFileSync('web/' + name, 'utf8')).join('\n')
    + '\n' + src.slice(0, src.indexOf("document.addEventListener('click'"))
    + `\nglobalThis.fixtureApp = {
      init([catalog, initial]) {
        coreCatalog = catalog; state = initial; page = 'core'; dashboard = {core: {}};
        state.endpoints = [{tag: 'office-tunnel'}];
        state.outbounds = [{tag: 'office-tunnel-2'}];
        CoreSchema.configure(coreCatalog);
      },
      render(tab) { $('#content').innerHTML = renderCoreWorkspace('core', ['endpoints', 'services'], tab); },
      select() { return handle('import-wireguard', $('[data-action=import-wireguard]')); },
      submit() { return modalSubmit($('#modal-form')); },
      setSave(callback) { saveRecord = callback; },
      parse: parseWireGuardProfile, ovpn: parseOpenVPNProfile, openVPN: importOpenVPNProfile,
    };`);
  w.fixtureApp.init(structuredClone(fixture));
  return {w, ui: w.fixtureApp, doc: w.document};
}

function chooseFile(doc, text, name = 'Office Tunnel.conf') {
  const input = doc.querySelector('[name=wireguard_profile]');
  Object.defineProperty(input, 'files', {value: [{name, size: Buffer.byteLength(text), text: async () => text}]});
}

const plain = value => JSON.parse(JSON.stringify(value));

test('WireGuard profiles retain peers, key padding, CIDRs and optional settings', t => {
  const {w, ui} = app();
  t.after(() => w.close());
  const input = '\uFEFF; profile\r\n' + profile.replace(/\n/g, '\r\n').replace('MTU = 1280', 'mTu = 1280 # from provider');
  assert.deepEqual(plain(ui.parse(input)), {
    config: {
      type: 'wireguard', system: false, address: ['10.19.0.2/32', 'fd00:1::2/128'],
      private_key: fixtureKey(1), listen_port: 0, mtu: 1280,
      peers: [
        {
          public_key: fixtureKey(2), pre_shared_key: fixtureKey(3), address: '2001:db8::9', port: 51820,
          allowed_ips: ['0.0.0.0/0', '::/0'], persistent_keepalive_interval: 25,
        },
        {public_key: fixtureKey(4), allowed_ips: ['192.0.2.8/32'], persistent_keepalive_interval: 0},
      ],
    },
    skipped: ['DNS', 'PostUp'],
  });
  const hostProfile = profile.replace('[2001:db8::9]:51820', 'wg.example.net:51820')
    .replace('AllowedIPs = 0.0.0.0/0, ::/0', 'AllowedIPs = 0.0.0.0/0\nAllowedIPs = ::/0');
  const peer = plain(ui.parse(hostProfile).config.peers[0]);
  assert.equal(peer.address, 'wg.example.net');
  assert.deepEqual(peer.allowed_ips, ['0.0.0.0/0', '::/0']);
});

test('invalid WireGuard profiles report fields without echoing credentials', t => {
  const {w, ui} = app();
  t.after(() => w.close());
  for (const [input, error] of [
    ['[Peer]\n', /Put \[Interface\] before/],
    ['[Interface]\n', /at least one \[Peer\]/],
    [profile.replace(fixtureKey(1), 'DO_NOT_ECHO'), /PrivateKey/],
    [profile.replace('10.19.0.2/32', '10.19.0.2/33'), /prefix length/],
    [profile.replace('[2001:db8::9]:51820', 'wg.example.net:65536'), /Endpoint port/],
    [profile.replace('[2001:db8::9]:51820', '2001:db8::9:51820'), /host:port/],
    [profile.replace('MTU = 1280', 'MTU = 1280\nMTU = 1400'), /Duplicate setting/],
    ['x'.repeat(128 * 1024 + 1), /128 KiB/],
  ]) {
    assert.throws(() => ui.parse(input), err => error.test(err.message) && !err.message.includes('DO_NOT_ECHO'));
  }
});

test('Endpoints import opens an editable WireGuard draft and saves only on explicit Save', async t => {
  const {w, ui, doc} = app();
  t.after(() => w.close());
  ui.render('services');
  assert.equal(doc.querySelector('[data-action=import-wireguard]'), null);
  ui.render('endpoints');
  assert.ok(doc.querySelector('[data-action=import-wireguard]'));
  await ui.select();
  chooseFile(doc, profile);
  const saves = [];
  ui.setSave((collection, record) => saves.push({collection, record: plain(record)}));
  assert.equal(await ui.submit(), false);
  assert.deepEqual(saves, []);
  assert.match(doc.querySelector('.modal-content .hint-box').textContent, /DNS, PostUp/);
  assert.doesNotMatch(doc.querySelector('#modal-title').textContent, /Import/);
  const tag = doc.querySelector('[data-core-field=tag] [data-core-input]');
  assert.equal(tag.value, 'office-tunnel-3');
  tag.value = 'edited-office';
  const mtu = doc.querySelector('[data-core-field=mtu] [data-core-input]');
  assert.equal(Number(mtu.value), 1280);
  mtu.value = '1400';
  await ui.submit();
  assert.equal(saves.length, 1);
  assert.equal(saves[0].collection, 'endpoints');
  assert.equal(saves[0].record.id, undefined);
  assert.deepEqual(saves[0].record.config, {...plain(ui.parse(profile).config), tag: 'edited-office', mtu: 1400});
});

test('a canceled file read never opens the draft or saves settings', async t => {
  const {w, ui, doc} = app();
  t.after(() => w.close());
  ui.render('endpoints');
  await ui.select();
  const input = doc.querySelector('[name=wireguard_profile]');
  let finish;
  const data = new Promise(resolve => { finish = resolve; });
  Object.defineProperty(input, 'files', {value: [{name: 'wg.conf', size: 100, text: () => data}]});
  ui.setSave(() => assert.fail('Cancel must not save settings'));
  const read = ui.submit();
  doc.querySelector('#modal').close();
  finish(profile);
  assert.equal(await read, false);
  assert.equal(doc.querySelector('#modal').open, false);
  assert.equal(doc.querySelector('#native-fields'), null);
});

test('the imported WireGuard endpoint passes the pinned core configuration check', {
  skip: !process.env.SING_BOX_TEST_BINARY && 'Set SING_BOX_TEST_BINARY for the Sing-box check',
}, t => {
  const {w, ui} = app();
  t.after(() => w.close());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nara-wireguard-import-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const endpoint = {...ui.parse(profile).config, tag: 'wg-test'};
  const filename = path.join(dir, 'config.json');
  fs.writeFileSync(filename, JSON.stringify({endpoints: [endpoint]}), {mode: 0o600});
  execFileSync(process.env.SING_BOX_TEST_BINARY, ['check', '-c', filename], {stdio: 'pipe', timeout: 5000});
});

test('OpenVPN review retains inline material and never loads commands or file references',async t=>{
 const {w,ui,doc}=app();t.after(()=>w.close());
 ui.render('endpoints');
 assert.ok(doc.querySelector('[data-action=import-openvpn]'));
 ui.openVPN();
 const text=`client
dev tun
remote first.example 443 tcp-client
remote second.example 1194
proto udp
data-ciphers AES-256-GCM:AES-128-GCM
key-direction 1
<ca>
CA-MATERIAL
</ca>
<tls-auth>
CONTROL
</tls-auth>
<key>
PRIVATE
</key>
<auth-user-pass>
test
TEST_PASSWORD
</auth-user-pass>
up /tmp/NEVER_RUN
cert /tmp/NEVER_READ
config /tmp/NEVER_INCLUDE`;
 const {config,skipped}=plain(ui.ovpn(text));
 assert.deepEqual(config.servers,[{network:'tcp',server:'first.example',server_port:443},{network:'udp',server:'second.example',server_port:1194}]);
 assert.deepEqual(config.tls.control_wrap,{type:'tls_auth',direction:'client',key:['CONTROL']});
 assert.equal(config.password,'TEST_PASSWORD');
 assert.ok(skipped.length);
 assert.doesNotMatch(JSON.stringify({config,skipped}),/NEVER/);
 const input=doc.querySelector('[name=openvpn_profile]');
 Object.defineProperty(input,'files',{value:[{name:'Office.ovpn',size:text.length,text:async()=>text}]});
 let saved;
 ui.setSave((key,row)=>{saved=plain(row.config)});
 assert.equal(await ui.submit(),false);
 assert.equal(saved,undefined);
 const tag=doc.querySelector('[data-core-field=tag] [data-core-input]');
 assert.equal(tag.value,'office');
 tag.value='office2';
 await ui.submit();
 assert.deepEqual(saved,{...config,tag:'office2'});
});
test('OpenVPN rejects malformed, missing and non-client settings',t=>{
 const {w,ui}=app();t.after(()=>w.close());
 for(const text of ['remote host 99999','remote host\n<key>\nPRIVATE','client','remote host\nsecret file','remote host\nproto tcp-server']){
  assert.throws(()=>ui.ovpn(text),error=>!error.message.includes('PRIVATE'));
 }
});
test('OpenVPN TLS client draft passes the pinned core check',{skip:!process.env.SING_BOX_TEST_BINARY},t=>{
 const {w,ui}=app();t.after(()=>w.close());
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ovpn-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {config}=ui.ovpn('client\nremote 192.0.2.1 1194 udp\nremote-cert-tls server\npeer-fingerprint '+Array(32).fill('AA').join(':'));
 const filename=path.join(dir,'config.json');
 fs.writeFileSync(filename,JSON.stringify({endpoints:[{tag:'ovpn',...config}]}));
 execFileSync(process.env.SING_BOX_TEST_BINARY,['check','-c',filename],{timeout:5000});
});
