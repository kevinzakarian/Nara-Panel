'use strict';
const networkTests=[
 ['ip','Public IP & GeoIP','Exit IP, country, ASN and latency via ipinfo.io.',false,true],
 ['dns','DNS lookup','Resolve an A record via Cloudflare DNS over HTTPS.',false,true],
 ['http','HTTPS test','Direct HEAD request, or gstatic.com through a destination.',true,true],
 ['speed','Speed test','Cloudflare sample including TLS setup. Downloads 1 MB and uploads 250 KB.',false,true],
 ['ping','Ping','Three IPv4 echo requests.',true,false],
 ['tcp','TCP test','Check one public IPv4 host and port.',true,false],
 ['trace','Traceroute','Up to 16 hops from this server.',true,false],
 ['mtu','Path MTU','Estimate IPv4 packet size with fragmentation disabled.',true,false],
 ['leak','DNS leak check','Identify the server resolver seen by Google. Compare with the intended provider.',true,false]
];
function renderTools(){
 return heading()+'<section class="network-grid">'+networkTests.map(([id,title,note,system,proxy])=>
  '<article class="card"><div class="card-body">'+badge(system&&proxy?'Server or destination':system?'Server only':'Via destination')+'<h2>'+title+'</h2><p>'+note+'</p>'+
  btn('Run test','net-test','tools','sm','data-id="'+id+'"')+'</div></article>').join('')+'</section>';
}
function networkDialog(id,host='example.com'){
 const [,name,note,system,proxy]=networkTests.find(t=>t[0]===id);
 const choices=proxy?routeDestinations().map(tag=>['tag:'+tag,routeDestinationName(tag)]):[];
 if(system)choices.unshift(['system','Server network']);
 openModal(name,note,'<div class="form-grid">'+selectField('Test path','path',choices,choices[0][0])+
  (['ip','leak','speed'].includes(id)?'':field('Public hostname or IPv4','host',host))+
  (id==='leak'?field('Expected resolver IP (optional)','expected'):'')+
  (id==='tcp'?field('Port','port',443,'number'):'')+'</div><p class="note">Test providers can see the exit IP and requested name.</p><pre class="network-output" dir="ltr" aria-live="polite"></pre>',async form=>{
   const path=form.elements.path.value,out=$('.network-output',form);
   out.textContent='Testing…';
   try{
    const result=await api('network-test',{tool:id,system:path==='system',tag:path.slice(4),revision:state.revision,host:form.elements.host?.value.trim(),expected:form.elements.expected?.value.trim(),port:Number(form.elements.port?.value)});
    out.textContent=result.output||Object.entries(result).map(([k,v])=>k.replaceAll('_',' ')+'    '+(Array.isArray(v)?v.join(', '):v)).join('\n');
   }catch(err){out.textContent='';throw err}
   return false;
  },'Run test');
 const form=$('#modal-form');
 if(id==='http')form.elements.path.onchange=()=>form.elements.host.closest('label').hidden=form.elements.path.value!=='system';
}
let tunnelTests=new Map();
function clearNetworkViews(){tunnelTests.clear();fleetView=null;}
function sampleBars(samples){
 const max=Math.max(1,...samples);
 return '<svg class="network-samples" viewBox="0 0 240 36" aria-label="Recent samples">'+samples.map((v,i)=>{
  const h=v===null?34:Math.max(4,Math.round(Number(v)/max*34));
  return '<rect x="'+i*10+'" y="'+(36-h)+'" width="7" height="'+h+'" class="'+(v===null?'miss':'')+'"><title>'+e(v===null?'Failed':v+' ms')+'</title></rect>';
 }).join('')+'</svg>';
}
function networkStats(rows){
 return '<div class="detail-stats">'+rows.map(([k,v])=>'<div><small>'+e(k)+'</small><b translate="no">'+e(v??'—')+'</b></div>').join('')+'</div>';
}
function tunnelRows(){return state.endpoints.filter(r=>r.config?.type==='wireguard')}
function tunnelDependencies(tag){
 const tags=new Set([tag]);
 for(let last=-1;last!==tags.size;){
  last=tags.size;
  for(const row of state.outbounds){
   const c=row.config;
   if(c?.outbounds?.some(t=>tags.has(t))||tags.has(c?.detour))tags.add(c.tag);
  }
 }
 const result=[];
 if(tags.has(state.core_options?.route?.final))result.push('Default route');
 function scan(rule,index){
  if(tags.has(rule.outbound))result.push('#'+index+' · '+([rule.inbound||'All inbounds'].flat().join(', ')));
  for(const nested of rule.rules||[])scan(nested,index);
 }
 (state.route_rules||[]).forEach((row,i)=>scan(row.config||{},i+1));
 for(const row of state.dns_servers)if(tags.has(row.config?.detour))result.push('DNS · '+routeTag(row));
 return [...tags].slice(1).concat(result).join(' / ')||'—';
}
function renderTunnels(){
 return heading(btn('Refresh','net-refresh','refresh')+btn('Test all','net-all','tools')+btn('Import profiles','net-import','download')+btn('Create WARP','route-warp-new','plus','primary'))+
  '<p class="note">Counters show traffic routed directly to each tag since core start. A probe checks connectivity, not the peer handshake. Enable history in Operations.</p><div id="tunnel-list" class="network-grid wide">Loading…</div>';
}
async function loadTunnels(){
 const root=$('#tunnel-list'),session=csrf;
 try{
  const info=await api('tunnels');
  if(session!==csrf||root!==$('#tunnel-list'))return;
  root.dataset.loaded=Date.now();
  root.innerHTML=tunnelRows().map(r=>{
   const c=r.config,tag=c.tag,used=info.rows[tag]||{},last=info.health[tag]||{},manual=tunnelTests.get(r.id);
   const test=manual&&manual.checked_at>=Number(last.checked_at||0)?manual:last;
   const off=r.enabled===false||!info.running;
   const status=off?(r.enabled===false?'Disabled':'Core stopped'):opsStatus[test.status]||'Pending';
   return '<article class="card"><div class="card-header"><div><small>'+(r.provider==='cloudflare-warp'?'Cloudflare WARP':'WireGuard')+'</small><h2 translate="no">'+e(tag)+'</h2></div>'+badge(status,!off&&test.status==='up'?'green':!off&&test.status==='down'?'red':'')+'</div><div class="card-body">'+
    networkStats([['Exit IP',test.ip],['Country',test.country],['Latency',test.latency_ms==null?'—':test.latency_ms+' ms'],['Upload',used.upload==null?'—':size(used.upload)],['Download',used.download==null?'—':size(used.download)],['MTU',c.mtu||'Auto']])+
    sampleBars(last.samples||[])+ '<p>'+e(test.error||'')+'</p><small>Last check</small><p>'+e(opsTime(test.checked_at))+'</p><small>Peers</small><p class="mono">'+e((c.peers||[]).map(p=>p.address||'Passive').join(', '))+'</p><small>Routing dependencies</small><p>'+e(tunnelDependencies(tag))+'</p><div class="inline-buttons">'+
    (c.peers?.[0]?.address&&!c.peers[0].address.includes(':')?btn('Path MTU','net-mtu','tools','sm','data-id="'+e(r.id)+'"'):'')+
    (off?'':btn('Test','net-probe','tools','sm','data-id="'+e(r.id)+'"'))+btn('Edit','core-edit','edit','sm','data-collection="endpoints" data-id="'+e(r.id)+'"')+btn('Export .conf','net-export','download','sm','data-id="'+e(r.id)+'"')+'</div></div></article>';
  }).join('')||'<p class="note">No WireGuard endpoints yet.</p>';
 }catch(err){root.textContent=err.message}
}
function importTunnels(){
 const revision=state.revision;
 openModal('Import WireGuard profiles','Review up to 20 .conf files before applying together.',
  '<label>WireGuard .conf<input type="file" name="profiles" accept=".conf" required multiple></label>',async form=>{
   const files=[...form.elements.profiles.files],tags=new Set([...routeDestinations(),...state.inbounds.map(routeTag),...state.endpoints.map(routeTag)]),changes=[],keys=new Set(),rows=[];
   if(!files.length||files.length>20)throw Error('Choose 1–20 files.');
   for(const file of files){
    if(file.size>endpointProfileLimit||!file.name.toLowerCase().endsWith('.conf'))throw Error('Choose .conf files up to 128 KiB each.');
    const {config,skipped}=parseWireGuardProfile(await file.text());
    if(keys.has(config.private_key))throw Error('Duplicate WireGuard private key.');
    keys.add(config.private_key);
    config.tag=endpointImportTag(file.name,tags,'wireguard');tags.add(config.tag);
    changes.push({action:'save',data:{collection:'endpoints',record:{mode:'native',config,enabled:true,label:config.tag}}});
    rows.push('<li>'+e(config.tag)+' · '+e(config.address.join(', '))+' · '+config.peers.length+' peers '+(skipped.length?' · Skipped '+e(skipped.join(', ')):'')+'</li>');
   }
   if(!form.isConnected)return false;
   const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
   const body={revision,changes,nonce,wireguard_import:true};
   await api('batch',{...body,preview:true});
   if(!form.isConnected)return false;
   openModal('Review profiles','Profiles will be enabled together. Use single-file import to edit individual fields.','<ol>'+rows.join('')+'</ol>',async()=>{
    await api('batch',{...body,preview:false});await load();
   },'Apply all');
   return false;
  },'Review profiles');
}
async function handleNetwork(action,target){
 const id=target.dataset.id;
 if(action==='net-mtu')return networkDialog('mtu',tunnelRows().find(r=>r.id===id).config.peers[0].address);
 if(action==='net-test')return networkDialog(id);
 if(action==='net-refresh')return loadTunnels();
 if(action==='net-import'){if(batchDraft)throw Error('Apply or discard the draft first.');return importTunnels()}
 if(action==='net-export')return notificationVerification('Export WireGuard','Includes private keys. WARP reserved bytes and Sing-box options cannot be represented in standard .conf files.',async form=>{
  const result=await api('wireguard/export',{...Object.fromEntries(new FormData(form)),id,revision:state.revision});
  download('wireguard-'+id+'.conf',result.content,'text/plain');
 },'Export .conf');
 const session=csrf,revision=state.revision;
 for(const row of tunnelRows().filter(r=>r.enabled!==false&&(action==='net-all'||r.id===id))){
  if(csrf!==session||!$('#tunnel-list')||revision!==state.revision)break;
  const result=await api('network-test',{tool:'ip',tag:routeTag(row),revision,timeout:8});
  if(csrf!==session)break;
  tunnelTests.set(row.id,{...result,status:result.latency_ms==null?'down':'up'});
  await loadTunnels();
 }
}
