'use strict';

let opsTab='backups',opsOffset=0,opsModel=null;
const opsTabs={backups:'Scheduled backups',health:'Destination health',history:'Change history'};
const opsTime=t=>t?date(t)+' · '+time(t):'—';
const opsStatus={up:'Healthy',down:'Down',retry:'Retrying',inactive:'Inactive'};
function renderOperations(){
 return heading(btn('Refresh','ops-refresh','refresh'))+
  `<nav class="tabs" aria-label="Operations">${Object.entries(opsTabs).map(([id,name])=>`<button class="tab ${id===opsTab?'active':''}" data-action="ops-tab" data-id="${id}">${name}</button>`).join('')}</nav><div id="ops-panel" aria-live="polite">Loading…</div>`;
}

async function loadOperations(){
 const root=$('#ops-panel'),session=csrf,tab=opsTab;
 if(!root)return;
 try{
  const [model,log]=await Promise.all([api('operations'),tab==='history'?api('changes?offset='+opsOffset):null]);
  if(root!==$('#ops-panel')||session!==csrf||tab!==opsTab)return;
  opsModel=model;
  root.innerHTML=tab==='backups'?backupPanel(model):tab==='health'?healthPanel(model):historyPanel(model,log);
  enhanceLists('operations');
 }catch(error){root.textContent=error.message;}
}
function operationsHeader(title,description){
 return `<div class="card-header"><div><h2>${title}</h2><p>${description}</p></div>${btn('Configure','ops-settings','edit','sm')}</div>`;
}
function backupPanel({settings:s,files,last}){
 const when=s.schedule==='off'?'Off':(s.schedule==='daily'?'Daily':['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'][s.weekday])+' · '+String(s.hour).padStart(2,'0')+':00 '+panelTimeZone();
 const status=!last?'No runs yet':!last.local?'Backup failed':last.requested&&!last.remote?'Remote copy failed':last.remote?'Local and remote copies saved':'Local copy saved';
 return `<section class="card">${operationsHeader('Scheduled backups','Portable JSON snapshots include private keys and account credentials.')}
 <div class="card-body"><div class="detail-stats"><div><small>Schedule</small><b>${e(when)}</b></div><div><small>Local copies retained</small><b>${s.keep}</b></div><div><small>Last backup</small><b>${status}</b><small>${opsTime(last?.at)}</small></div></div>
 <p class="note">Scheduled copies are stored separately from manual backups. Remote retention is managed on the destination.</p>
 <div class="inline-buttons">${btn('Run backup now','ops-run','download','primary')}${btn('Restore from file','transfer-restore','refresh')}</div></div>
 ${files.length?`<div class="table-wrap"><table><thead><tr><th>Created</th><th>File</th><th>Size</th><th>Actions</th></tr></thead><tbody>${files.map(file=>`<tr><td>${opsTime(file.at)}</td><td class="mono">${e(file.name)}</td><td>${size(file.size)}</td><td class="row-actions">${rowBtn('Download backup','ops-download','download',file.name)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="card-body">No scheduled copies yet.</p>'}</section>`;
}
function healthPanel({settings:s,health}){
 const rows=health.rows||{};
 return `<section class="card">${operationsHeader('Destination health','Checks use ipinfo.io through enabled destinations. Each request reveals the exit IP to that provider.')}
 <div class="card-body"><div class="inline-buttons">${badge(s.monitor?'Monitoring':'Off',s.monitor?'green':'')}<span>${s.interval} min · ${s.threshold} consecutive failures</span>${btn('Test all','route-test-all','clock','sm')}</div>
 <p class="note">Results show the last 24 checks. A response from the IP provider confirms connectivity even if the provider limits lookups. Enable alerts in Notifications.</p></div>
 <div class="table-wrap"><table><thead><tr><th>Destination</th><th>Status</th><th>Response time</th><th>Exit IP</th><th>Last check</th><th>Actions</th></tr></thead><tbody>
 ${s.targets.map(tag=>{
  const r=rows[tag]||{},samples=r.samples||[],ok=samples.filter(x=>x!==null).length;
  return `<tr><td class="mono">${e(tag)}</td><td>${badge(opsStatus[r.status]||'Pending',r.status==='up'?'green':r.status==='down'?'red':'orange')}<small>${e(r.error||'')}</small></td><td>${r.latency_ms==null?'—':r.latency_ms+' ms'}<small class="ops-samples" dir="ltr">${samples.map(value=>`<i class="${value===null?'miss':''}" title="${value===null?'Failed':value+' ms'}"></i>`).join('')}${samples.length?' '+ok+'/'+samples.length:''}</small></td><td dir="ltr">${e([r.ip,r.country,r.asn].filter(Boolean).join(' ')||'—')}</td><td>${opsTime(r.checked_at)}</td><td><div class="row-actions">${testDestinationButton(tag)}</div></td></tr>`;
 }).join('')}</tbody></table></div>${s.targets.length?'':'<p class="card-body">Select destinations to start monitoring.</p>'}</section>`;
}
function historyPanel({settings:s},log){
 return `<section class="card">${operationsHeader('Change history','Only applied changes appear here. Private values are hidden. Positions refer to the list at the time of the change.')}
 <div class="card-body"><p class="note">${s.days} days · 500 revisions maximum</p>
 ${log.changes.map(change=>`<details class="ops-change"><summary>${opsTime(change.at)} · #${change.revision} · ${e([...new Set(change.items.map(i=>CoreSchema.title(i.section)))].join(', '))}</summary>
 ${change.items.map(item=>`<div><b>${e(CoreSchema.title(item.section))} ${item.position?'#'+item.position:''}</b> · ${e(item.action)} ${item.count||''}
 ${(item.fields||[]).map(f=>`<p>${e(CoreSchema.title(f.field))} · ${Object.hasOwn(f,'before')?`<bdi>${f.before} → ${f.after}</bdi>`:'<span>Value hidden</span>'}</p>`).join('')}</div>`).join('')}</details>`).join('')||'<p>No recorded changes.</p>'}
 <div class="inline-buttons section-gap">${btn('Previous','ops-prev','arrow','sm',opsOffset?'':'disabled')}${btn('Next','ops-next','arrow','sm',log.more?'':'disabled')}</div></div></section>`;
}
function opsSettings(){
 const {settings:s,remote_type:remote}=opsModel;
 const input=(label,key,min,max)=>field(label,key,s[key],'number',min+'–'+max);
 const check=(key,label,disabled=false)=>`<label class="check-field full"><input type="checkbox" name="${key}" ${checked(s[key])} ${disabled?'disabled':''}>${label}</label>`;
 let content;
 if(opsTab==='backups'){
  content=selectField('Schedule','schedule',[['off','Off'],['daily','Daily'],['weekly','Weekly']],s.schedule)+
   selectField('Weekday','weekday',['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((day,i)=>[String(i),day]),String(s.weekday))+
   input('Hour · '+e(panelTimeZone()),'hour',0,23)+input('Local copies retained','keep',1,90)+
   check('remote','Encrypted remote copy'+(remote?' · '+e(remote.toUpperCase()):''),!remote&&!s.remote)+
   '<p class="note full">Remote copies require an encrypted S3 or SFTP destination configured by the server operator. Run now uses these settings too.</p>';
 }else if(opsTab==='health'){
  content=check('monitor','Enable periodic checks')+input('Interval (minutes)','interval',5,1440)+input('Failures before alert','threshold',1,10)+input('Timeout (seconds)','timeout',2,15)+
   '<fieldset class="full route-scope"><legend>Destinations · 24 maximum</legend>'+routeChecks('target',routeDestinations().map(tag=>[tag,routeDestinationName(tag)]),s.targets)+'</fieldset><p class="note full">Each check sends an HTTPS request to ipinfo.io. The provider sees the exit IP. This does not change traffic rules.</p>';
 }else content=input('Retention (days)','days',0,365)+'<p class="note full">Reducing retention permanently removes older entries. Zero clears and disables change history.</p>';
 notificationVerification(opsTabs[opsTab],'Confirm these settings with your administrator password.',async form=>{
  const values=new FormData(form),settings={...s};
  for(const key of ['hour','weekday','keep','days','threshold','interval','timeout']){
   if(!values.has(key))continue;
   if(values.get(key)==='')throw Error('Complete all numeric fields.');
   settings[key]=Number(values.get(key));
  }
  if(values.has('schedule')){settings.schedule=values.get('schedule');settings.remote=values.has('remote');}
  if(values.has('interval')){settings.monitor=values.has('monitor');settings.targets=values.getAll('target');}
  await api('operations',{settings,current:values.get('current'),code:values.get('code')||''});
  await loadOperations();toast('Settings saved.');
 },'Save settings','<div class="form-grid">'+content+'</div>');
 const form=$('#modal-form');
 if(form.elements.schedule){
  const sync=()=>form.elements.weekday.closest('label').hidden=form.elements.schedule.value!=='weekly';
  form.elements.schedule.onchange=sync;sync();
 }
}
async function handleOperations(action,target){
 if(action==='ops-tab'){opsTab=target.dataset.id;opsOffset=0;return render();}
 if(action==='ops-settings')return opsSettings();
 if(['ops-run','ops-download'].includes(action)){
  const run=action==='ops-run';
  return notificationVerification(run?'Run backup now':'Download backup','These files contain private credentials. Keep them secure.',async form=>{
   const result=await api(run?'backup/run':'backup/download',{...Object.fromEntries(new FormData(form)),filename:target.dataset.id},{timeoutMs:150000});
   if(!run)download(result.filename,result.backup);
   await loadOperations();
   if(run&&(!result.local||result.requested&&!result.remote))throw Error(result.local?'Remote copy failed. Local backup retained.':'Backup failed');
   toast(run?'Backup completed.':'Download requested.');
  },run?'Run backup now':'Download backup');
 }
 if(action==='ops-prev')opsOffset=Math.max(0,opsOffset-20);
 if(action==='ops-next')opsOffset+=20;
 return loadOperations();
}

function enhanceLists(surface){
 if(!['destinations','inbounds','tls','core','dns','operations'].includes(surface))return;
 const list=surface==='destinations'?$('#content .route-destinations'):null;
 if(list){
  const wrap=document.createElement('div');
  wrap.className='table-wrap';
  wrap.innerHTML='<table><thead><tr><th>Destination</th><th>Protocol</th><th>Status</th><th>Actions</th></tr></thead><tbody></tbody></table>';
  const body=wrap.querySelector('tbody');
  for(const card of list.children){
   const row=body.insertRow(),heading=card.querySelector('h3');
   const name=row.insertCell();name.textContent=heading.textContent;name.translate=false;
   row.insertCell().textContent=card.querySelector('p').textContent;
   row.insertCell().innerHTML=badge(card.querySelector('small')?.textContent.endsWith(' · Disabled')?'Disabled':'Enabled');
   row.insertCell().append(card.querySelector('.row-actions').cloneNode(true));
   row.dataset.search=card.textContent.toLowerCase();
  }
  list.before(wrap);
  const toggle=document.createElement('button');
  toggle.className='btn sm';toggle.type='button';
  const display=table=>{
   list.hidden=table;wrap.hidden=!table;toggle.textContent=table?'Card view':'Table view';
   if(wrap.previousElementSibling?.classList.contains('list-tools'))wrap.previousElementSibling.hidden=!table;
  };
  toggle.onclick=()=>{display(wrap.hidden);try{localStorage.setItem('nara:destination-table',String(!wrap.hidden));}catch{}};
  list.parentNode.querySelector('.inline-buttons').prepend(toggle);
  let table=false;try{table=localStorage.getItem('nara:destination-table')==='true';}catch{}
  display(table);
 }
 for(const wrap of $$('#content .table-wrap')){
  const table=$('table',wrap);
  if(!table?.tHead||!table.tBodies[0]?.rows.length||table.dataset.filters)continue;
  table.dataset.filters='true';
  const rows=[...table.tBodies[0].rows],headers=[...table.tHead.rows[0].cells];
  const bar=document.createElement('div');bar.className='list-tools';bar.hidden=wrap.hidden;
  bar.innerHTML='<input type="search" placeholder="Search table…" aria-label="Search table"><select aria-label="Filter rows"><option value="">All rows</option></select><output></output>';
  wrap.before(bar);
  const input=$('input',bar),select=$('select',bar);
  const column=headers.findIndex(h=>h.textContent==='Status'||h.textContent==='Type / action');
  const keys=new Map(rows.map(row=>[row,row.cells[column]?.firstElementChild?.textContent||row.cells[column]?.textContent||'']));
  const key=row=>keys.get(row);
  if(column<0)select.hidden=true;
  else for(const value of new Set(rows.map(key)))select.add(new Option(value,value));
  const update=()=>{
   let visible=0;
   for(const row of rows){
    row.hidden=!!((select.value&&select.value!==key(row))||!((row.dataset.search||'')+' '+row.textContent.toLowerCase()).includes(input.value.trim().toLowerCase()));
    if(!row.hidden)visible++;
   }
   $('output',bar).textContent=visible+' / '+rows.length;
  };
  input.oninput=select.onchange=update;update();
  headers.forEach((th,i)=>{
   if(th.textContent==='Actions'||!th.textContent.trim())return;
   const sort=document.createElement('button');sort.type='button';sort.className='sort-column';
   sort.textContent=th.textContent;th.replaceChildren(sort);
   sort.onclick=()=>{
    const asc=th.getAttribute('aria-sort')!=='ascending';
    headers.forEach(h=>h.removeAttribute('aria-sort'));
    th.setAttribute('aria-sort',asc?'ascending':'descending');
    const text=row=>row.cells[i].textContent.trim();
    rows.sort((a,b)=>(asc?1:-1)*text(a).localeCompare(text(b),undefined,{numeric:true}));
    table.tBodies[0].append(...rows);
   };
  });
 }
}
