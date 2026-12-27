const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {JSDOM}=require('jsdom');
const read=name=>readFileSync('web/'+name,'utf8');
function setup(html){
 const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://example.test/'});
 const w=dom.window;
 w.eval(['themes','core-editor','options','routing','account','integrations','clients','operations'].map(f=>read(f+'.js')).join('\n')+'\n'+
 read('app.js').split("document.addEventListener('click'")[0]+`
 state={clients:[],settings:{},outbounds:[],endpoints:[]};
 dashboard={core:{running:true,presence:{available:true,counts:{b:1}}},totals:{}};
 globalThis.ops={enhanceLists,renderRouteDestinations,filter(rows,value,order){
 state.clients=rows;filter=value;clientSort=order;return filteredClients().map(c=>c.id).join(',');
 },configure(s){
 opsModel={settings:s};opsTab='backups';opsSettings();
 },submit(){return modalSubmit($('#modal-form'))},mock(fn){api=fn}};
 `);
 return w;
}
test('destination view retains actions and filtering across language switches',async()=>{
 const w=setup('<button data-language></button><main id="content"></main>'),d=w.document;
 d.querySelector('main').innerHTML=w.ops.renderRouteDestinations();
 w.ops.enhanceLists('destinations');
 d.querySelector('.inline-buttons button').click();
 assert.equal(w.localStorage.getItem('nara:destination-table'),'true');
 assert.ok(d.querySelector('tbody [data-action]'));
 const input=d.querySelector('.list-tools input'),select=d.querySelector('select'),row=d.querySelector('tbody tr');
 w.eval(read('language.js'));
 d.querySelector('[data-language]').click();
 assert.equal(d.documentElement.dir,'rtl');
 assert.ok(row.textContent.includes('فعال'));
 select.value='Enabled';select.onchange();
 assert.equal(row.hidden,false);
 input.value='missing';input.oninput();assert.equal(row.hidden,true);
 input.value='direct';input.oninput();assert.equal(row.hidden,false);
 d.querySelector('main').insertAdjacentHTML('beforeend','<h2>Operations</h2>');
 await new Promise(resolve=>w.setTimeout(resolve,0));
 assert.equal(d.querySelector('main > h2').textContent,'عملیات');
 d.querySelector('[data-language]').click();
 assert.equal(d.documentElement.dir,'ltr');
 assert.equal(input.value,'direct');
 w.close();
});
test('service portal remembers RTL and keeps client name intact',()=>{
 const w=new JSDOM(read('client-portal.html'),{runScripts:'outside-only',url:'https://example.test/'}).window;
 w.localStorage.setItem('nara:language','fa');
 w.document.querySelector('#name').textContent='Active';
 w.eval(read('language.js'));
 assert.equal(w.document.documentElement.lang,'fa');
 assert.equal(w.document.querySelector('#name').textContent,'Active');
 w.document.querySelector('[data-language]').click();
 assert.equal(w.localStorage.getItem('nara:language'),'en');
 w.close();
});
test('advanced filters and sort do not reorder the source',()=>{
 const w=setup('<main></main>');
 const rows=[{id:'a',name:'z',enabled:true,activation_days:1},{id:'b',name:'a',enabled:true,expires_at:new Date(Date.now()+86400000).toISOString()}];
 for(const [filter,expect] of [['pending','a'],['expiring','b'],['online','b'],['all','b,a']])
  assert.equal(w.ops.filter(rows,filter,'name'),expect);
 assert.equal(rows[0].id,'a');w.close();
});
test('schedule form reauthenticates and preserves health settings',async()=>{
 const w=setup('<dialog id="modal"><div id="modal-body"></div></dialog><div id="toasts"></div>');
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 let body;
 w.ops.mock(async(path,data)=>{body=data});
 w.ops.configure({schedule:'off',weekday:1,hour:3,keep:7,monitor:true,version:7});
 const form=w.document.querySelector('form');
 form.elements.current.value='test';
 form.elements.schedule.value='weekly';form.elements.schedule.onchange();
 assert.equal(form.elements.weekday.closest('label').hidden,false);
 form.elements.keep.value='9';
 await w.ops.submit();
 assert.equal(body.current,'test');
 assert.equal(body.settings.keep,9);
 assert.equal(body.settings.monitor,true);
 assert.equal(body.settings.version,7);
 w.close();
});
