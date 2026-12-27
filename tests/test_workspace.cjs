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
