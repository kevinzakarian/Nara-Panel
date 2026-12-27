'use strict';

// Drafts live only in this tab. The server reconstructs every preview from its private model.
function batchBar(){
 const supported=['inbounds','destinations','routing','tls','dns','core','clients'];
 if(!batchDraft&&!supported.includes(page))return;
 const bar=document.createElement('section');
 bar.className='batch-bar inline-buttons';
 if(batchDraft){
  bar.innerHTML='<b>Draft changes</b><span>'+batchDraft.changes.length+' / 50</span>'+
   btn('Review and apply','batch-review','check','primary sm',batchDraft.changes.length?'':'disabled')+
   btn('Undo last','batch-undo','refresh','sm',batchDraft.changes.length?'':'disabled')+
   btn('Discard','batch-discard','close','sm')+
   '<small>Record edits, rule order and core options stay in this tab until applied. Reloading loses the draft.</small>';
  $$('.auto-apply-note').forEach(el=>el.remove());
 }else bar.innerHTML=btn('Edit as a batch','batch-start','edit','sm');
 $('#content').prepend(bar);
}
async function stageEdit(action,data){
 const draft=batchDraft;
 if(draft.busy)throw Error('Wait for the current edit.');
 draft.busy=true;
 try{
  const changes=action==='undo'?draft.changes.slice(0,-1):draft.changes.concat([{action,data:JSON.parse(JSON.stringify(data))}]);
  if(new Blob([JSON.stringify(changes)]).size>1048300)throw Error('Draft exceeds 1 MiB.');
  const preview=changes.length?await api('batch',{changes,nonce:draft.nonce,revision:draft.revision,preview:true}):{state:await api('state'),summary:[]};
  if(batchDraft!==draft)throw Error('Draft closed.');
  Object.assign(draft,{changes,summary:preview.summary,model:preview.state,revision:preview.state.revision});
  state=preview.state;
  return {staged:true};
 }finally{draft.busy=false;}
}
async function handleBatch(action){
 if(action==='batch-start'){
  if(batchDraft)return;
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  batchDraft={nonce,model:state,revision:state.revision,changes:[],summary:[]};
  return render();
 }
 const draft=batchDraft;
 if(!draft||draft.busy)return;
 if(action==='batch-undo'){await stageEdit('undo');return render();}
 if(action==='batch-discard'){
  const discard=async()=>{batchDraft=null;selectedClients.clear();await load();};
  return draft.changes.length?confirmAction('Discard draft','Discard all pending edits?',discard,'Discard'):discard();
 }
 const rows=draft.summary.map(item=>'<li>'+e(CoreSchema.title(item.section))+' '+(item.position?'#'+item.position:'')+' · '+e(item.action)+' '+e((item.fields||[]).map(f=>f.field).join(', '))+'</li>').join('');
 openModal('Review changes','One validation and apply. Network changes may briefly reconnect clients.',
  '<p>'+draft.changes.length+' / 50</p><ol>'+rows+'</ol>'+(rows?'':'<p>No changes to apply</p>'),rows?async()=>{
   draft.busy=true;
   try{
    const result=await api('batch',{changes:draft.changes,nonce:draft.nonce,revision:draft.revision,preview:false});
    if(draft!==batchDraft)return;
    batchDraft=null;selectedClients.clear();await load();
    toast(result.restarted?'Batch applied. Core restarted.':'Batch applied without restarting the core.');
   }finally{draft.busy=false;}
  }:null,'Apply all');
}
window.addEventListener('beforeunload',event=>{
 if(batchDraft?.changes.length){event.preventDefault();event.returnValue='';}
});

async function teamList(){
 const session=csrf,{members}=await api('team');
 if(session!==csrf)return;
 openModal('Administrators','Viewers see totals and core status. Operators can also check, start and stop the core.',
  btn('Add administrator','team-add','plus','primary')+members.map(m=>'<div class="batch-bar inline-buttons"><b translate="no">'+e(m.username)+'</b>'+badge(m.role==='operator'?'Operator':'Viewer')+badge(m.enabled?'Enabled':'Disabled')+rowBtn('Edit','team-edit','edit',m.id)+rowBtn('Delete','team-delete','trash',m.id)+'</div>').join(''));
 $('#modal-form').members=members;
}
function editMember(action,id){
 const m=$('#modal-form').members.find(r=>r.id===id);
 const removing=action==='team-delete';
 const body=removing?'':(m?'':field('Username','username'))+
  selectField('Role','role',[['viewer','Viewer'],['operator','Operator']],m?.role||'viewer')+
  field(m?'New password (optional)':'New password','new_password','','password','12–256')+
  (m?'<label class="check-field"><input type="checkbox" name="enabled" '+checked(m.enabled)+'>Enabled</label>':'');
 notificationVerification(removing?'Delete administrator':m?'Edit administrator':'Add administrator',
  m?e(m.username)+' · Existing sessions will close.':'Confirm access with your owner password.',async form=>{
   const f=new FormData(form);
   await api('team',{action:removing?'delete':m?'update':'create',id:m?.id,username:f.get('username'),password:f.get('new_password'),role:f.get('role'),enabled:f.has('enabled'),current:f.get('current'),code:f.get('code')||''});
   await teamList();return false;
  },removing?'Delete':'Save','<div class="form-grid">'+body+'</div>');
}
async function loadDelegate(){
 const user=delegateSession,result=await api('overview');
 if(delegateSession!==user||!user)return;
 const root=$('#delegate');
 $('#login').hidden=true;$('#app').hidden=true;root.hidden=false;
 root.innerHTML='<section class="card"><header class="card-header"><div><h2>NARA · '+e(user.username)+'</h2>'+badge(user.role==='operator'?'Operator':'Viewer')+'</div><div class="inline-buttons"><button class="btn sm" data-language>'+(document.documentElement.lang==='fa'?'English':'فارسی')+'</button>'+btn('Sign out','delegate-logout','power')+'</div></header>'+
 '<div class="card-body"><h2>'+(result.running?'Core is running':'Core is stopped')+'</h2><p class="mono">'+e(result.version)+'</p><div class="detail-stats">'+
 [['Clients',result.clients],['Inbounds',result.inbounds],['Upload',size(result.upload)],['Download',size(result.download)]].map(([key,v])=>'<div><small>'+key+'</small><b>'+e(v)+'</b></div>').join('')+'</div>'+
 '<div class="inline-buttons">'+btn('Refresh','delegate-refresh','refresh')+btn('Change password','delegate-password','lock')+
 (user.role==='operator'?btn('Check configuration','delegate-check','check')+btn(result.running?'Stop core':'Start core',result.running?'delegate-stop':'delegate-apply','power'):'')+'</div></div></section>';
 root.dataset.revision=result.revision;
}
async function handleDelegate(action){
 if(action==='delegate-refresh')return loadDelegate();
 if(action==='delegate-logout'){await api('logout',{});return showLogin();}
 if(action==='delegate-password')return openModal('Change password','Existing sessions will close.',field('Current password','current','','password')+field('New password','password','','password','12–256'),async form=>{
  await api('team/password',Object.fromEntries(new FormData(form)));showLogin();
 });
 const path=action.slice(9),revision=Number($('#delegate').dataset.revision);
 const run=async()=>{await api(path,{revision});await loadDelegate();toast('Done');};
 if(path==='check')return run();
 return confirmAction(path==='stop'?'Stop core':'Start core','This affects all clients.',run);
}
