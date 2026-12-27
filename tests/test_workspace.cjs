const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {JSDOM}=require('jsdom');
const read=name=>readFileSync('web/'+name,'utf8');
function setup(){
 const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',url:'https://example.test/#account'});
 const w=dom.window;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.eval([...w.document.scripts].map(el=>el.getAttribute('src')).map(f=>f==='app.js'?read(f).split("document.addEventListener('click'")[0]:read(f)).join('\n;\n')+`
 state={revision:3,settings:{},clients:[],inbounds:[],outbounds:[],tls:[],dns_servers:[],endpoints:[]};
 csrf='session';dashboard={core:{},totals:{}};
 window.testWorkspace={api,boot,handle,load,showLogin,render,submit(){return modalSubmit($('#modal-form'))},draft(){return batchDraft},model(){return state}};
 `);
 const calls=[];
 w.fetch=async(path,options)=>{
  const body=options.body&&JSON.parse(options.body);
  calls.push({path,body});
  const result=await w.respond(path,body);
  return {status:200,ok:true,text:async()=>JSON.stringify(result)};
 };
 return {w,d:w.document,app:w.testWorkspace,calls};
}
test('draft stages edits, survives refresh, supports undo and commits once',async()=>{
 const {w,d,app,calls}=setup();
 const base=app.model();
 w.respond=(path,body)=>{
  if(path==='api/batch')return body.preview?{state:{...base,revision:3,value:body.changes.length},summary:[{section:'dns_rules',action:'edit'}]}:{restarted:false};
  return path==='api/state'?base:{core:{running:true}};
 };
 try{
  await app.handle('batch-start',{dataset:{}});
  for(const action of ['save','core-options'])await app.api(action,{revision:3});
  await app.load(true);
  assert.equal(app.model().value,2);
  assert.equal(calls.length,2);
  await assert.rejects(app.api('stop',{}),/draft/);
  await app.handle('batch-undo',{dataset:{}});
  assert.equal(app.model().value,1);
  await app.handle('batch-review',{dataset:{}});
  assert.match(d.querySelector('dialog').textContent,/Apply all/);
  await app.submit();
  assert.equal(calls.filter(c=>c.body?.preview===false).length,1);
  assert.equal(app.draft(),null);
 }finally{w.close()}
});
test('restricted console loads no owner APIs and hides controls for viewers',async()=>{
 for(const role of ['viewer','operator']){
  const {w,d,app,calls}=setup();
  w.respond=path=>path==='api/session'?{csrf:'session',username:'test',role}:{version:'1',running:true,revision:5,clients:2,inbounds:1};
  try{
   await app.boot();
   assert.deepEqual(calls.map(c=>c.path),['api/session','api/overview']);
   assert.equal(d.querySelector('#delegate').hidden,false);
   assert.equal(!!d.querySelector('[data-action=delegate-stop]'),role==='operator');
   app.showLogin();
   assert.equal(d.querySelector('#delegate').textContent,'');
  }finally{w.close()}
 }
});
test('owner can edit delegated permissions with separate reauthentication',async()=>{
 const {w,d,app,calls}=setup();
 w.respond=()=>({members:[{username:'readonly',id:'m',role:'viewer',enabled:true}]});
 try{
  await app.handle('team-list',{dataset:{}});
  await app.handle('team-edit',{dataset:{id:'m'}});
  const form=d.querySelector('#modal-form');
  form.elements.role.value='operator';form.elements.current.value='owner-password';
  await app.submit();
  assert.equal(calls[1].body.role,'operator');
  assert.equal(calls[1].body.current,'owner-password');
  assert.equal(calls[1].body.password,'');
  assert.equal(calls[1].body.id,'m');
 }finally{w.close()}
});
test('fleet hides credentials, encodes untrusted node names and verifies updates',async()=>{
 const {w,d,app,calls}=setup();
 const nodes=[{name:'<img src=x>',id:'a',url:'https://one.example',status:{online:true,clients:3,usage:20,running:true,history:[45,null]}}];
 w.respond=()=>({nodes,links:[],rollout:{}});
 try{
  w.location.hash='fleet';app.render();
  await new Promise(done=>setTimeout(done,5));
  assert.equal(d.querySelector('#fleet-view img'),null);
  assert.match(d.querySelector('#fleet-view').textContent,/<img src=x>/);
  assert.equal(d.querySelectorAll('#fleet-view rect').length,2);
  await app.handle('fleet-update',{dataset:{}});
  const form=d.querySelector('#modal-form');
  form.elements.version.value='1.14.11.6';
  form.elements.node.checked=true;form.elements.current.value='owner';
  await app.submit();
  assert.deepEqual(calls[1].body.nodes,['a']);
  assert.equal(calls[1].body.current,'owner');
  assert.equal(calls[1].body.action,'update');
 }finally{w.close()}
});
test('network tools use a tagged path and preserve test results',async()=>{
 const {w,d,app,calls}=setup();
 w.respond=()=>({answers:['192.0.2.5']});
 try{
  w.location.hash='tools';app.model().outbounds=[{config:{tag:'vpn'}}];app.render();
  assert.equal(d.querySelectorAll('[data-action=net-test]').length,9);
  await app.handle('net-test',{dataset:{id:'dns'}});
  const form=d.querySelector('#modal-form');
  form.elements.path.value='tag:vpn';
  assert.equal(await app.submit(),false);
  assert.equal(calls[0].body.tag,'vpn');
  assert.equal(calls[0].body.system,false);
  assert.match(d.querySelector('.network-output').textContent,/192.0.2.5/);
 }finally{w.close()}
});
test('tunnel dashboard resolves groups, rules and direct counters',async()=>{
 const {w,d,app}=setup();
 w.respond=()=>({rows:{wg:{upload:45,download:60}},health:{wg:{ip:'192.0.2.2',status:'up',samples:[4,6]}},running:true});
 try{
  w.location.hash='tunnels';
  Object.assign(app.model(),{endpoints:[{id:'w',provider:'cloudflare-warp',config:{tag:'wg',type:'wireguard'}}],
   outbounds:[{config:{tag:'group',outbounds:['wg']}}],route_rules:[{config:{inbound:['office'],outbound:'group'}}]});
  app.render();
  await new Promise(done=>setTimeout(done,5));
  const text=d.querySelector('#tunnel-list').textContent;
  for(const term of ['Cloudflare WARP','192.0.2.2','group','office','45 B','60 B'])assert.ok(text.includes(term),text);
 }finally{w.close()}
});
test('WireGuard multi-file import previews and applies once after review',async()=>{
 const {w,d,app,calls}=setup();
 w.respond=()=>({core:{running:true},...app.model()});
 try{
  await app.handle('net-import',{dataset:{}});
  const files=[1,2].map(i=>({name:'Office '+i+'.conf',size:300,text:async()=>
   '[Interface]\nPrivateKey = '+Buffer.alloc(32,i).toString('base64')+'\nAddress = 10.1.0.'+i+'/32\n[Peer]\nPublicKey = '+Buffer.alloc(32,4).toString('base64')+'\nAllowedIPs = 0.0.0.0/0\nEndpoint = 192.0.2.5:51820'}));
  Object.defineProperty(d.querySelector('[name=profiles]'),'files',{value:files});
  await app.submit();
  assert.equal(calls[0].body.preview,true);
  assert.equal(calls[0].body.changes.length,2);
  assert.match(d.querySelector('dialog').textContent,/office-2/);
  await app.submit();
  assert.equal(calls[1].body.preview,false);
  assert.equal(calls[1].body.nonce,calls[0].body.nonce);
 }finally{w.close()}
});
