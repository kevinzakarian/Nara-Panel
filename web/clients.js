'use strict';
let clientSort='default',clientLimit=10;
let clientsTab='clients',clientGroupFilter='all',clientTagFilter='all';
const selectedClients=new Set();
const bulkLabels={quota_add:'Add traffic allowance',quota_subtract:'Reduce traffic allowance',quota_set:'Set traffic allowance',expiry_set:'Set expiry date',expiry_extend:'Extend expiry',expiry_shorten:'Shorten expiry',groups_set:'Set groups',tags_set:'Set tags',inbounds_set:'Set assigned inbounds',enable:'Enable accounts',disable:'Disable accounts',reset_traffic:'Reset recorded traffic',rotate_tokens:'Rotate subscription links',delete:'Delete accounts'};
function randomClientName(){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',used=new Set((state?.clients||[]).map(row=>row.name));
 for(let attempt=0;attempt<100;attempt++){let name='';while(name.length<10){const bytes=new Uint8Array(24);crypto.getRandomValues(bytes);for(const byte of bytes)if(byte<208&&name.length<10)name+=alphabet[byte%52];}if(/[a-z]/.test(name)&&/[A-Z]/.test(name)&&!used.has(name))return name;}
 throw Error('Could not generate a unique name. Retry.');
}
function clientExpiryInput(value){return value?new Date(new Date(value).getTime()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16):'';}
function clientGroups(){return state.client_groups||[];}
function clientGroupChecks(name,selected){return clientGroups().length?routeChecks(name,clientGroups().map(group=>[group.id,group.name]),selected):'<p class="note">No groups yet. You can create groups from the Groups tab.</p>';}
function clientInboundChecks(selected){return routeChecks('inbound',state.inbounds.filter(row=>row.mode!=='native').map(row=>[row.id,row.tag]),selected);}
function filteredClients(){
 const matches=c=>{
  const statusName=status(c)[0],end=Date.parse(c.expires_at);
  const online=dashboard?.core?.running&&dashboard.core.presence?.available&&dashboard.core.presence.counts?.[c.id]>0;
  return filter==='all'||filter==='active'&&statusName==='Active'||filter==='inactive'&&statusName!=='Active'||
   filter==='online'&&online||filter==='pending'&&c.activation_days&&!c.activated_at||
   filter==='expiring'&&end>Date.now()&&end<=Date.now()+7*86400000||filter==='limited'&&statusName==='Quota reached';
 };
 const rows=state.clients.filter(c=>(c.name+' '+(c.note||'')+' '+(c.tags||[]).join(' ')).toLowerCase().includes(search.toLowerCase())&&matches(c)&&
  (clientGroupFilter==='all'||(clientGroupFilter==='ungrouped'?!c.group_ids?.length:c.group_ids?.includes(clientGroupFilter)))&&
  (clientTagFilter==='all'||c.tags?.includes(clientTagFilter)));
 if(clientSort==='name')rows.sort((a,b)=>a.name.localeCompare(b.name));
 if(clientSort==='usage')rows.sort((a,b)=>total(b)-total(a));
 if(clientSort==='expiry')rows.sort((a,b)=>(Date.parse(a.expires_at)||Infinity)-(Date.parse(b.expires_at)||Infinity));
 return rows;
}
function renderClientTable(rows,compact=false){
 if(!rows.length)return empty('No clients to display','Create an account, assign inbounds, and set a traffic allowance and expiry date.','new-client','Create client','clients');
 return `<div class="table-wrap"><table class="clients-table"><thead><tr>${compact?'':`<th class="selection-cell"><input type="checkbox" id="client-select-page" aria-label="Select this page" ${checked(rows.every(row=>selectedClients.has(row.id)))}></th>`}<th>Client</th><th>Status</th><th>Usage / allowance</th><th>Expires</th>${compact?'':'<th>Inbounds</th>'}<th>Actions</th></tr></thead><tbody>${rows.map(c=>`<tr class="${!compact&&selectedClients.has(c.id)?'client-selected':''}"${compact?' data-overview-client="'+e(c.id)+'"':''}>${compact?'':`<td class="selection-cell"><input type="checkbox" class="client-select" value="${e(c.id)}" aria-label="Select ${e(c.name)}" ${checked(selectedClients.has(c.id))}></td>`}<td><div class="name-cell"><span class="client-avatar">${e(c.name.slice(0,2).toUpperCase())}</span><div><b>${e(c.name)}</b><small>${e(c.note||c.id.slice(0,8))}</small>${!compact&&(c.group_ids?.length||c.tags?.length)?`<div class="client-labels">${(c.group_ids||[]).map(id=>badge(clientGroups().find(g=>g.id===id)?.name||id,'blue')).join(' ')}${(c.tags||[]).map(tag=>badge(tag)).join(' ')}</div>`:''}</div></div></td><td data-client-status="${e(c.id)}">${badge(...status(c))}<span class="client-presence">${clientConnectionHTML(c)}</span></td><td><div class="usage"><small>${e(size(total(c)))} / ${c.quota_bytes?e(size(c.quota_bytes)):'∞'}</small><progress max="100" value="${c.quota_bytes?Math.min(100,total(c)/c.quota_bytes*100):0}" aria-label="Client usage"></progress></div></td><td>${c.activation_days&&!c.activated_at?e(c.activation_days+' days from first traffic'):date(c.expires_at)}${c.next_reset_at?'<small>Reset '+date(c.next_reset_at)+'</small>':''}</td>${compact?'':`<td>${c.inbound_ids.map(id=>badge(state.inbounds.find(i=>i.id===id)?.tag||id,'blue')).join(' ')}</td>`}<td><div class="row-actions">${rowBtn('Details & subscription','client-details','eye',c.id)}${rowBtn('Traffic history','insights-chart','traffic',c.id,'client').replace('data-collection=','data-kind=')}${rowBtn('Edit','edit','edit',c.id,'clients')}${compact?'':rowBtn('Send access by email','delivery-email','email',c.id)+rowBtn('Send access by Telegram','delivery-telegram','notifications',c.id)}${rowBtn('Download config','export','download',c.id)}${compact?'':rowBtn('Delete','delete','trash',c.id,'clients')}</div></td></tr>`).join('')}</tbody></table></div>`;
}
function renderClientsWorkspace(){
 if(!['all','ungrouped'].includes(clientGroupFilter)&&!clientGroups().some(group=>group.id===clientGroupFilter))clientGroupFilter='all';
 if(clientTagFilter!=='all'&&!state.clients.some(row=>row.tags?.includes(clientTagFilter)))clientTagFilter='all';
 const exists=new Set(state.clients.map(row=>row.id));for(const id of selectedClients)if(!exists.has(id))selectedClients.delete(id);
 const rows=filteredClients(),pages=Math.max(1,Math.ceil(rows.length/clientLimit));pageNumber=Math.min(pageNumber,pages);
 return heading(btn('Export CSV','insights-export-csv','download')+btn('Bulk create','clients-create-bulk','clients')+btn('New client','new-client','plus','primary'))+pendingBanner()+`<nav class="tabs" aria-label="Client sections"><button class="tab ${clientsTab==='clients'?'active':''}" data-action="clients-tab" data-id="clients">Clients ${badge(state.clients.length)}</button><button class="tab ${clientsTab==='groups'?'active':''}" data-action="clients-tab" data-id="groups">Groups ${badge(clientGroups().length)}</button><button class="tab ${clientsTab==='plans'?'active':''}" data-action="clients-tab" data-id="plans">Plans ${badge((state.client_plans||[]).length)}</button></nav>`+(clientsTab==='plans'?renderClientPlans():clientsTab==='groups'?renderClientGroups():`<div class="toolbar client-toolbar"><div class="search">${icon('search')}<input id="client-search" placeholder="Search names, notes or tags…" value="${e(search)}" aria-label="Search clients"></div>${selectField('Status','client_filter',[['all','All clients'],['active','Active clients'],['inactive','Disabled & limited'],['online','Online'],['pending','Awaiting first traffic'],['expiring','Expires within 7 days'],['limited','Quota reached']],filter,'class="client-filter-label"')}${selectField('Group','client_group',[['all','All groups'],['ungrouped','Without a group'],...clientGroups().map(g=>[g.id,g.name])],clientGroupFilter,'class="client-filter-label"')}${selectField('Tag','client_tag',[['all','All tags'],...[...new Set(state.clients.flatMap(c=>c.tags||[]))].sort().map(tag=>[tag,tag])],clientTagFilter,'class="client-filter-label"')}${selectField('Sort by','client_sort',[['default','Default'],['name','Name'],['usage','Highest usage'],['expiry','Earliest expiry']],clientSort,'class="client-filter-label"')}${selectField('Rows','client_limit',['10','25','50','100'].map(x=>[x,x]),String(clientLimit),'class="client-filter-label"')}</div><div class="bulk-toolbar"><div><b>${num(selectedClients.size)} selected</b><small>Selection stays across pages. Changing filters clears it.</small></div><div class="inline-buttons">${btn('Select filtered ('+rows.length+')','clients-select-filtered','check','sm',rows.length?'':'disabled')}${btn('Clear selection','clients-select-clear','close','sm',selectedClients.size?'':'disabled')}${btn('Bulk actions','clients-action-bulk','edit','primary',selectedClients.size?'':'disabled')}</div></div><section class="card">${renderClientTable(rows.slice((pageNumber-1)*clientLimit,pageNumber*clientLimit))}<div class="table-foot"><span>${num(rows.length)} clients · page ${num(pageNumber)} of ${num(pages)}</span><div class="pagination"><button data-action="page" data-id="${Math.max(1,pageNumber-1)}" aria-label="Previous page">←</button><button class="active">${num(pageNumber)}</button><button data-action="page" data-id="${Math.min(pages,pageNumber+1)}" aria-label="Next page">→</button></div></div></section>`);
}
function renderClientGroups(){return `<section class="card"><div class="card-header"><div><h2>Client groups</h2><p>Clients may belong to multiple groups. Tags offer an additional way to categorize them.</p></div>${btn('New group','clients-group-new','plus','primary')}</div><div class="client-group-grid">${clientGroups().map(group=>{const members=state.clients.filter(c=>c.group_ids?.includes(group.id));return `<article class="client-group-card"><div class="route-rule-title"><h3>${e(group.name)}</h3>${badge(members.length+' clients','blue')}</div><p>${e(group.description||'No description')}</p><small>${members.filter(row=>status(row)[0]==='Active').length} active · ${size(members.reduce((sum,c)=>sum+total(c),0))} recorded traffic</small><div class="inline-buttons section-gap">${btn('View clients','clients-group-view','clients','sm',`data-id="${e(group.id)}"`)}${btn('Bulk actions','clients-group-action','edit','sm',`data-id="${e(group.id)}" ${members.length?'':'disabled'}`)}${rowBtn('Edit group','clients-group-edit','edit',group.id)}${rowBtn('Delete group','clients-group-delete','trash',group.id)}</div></article>`;}).join('')||empty('Keep your clients organized','Create a group, then assign existing clients or use it during bulk creation.','clients-group-new','Create group','clients')}</div></section>`;}
function editClientGroup(item={}){openModal(item.id?'Edit group':'Create group','Deleting a group later keeps its clients.',`<div class="form-grid">${field('Group name','name',item.name||'','text','','class="full"')}${textField('Description (optional)','description',item.description||'','','class="full"')}</div>`,async form=>{await saveRecord('client_groups',{...item,...Object.fromEntries(new FormData(form))});});$('#modal-form').elements.name.required=true;$('#modal-form').elements.name.maxLength=64;$('#modal-form').elements.description.maxLength=500;}
function openClientEditor(item={}){
 if(!state.inbounds.some(i=>i.mode!=='native')){toast('Create an inbound first.',true);location.hash='inbounds';return;}
 const name=item.id?item.name:randomClientName();
 openModal(item.id?'Edit client':'New client','A new account starts with a random ten-letter name. Credentials are generated securely.',`<div class="form-grid">${field('Client name','name',name,'text','Ten mixed-case letters by default. You can choose another name.')}${field('Note','note',item.note||'')}${field('Email address (optional)','email',item.email||'','email')}${field('Telegram contact (optional)','telegram_id',item.telegram_id||'','text','@username or numeric user ID. Sending service access requires secure bot pairing.')}${clientPlanFields(item)}${field('Traffic allowance (GiB)','quota',item.quota_bytes?item.quota_bytes/1024**3:0,'number','0 means unlimited')}${field('Expiry date and time','expires',clientExpiryInput(item.expires_at),'datetime-local','Leave blank for no expiry. Uses your browser’s local time.')}${field('Tags (optional)','tags',(item.tags||[]).join(', '),'text','Separate tags with commas.','class="full"')}<fieldset class="route-scope full"><legend>Assigned inbounds</legend>${clientInboundChecks(item.inbound_ids)}</fieldset><fieldset class="route-scope full"><legend>Groups (optional)</legend>${clientGroupChecks('group',item.group_ids)}</fieldset><label class="check-field full"><input type="checkbox" name="enabled" ${checked(item.enabled!==false)}>Enable this account</label></div>`,async form=>{const f=new FormData(form),quota=Number(f.get('quota'));if(!Number.isFinite(quota)||quota<0)throw Error('Invalid traffic allowance');await saveRecord('clients',{id:item.id,name:String(f.get('name')||'').trim(),note:f.get('note'),email:String(f.get('email')||'').trim(),telegram_id:String(f.get('telegram_id')||'').trim(),...readClientPeriods(form),quota_bytes:Math.round(quota*1024**3),expires_at:f.get('expires')?new Date(f.get('expires')).toISOString():'',inbound_ids:f.getAll('inbound'),group_ids:f.getAll('group'),tags:routeLines(f.get('tags')),enabled:form.elements.enabled.checked});});
 const form=$('#modal-form');form.elements.name.required=true;form.elements.name.maxLength=100;form.elements.quota.min=0;form.elements.quota.step='any';bindClientPlan(form);
}
function bulkReadCreate(form){
 const f=new FormData(form),quota=Number(f.get('quota')),count=Number(f.get('count')),start=Number(f.get('start'));
 if(!Number.isInteger(count)||count<1||count>500)throw Error('Choose between 1 and 500 clients.');if(!Number.isInteger(start)||start<0)throw Error('Choose a valid starting number.');if(!Number.isFinite(quota)||quota<0)throw Error('Invalid traffic allowance.');
 return {revision:state.revision,count,start,pattern:String(f.get('pattern')||''),defaults:{...readClientPeriods(form),quota_bytes:Math.round(quota*1024**3),expires_at:f.get('expires')?new Date(f.get('expires')).toISOString():'',inbound_ids:f.getAll('inbound'),group_ids:f.getAll('group'),tags:routeLines(f.get('tags')),note:f.get('note')||'',enabled:form.elements.enabled.checked}};
}
function bulkPreviewMarkup(result){return `<div class="hint-box">${result.count} client(s) checked. Showing ${result.examples.length} example(s). The preview expires in ten minutes.</div><div class="table-wrap section-gap"><table><thead><tr><th>Client</th><th>Allowance</th><th>Expires</th><th>Enabled</th></tr></thead><tbody>${result.examples.map(row=>`<tr><td>${e(row.name)}</td><td>${row.quota_bytes?e(size(row.quota_bytes)):'Unlimited'}</td><td>${row.activation_days?row.activation_days+' days from first traffic':date(row.expires_at)}${row.reset_days?' · Reset every '+row.reset_days+' days':''}</td><td>${row.enabled?'Yes':'No'}</td></tr>`).join('')}</tbody></table></div>`;}
function armBulkPreview(form){
 form.dataset.previewRequired='true';$('[type=submit]',form).disabled=true;
 form.addEventListener('input',()=>invalidateBulkPreview(form));form.addEventListener('change',()=>invalidateBulkPreview(form));
}
function invalidateBulkPreview(form){delete form.dataset.previewId;const submit=$('[type=submit]',form);if(submit)submit.disabled=true;const box=$('#bulk-preview',form);if(box)box.innerHTML='<p class="note">Preview your current choices before applying.</p>';}
function createClientsBulk(){
 if(!state.inbounds.some(row=>row.mode!=='native')){toast('Create an inbound first.',true);location.hash='inbounds';return;}
 openModal('Create clients in bulk','Preview exact generated names, then create the whole batch with one apply.',`<div class="form-grid">${field('Number of clients','count',10,'number','1–500 at a time; 1000 clients maximum.')}${field('Starting number','start',1,'number')}${field('Name pattern (optional)','pattern','','text','Blank = ten random mixed-case letters. Examples: Team-{n:03}, {group}-{n}, VIP-{random}.','class="full"')}${clientPlanFields()}${field('Traffic allowance per client (GiB)','quota',0,'number','0 means unlimited')}${field('Expiry date and time','expires','','datetime-local','Leave blank for no expiry. Uses your browser’s local time.')}${field('Tags (optional)','tags','','text','Comma-separated tags.')}${field('Note (optional)','note','')}<fieldset class="route-scope full"><legend>Assigned inbounds</legend>${clientInboundChecks([])}</fieldset><fieldset class="route-scope full"><legend>Groups</legend>${clientGroupChecks('group',clientGroupFilter==='all'||clientGroupFilter==='ungrouped'?[]:[clientGroupFilter])}</fieldset><label class="check-field full"><input type="checkbox" name="enabled" checked>Enable these accounts</label></div><div class="inline-buttons section-gap"><button type="button" class="btn" data-action="clients-preview-create">${icon('eye')}Preview batch</button></div><div id="bulk-preview" class="section-gap"><p class="note">Preview your choices before creating accounts.</p></div>`,async form=>{if(!form.dataset.previewId)throw Error('Preview this batch first.');const result=await api('clients-bulk-create',{revision:state.revision,preview_id:form.dataset.previewId});selectedClients.clear();clientsTab='clients';await load();toast(result.ids.length+' clients created and applied.');},'Create clients');
 const form=$('#modal-form');form.elements.count.min=1;form.elements.count.max=500;form.elements.start.min=0;form.elements.quota.min=0;form.elements.quota.step='any';bindClientPlan(form);armBulkPreview(form);
}
function readBulkAction(form){
 const f=new FormData(form),operation=f.get('operation');if(!Object.hasOwn(bulkLabels,operation))throw Error('Choose an action.');
 let value;
 if(operation.startsWith('quota_')){const amount=Number(f.get('amount'));if(!Number.isFinite(amount)||amount<0||operation!=='quota_set'&&amount===0)throw Error('Enter a valid traffic amount.');value=Math.round(amount*1024**3);}
 if(operation==='expiry_set')value=f.get('expires')?new Date(f.get('expires')).toISOString():'';
 if(['expiry_extend','expiry_shorten'].includes(operation)){value=Number(f.get('days'));if(!Number.isInteger(value)||value<1)throw Error('Enter a positive number of days.');}
 if(operation==='groups_set')value=f.getAll('group');
 if(operation==='tags_set')value=routeLines(f.get('tags'));
 if(operation==='inbounds_set')value=f.getAll('inbound');
 return {revision:state.revision,ids:[...selectedClients],operation,...(value!==undefined?{value}:{})};
}
function bulkClientActions(){
 if(!selectedClients.size)throw Error('Select at least one client.');
 const rows=state.clients.filter(row=>selectedClients.has(row.id));
 openModal('Bulk client actions',rows.length+' selected client(s). One change is applied to the whole selection.',`<div class="hint-box">${e(rows.slice(0,5).map(row=>row.name).join(', '))}${rows.length>5?' · +'+(rows.length-5)+' more':''}</div>${selectField('Action','operation',[['','Choose an action'],...Object.entries(bulkLabels)],'')}<div data-bulk-value="quota"><div class="form-grid">${field('Traffic amount (GiB)','amount',1,'number','For Set, 0 means unlimited. Add/reduce leaves unlimited accounts unchanged.','class="full"')}</div><p class="note">Reducing allowance below recorded usage stops that account automatically. An exhausted finite allowance never becomes unlimited.</p></div><div data-bulk-value="expiry_set">${field('New expiry date and time','expires','','datetime-local','Blank removes expiry. Uses your browser’s local time.')}</div><div data-bulk-value="days">${field('Number of days','days',30,'number','Extend/shorten leaves accounts without an expiry unchanged.')}</div><div data-bulk-value="groups_set"><fieldset class="route-scope"><legend>New groups</legend>${clientGroupChecks('group',[])}</fieldset><p class="note">Replaces group membership. An empty selection removes all memberships.</p></div><div data-bulk-value="tags_set">${field('New tags','tags','','text','Replaces all tags. Leave blank to clear them.')}</div><div data-bulk-value="inbounds_set"><fieldset class="route-scope"><legend>New assigned inbounds</legend>${clientInboundChecks([])}</fieldset><p class="note">Replaces inbound assignments for every selected client.</p></div><p id="bulk-action-note" class="note"></p><button type="button" class="btn" data-action="clients-preview-action">${icon('eye')}Preview changes</button><div id="bulk-preview" class="section-gap"><p class="note">Preview your choices before applying.</p></div>`,async form=>{if(!form.dataset.previewId)throw Error('Preview these changes first.');await api('clients-bulk-action',{revision:state.revision,preview_id:form.dataset.previewId});selectedClients.clear();await load();toast('Bulk changes saved and applied.');},'Apply to selected clients');
 const form=$('#modal-form');form.elements.amount.step='any';form.elements.amount.min=0;form.elements.days.min=1;armBulkPreview(form);
 const sync=()=>{const operation=form.elements.operation.value,key=operation.startsWith('quota_')?'quota':['expiry_extend','expiry_shorten'].includes(operation)?'days':operation;for(const node of $$('[data-bulk-value]',form)){node.hidden=node.dataset.bulkValue!==key;for(const input of $$('input,select,textarea',node))input.disabled=node.hidden;}$('#bulk-action-note').textContent=({delete:'Deletion removes these accounts and their live access. This cannot be undone from the client list.',rotate_tokens:'Previous subscription URLs stop working. Already downloaded connection credentials remain valid.',reset_traffic:'Recorded usage resets to zero. Accounts can regain access if their other limits allow it.',disable:'These accounts lose access until enabled again.'})[operation]||'';};form.elements.operation.onchange=sync;sync();
}
async function previewClientBulk(kind){
 const form=$('#modal-form'),read=kind==='create'?bulkReadCreate:readBulkAction,payload=read(form),fingerprint=JSON.stringify(payload);
 const result=await api(kind==='create'?'clients-bulk-preview':'clients-action-preview',payload);
 if(JSON.stringify(read(form))!==fingerprint)throw Error('Choices changed while previewing. Preview again.');
 form.dataset.previewId=result.preview_id;$('#bulk-preview').innerHTML=bulkPreviewMarkup(result);$('[type=submit]',form).disabled=false;
}
async function handleClients(action,target){
 const id=target.dataset.id,group=clientGroups().find(row=>row.id===id);
 if(action==='clients-tab'){clientsTab=id;render();return;}
 if(action==='clients-create-bulk')return createClientsBulk();
 if(action==='clients-preview-create')return previewClientBulk('create');
 if(action==='clients-preview-action')return previewClientBulk('action');
 if(action==='clients-action-bulk')return bulkClientActions();
 if(action==='clients-select-filtered'){for(const row of filteredClients())selectedClients.add(row.id);render();return;}
 if(action==='clients-select-clear'){selectedClients.clear();render();return;}
 if(action==='clients-plan-new')return editClientPlan();
 if(action==='clients-plan-edit')return editClientPlan(state.client_plans.find(p=>p.id===id));
 if(action==='clients-group-new')return editClientGroup();
 if(action==='clients-group-edit')return editClientGroup(group);
 if(action==='clients-group-view'){clientGroupFilter=id;clientsTab='clients';selectedClients.clear();pageNumber=1;search='';filter='all';clientTagFilter='all';render();return;}
 if(action==='clients-group-action'){selectedClients.clear();for(const row of state.clients)if(row.group_ids?.includes(id))selectedClients.add(row.id);return bulkClientActions();}
 if(action==='clients-group-delete')return confirmAction('Delete group','Remove “'+group.name+'”? Its clients are kept and detached from this group.',async()=>{await api('delete',{revision:state.revision,collection:'client_groups',id});if(clientGroupFilter===id)clientGroupFilter='all';await load();toast('Group removed. Clients were kept.');},'Delete group');
}
function changeClientControl(target){
 if(target.classList.contains('client-select')){if(target.checked)selectedClients.add(target.value);else selectedClients.delete(target.value);render();return true;}
 if(target.id==='client-select-page'){const rows=filteredClients().slice((pageNumber-1)*clientLimit,pageNumber*clientLimit);for(const row of rows){if(target.checked)selectedClients.add(row.id);else selectedClients.delete(row.id);}render();return true;}
 if(target.name==='client_sort'||target.name==='client_limit'){
  if(target.name==='client_sort')clientSort=target.value;else clientLimit=Number(target.value);
  pageNumber=1;render();return true;
 }
 if(['client_filter','client_group','client_tag'].includes(target.name)){if(target.name==='client_filter')filter=target.value;if(target.name==='client_group')clientGroupFilter=target.value;if(target.name==='client_tag')clientTagFilter=target.value;selectedClients.clear();pageNumber=1;render();return true;}
 return false;
}

function clientConnectionHTML(client){
 const presence=dashboard?.core?.presence,enabled=status(client)[0]==='Active';
 const count=enabled&&dashboard?.core?.running&&presence?.available?Number(presence.counts?.[client.id]||0):0;
 const known=!dashboard?.core?.running||presence?.available||!enabled;
 const label=count?'Online · '+num(count)+' connection'+(count===1?'':'s'):known?'Offline':'Status unavailable';
 const help=count?'Open authenticated traffic connections reported by sing-box.':known?'No open authenticated traffic connections. An idle VPN may have no open traffic connections.':'Connection monitoring has not returned a current sample.';
 return `<small class="client-connection ${count?'online':''}" title="${e(help)}"><i class="status-dot"></i>${e(label)}</small>`;
}
function refreshClientConnections(){
 for(const node of document.querySelectorAll('[data-client-status]')){const client=state.clients.find(row=>row.id===node.dataset.clientStatus);if(client)node.innerHTML=badge(...status(client))+'<span class="client-presence">'+clientConnectionHTML(client)+'</span>';}
}

function clientPlanFields(item={},template=false){
 const plans=state.client_plans||[];
 const picker=!template&&plans.length?selectField('Apply a plan','plan_id',[['','Custom settings'],...plans.map(p=>[p.id,p.name])],'','class="full"'):'';
 return picker+field('Validity from first traffic (days)','activation_days',item.activation_days||0,'number',
  item.activated_at?'Started '+new Date(item.activated_at).toLocaleString()+'. Changing duration keeps this start.':'0 uses the fixed expiry or no expiry. Downloading a profile does not start service.')+
  field('Reset traffic every (days)','reset_days',item.reset_days||0,'number',
   item.next_reset_at?'Next reset '+new Date(item.next_reset_at).toLocaleString():'0 disables resets. Periods start at first traffic for delayed accounts, otherwise on save.');
}
function bindClientPlan(form){
 const controls=form.elements;
 for(const key of ['activation_days','reset_days']){
  const input=controls.namedItem(key);
  input.min=0;input.max=36500;input.step=1;input.required=true;
 }
 const sync=()=>{
  if(controls.expires)controls.expires.disabled=Number(controls.activation_days.value)>0;
 };
 controls.activation_days.addEventListener('input',sync);
 controls.activation_days.addEventListener('change',sync);
 sync();
 controls.plan_id?.addEventListener('change',()=>{
  const plan=state.client_plans.find(p=>p.id===controls.plan_id.value);
  if(!plan)return;
  controls.quota.value=(plan.quota_bytes||0)/1024**3;
  controls.activation_days.value=plan.activation_days||0;
  controls.reset_days.value=plan.reset_days||0;
  controls.tags.value=(plan.tags||[]).join(', ');
  controls.expires.value='';
  for(const [name,ids] of [['inbound',plan.inbound_ids],['group',plan.group_ids]]){
   for(const check of form.querySelectorAll('input[name="'+name+'"]'))check.checked=(ids||[]).includes(check.value);
  }
  sync();
 });
}
function readClientPeriods(form){
 const result={};
 for(const key of ['activation_days','reset_days']){
  const value=Number(form.elements.namedItem(key).value);
  if(!Number.isInteger(value)||value<0||value>36500)throw Error('Use whole days between 0 and 36500.');
  result[key]=value;
 }
 return result;
}
function renderClientPlans(){
 const plans=state.client_plans||[];
 return `<section class="card"><div class="card-header"><div><h2>Client plans</h2><p>Reuse a plan when creating one client or a batch. Editing a template leaves existing accounts unchanged.</p></div>${btn('New plan','clients-plan-new','plus','primary')}</div>
 <div class="route-destinations">${plans.map(p=>`<article class="route-destination"><span class="route-empty-icon">${icon('clients')}</span><div><h3>${e(p.name)}</h3><p>${p.quota_bytes?size(p.quota_bytes):'Unlimited traffic'} · ${p.activation_days?p.activation_days+' days from first traffic':'No expiry'} · ${p.reset_days?'Resets every '+p.reset_days+' days':'No reset'}</p><small>${e((p.inbound_ids||[]).map(id=>state.inbounds.find(i=>i.id===id)?.tag).join(', ')||'Select inbounds when applying')}</small></div><div class="row-actions">${rowBtn('Edit plan','clients-plan-edit','edit',p.id)}${rowBtn('Delete plan','delete','trash',p.id,'client_plans')}</div></article>`).join('')||'<div class="route-empty">Create your first plan to reuse account settings.</div>'}</div></section>`;
}
function editClientPlan(item={}){
 openModal(item.id?'Edit plan':'New plan','Plans copy defaults into the client editor. You can change them before saving.',
  `<div class="form-grid">${field('Plan name','name',item.name||'')}${field('Traffic allowance (GiB)','quota',(item.quota_bytes||0)/1024**3,'number','0 means unlimited')}${clientPlanFields(item,true)}${field('Tags','tags',(item.tags||[]).join(', '),'text','Separate tags with commas.','class="full"')}<fieldset class="route-scope full"><legend>Inbounds</legend>${clientInboundChecks(item.inbound_ids||[])}</fieldset><fieldset class="route-scope full"><legend>Groups</legend>${clientGroupChecks('group',item.group_ids||[])}</fieldset></div>`,
  async form=>{
   const f=new FormData(form);
   await saveRecord('client_plans',{id:item.id,name:f.get('name').trim(),quota_bytes:Math.round(Number(f.get('quota'))*1024**3),
    ...readClientPeriods(form),tags:routeLines(f.get('tags')),inbound_ids:f.getAll('inbound'),group_ids:f.getAll('group')});
  });
 const form=$('#modal-form');
 form.elements.name.required=true;form.elements.name.maxLength=64;form.elements.quota.min=0;form.elements.quota.step='any';
 bindClientPlan(form);
}
