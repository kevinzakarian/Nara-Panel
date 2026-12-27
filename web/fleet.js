'use strict';
let fleetView=null;
function renderFleet(){
 return heading(btn('Refresh status','fleet-refresh','refresh')+btn('Add server','fleet-add','plus','primary'))+
  '<div id="fleet-view" aria-live="polite">Loading…</div>';
}
const fleetAction=(label,action,id,symbol='edit')=>btn(label,'fleet-'+action,symbol,'sm','data-id="'+e(id)+'"');
function fleetMarkup({nodes,links,rollout:job}){
 const online=nodes.filter(n=>n.status.online),running=online.filter(n=>n.status.running);
 const names=ids=>ids.map(k=>nodes.find(n=>n.id===k)?.name||k).join(', ');
 const active=['waiting','queued'].includes(job.phase);
 return networkStats([['Running',running.length+' / '+nodes.length],['Clients',online.reduce((s,n)=>s+n.status.clients,0)],['Traffic',size(online.reduce((s,n)=>s+n.status.usage,0))]])+
 '<div class="batch-bar">'+(nodes.length>1?btn('Move client','fleet-move','clients')+btn('Multi-server subscription','fleet-link','plus'):'')+(nodes.length&&!active?btn('Rolling update','fleet-update','refresh'):'')+'</div>'+
 (job.phase?'<div class="card"><div class="card-body"><h2>Rolling update</h2>'+badge(job.phase)+' · '+e(job.version)+'<p>Completed · '+e(names(job.completed))+'</p><p>Remaining · '+e(names(job.remaining))+'</p>'+(active?btn('Cancel remaining','fleet-cancel','close'):'')+'</div></div>':'')+
 '<p class="note">Checked every five minutes. Totals include reachable servers. Missing samples indicate an unreachable server or stopped core.</p>'+
 '<section class="network-grid wide">'+nodes.map(({name,url,id,status:s})=>
  '<article class="card"><header class="card-header"><div><h2 translate="no">'+e(name)+'</h2><small class="mono">'+e(url)+'</small></div>'+badge(s.running?'Running':s.online?'Core stopped':'Unreachable',s.running?'green':'orange')+'</header><div class="card-body">'+
  networkStats([['Panel',s.panel],['CPU',s.cpu==null?'—':Number(s.cpu).toFixed(1)+'%'],['Clients',s.clients],['Traffic',s.usage==null?'—':size(s.usage)],['Poll time',s.latency==null?'—':s.latency+' ms'],['Last seen',opsTime(s.last_seen||s.online&&s.at)]])+
  '<p class="mono">'+e(s.core||'')+'</p>'+sampleBars(s.history||[])+'<div class="batch-bar">'+fleetAction('Replace key','rotate',id,'lock')+fleetAction('Remove','remove',id,'trash')+'</div></div></article>').join('')+
  (nodes.length?'':'<p>Register a server with its HTTPS panel URL and a scoped API key.</p>')+'</section>'+
 (links.length?'<section class="card section-gap"><div class="card-body"><h2>Multi-server subscriptions</h2>'+links.map(l=>'<div class="batch-bar"><b>'+e(l.id.slice(0,8))+'</b>'+badge(l.mode)+'<span>'+e(names(l.members.map(m=>m.node)))+'</span>'+fleetAction('Revoke','revoke',l.id,'trash')+'</div>').join('')+'</div></section>':'');
}
async function loadFleet(refresh=false){
 const root=$('#fleet-view'),session=csrf;
 if(!root)return;
 try{
  const value=await api('fleet',refresh?{action:'refresh'}:undefined,{timeoutMs:120000});
  if(root!==$('#fleet-view')||session!==csrf)return;
  fleetView={...value,loadedAt:Date.now()};root.innerHTML=fleetMarkup(value);
 }catch(err){root.textContent=err.message}
}
function fleetVerify(action,title,detail,content,read){
 notificationVerification(title,detail,async form=>{
  const body=read(form),session=csrf;
  const result=await api('fleet',{...body,action,current:form.elements.current.value,code:form.elements.code?.value||''},{timeoutMs:160000});
  if(session!==csrf)return;
  await loadFleet();
  if(result.url&&session===csrf){
   openModal('Private subscription','Copy this link now. It will not be shown again.', '<label>Subscription URL<input readonly dir="ltr" value="'+e(result.url)+'"></label>');
   return false;
  }
  toast(action==='move'?'Client moved. Issue the new subscription on the destination server.':'Done');
 },'Confirm',content);
}
function fleetPick(action){
 const moving=action==='move',nodes=fleetView.nodes;
 if(moving){
  const choices=nodes.map(n=>[n.id,n.name]);
  openModal('Move client','The destination must have an enabled managed inbound.',
   selectField('Source','source',choices,choices[0][0])+selectField('Destination','destination',choices,choices[1][0]),async form=>{
    const {source,destination}=Object.fromEntries(new FormData(form));
    if(source===destination)throw Error('Choose two different servers.');
    const [src,dst]=await Promise.all([fleetCatalog(source),fleetCatalog(destination)]);
    if(!form.isConnected)return false;
    const clients=src.clients.filter(c=>c.enabled).map(c=>[c.id,c.name]),ins=dst.inbounds.map(i=>[i.id,i.tag]);
    if(!clients.length||!ins.length)throw Error('No eligible clients or inbounds.');
    fleetVerify('move','Move client','The source account will be disabled. The destination receives the remaining quota, a new identity and a new link. Recurring plans are excluded.',
     '<p>'+e(nodes.find(n=>n.id===source).name)+' → '+e(nodes.find(n=>n.id===destination).name)+'</p>'+selectField('Client','client',clients,clients[0][0])+selectField('Inbound','inbound',ins,ins[0][0]),
     f=>({source,destination,client:f.elements.client.value,inbound:f.elements.inbound.value}));
    return false;
   },'Continue');
 }else{
  openModal('Multi-server subscription','Choose 2–8 servers. Each key needs read and secrets:read.',
   fleetChecks(nodes),async form=>{
    const keys=new FormData(form).getAll('node');
    if(keys.length<2||keys.length>8)throw Error('Choose 2–8 servers.');
    const inputs=[];
    for(const key of keys){
     const cat=await fleetCatalog(key);
     if(!form.isConnected)return false;
     const choices=cat.clients.filter(c=>c.enabled).map(c=>[c.id,c.name]);
     if(!choices.length)throw Error('No enabled clients on '+nodes.find(n=>n.id===key).name);
     inputs.push(selectField(e(nodes.find(n=>n.id===key).name),'client_'+key,choices,choices[0][0]));
    }
    fleetVerify('link','Multi-server subscription','Select accounts belonging to the same person. Each server retains its own quota. The first managed profile from each node is included.',
     inputs.join('')+selectField('Selection policy','mode',[['manual','Manual selection'],['load','Lowest CPU, then client count'],['balanced','Random default per download'],['latency','Lowest latency (URLTest)']],'manual'),
     f=>({mode:f.elements.mode.value,members:keys.map(node=>({node,client:f.elements['client_'+node].value}))}));
    return false;
   },'Continue');
 }
}
function fleetChecks(nodes){
 return nodes.map(n=>'<label class="check-field"><input type="checkbox" name="node" value="'+e(n.id)+'">'+e(n.name)+'</label>').join('');
}
async function fleetCatalog(id){
 const clients=[];
 for(let offset=0;offset<1000000;offset+=100){
  const result=await api('fleet',{action:'catalog',id,offset});
  clients.push(...result.clients);
  if(!result.more)return {clients,inbounds:result.inbounds};
 }
 throw Error('Too many clients.');
}
function handleFleet(event,target){
 const action=event.slice(6),id=target.dataset.id;
 if(action==='refresh')return loadFleet(true);
 if(action==='add'||action==='rotate')return fleetVerify(action,action==='add'?'Add server':'Replace key',
  'Use the full public HTTPS panel address. Grant read for monitoring, clients:write for transfers, secrets:read for profiles and panel:manage for updates. Keys are stored in the private panel database.',
  (action==='add'?field('Server name','node_name')+field('Panel URL','url','','url','https://server.example.com/Panel/'):'')+field('API key','node_key','','password'),
  f=>({id,name:f.elements.node_name?.value.trim(),url:f.elements.url?.value.trim(),key:f.elements.node_key.value.trim()}));
 if(!fleetView)throw Error('Refresh status first.');
 if(action==='move'||action==='link')return fleetPick(action);
 if(action==='update')return fleetVerify('update','Rolling update','Back up each server first. Wait for the selected version and running core before updating the next server. A failure halts the queue.',
  field('Published panel version','version','')+fleetChecks(fleetView.nodes),f=>({version:f.elements.version.value.trim(),nodes:new FormData(f).getAll('node')}));
 const detail={revoke:'Existing downloaded credentials remain valid on each server.',remove:'This only removes the registration. Revoke the API key on the remote panel.',cancel:'An update already sent to a server cannot be cancelled here.'};
 return fleetVerify(action,{remove:'Remove server',revoke:'Revoke subscription',cancel:'Cancel remaining'}[action],detail[action],'<p>'+e(fleetView.nodes.find(n=>n.id===id)?.name||id||'')+'</p>',()=>({id}));
}
