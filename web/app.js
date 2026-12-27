'use strict';
const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
 fleet:'M3 3h18v7H3zM3 14h18v7H3zM6 6h2M6 17h2',
 tools:'M2 12h4l3-8 5 16 3-8h5',
 tunnels:'M12 2l9 4v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6',
 operations:'M2 12h5l4-9 4 18 3-9h4',
 email:'M3 5h18v14H3z M3 5l9 7 9-7',account:'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M4 21v-2a8 8 0 0 1 16 0v2',notifications:'M18 8a6 6 0 0 0-12 0c0 8-3 8-3 8h18s-3 0-3-8 M10 20h4',api:'m8 5-6 7 6 7 M16 5l6 7-6 7 M14 3l-4 18',about:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 11v6 M12 7h.01',
 dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 inbounds:'M4 7h16v5H4z M4 15h16v5H4z M7 9.5h.01 M7 17.5h.01 M12 4V2 M9 4h6',
 tls:'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z M9 12l2 2 4-4',
 dns:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M3 12h18 M12 3c5 5 5 13 0 18 M12 3c-5 5-5 13 0 18',
 clients:'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M20 21v-3a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8',
 destinations:'M3 12h17 M14 6l6 6-6 6 M3 6h5 M3 18h5',server:'M4 4h16v7H4z M4 13h16v7H4z M7 7.5h.01 M7 16.5h.01',
 routing:'M4 4h6v6H4z M14 14h6v6h-6z M7 10v7h7 M17 14V7h-7',core:'M8 3h8v5h5v8h-5v5H8v-5H3V8h5z',
 settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3l-1 3-3 1-2 3 2 2-1 3 3 3 3-1 2 2 3-2 1-3 3-1 1-3-2-2 1-3-3-2z',
 refresh:'M20 7v5h-5 M4 17v-5h5 M5 7a8 8 0 0 1 13-2l2 2 M4 17l2 2a8 8 0 0 0 13-2',
 plus:'M12 5v14 M5 12h14', arrow:'M19 12H5 M10 7l-5 5 5 5', close:'M6 6l12 12 M6 18 18 6',
 cpu:'M7 7h10v10H7z M9 3v4 M15 3v4 M9 17v4 M15 17v4 M3 9h4 M3 15h4 M17 9h4 M17 15h4',
 memory:'M3 6h18v12H3z M6 9v3 M10 9v3 M14 9v3 M18 9v3 M6 18v3 M10 18v3 M14 18v3 M18 18v3',
 disk:'M4 4h16v16H4z M4 15h16 M7 17.5h.01 M10 17.5h.01',
 traffic:'M7 3v18 M3 17l4 4 4-4 M17 21V3 M13 7l4-4 4 4',
 download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5', edit:'m16 3 5 5-12 12-6 1 1-6z M13 6l5 5',
 qr:'M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M15 15h2v2h-2z M19 15h2v6h-6v-2 M5 5h2v2H5z M17 5h2v2h-2z M5 17h2v2H5z',
 copy:'M8 8h13v13H8z M16 5V3H3v13h2',
 trash:'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
 search:'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15 M16 16l5 5',
 check:'M5 12l4 4L19 6', code:'m8 5-6 7 6 7 M16 5l6 7-6 7 M14 3l-4 18',
 clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2',
 lock:'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4', eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
 power:'M12 2v10 M6 5a9 9 0 1 0 12 0', key:'M8 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10 M12 12l9 9 M17 17l3-3'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.code}"/></svg>`;
const btn = (text, action, symbol = 'plus', cls = '', attrs = '') => `<button type="button" class="btn ${cls}" data-action="${action}" ${attrs}>${icon(symbol)}${text}</button>`;
const rowBtn = (title, action, symbol, id, collection='') => `<button title="${e(title)}" aria-label="${e(title)}" data-action="${action}" data-id="${e(id)}" data-collection="${collection}">${icon(symbol)}</button>`;
const titles = {dashboard:'Overview',inbounds:'Inbounds',tls:'TLS certificates',dns:'DNS',clients:'Clients',routing:'Routing',destinations:'Destinations',tunnels:'WireGuard & WARP',tools:'Network tools',fleet:'Servers',core:'Core features',operations:'Operations',settings:'Settings',notifications:'Notifications',email:'Email',api:'API access',account:'Administrator',about:'About'};
const descriptions = {tools:'Check connectivity from the server or through a destination.',tunnels:'Tunnel health, usage and routing dependencies.',fleet:'Monitor servers, move clients and manage subscriptions.',operations:'Scheduled backups, destination health and configuration changes.',email:'SMTP delivery and service email templates.',dashboard:'An overview of your server and services, at a glance.',inbounds:'Configure and manage the entry points to your server.',tls:'Secure every connection with the right certificate.',dns:'Manage resolvers, DNS rules, and rule sets in one place.',clients:'Your clients, their traffic, and their access.',routing:'Control how server traffic matches and leaves.',destinations:'Manage outbound connections, groups and endpoints used by your rules.',core:'Endpoints, services, certificates and the remaining core features.',settings:'Server preferences and service controls.',account:'Your profile, sign-in details and two-factor authentication.',notifications:'Useful updates from your server, delivered to Telegram.',api:'Connect scripts and other apps to your panel.',about:'Versions, project information and help.'};
let optionSchema,coreCatalog,batchDraft=null,delegateSession=null;
let accessSettings={sub_path:'/subscriptions',subscription_port:10001,subscription_scheme:'http',managed:false},accessChangePending=false;
let routingTab='route_rules',coreTab='endpoints';
const protocolLabel=type=>coreCatalog?.labels[type]||CoreSchema.title(type);
const transportLabel=type=>({tcp:'TCP / default',ws:'WebSocket',grpc:'gRPC',http:'HTTP',httpupgrade:'HTTPUpgrade',quic:'QUIC'})[type]||type;
let state, dashboard, csrf = '', page = 'dashboard', dnsTab = 'dns_servers', search = '', filter = 'all', pageNumber = 1;
let refreshPending = null, modalSubmit = null, previewConfig = null;
const size = (n, decimals = 1) => {
 if (n === null || n === undefined) return '—';
 if (!n) return '0 B';
 const units = ['B','KiB','MiB','GiB','TiB','PiB']; const i = Math.min(5, Math.floor(Math.log(Math.max(1,n))/Math.log(1024)));
 return `${(n/1024**i).toFixed(i ? decimals : 0)} ${units[i]}`;
};
const num = n => Number(n || 0).toLocaleString('en-US');
const date = value => value ? panelDate(value,{year:'numeric',month:'numeric',day:'numeric'}) : 'No expiry';
const time = value => panelDate(value,{hour:'2-digit',minute:'2-digit'});
const total = c => { const t = dashboard?.totals[c.id] || {}; return (t.upload || 0) + (t.download || 0); };
const status = c => !c.enabled ? ['Disabled',''] : c.expires_at && new Date(c.expires_at) <= new Date() ? ['Expired','red'] : c.quota_bytes && total(c)>=c.quota_bytes ? ['Quota reached','orange'] : ['Active','green'];
const badge = (text, color='') => `<span class="badge ${color}">${e(text)}</span>`;
const checked = value => value ? 'checked' : '';

class PanelRequestError extends Error {
 constructor(message,uncertain=false){super(message);this.name='PanelRequestError';this.uncertain=uncertain;}
}
async function api(path, body, options={}) {
 if(batchDraft&&(path==='config'||path.startsWith('export/')||path.startsWith('client-links/')))throw Error('Apply or discard the draft first.');
 if(batchDraft&&body!==undefined){
  if(['save','delete','core-options','reorder-rules'].includes(path))return stageEdit(path,body);
  if(!['batch','logout','destination-import','test-destination','preview-route','check-updates'].includes(path))throw Error('Apply or discard the draft first.');
 }
 const writing=body!==undefined,session=csrf,controller=new AbortController();
 const timeout=options.timeoutMs??(path.startsWith('telegram')?20000:writing?90000:20000);
 const timer=setTimeout(()=>controller.abort(),timeout);
 try{
  let response,raw;
  try{
   response=await fetch('api/'+path,{method:writing?'POST':'GET',headers:writing?{'Content-Type':'application/json','X-CSRF-Token':session}:{},body:writing?JSON.stringify(body):undefined,credentials:'same-origin',signal:controller.signal});
   raw=await response.text();
  }catch(error){
   const reason=controller.signal.aborted?'The server did not respond in time.':'Connection to the panel was interrupted.';
   throw new PanelRequestError(reason+(writing?' The change may have been saved. Check the saved settings before trying again.':' Please try refreshing.'),writing);
  }
  if(response.status===401&&path!=='login'){
   if(session===csrf)showLogin();
   throw new Error(path==='session'&&!session?'Please sign in first':'Your session has expired. Sign in again.');
  }
  let result;
  try{result=JSON.parse(raw);if(!result||typeof result!=='object')throw Error();}
  catch{
   const message=response.ok?'The panel returned an empty or incomplete response.':'The panel could not complete this request (HTTP '+response.status+').';
   throw new PanelRequestError(message+(writing?' Check the saved settings before trying again.':' Please try refreshing.'),writing&&(response.ok||response.status>=500));
  }
  if(!response.ok){
   const message=typeof result.error==='string'?result.error:result.error?.message||'Could not complete this request';
   throw new PanelRequestError(message,writing&&response.status>=500);
  }
  return result;
 }finally{clearTimeout(timer);}
}

function toast(message, error=false) {
 if(batchDraft&&!error&&/saved|applied|deleted|removed/i.test(message))message='Added to draft. Review before applying.';
 const node=document.createElement('div');node.className='toast'+(error?' error':'');node.textContent=message;$('#toasts').append(node);setTimeout(()=>node.remove(),6500); }
function showLogin() {
 if(typeof clearNetworkViews==='function')clearNetworkViews();
 batchDraft=delegateSession=null;
 if($('#delegate')){$('#delegate').hidden=true;$('#delegate').replaceChildren();}
 $('#content')?.replaceChildren();
  if(typeof opsModel!=='undefined'){opsModel=null;opsOffset=0;opsTab='backups';}state=null;dashboard=null;$('#login').hidden=false;$('#app').hidden=true;csrf='';if($('#modal')?.open)$('#modal').close();$('#modal-body')?.replaceChildren();modalSubmit=null;apiKeyData=null;telegramData=null;clientDeliveryData=null;clientShareData.clear();selectedClients.clear();updateAdminUI({username:'Administrator',avatar:'ember',two_factor:false,recovery_remaining:0}); }
async function boot() {
 try { const session=await api('session');csrf=session.csrf;
 if(['operator','viewer'].includes(session.role)){delegateSession=session;return await loadDelegate();}
 [optionSchema,coreCatalog]=await Promise.all([api('options'),api('core-schema')]);CoreSchema.configure(coreCatalog);updateAdminUI(session);await load();if(csrf!==session.csrf)return;$('#login').hidden=true;$('#app').hidden=false;void api('check-updates',{}).catch(()=>{}); }
 catch(err) { showLogin();if (err.message !== 'Please sign in first') $('#login-error').textContent=err.message; }
}
async function load(silent=false) {
 if(delegateSession)return silent?undefined:loadDelegate();
 if(batchDraft){if(!silent){state=batchDraft.model;render();}return;}
 const session=csrf;
 if(refreshPending){await refreshPending;if(silent||session!==csrf)return;}
 refreshPending=(async()=>{
  if(silent&&state&&dashboard){
   const next=await api('dashboard');if(session!==csrf)return;
   let model=state;
   if(next.core.active_revision!==null&&(next.core.active_revision!==state.revision||next.core.policy_updated!==(state.policy_updated??null)&&next.core.policy_updated!=null)){model=await api('state');if(session!==csrf)return;}
   if(batchDraft)return;state=model;dashboard=next;
  }else {const values=await Promise.all([api('state'),api('dashboard'),api('access')]);if(session!==csrf||batchDraft)return;[state,dashboard,accessSettings]=values;}
  if(typeof NaraTheme!=='undefined'&&(!silent||page!=='settings'))NaraTheme.apply(state.settings,true);
  $$('.panel-version').forEach(el=>el.textContent='v'+dashboard.panel_version);
  $('#sidebar-core').textContent=dashboard.core.running?'Core is running':'Core is stopped';
  $('.core-label .status-dot').classList.toggle('on',dashboard.core.running);
  $('.core-label .status-dot').classList.toggle('off',!dashboard.core.running);
  $('#updated').textContent='Updated at '+time(Date.now()/1000)+' · '+panelTimeZone();
  if(!silent)render();
  else{
   renderNav();
   if(page==='fleet'&&typeof fleetView!=='undefined'&&fleetView&&(['waiting','queued'].includes(fleetView.rollout.phase)||Date.now()-fleetView.loadedAt>30000))void loadFleet();
   if(page==='tunnels'&&$('#tunnel-list')&&!$('#tunnel-list').contains(document.activeElement)&&Date.now()-Number($('#tunnel-list').dataset.loaded||0)>30000)void loadTunnels();
   if(page==='dashboard')refreshDashboard();
   else if(page==='clients')refreshClientConnections();
  }
 })();
 try{await refreshPending;}finally{refreshPending=null;}
}

function renderNav() {
 const nav=$('#navigation');
 const linkFor=key=>`<a href="#${key}" class="nav-item" data-nav="${key}">${icon(key)}<span>${titles[key]}</span>${['inbounds','clients','tls','dns'].includes(key)?'<span class="nav-count"></span>':''}</a>`;
 if(!nav.firstElementChild)nav.innerHTML=Object.keys(titles).filter(key=>key!=='core').map(linkFor).join('');
 const core=$('[data-nav="core"]',nav);
 if(state.settings.core_features_enabled===false)core?.remove();
 else if(!core)$('[data-nav="settings"]',nav).insertAdjacentHTML('beforebegin',linkFor('core'));
 for(const link of nav.children){
  const key=link.dataset.nav,active=page===key;
  link.classList.toggle('active',active);
  if(active){if(!link.hasAttribute('aria-current'))link.setAttribute('aria-current','page');}
  else if(link.hasAttribute('aria-current'))link.removeAttribute('aria-current');
  const count=$('.nav-count',link);
  if(count){const next=String(state[key==='dns'?'dns_servers':key].length);if(count.textContent!==next)count.textContent=next;}
 }
}
function heading(actions='') {return `<div class="page-heading"><div><h1>${titles[page]}</h1><p>${descriptions[page]}</p></div><div class="heading-actions">${actions}</div></div>`;}
function pendingBanner() {return `<div class="auto-apply-note">${icon('check')}<span>Auto apply is on. Saving validates and activates changes. Connection changes may briefly reconnect clients.</span></div>`;}

function empty(title,text,action,button='Add your first item',symbol='plus') {return `<div class="empty-state"><div class="empty-icon">${icon(symbol)}</div><h3>${title}</h3><p>${text}</p>${action?btn(button,action):''}</div>`;}
function render() {
 if (!state || !dashboard) return;
 page=Object.hasOwn(titles,location.hash.slice(1))?location.hash.slice(1):'dashboard';
 if(page==='core'&&state.settings.core_features_enabled===false)page='settings';
 if(page!=='settings'&&typeof NaraTheme!=='undefined')NaraTheme.apply(state.settings);
 $('#content').dataset.page=page;renderNav();$('#crumb').textContent=titles[page];document.title=titles[page]+' · NARA';
 $('#content').innerHTML=({tools:()=>renderTools(),tunnels:()=>renderTunnels(),fleet:()=>renderFleet(),dashboard:renderDashboard,inbounds:renderInbounds,tls:renderTLS,dns:renderDNS,routing:renderRouting,destinations:renderDestinations,core:renderCore,clients:renderClients,settings:renderSettings,operations:()=>renderOperations(),account:renderAccount,notifications:renderNotifications,email:renderEmail,api:renderAPI,about:renderAbout}[page])();
 if(typeof batchBar==='function')batchBar();
 if(page==='operations')loadOperations();
 if(page==='tunnels')loadTunnels();
 if(page==='fleet')loadFleet();
 if(typeof enhanceLists==='function')enhanceLists(page);

}
// The overview is read-only except for links and buttons. Reuse its nodes so
// refreshes keep keyboard focus, text selection and horizontal scroll positions.
function refreshDashboard(){
 const root=$('#content'),template=document.createElement('template'),focused=document.activeElement;
 template.innerHTML=renderDashboard();
 syncOverviewChildren(root,template.content);
 if(focused&&root.contains(focused)&&document.activeElement!==focused)focused.focus({preventScroll:true});
}
function overviewKey(node){
 if(node.nodeType!==1)return '';
 return node.getAttribute('data-overview')||node.getAttribute('data-overview-client')||node.getAttribute('data-action')||node.getAttribute('href')||'';
}
function syncOverviewChildren(parent,next){
 const keyed=new Map([...parent.childNodes].filter(node=>overviewKey(node)).map(node=>[overviewKey(node),node]));
 if(keyed.size){
  const wantedKeys=new Set([...next.childNodes].map(overviewKey));
  for(const [key,node] of keyed)if(!wantedKeys.has(key)){node.remove();keyed.delete(key);}
 }
 let cursor=parent.firstChild;
 for(const wanted of next.childNodes){
  const key=overviewKey(wanted),current=key?keyed.get(key):cursor;
  if(!current||current.nodeName!==wanted.nodeName||current.namespaceURI!==wanted.namespaceURI||overviewKey(current)!==key){
   parent.insertBefore(wanted.cloneNode(true),cursor);
   continue;
  }
  if(current!==cursor)parent.insertBefore(current,cursor);
  cursor=current.nextSibling;
  if(current.isEqualNode(wanted))continue;
  if(current.nodeType!==1){current.nodeValue=wanted.nodeValue;continue;}
  for(const {name} of current.attributes)if(!wanted.hasAttribute(name))current.removeAttribute(name);
  for(const {name,value} of wanted.attributes)if(current.getAttribute(name)!==value)current.setAttribute(name,value);
  syncOverviewChildren(current,wanted);
 }
 while(cursor){const stale=cursor;cursor=cursor.nextSibling;stale.remove();}
}
function metric(label,value,symbol,color,foot) {return `<article class="stat-card"><div class="stat-head">${label}<span class="stat-symbol ${color}">${icon(symbol)}</span></div><div class="stat-number">${value}</div><div class="stat-foot">${foot}</div></article>`;}
function renderDashboard() {
 const m=dashboard.metrics,c=dashboard.core,active=state.clients.filter(x=>status(x)[0]==='Active').length;
 const allUsage=dashboard.traffic?.panel_bytes??Object.values(dashboard.totals).reduce((sum,t)=>sum+t.upload+t.download,0);
 const runningInbounds=state.inbounds.filter(i=>i.enabled&&(i.mode==='native'||state.clients.some(x=>status(x)[0]==='Active'&&x.inbound_ids.includes(i.id)))).length;
 return heading(btn('Server config','config','code')+(dashboard.core.running?'':btn('Start core','apply','power','primary')))+
 updateBanner()+
 (c.error?`<div class="hint-box error" data-overview="core-error">${e(c.error)}</div>`:'')+
 (c.stats_error?`<div class="hint-box error" data-overview="stats-error">${e(c.stats_error)}</div>`:'')+
 `<div class="stats-grid" data-overview="metrics">${metric('Active clients',num(active)+` <small>/ ${num(state.clients.length)}</small>`,'clients','green',`<b>${num(state.clients.length-active)}</b> disabled or limited accounts`)}${metric('Managed client traffic',e(size(allUsage)),'traffic','blue',c.last_stats?'Last collected: '+time(c.last_stats):'Waiting for core traffic statistics')}${metric('Ready inbounds',num(runningInbounds)+` <small>/ ${num(state.inbounds.length)}</small>`,'inbounds','purple',c.running?'Enabled with eligible clients':'Save settings or start the core')}${metric('Server uptime',m.uptime===null?'—':`${Math.floor(m.uptime/86400)} <small>days</small> ${Math.floor(m.uptime%86400/3600)} <small>hours</small>`,'clock','',e(m.hostname))}</div>`+
 `<div class="overview-health" data-overview="resources"><section class="card" data-overview="hardware"><div class="card-header"><div><h2>Server resources</h2><p>Live hardware utilization</p></div>${icon('cpu')}</div><div class="card-body">${resource('CPU',m.cpu_percent,'cpu',`${num(m.cpu_count)} cores · Load ${m.load.map(x=>x.toFixed(2)).join(' / ')}`)}${resource('Memory',m.memory_total?100*m.memory_used/m.memory_total:null,'memory',size(m.memory_used)+' of '+size(m.memory_total))}${resource('Disk storage',100*m.disk_used/m.disk_total,'disk',size(m.disk_used)+' of '+size(m.disk_total))}</div><div class="resource-footer"><span>Operating system</span><b>${e(m.platform)}</b></div></section><section class="card" data-overview="server-info"><div class="card-header"><h2>Server information</h2>${icon('server')}</div><div class="card-body">${serverInfo('server','Hostname',e(m.hostname))}${serverInfo('dns','IPv4',addressList(m.ipv4))}${serverInfo('dns','IPv6',addressList(m.ipv6))}${serverInfo('cpu','CPU model',e(m.cpu_model||'Unavailable'))}${serverInfo('core','Core version',e((c.version||'Not installed').replace('sing-box version ','')))}${serverInfo('code','Configuration revision',c.active_revision===null?'Not applied yet · '+num(state.revision):num(c.active_revision)+' active · '+num(state.revision)+' saved')}</div></section><section class="card" data-overview="network"><div class="card-header"><div><h2>Server traffic</h2><p>All network interfaces, excluding loopback</p></div>${badge('Last 10 minutes')}</div><div class="chart-totals"><div><span><i class="legend-dot"></i>Download</span><b>${e(size(m.rx_rate))}<small> /s</small></b></div><div><span><i class="legend-dot green"></i>Upload</span><b>${e(size(m.tx_rate))}<small> /s</small></b></div></div><div class="network-chart">${chart(m.samples)}</div></section>${typeof trafficAllowanceCard==='function'?trafficAllowanceCard(true):''}</div>`+
 (!state.clients.length?`<section class="card section-gap" data-overview="onboarding"><div class="card-header"><div><h2>Your first connection in three steps</h2><p>Set up your server</p></div>${badge('Get started','orange')}</div><div class="steps">${[['01','TLS certificate','Generate in one click','tls'],['02','New Inbound','Choose protocol and port','inbounds'],['03','Create client','Set traffic and expiry','clients']].map(s=>`<a class="step" href="#${s[3]}"><span>${s[0]}</span><div><b>${s[1]}</b><small>${s[2]}</small></div></a>`).join('')}</div></section>`:'')+
 `<section class="card" data-overview="clients"><div class="card-header"><div><h2>Your clients</h2><p>Five clients with the highest traffic usage</p></div><a class="text-link" href="#clients">View all →</a></div>${clientTable([...state.clients].sort((a,b)=>total(b)-total(a)||a.name.localeCompare(b.name)).slice(0,5),true)}</section>`+
 `<div class="bottom-grid" data-overview="activity"><section class="card"><div class="card-header"><h2>Recent activity</h2>${icon('clock')}</div><div class="card-body">${dashboard.events.length?dashboard.events.slice(0,5).map(x=>`<div class="event"><span class="event-dot"></span><span>${e(x.message)}</span><time>${date(x.at)} · ${time(x.at)}</time></div>`).join(''):'<p class="note">No events recorded yet.</p>'}</div></section></div>`;
}
function addressList(values){return values===null||values===undefined?'Unavailable':values.length?values.map(value=>`<span class="mono">${e(value)}</span>`).join('<br>'):'Not assigned';}
function serverInfo(symbol,label,value){return `<div class="info-row"><span>${icon(symbol)}<span>${label}</span></span><b>${value}</b></div>`;}
function info(label,value){return `<div class="info-row"><span>${label}</span><b>${value}</b></div>`;}
function resource(label,value,symbol,hint){return `<div class="resource"><div class="resource-head">${icon(symbol)}${label}<b>${value===null?'—':value.toFixed(1)+'%'}</b></div><progress max="100" value="${value===null?0:Math.min(100,value)}" aria-label="${label}"></progress><small>${e(hint)}</small></div>`;}
function chart(samples) {
 if (!samples || samples.length<2) return `<div class="chart-empty">${icon('traffic')}<span>${dashboard.metrics.platform==='Linux'?'Collecting traffic samples…':'Live traffic metrics are available when running on Linux.'}</span></div>`;
 const max=Math.max(1024,...samples.flatMap(s=>[s.rx,s.tx])),w=600,h=110;
 const path=key=>samples.map((s,i)=>`${i?'L':'M'}${(i*w/(samples.length-1)).toFixed(1)},${(h-s[key]/max*(h-10)).toFixed(1)}`).join(' ');
 return `<svg viewBox="0 0 600 110" preserveAspectRatio="none" role="img" aria-label="Server upload and download traffic"><defs><linearGradient id="trafficFill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="var(--chart-accent,var(--accent))" stop-opacity=".22"/><stop offset="1" stop-color="var(--chart-accent,var(--accent))" stop-opacity="0"/></linearGradient></defs>${[10,40,75,109].map(y=>`<path d="M0 ${y}H600" stroke="var(--border)" fill="none"/>`).join('')}<path d="${path('rx')} L600,110 L0,110Z" fill="url(#trafficFill)"/><path d="${path('rx')}" stroke="var(--chart-accent,var(--accent))" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/><path d="${path('tx')}" stroke="var(--chart-upload)" stroke-width="1.8" fill="none" vector-effect="non-scaling-stroke"/></svg><div class="chart-labels"><span>${time(samples[0].at)}</span><span>${time(samples.at(-1).at)}</span></div>`;
}
function inboundTLS(item){
 if(item.tls_id)return `<span class="tls-tag">${icon('lock')}${e(state.tls.find(profile=>profile.id===item.tls_id)?.server_name||'')}</span>`;
 if(item.mode==='native'&&item.config?.tls?.enabled)return `<span class="tls-tag">${icon('lock')}${e(item.config.tls.server_name||'Native TLS')}</span>`;
 return badge('No TLS','orange');
}
function inboundStatus(item){
 if(!item.enabled)return badge('Disabled');
 if(!dashboard.core.running)return badge('Core stopped','orange');
 const ready=item.mode==='native'||state.clients.some(client=>status(client)[0]==='Active'&&client.inbound_ids.includes(item.id));
 return badge(ready?'Running':'Waiting for clients',ready?'green':'orange');
}
function renderInbounds() {
 return heading(btn('Standalone inbound','standalone-inbound','inbounds')+btn('New inbound','new-inbound','plus','primary'))+pendingBanner()+`<section class="card"><div class="card-header"><div><h2>Connection endpoints</h2><p>All Sing-box ${e(coreCatalog.version)} inbound protocols · panel accounts or standalone listeners</p></div>${badge(num(state.inbounds.length)+' Inbound')}</div>${state.inbounds.length?`<div class="table-wrap"><table><thead><tr><th>Name / tag</th><th>Protocol</th><th>Listen address</th><th>TLS</th><th>Clients</th><th>Status</th><th>Actions</th></tr></thead><tbody>${state.inbounds.map(i=>`<tr><td><b class="mono">${e(i.tag)}</b><small class="path-cell">${e(['hysteria2','tuic'].includes(i.type)||i.transport==='quic'?'QUIC / UDP':(i.transport==='tcp'?'TCP':transportLabel(i.transport))||'TCP')} ${!['hysteria2','tuic','anytls'].includes(i.type)&&!['tcp','quic'].includes(i.transport||'tcp')?e(i.path||''):''}</small></td><td>${badge(protocolLabel(i.type),'blue')}${i.mode==='native'?'<small class="path-cell">Standalone</small>':''}</td><td class="mono">${e(i.listen||'—')}${i.port?':'+i.port:''}</td><td>${inboundTLS(i)}</td><td>${num(state.clients.filter(c=>c.inbound_ids.includes(i.id)).length)}</td><td>${inboundStatus(i)}</td><td><div class="row-actions">${rowBtn('Traffic history','insights-chart','traffic',i.id,'inbound').replace('data-collection=','data-kind=')}${rowBtn('Edit','edit','edit',i.id,'inbounds')}${rowBtn('Delete','delete','trash',i.id,'inbounds')}</div></td></tr>`).join('')}</tbody></table></div>`:empty('Add your first inbound','Choose a protocol, port, and certificate. Clients connect to your server through this inbound.','new-inbound','Add Inbound','inbounds')}</section>`+
 `<div class="hint-box section-gap">Open UDP ports for Hysteria2, TUIC, and QUIC transport; open TCP ports for other connections in your server firewall. Panel-managed inbounds start only with eligible clients. Standalone listeners manage authentication in their own settings and do not use panel account quotas.</div>`;
}
function renderTLS() {
 return heading(btn('Import certificate','import-tls','download')+btn('Generate self-signed','self-signed','plus','primary'))+pendingBanner()+
 `<section class="card"><div class="card-header"><div><h2>TLS certificates</h2><p>Certificates, client verification and inbound assignments</p></div></div>`+
 (state.tls.length?`<div class="table-wrap"><table><thead><tr><th>Name / server</th><th>Type</th><th>Status</th><th>Client verification</th><th>Expires</th><th>Inbounds</th><th>Actions</th></tr></thead><tbody>${state.tls.map(t=>`<tr><td><b>${e(t.name||t.server_name)}</b><small class="tls-server">${e(t.server_name)}</small></td><td>${badge(t.kind==='self_signed'?'Self-signed':'Imported',t.kind==='self_signed'?'orange':'green')}</td><td>${badge(t.expires>Date.now()/1000?'Valid':'Expired',t.expires>Date.now()/1000?'green':'red')}</td><td>${badge(t.insecure?'Allow insecure':'Verified',t.insecure?'orange':'green')}</td><td>${date(t.expires)}</td><td>${num(state.inbounds.filter(i=>i.tls_id===t.id).length)}</td><td><div class="row-actions">${rowBtn('Download certificate','download-cert','download',t.id)}${rowBtn('Edit certificate','edit','edit',t.id,'tls')}${rowBtn('Delete','delete','trash',t.id,'tls')}</div></td></tr>`).join('')}</tbody></table></div>`:empty('Start with a secure connection','Import your own certificate or generate a self-signed certificate in one click.','self-signed','Generate certificate','tls'))+'</section>';
}
function renderDNS() {return renderDNSWorkspace();}
function renderCore() {return renderCoreWorkspace('core',['endpoints','services','certificate_providers','http_clients','network_namespaces','log','ntp','certificate','experimental'],coreTab);}
function clientTable(clients,compact=false) {return renderClientTable(clients,compact);}
function renderClients() {return renderClientsWorkspace();}
function renderAccessSettings(embedded=false){
 const a=accessSettings;
 return `<section class="card section-gap"><div class="card-header"><div><h2>Panel & subscription access</h2><p>Separate addresses, separate ports</p></div>${icon('lock')}</div><${embedded?'div':'form'} ${embedded?'':'id="access-form"'} class="card-body"><fieldset class="entry-fields" ${a.managed?'':'disabled'}><div class="form-grid">${field('Panel webPath','web_path',a.web_path||'','text','For the sign-in page and administration only.')}${field('Panel port','panel_port',a.panel_port||10000,'number')}${field('Subscription subPath','sub_path',a.sub_path,'text','Public subscription links use this path without the panel webPath.')}${field('Subscription port','subscription_port',a.subscription_port,'number')}</div><p class="note">Saving restarts the panel and reconnects you at the new address. Keep the new ports open in your firewall. Changing subPath or its port changes subscription URLs; share the updated link or QR with clients.</p>${embedded?'':'<button class="btn primary" type="submit">Save access settings</button>'}</fieldset>${a.managed?'':'<p class="note">Run the Linux installer or upgrade to enable these controls. Docker/manual services use their own port mappings and environment settings.</p>'}<div id="access-progress" role="status"></div></${embedded?'div':'form'}></section>`;
}
async function saveAccess(form){
 const data=new FormData(form),values={web_path:data.get('web_path'),panel_port:Number(data.get('panel_port')),sub_path:data.get('sub_path'),subscription_port:Number(data.get('subscription_port'))};
 const result=await api('access',{values,revision:accessSettings.revision,current_url:location.href});
 accessChangePending=true;
 const progress=$('#access-progress');progress.innerHTML=`<div class="hint-box section-gap">Updating access settings. You may need to sign in again.<br>New panel: <a class="text-link" href="${e(result.url)}">${e(result.url)}</a><br>Previous panel: <a class="text-link" href="${e(location.href)}">${e(location.href)}</a></div>`;
 let lost=0;
 for(let attempt=0;attempt<120;attempt++){
  await new Promise(resolve=>setTimeout(resolve,500));
  let status;
  try{status=await api('access-status/'+result.id);lost=0;}
  catch{if(++lost>=10){location.assign(result.url);return;}continue;}
  if(status.status==='failed'){accessChangePending=false;throw new Error(status.error||'Could not update access settings. Previous settings were restored.');}
  if(status.status==='complete'){location.assign(result.url);return;}
 }
 accessChangePending=false;throw new Error('Still waiting for the system helper. Check the management menu logs before changing the address again.');
}
function panelTimeZone(){return state?.settings?.time_zone||'UTC';}
function panelDate(value,options){
 const instant=new Date(typeof value==='number'?value*1000:value);
 try{return new Intl.DateTimeFormat('en-US',{...options,timeZone:panelTimeZone()}).format(instant);}catch{return new Intl.DateTimeFormat('en-US',{...options,timeZone:'UTC'}).format(instant)+' UTC';}
}
function zoneClock(name=panelTimeZone()){
 try{return new Intl.DateTimeFormat('en-GB',{timeZone:name,dateStyle:'medium',timeStyle:'short'}).format(new Date());}catch{return 'Choose a valid time zone';}
}
function updateZonePreview(){const input=$('#settings-form [name=time_zone]'),preview=$('#time-zone-preview');if(input&&preview)preview.textContent=zoneClock(input.value)+' · '+input.value;}
function renderAppearanceSettings(){
 const skin=state.settings.skin||'ember',mode=state.settings.color_mode||'light';
 return `<section class="card appearance-card settings-section" id="settings-appearance"><div class="card-header"><div><span class="section-kicker">APPEARANCE</span><h2>Make NARA yours</h2><p>Three skins, each with a matching light and dark appearance.</p></div></div><div class="card-body"><div class="skin-grid" role="radiogroup" aria-label="Panel skin">${[['ember','Ember','Warm copper and charcoal'],['volt','Volt','Bold yellow and graphite'],['lagoon','Lagoon','Calm turquoise and slate']].map(([key,name,description])=>`<label class="skin-choice" data-swatch="${key}"><input type="radio" name="skin" value="${key}" ${checked(key===skin)}><b>${name}</b><small>${description}</small><span class="skin-preview" aria-hidden="true"><i></i><span><em></em><em></em><em></em></span></span></label>`).join('')}</div><fieldset class="appearance-mode"><legend>Appearance</legend>${[['light','Light'],['dark','Dark'],['system','Follow device']].map(([key,name])=>`<label><input type="radio" name="color_mode" value="${key}" ${checked(mode===key)}>${name}</label>`).join('')}</fieldset><p class="settings-save-note">Preview changes instantly. Save settings to use this appearance across your panel.</p></div></section>`;
}
function previewAppearance(){const form=document.querySelector('#settings-form');if(form)NaraTheme.apply({skin:form.elements.skin.value,color_mode:form.elements.color_mode.value});}

function renderSettings() {
 const zones=optionSchema?.time_zones||['UTC','Asia/Tehran','Europe/London','America/New_York'];
 return heading('<button class="btn primary" type="submit" form="settings-form">'+icon('check')+'Save settings</button>')+pendingBanner()+`<form id="settings-form" data-revision="${state.revision}"><nav class="settings-contents" aria-label="Settings sections"><a href="#settings-appearance">Appearance</a><a href="#settings-connection">Connection</a><a href="#settings-region">Time & region</a><a href="#settings-access">Panel access</a><a href="#settings-traffic">Server traffic</a><a href="#settings-transfer">Backup & migration</a><a href="#settings-service">Maintenance</a></nav>${renderAppearanceSettings()}<div class="management-layout"><div class="management-stack">
  <section class="card settings-section" id="settings-connection"><div class="card-header"><div><span class="section-kicker">CONNECTION</span><h2>Server & client defaults</h2><p>Addresses and DNS used in generated client profiles</p></div>${icon('routing')}</div><div class="card-body preference-fields">
   ${field('Public server IP or domain','server_address',state.settings.server_address,'text','The address clients connect to, without a scheme or port.')}
   <div class="form-grid">${field('Public panel URL (optional)','public_url',state.settings.public_url,'url','Your external panel address, for example https://panel.example.com.')}${field('Public subscription URL (optional)','subscription_url',state.settings.subscription_url||'','url','For an external reverse proxy. Leave blank to use the subscription port and subPath.')}</div>
   ${selectField('Default DNS','dns_final',state.dns_servers.map(d=>[d.tag,d.label?d.label+' · '+d.tag:d.tag]),state.settings.dns_final)}
   <p class="note">Rule and Global mode use this resolver and your DNS rules. Direct mode uses device DNS. <a class="text-link" href="#dns">Manage DNS →</a></p>
   <label class="check-field"><input name="block_private" type="checkbox" ${checked(state.settings.block_private)}>Block client access to private network IP addresses</label>
  </div></section>
  <section class="card settings-section" id="settings-region"><div class="card-header"><div><span class="section-kicker">TIME & REGION</span><h2>Panel time zone</h2><p>One clock for displayed times and daily Telegram summaries</p></div>${icon('clock')}</div><div class="card-body preference-fields">
   <div class="timezone-picker">${selectField('Time zone','time_zone',['UTC',...zones.filter(name=>name!=='UTC')].map(name=>[name,name.replaceAll('_',' ')]),panelTimeZone())}<small id="time-zone-help" class="field-hint">Choose a region and city. Daylight saving changes follow the selected region.</small></div>
   <div class="zone-preview"><span>${icon('clock')}<b id="time-zone-preview" role="status">${e(zoneClock())} · ${e(panelTimeZone())}</b></span>${btn('Use my device time zone','settings-device-zone','refresh','sm','type="button"')}</div>
   <p class="note">Existing installations use UTC until you choose another zone. <a class="text-link" href="#notifications">Set the daily summary time →</a></p>
  </div></section>
 <div class="settings-section" id="settings-access">${renderAccessSettings(true)}</div>
 <div class="settings-section" id="settings-traffic">${typeof renderTrafficSettings==='function'?renderTrafficSettings(true):''}</div>
 <div class="settings-section" id="settings-transfer">${typeof renderTransferSettings==='function'?renderTransferSettings():''}</div>
 </div><aside class="management-stack settings-section" id="settings-service" aria-label="Service and account shortcuts">
  <section class="card"><div class="card-header"><h2>Advanced workspace</h2></div><div class="card-body"><label class="check-field"><input type="checkbox" name="core_features_enabled" ${checked(state.settings.core_features_enabled!==false)}>Show Core features in navigation</label><p class="note">Access endpoints, system services, certificates and core diagnostics. Hiding the menu keeps existing configurations active.</p></div></section>
  <section class="card"><div class="card-header"><div><span class="section-kicker">SERVICE</span><h2>Sing-box core</h2></div>${badge(dashboard.core?.running?'Running':'Stopped',dashboard.core?.running?'green':'red')}</div><div class="card-body preference-fields"><p class="note">Validate your configuration or control the core process.</p><div class="service-buttons">${btn('Validate','check','tls')}${btn('Start core','apply','power','primary')}${btn('Stop core','stop','power','danger')}</div><p class="note">Start the core after an intentional stop or unexpected exit.</p></div></section>
  ${panelUpdateCard()}
  <section class="card settings-section"><div class="card-header"><h2>Reset panel</h2></div><div class="card-body preference-fields"><p class="note">Restore factory defaults and erase workspace data. Keep your panel address and sign-in credentials.</p><div>${btn('Reset panel','transfer-reset','trash','danger')}</div></div></section>
  <section class="card"><div class="card-header"><h2>Workspace preferences</h2></div><div class="card-body shortcut-list"><a href="#account">${icon('account')}<span><b>Administrator</b><small>Profile, password and 2FA</small></span><span>→</span></a><a href="#notifications">${icon('notifications')}<span><b>Notifications</b><small>Telegram connection and schedule</small></span><span>→</span></a><a href="#about">${icon('about')}<span><b>About NARA</b><small>Installation details and help</small></span><span>→</span></a></div></section>
 </aside></div></form>`;
}
async function saveSettings(form){
 const f=new FormData(form),settings={...state.settings,skin:f.get('skin')||state.settings.skin||'ember',color_mode:f.get('color_mode')||state.settings.color_mode||'light',time_zone:f.get('time_zone'),server_address:f.get('server_address'),public_url:f.get('public_url'),subscription_url:f.get('subscription_url'),dns_final:f.get('dns_final'),block_private:form.elements.block_private.checked,core_features_enabled:form.elements.core_features_enabled.checked,dns_options:state.settings.dns_options||{}};
 const accessChanged=accessSettings.managed&&['web_path','sub_path','panel_port','subscription_port'].some(key=>String(f.get(key))!==String(accessSettings[key]));
 if(accessChanged){
  const panel=Number(f.get('panel_port')),subscription=Number(f.get('subscription_port'));
  if(!Number.isInteger(panel)||!Number.isInteger(subscription)||Math.min(panel,subscription)<1||Math.max(panel,subscription)>65535||panel===subscription)throw Error('Use different valid panel and subscription ports (1–65535).');
  for(const key of ['web_path','sub_path'])if(!/^\/?[A-Za-z0-9_-]{1,64}\/?$/.test(String(f.get(key))))throw Error('Paths must contain 1–64 letters, numbers, hyphens or underscores.');
  if(String(f.get('web_path')).replace(/^\/|\/$/g,'')===String(f.get('sub_path')).replace(/^\/|\/$/g,''))throw Error('Use different panel and subscription paths.');
 }
 const traffic=dashboard.traffic?trafficSettingsValues(form):undefined;
 await api('settings',{revision:Number(form.dataset.revision),settings,...(traffic?{traffic_settings:traffic}:{})});
 if(accessChanged){try{await saveAccess(form);}catch(error){await load();throw Error('Preferences were saved, but access changes failed: '+error.message);}return;}
 await load();toast('All settings saved and applied.');
}
function panelUpdateCard(){
 const item=dashboard.updates?.panel;
 return `<section class="card section-gap"><div class="card-header"><h2>Panel updates</h2></div><div class="card-body"><p class="note">${accessSettings.managed?'Update this server directly. A private backup is created before the panel restarts. No SSH credentials are needed.':'Run the Linux installer once to enable one-click updates. Docker installations use their normal image update process.'}</p>${item?.available&&accessSettings.managed?btn('Update NARA to '+item.latest,'update-panel','download','primary',`data-id="${e(item.latest)}"`):`<span class="muted">${e(item?.error?'Update check unavailable':item?.available?'New panel version: '+item.latest:item?.known?'Panel is up to date':'Versions are checked when you enter the panel.')}</span>`}</div></section>`;
}
function updatePanel(version,core=false){
 const product=core?'Sing-box':'NARA';
 return createPortableBackup('Confirm update to '+product+' '+e(version),async backup=>{
  openModal('Backup ready · '+product+' '+e(version),'Finish saving the downloaded file before starting the update.',`<div class="hint-box"><b>${e(backup.filename)}</b><p>Server copy: <span class="mono">${e(backup.path)}</span></p><p>Full pre-update backup: <span class="mono">/var/backups/nara-panel/</span></p></div><label class="check-field section-gap"><input type="checkbox" name="backup_saved" required>I saved the private backup on my device.</label><p class="note">${core?'The current configuration will be checked before switching cores. Connections may briefly reconnect. If the new core fails to start, NARA restores the previous one.':'The panel may briefly disconnect while the verified release is installed.'} If this confirmation expires, prepare a fresh backup.</p>`,async form=>{
   if(!form.elements.backup_saved.checked)throw Error('Save your backup before continuing.');await performPanelUpdate(version,backup.proof,core);
  },'Confirm update');
 });
}
async function performPanelUpdate(version,proof,core=false){
 const product=core?'Sing-box':'NARA';
 const job=await api(core?'update-core':'update-panel',{version,confirmed:true,backup_proof:proof});accessChangePending=true;
 openModal('Updating '+product,'The panel may briefly disconnect while it restarts.','<div class="update-progress"><progress id="panel-update-bar" max="100" aria-label="Update progress"></progress><p id="panel-update-progress" role="status">Waiting for the update service…</p><small>Progress follows completed stages. Installation may take several minutes.</small></div>');
 try{
  for(let attempt=0;attempt<960;attempt++){
   await new Promise(resolve=>setTimeout(resolve,1000));let result;
   try{result=await api('access-status/'+job.id);}catch{continue;}
   if(result.status==='complete'){if($('#panel-update-bar'))$('#panel-update-bar').value=100;location.reload();return;}
   if(result.status==='running'&&$('#panel-update-progress')){$('#panel-update-progress').textContent=result.stage||'Updating '+product+'…';if(Number.isFinite(result.progress))$('#panel-update-bar').value=result.progress;}
   if(result.status==='failed')throw new Error(result.error||product+' update failed. Review the private server logs.');
  }
  throw new Error('Still waiting for the server update. Reopen the panel or review its private update log.');
 }catch(err){const progress=$('#panel-update-progress');if(progress)progress.textContent=err.message;toast(err.message,true);}
 finally{accessChangePending=false;}
}
function field(label,name,value='',type='text',hint='',extra='') {return `<label ${extra}>${label}<input name="${name}" type="${type}" value="${e(value)}" ${type!=='checkbox'?'dir="auto"':''}>${hint?`<small class="field-hint">${hint}</small>`:''}</label>`;}
function selectField(label,name,options,value='',extra=''){return `<label ${extra}>${label}<select name="${name}">${options.map(([v,t])=>`<option value="${e(v)}" ${v===value?'selected':''}>${e(t)}</option>`).join('')}</select></label>`;}
function textField(label,name,value='',hint='',extra=''){return `<label ${extra}>${label}<textarea name="${name}" dir="ltr">${e(value)}</textarea>${hint?`<small class="field-hint">${hint}</small>`:''}</label>`;}
function openModal(title,subtitle,content,submit=null,submitLabel='Save') {
 $('#modal').classList.remove('verification-dialog');$('#modal').setAttribute('aria-labelledby','modal-title');$('#modal').setAttribute('aria-describedby','modal-description');
 modalSubmit=submit;$('#modal-body').innerHTML=`<form id="modal-form"><div class="modal-head"><div><h2 id="modal-title">${title}</h2><p id="modal-description">${subtitle}</p></div><button class="icon-btn" type="button" data-action="close" aria-label="Close">${icon('close')}</button></div><div class="modal-content">${content}</div><p class="error-text form-error" id="form-error" role="alert"></p><div class="modal-actions"><button class="btn" type="button" data-action="close">${submit?'Cancel':'Close'}</button>${submit?`<button class="btn primary" type="submit">${submitLabel}</button>`:''}</div></form>`;
 if (!$('#modal').open) $('#modal').showModal();
 if(submit)setTimeout(()=>$('input:not([type=checkbox]),select,textarea', $('#modal'))?.focus(),30);
}
async function saveRecord(collection,record) {const result=await api('save',{revision:state.revision,collection,record});await load();toast(result.restarted?'Saved and applied. The core is running.':'Saved and applied.');}
function inboundTabs(sections){
 const labels={basics:'Basics',protocol:'Protocol',connection:'Transport',advanced:'Advanced',json:'JSON'};
 return `<nav class="native-rule-tabs inbound-tabs" role="tablist" aria-label="Inbound settings">${Object.keys(sections).map(key=>`<button type="button" role="tab" id="inbound-tab-${key}" aria-controls="inbound-panel-${key}" data-inbound-tab="${key}">${labels[key]}</button>`).join('')}</nav>${Object.entries(sections).map(([key,html])=>`<section role="tabpanel" id="inbound-panel-${key}" aria-labelledby="inbound-tab-${key}" data-inbound-panel="${key}">${html}</section>`).join('')}`;
}
function mountInboundTabs(form){
 const tabs=$$('[data-inbound-tab]',form);
 const show=key=>{
  for(const tab of tabs){const active=tab.dataset.inboundTab===key;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}
  for(const panel of $$('[data-inbound-panel]',form))panel.hidden=panel.dataset.inboundPanel!==key;
 };
 tabs.forEach(tab=>{
  tab.onclick=()=>show(tab.dataset.inboundTab);
  tab.onkeydown=event=>{
   const visible=tabs.filter(x=>!x.hidden),current=visible.indexOf(tab);
   const next=({ArrowLeft:(current+visible.length-1)%visible.length,ArrowRight:(current+1)%visible.length,Home:0,End:visible.length-1})[event.key];
   if(next!==undefined){event.preventDefault();show(visible[next].dataset.inboundTab);visible[next].focus();}
  };
 });
 // Show the tab containing a browser-validated field before it receives focus.
 form.addEventListener('invalid',event=>{const panel=event.target.closest('[data-inbound-panel]');if(panel&&panel.hidden)show(panel.dataset.inboundPanel);},true);
 show('basics');
}
function inboundFields(title,fields,values,prefix){
 return fields.length?`<section class="inbound-field-group"><h3>${e(title)}</h3><div class="form-grid">${optionFields(fields,values,prefix)}</div></section>`:'';
}
function inboundProtocols(standalone, current=''){
 return coreCatalog.types.inbounds.filter(type=>standalone
  ?type===current||!Object.hasOwn(optionSchema.server,type)
  :Object.hasOwn(optionSchema.server,type));
}
function chooseStandaloneInbound(){
 const choices=inboundProtocols(true).map(type=>[type,protocolLabel(type)]);
 openModal('New standalone inbound','Configure a listener independently of panel accounts and subscriptions.',selectField('Protocol','type',[['','Choose a protocol'],...choices]),form=>{
  const schema=CoreSchema.protocolSchema('Inbound',form.elements.type.value),config=CoreSchema.seed(schema);
  if(schema.properties.listen)config.listen='::';
  if(schema.properties.listen_port)config.listen_port=443;
  editCoreRecord('inbounds',{},config);
 },'Continue');
 const form=$('#modal-form'),protocol=form.elements.type,submit=$('[type=submit]',form);
 protocol.required=true;
 submit.disabled=true;
 protocol.onchange=()=>{submit.disabled=!protocol.value;};
}
function editInbound(item={}) {
 const protocol=item.type||'',choices=inboundProtocols(false);
 openModal(item.id?'Edit inbound':'New inbound','Use panel accounts, quotas and subscriptions with this inbound.',inboundTabs({basics:`<div class="form-grid">${field('Name / tag','tag',item.tag||'', 'text','Letters, numbers, hyphens, and underscores')}${selectField('Protocol','type',[['','Choose a protocol'],...choices.map(x=>[x,protocolLabel(x)])],protocol)}${field('Port','port',item.port||443,'number')}${field('Public port (optional)','public_port',item.public_port||'','number','For port mappings; blank uses the listen port')}${field('Listen IP','listen',item.listen||'::','text',':: for both IPv4 and IPv6')}${selectField('TLS profile','tls_id',[['','No TLS'],...state.tls.map(t=>[t.id,t.name||t.server_name])],item.tls_id||'')}<label class="check-field full"><input name="enabled" type="checkbox" ${checked(item.enabled!==false)}>Enable this inbound</label></div>`,protocol:'<div id="protocol-fields"></div>',connection:`<div class="form-grid">${selectField('Transport','transport',['tcp','ws','grpc','http','httpupgrade','quic'].map(t=>[t,transportLabel(t)]),item.transport||'tcp')}${field('Path / service name','path',item.path||'/','text','For WebSocket, HTTP, HTTPUpgrade, or gRPC')}</div><div id="transport-fields"></div><div id="multiplex-fields"></div>`,advanced:`${inboundFields('Listener settings',optionSchema.listen,item.listen_options||{},'listen')}<div id="advanced-inbound-options"></div>`}),async form=>{
  const d=Object.fromEntries(new FormData(form)),p=d.type;
  if(!choices.includes(p))throw new Error('Choose a protocol first.');
  const serverFields=[...optionSchema.server[p],...(['hysteria2','tuic'].includes(p)?optionSchema.quic:[])];
  await saveRecord('inbounds',{id:item.id,mode:'managed',tag:d.tag,type:p,extra_options:extraServer?.value()||{},extra_client_options:extraClient?.value()||{},port:Number(d.port),public_port:Number(d.public_port)||0,listen:d.listen,tls_id:d.tls_id||'',transport:d.transport||'tcp',path:d.path,enabled:form.elements.enabled.checked,
   server_options:readOptions(form,'server',serverFields),client_options:readOptions(form,'client',optionSchema.client[p]),listen_options:readOptions(form,'listen',optionSchema.listen),multiplex:readOptions(form,'multiplex',optionSchema.multiplex),transport_options:readOptions(form,'transport',optionSchema.transport[d.transport||'tcp'])});
 });
 let extraServer,extraClient;
 const form=$('#modal-form'),protocolInput=form.elements.type,transportInput=form.elements.transport;
 mountInboundTabs(form);
 const transportDrafts=new Map([[item.transport||'tcp',item.transport_options||{}]]);
 let previousTransport;
 function updateTransport() {
  const kind=transportInput.value;
  if(previousTransport)transportDrafts.set(previousTransport,readOptions(form,'transport',optionSchema.transport[previousTransport]));
  $('#transport-fields').innerHTML=inboundFields('Transport settings',optionSchema.transport[kind],transportDrafts.get(kind)||{},'transport');
  previousTransport=kind;
  form.elements.path.closest('label').hidden=['tcp','quic'].includes(kind);
  syncOptionFields(form);
 }
 function updateProtocol() {
  const p=protocolInput.value;
  protocolInput.required=true;
  form.querySelector('[type=submit]').disabled=!p;
  for(const key of ['protocol','connection','advanced'])$(`[data-inbound-tab=${key}]`,form).hidden=!p;
  if(!p)return;
  const values=p===item.type?item.server_options||{}:{},client=p===item.type?item.client_options||{}:{};
  const quic=['hysteria2','tuic'].includes(p),restricted=quic||p==='anytls'||p==='snell';
  form.elements.tls_id.disabled=p==='snell';
  if(p==='snell')form.elements.tls_id.value='';
  $('[data-inbound-tab=connection]',form).hidden=restricted;
  if(restricted)transportInput.value='tcp';
  transportInput.disabled=restricted;transportInput.closest('label').hidden=restricted;
  $('#protocol-fields').innerHTML=inboundFields(protocolLabel(p)+' settings',optionSchema.server[p],values,'server')+inboundFields('Client connection settings',optionSchema.client[p],client,'client')||'<p class="note">This protocol has no additional basic settings.</p>';
  $('#multiplex-fields').innerHTML=restricted?'':inboundFields('Multiplex settings',optionSchema.multiplex,p===item.type?item.multiplex||{}:{},'multiplex');
  // Disabled selects do not enter FormData; the submit path defaults to TCP.
  updateTransport();
  $('#advanced-inbound-options').innerHTML=(quic?inboundFields('QUIC tuning',optionSchema.quic,values,'server'):'')+
   '<section class="inbound-field-group"><h3>Additional server options</h3><p class="note">Only settings not covered by the guided fields are listed here. Existing overrides are retained.</p><div id="extra-server-options"></div></section><section class="inbound-field-group"><h3>Additional client options</h3><div id="extra-client-options"></div></section>';
  const server=CoreSchema.protocolSchema('Inbound',p),clientSchema=CoreSchema.protocolSchema('Outbound',p);
  const filtered=(schema,omit)=>({type:'object',properties:Object.fromEntries(Object.entries(schema.properties||{}).filter(([key])=>!omit.includes(key)))});
  const keys=fields=>fields.filter(f=>!f.key.includes('.')).map(f=>f.key);
  const sharedServer=['type','tag','listen','listen_port','users',...keys([...optionSchema.listen,...optionSchema.server[p],...(quic?optionSchema.quic:[])])];
  if(p==='snell')sharedServer.push('psk');
  if(!restricted)sharedServer.push('transport','multiplex');
  const sharedClient=['type','tag','server','server_port','uuid','password','transport','multiplex',...keys(optionSchema.client[p])];
  if(p==='snell')sharedClient.push('psk','version','userkey');
  function mountExtra(id,schema,omit,stored,scope){
   const shared=Object.fromEntries(Object.entries(stored).filter(([key])=>omit.includes(key)));
   const editable=Object.fromEntries(Object.entries(stored).filter(([key])=>!omit.includes(key)));
   const editor=CoreSchema.mount($(id),filtered(schema,omit),editable,{scope,references:coreReferences(),fixed:true,compactObjects:true,optionalObjects:true});
   return {value:()=>({...shared,...editor.value()})};
  }
  extraServer=mountExtra('#extra-server-options',server,sharedServer,p===item.type?item.extra_options||{}:{},'inbound/'+p);
  extraClient=mountExtra('#extra-client-options',clientSchema,sharedClient,p===item.type?item.extra_client_options||{}:{},'outbound/'+p);
  syncOptionFields(form);

 }
 protocolInput.addEventListener('change',updateProtocol);transportInput.addEventListener('change',updateTransport);
 form.addEventListener('change',()=>syncOptionFields(form));updateProtocol();
}
function editClient(item={}) {return openClientEditor(item);}
function editTLS(item={}) {
 openModal(item.id?'Edit certificate':'Import TLS certificate','Changes are checked and applied automatically when you save.',`<div class="form-grid">${field('Profile name','name',item.name||'')}${field('Domain / IP address','server_name',item.server_name||'')}${textField('Certificate (PEM)','certificate',item.certificate||'','The certificate must include the server name in its SAN extension.','class="full"')}${textField('Private key (PEM)','private_key','','Leave blank when editing to keep the existing private key.','class="full"')}</div>${tlsBehavior(item)}`,async form=>{
 const d=Object.fromEntries(new FormData(form));if(!d.private_key)delete d.private_key;
 await saveRecord('tls',{id:item.id,name:d.name,server_name:d.server_name,certificate:d.certificate,...(d.private_key?{private_key:d.private_key}:{}),...readOptions(form,'tls',optionSchema.tls)});
 });
}
function createSelfSigned() {
 openModal('Generate self-signed certificate','Your ECDSA key and certificate are generated on this server.',`<div class="form-grid">${field('Profile name','name','','text','e.g. NARA TLS')}${field('Server domain or IP','server_name',state.settings.server_address)}${field('Validity (days)','days',365,'number')}</div>${tlsBehavior()}`,async form=>{
  const f=new FormData(form);await api('self-signed',{name:f.get('name'),server_name:f.get('server_name'),days:Number(f.get('days')),revision:state.revision,...readOptions(form,'tls',optionSchema.tls)});await load();toast('Certificate generated and applied.');
 },'Generate certificate');
}
function editDNS(collection,item={}) {
 let content;
 if (collection==='dns_servers') content=`${field('Tag','tag',item.tag||'')}${selectField('Resolver type','type',['udp','tcp','tls','https','quic','h3','local'].map(x=>[x,x.toUpperCase()]),item.type||'https')}${field('Server address','server',item.server||'1.1.1.1')}${field('Port','port',item.port||443,'number')}${selectField('Bootstrap resolver','domain_resolver',[['','None (IP address)'],...state.dns_servers.filter(d=>d.id!==item.id).map(d=>[d.tag,d.tag])],item.domain_resolver||'')}${field('TLS server name / SNI','server_name',item.server_name||'')}${field('DoH path','path',item.path||'/dns-query')}`;
 if (collection==='dns_rules') content=`${selectField('Match type','match',['domain','domain_suffix','domain_keyword','domain_regex','query_type','rule_set'].map(x=>[x,x]),item.match||'domain_suffix')}${selectField('Action','action',[['route','Route to resolver'],['reject','Reject / block']],item.action||'route')}${textField('Values (one per line)','values',(item.values||[]).join('\n'),'For query types, enter names such as A, AAAA, or HTTPS.','class="full"')}${selectField('Target resolver','server',state.dns_servers.map(d=>[d.tag,d.tag]),item.server||state.settings.dns_final)}${optionFields(optionSchema.dns_rule,item.options||{},'rule')}`;
 if (collection==='rule_sets') content=`${field('Tag','tag',item.tag||'')}${selectField('Type','type',[['inline','Inline JSON'],['remote','Remote HTTPS']],item.type||'inline')}${field('HTTPS URL','url',item.url||'')}${selectField('Remote file format','format',[['source','Source JSON'],['binary','Binary SRS']],item.format||'source')}${field('Update interval','update_interval',item.update_interval||'','text','Remote files only; for example 24h')}${textField('Inline rules (JSON array)','rules',JSON.stringify(item.rules||[{domain_suffix:['example.com']}],null,2),'Used for inline rule sets.','class="full"')}`;
 openModal(item.id?'Edit DNS':'New '+({dns_servers:'Resolver',dns_rules:'DNS rule',rule_sets:'Rule Set'}[collection]),'Changes are checked and applied automatically when you save.',`<div class="form-grid">${content}</div>`,async form=>{
  const d=Object.fromEntries(new FormData(form));
  if (collection==='dns_servers') {d.port=Number(d.port);if(d.type==='local'){delete d.port;delete d.server;}if(!['https','tls','quic','h3'].includes(d.type))delete d.server_name;if(!['https','h3'].includes(d.type))delete d.path;}
  if (collection==='dns_rules') {d.values=d.values.split('\n').map(x=>x.trim()).filter(Boolean);d.options=readOptions(form,'rule',optionSchema.dns_rule);if(d.action==='reject'){delete d.server;for(const k of ['disable_cache','rewrite_ttl','strategy'])delete d.options[k];}for(const k of Object.keys(d))if(k.startsWith('rule.'))delete d[k];}
  if (collection==='rule_sets') {if(d.type==='inline'){d.rules=JSON.parse(d.rules);delete d.url;delete d.format;delete d.update_interval;}else delete d.rules;}
  // Replace type-specific fields rather than preserving fields from the previous type.
  const clean={...item,...d};if(collection==='rule_sets'){if(d.type==='inline'){delete clean.url;delete clean.format;delete clean.update_interval;}else delete clean.rules;}
  await saveRecord(collection,clean);
 });
  const form=$('#modal-form');
 if(collection==='dns_servers') {
  const sync=()=>{const type=form.elements.type.value;for(const key of ['server','port','domain_resolver','server_name','path']){const show=type!=='local'&&(key!=='server_name'||['tls','https','quic','h3'].includes(type))&&(key!=='path'||['https','h3'].includes(type));form.elements[key].closest('label').hidden=!show;}};
  form.elements.type.addEventListener('change',()=>{form.elements.port.value=({udp:53,tcp:53,tls:853,https:443,quic:853,h3:443,local:53})[form.elements.type.value];sync();});sync();
 }
 if(collection==='dns_rules') {
  const sync=()=>{const route=form.elements.action.value==='route';form.elements.server.closest('label').hidden=!route;for(const key of ['disable_cache','rewrite_ttl','strategy']){const input=form.elements.namedItem('rule.'+key);input.closest('label').hidden=!route;input.disabled=!route;}};
  form.elements.action.addEventListener('change',sync);sync();
 }
 if(collection==='rule_sets') {
  const sync=()=>{const inline=form.elements.type.value==='inline';for(const key of ['url','format','update_interval'])form.elements[key].closest('label').hidden=inline;form.elements.rules.closest('label').hidden=!inline;};form.elements.type.addEventListener('change',sync);sync();
 }
}
function download(name,content,type='application/json') {const blob=new Blob([typeof content==='string'?content:JSON.stringify(content,null,2)],{type});const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}
const coreFeatureHelp={
 endpoints:'Endpoints are bidirectional tunnels such as WireGuard and Tailscale. Their tags can be selected as Routing destinations. Tunnel credentials and any required network permissions must be available on this server.',
 services:'Services expose core-managed facilities such as DERP relays, local DNS integration and control APIs. Check the listener address and authentication before exposing any service to the Internet.',
 certificate_providers:'Certificate providers issue or renew certificates for core listeners. They are separate from the HTTPS certificate protecting the NARA panel. Configure the provider, then reference its tag in a listener’s TLS settings.',
 http_clients:'HTTP clients define reusable HTTP transport, TLS and connection behavior for features that support an HTTP client tag. Creating a client does not route traffic by itself.',
 network_namespaces:'Network namespaces isolate Linux network interfaces and routes. Select their tags in supported dial/listen settings. These require host setup and privileges that a standard panel service may not have.',
 log:'Control core log verbosity, timestamps and output. Info is useful for troubleshooting; debug increases disk usage and can contain connection details. Leave Output blank for the panel’s private core log.',
 ntp:'NTP synchronizes the clock used by the core. Correct time matters for TLS and time-sensitive protocols. It does not replace the Linux system clock service. Enable only when required.',
 certificate:'Choose system trust, certificate files or certificate providers used to verify remote peers. This configures trust; it does not generate the panel HTTPS certificate.',
 experimental:'Persistent cache can retain selector choices and DNS state across restarts. Clash API provides client controls and must be secured if enabled. NARA reserves its private V2Ray API for traffic accounting.'
};
const coreLabels={dns_servers:'Resolvers',dns_rules:'DNS rules',rule_sets:'Rule sets',dns_options:'DNS settings',route_rules:'Routing rules',outbounds:'Outbounds',route_options:'Routing settings',endpoints:'Endpoints',services:'Services',certificate_providers:'Certificate providers',http_clients:'HTTP clients',network_namespaces:'Network namespaces',log:'Logging',ntp:'NTP',certificate:'Certificate trust',experimental:'Cache and APIs'};
function updateBanner(){
 const updates=dashboard.updates||{},core=dashboard.core||{};
 return `<section class="release-overview" data-overview="versions" aria-label="Versions and updates"><div class="release-components">${['panel','core'].map(key=>{
  const item=updates[key]||{},name=key==='panel'?'NARA':'Sing-box';
  const installed=key==='panel'?'v'+dashboard.panel_version:(core.version||'Not installed').replace('sing-box version ','');
  const message=updates.checking?'Checking for updates…':item.error?'Update check unavailable':item.available?'New version '+item.latest:item.known?'Up to date':'Not checked yet';
  const compatible=updates.compatible_core;
  const action=key==='panel'?(item.available&&accessSettings.managed?btn('Update panel','update-panel','download','sm',`data-id="${e(item.latest)}"`):''):
   btn('Update core','update-core','download','sm',compatible?.available?`data-id="${e(compatible.version)}" title="Install compatible Sing-box ${e(compatible.version)}"`:
    `disabled title="${compatible?.managed?'No newer compatible core is approved':'Requires a managed Linux installation with the bundled core'}"`);
  return `<div class="release-component" data-overview="release-${key}" title="${e(item.checked_at?'Last checked: '+date(item.checked_at)+' '+time(item.checked_at):'Update status')}"><div><b>${name}</b><span class="mono">${e(installed)}</span>${key==='core'?badge(core.running?'Running':'Stopped',core.running?'green':''):''}</div><div class="release-state">${item.available?badge('v'+String(item.latest).replace(/^v/, '')+' available','orange'):''}<span${item.available?' class="release-detail"':''}${item.error?' title="Last known result is retained."':''}>${e(message)}</span>${item.available?`<a class="text-link" href="${e(item.url)}" target="_blank" rel="noopener noreferrer">Release ↗</a>`:''}${action}${item.error?'<small class="release-detail">Last known result is retained.</small>':item.checked_at?`<small class="release-checked">Checked ${e(time(item.checked_at))}</small>`:''}</div></div>`;
 }).join('')}</div></section>`;
}
function legacyCoreConfig(collection,row){
 if(!Object.keys(row).length)return {};
 if(row.config)return structuredClone(row.config);
 if(collection==='dns_servers'){
  const obj={type:row.type,tag:row.tag};
  for(const key of ['server','domain_resolver','path'])if(row[key])obj[key]=row[key];
  if(row.port&&row.type!=='local')obj.server_port=row.port;
  if(['tls','https','quic','h3'].includes(row.type))obj.tls={enabled:true,...(row.server_name?{server_name:row.server_name}:{})};
  return obj;
 }
 if(collection==='dns_rules')return {[row.match]:row.values,action:row.action,...(row.action==='route'?{server:row.server}:{}),...row.options};
 if(collection==='rule_sets')return Object.fromEntries(Object.entries(row).filter(([k])=>['type','tag','url','format','rules','update_interval','path'].includes(k)));
 return {};
}
function renderCoreWorkspace(surface,tabs,selected){
 const options=!coreCatalog.collections[selected];
 const actions=(selected==='endpoints'?btn('Import WireGuard .conf','import-wireguard','download')+btn('Import OpenVPN .ovpn','import-openvpn','download')+btn('Test all endpoints','route-test-endpoints','clock'):'')+
   (options?btn('Edit '+coreLabels[selected],'core-options','edit','primary',`data-id="${selected}"`):btn('Add '+coreLabels[selected],'core-new','plus','primary',`data-collection="${selected}"`));
 return heading(actions)+pendingBanner()+`<div class="tabs core-tabs">${tabs.map(key=>`<button class="tab ${key===selected?'active':''}" data-action="core-tab" data-collection="${surface}" data-id="${key}">${coreLabels[key]}${Array.isArray(state[key])?' '+badge(num(state[key].length)):''}</button>`).join('')}</div>`+
 (options?`<section class="card"><div class="card-header"><div><h2>${coreLabels[selected]}</h2><p>Full Sing-box ${e(coreCatalog.version)} options</p></div></div><div class="card-body"><p class="note">${selected==='dns_options'?'Configure caching, optimistic responses, query timeouts, address preference, client subnet and the default resolver.':selected==='route_options'?'Set the default outbound, domain resolver, interfaces, network selection and process or neighbor discovery.':selected==='experimental'?'Configure the cache, Clash API and debugging. The panel manages its private V2Ray accounting API.':coreFeatureHelp[selected]||'Configure every option supported by this version of the core.'}</p><div class="inline-buttons">${actions}</div></div></section>`:renderCoreTable(selected))+
 (surface==='routing'&&state.settings.block_private?'<div class="hint-box section-gap">Private destination blocking is evaluated before your routing rules. Change “Block private networks” in Settings if you want to route to local destinations.</div>':'')+
 (surface==='core'?`<div class="hint-box section-gap">${dashboard.core.tags?.length?'<b>Installed core capabilities:</b> '+e(dashboard.core.tags.join(', '))+'<br>':''}Some features require a core built with the corresponding capability, local files, external credentials or Linux network privileges. Save validates configuration and starts the service before committing changes.</div>`:'');
}
function renderCoreTable(collection){
 const rows=state[collection]||[];
 return `<section class="card"><div class="card-header"><div><h2>${coreLabels[collection]}</h2><p>${['dns_rules','route_rules'].includes(collection)?'Evaluated in order, from top to bottom. Logical rules support nested AND / OR groups.':coreFeatureHelp[collection]||('All options come from the official Sing-box '+e(coreCatalog.version)+' schema.')}</p></div></div>${rows.length?`<div class="table-wrap"><table><thead><tr><th>Name / order</th><th>Type / action</th><th>Configuration</th><th>Actions</th></tr></thead><tbody>${rows.map((row,index)=>{const c=legacyCoreConfig(collection,row);return `<tr><td><b>${e(row.label||c.tag||'Rule '+(index+1))}</b>${row.enabled===false?badge('Disabled'):''}${collection==='dns_servers'&&c.tag===state.settings.dns_final?'<span class="dns-default-badge">'+badge('Default','green')+'</span>':''}</td><td>${badge(protocolLabel(c.type||c.action||'default'),'blue')}</td><td>${e(Object.keys(c).filter(k=>!['tag','type'].includes(k)).map(CoreSchema.title).join(' · '))}</td><td><div class="row-actions">${['dns_rules','route_rules','rule_sets'].includes(collection)&&index?rowBtn('Move up','core-move','arrow',row.id,collection):''}${collection==='endpoints'?destinationTools(row,collection):''}${rowBtn('Edit','core-edit','edit',row.id,collection)}${rowBtn('Delete','delete','trash',row.id,collection)}</div></td></tr>`;}).join('')}</tbody></table></div>`:empty('No '+coreLabels[collection].toLowerCase()+' yet','Add an item to configure its complete options.','core-new','Add item')}</section>`;
}
function coreReferences(){
 const tags=rows=>rows.map(row=>row.config?.tag||row.tag).filter(Boolean);
 return {inbound:tags([...state.inbounds,...state.endpoints]),outbound:[...new Set(['direct',...tags([...state.outbounds,...state.endpoints])])],dns_server:tags(state.dns_servers),rule_set:tags(state.rule_sets),network_namespace:tags(state.network_namespaces),http_client:tags(state.http_clients),certificate_provider:tags(state.certificate_providers)};
}
function dnsProviderControls(selected){
 return `<section class="dns-provider-box">${selectField('DNS provider','dns_provider',[...Object.entries(DNSPresets.providers).sort((a,b)=>a[1].name.localeCompare(b[1].name,'en')).map(([key,p])=>[key,p.name]),['custom','Custom / Manual']],selected.provider)}<div id="dns-type-slot"></div><label id="dns-profile-field" ${selected.provider==='nextdns'?'':'hidden'}>NextDNS Profile ID<input name="dns_profile_id" value="${e(selected.profileId)}" placeholder="e.g. abc123" autocomplete="off" spellcheck="false" maxlength="6"><small class="field-hint">Find this ID in your NextDNS dashboard. It is separate from your NARA account.</small></label><p class="field-hint" id="dns-provider-note"></p><div class="dns-endpoint" id="dns-endpoint" hidden><span>Resolver address</span><code id="dns-endpoint-url"></code><small id="dns-endpoint-address"></small></div></section>`;
}
function editCoreRecord(collection,item={},preset,notice=''){
 if(collection==='dns_rules')return editDNSRule(item,preset);
 if(!coreCatalog.collections[collection])return editCoreOptions(collection);
 const schema=CoreSchema.byName(coreCatalog.collections[collection]);
 let config=preset||legacyCoreConfig(collection,item);
 if(!Object.keys(config).length){
  config=CoreSchema.seed(schema);
  if(collection==='dns_servers')config=DNSPresets.build('cloudflare','https');
  if(collection==='dns_rules')config={domain_suffix:[],action:'route',server:state.settings.dns_final};
  if(collection==='route_rules')config={domain_suffix:[],action:'route',outbound:'direct'};
  if(collection==='outbounds')config={type:'direct',tag:''};
  if(collection==='rule_sets')config={type:'inline',tag:'',rules:[]};
 }
 if(['inbounds','outbounds','dns_servers','rule_sets','endpoints','services','certificate_providers','http_clients','network_namespaces'].includes(collection)&&!Object.hasOwn(config,'tag'))config.tag='';
 const inbound=collection==='inbounds',dns=collection==='dns_servers';
 const selected=dns?DNSPresets.detect(config):{};let activeProfile=selected.profileId;
 const editorSettings={collection,fixed:!dns&&!inbound,grouped:!dns&&!inbound,...(dns?{layout:'dns',simple:true,managedTLS:selected.provider!=='custom',types:DNSPresets.providers[selected.provider]?.types,transformType:next=>selected.provider==='custom'?next:DNSPresets.apply(selected.provider,next,activeProfile)}:{}),references:{...coreReferences(),...(dns?{dns_server:state.dns_servers.filter(row=>row.id!==item.id).map(row=>row.tag)}:{})}};
 if(inbound&&config.type==='anytls'&&!Object.hasOwn(config,'padding_scheme'))config.padding_scheme=structuredClone(optionSchema.server.anytls[0].default);
 const identity=`<div class="${dns?'dns-identity-grid':''}">${field('Display name (optional)','display_name',item.label||(dns?DNSPresets.providers[selected.provider]?.name:'')||'')}${inbound?selectField('TLS profile (optional)','native_tls_id',[['','Custom TLS / no profile'],...state.tls.map(t=>[t.id,t.name||t.server_name])],item.tls_id||''):''}${dns?'':`<label class="check-field"><input type="checkbox" name="native_enabled" ${checked(item.enabled!==false)}>Enable this item</label>`}</div>`;
 let editor;
 const inboundIntro='<div class="hint-box">Configure authentication in the Protocol tab for listeners that support it.</div>';
 const jsonEditor='<p class="note">Import or copy the native settings. Existing private values are retained unless replaced.</p><div class="inline-buttons"><button type="button" class="btn sm" id="core-to-json">Form → JSON</button><button type="button" class="btn sm" id="core-from-json">JSON → Form</button></div><textarea class="schema-json" id="native-json" rows="10" spellcheck="false" aria-label="Inbound configuration JSON"></textarea>';
 const fields=`<div class="schema-editor ${dns?'dns-editor':''}" id="native-fields"></div>`;
 const content=inbound?inboundIntro+inboundTabs({
  basics:identity+'<div id="inbound-type-slot"></div><div id="inbound-basic-fields" class="fixed-fields"></div>',
  protocol:fields+`<label class="check-field"><input type="checkbox" name="allow_unauthenticated" ${checked(item.allow_unauthenticated)}>Allow unauthenticated access when supported</label>`,
  advanced:'<div id="inbound-advanced-fields" class="fixed-fields"></div>',
  json:jsonEditor
 }):(notice||coreFeatureHelp[collection]?'<p class="hint-box">'+e(notice||coreFeatureHelp[collection])+'</p>':'')+
  (dns?dnsProviderControls(selected):'')+identity+fields+
  (dns?'':'<details class="option-section"><summary>JSON view</summary>'+jsonEditor+'</details>');
 openModal((item.id?'Edit ':'New ')+(dns?'DNS resolver':inbound?'standalone inbound':coreLabels[collection]),dns?'Saving validates and applies your DNS settings automatically.':`All options for Sing-box ${coreCatalog.version}. Saving validates and applies immediately.`,content,async form=>{
  if(dns&&selected.provider==='nextdns'){
   const id=form.elements.dns_profile_id.value.trim().toLowerCase();DNSPresets.validate(selected.provider,id);
   if(id!==activeProfile){activeProfile=id;editor.set(DNSPresets.apply(selected.provider,editor.value(),id));refreshEndpoint();}
  }
  const c=editor.value();
  if(dns){
   if(!/^[a-zA-Z0-9_-]{1,64}$/.test(c.tag||''))throw new Error('Enter a unique tag using letters, numbers, hyphens or underscores.');
   if(['udp','tcp','tls','https','quic','h3'].includes(c.type)){
    c.server=typeof c.server==='string'?c.server.trim():'';
    if(!c.server)throw new Error('Server address is required.');
    if(c.server.includes('://'))throw new Error('Server accepts an IP address or hostname. Use Path and TLS Server Name separately for encrypted DNS.');
    if(!Number.isInteger(c.server_port)||c.server_port<1||c.server_port>65535)throw new Error('Server Port must be between 1 and 65535.');
   }
  }
  await saveRecord(collection,{id:item.id,clone_from:item.clone_from,mode:'native',label:form.elements.display_name.value,enabled:dns?item.enabled!==false:form.elements.native_enabled.checked,config:c,tag:c.tag||'',type:c.type||'',...(inbound?{port:c.listen_port||0,listen:c.listen||'',tls_id:form.elements.native_tls_id.value,allow_unauthenticated:form.elements.allow_unauthenticated.checked}:{})});
 });
 if(dns){editorSettings.typeContainer=$('#dns-type-slot');editorSettings.preserveNodes=[$('[name=display_name]').closest('label')];}
 if(inbound){
  editorSettings.types=inboundProtocols(true,config.type);
  mountInboundTabs($('#modal-form'));
  Object.assign(editorSettings,{fixed:true,compactObjects:true,optionalObjects:true,typeContainer:$('#inbound-type-slot'),fieldContainers:[$('#inbound-basic-fields'),$('#inbound-advanced-fields')],afterDraw(root){
   for(const id of ['#inbound-basic-fields','#inbound-advanced-fields']){
    const group=$(id);group.replaceChildren();
    for(const node of $$(':scope > .schema-fields > [data-core-field]',root)){
     const basic=['tag','listen','listen_port','tls'].includes(node.dataset.coreField);
     const advanced=['bind_interface','routing_mark','reuse_addr','netns','disable_tcp_keep_alive','tcp_keep_alive','tcp_keep_alive_interval','tcp_fast_open','tcp_multi_path','udp_fragment','udp_timeout','detour','multiplex','transport'].includes(node.dataset.coreField);
     if(id==='#inbound-basic-fields'?basic:advanced)group.append(node);
    }
   }
  }});
 }
 editor=CoreSchema.mount($('#native-fields'),schema,config,editorSettings);
 function refreshEndpoint(){
  const name=$('[name=display_name]')?.closest('label'),tag=$('#native-fields [data-dns-field=tag]');
  if(name&&tag){name.classList.add('dns-name-field');tag.before(name);}
  const details=DNSPresets.endpoint(editor.value());$('#dns-endpoint').hidden=!details;
  $('#dns-endpoint-url').textContent=details?.url||'';$('#dns-endpoint-address').textContent=details?'Connects to '+details.address:'';
 }
 function providerNote(){
  if(!dns)return;
  const personal=selected.provider==='nextdns';$('#dns-profile-field').hidden=!personal;
  const input=$('[name=dns_profile_id]');input.disabled=!personal;input.required=personal;
  $('#dns-provider-note').textContent=DNSPresets.providers[selected.provider]?.note||'Enter your own resolver settings. Every supported Sing-box resolver type is available.';
  refreshEndpoint();
 }
 if(dns){
  providerNote();
  $('[name=dns_provider]').addEventListener('change',event=>{
   const previous=selected.provider,name=$('[name=display_name]');if(!name.value.trim()||name.value===DNSPresets.providers[previous]?.name)name.value=DNSPresets.providers[event.target.value]?.name||'';selected.provider=event.target.value;editorSettings.managedTLS=selected.provider!=='custom';editorSettings.types=DNSPresets.providers[selected.provider]?.types;
   const current=editor.value();
   if(selected.provider!=='custom'){
    const types=editorSettings.types,type=types.includes(current.type)?current.type:types.includes('https')?'https':types[0];
    activeProfile=$('[name=dns_profile_id]').value.trim().toLowerCase();
    const tag=!item.id&&current.tag==='dns-'+previous?'':current.tag;
    editor.set(DNSPresets.build(selected.provider,type,activeProfile,tag));
   }else editor.set(current);
   providerNote();
  });
  $('[name=dns_profile_id]').addEventListener('input',event=>{
   activeProfile=event.target.value.trim().toLowerCase();editor.set(DNSPresets.apply(selected.provider,editor.value(),activeProfile));refreshEndpoint();
  });
  $('#native-fields').addEventListener('input',refreshEndpoint);$('#native-fields').addEventListener('change',refreshEndpoint);$('#dns-type-slot').addEventListener('change',refreshEndpoint);
 }

 if(!dns){
 $('#native-json').value=JSON.stringify(config,null,2);
 $('#core-to-json').addEventListener('click',()=>{$('#native-json').value=JSON.stringify(editor.value(),null,2)});
 $('#core-from-json').addEventListener('click',()=>{
  let next;
  try{
   next=JSON.parse($('#native-json').value);
   if(!next||Array.isArray(next)||typeof next!=='object')throw Error();
  }catch{toast('Enter a valid JSON object.',true);return;}
  if(inbound){
   if(!coreCatalog.types.inbounds.includes(next.type)){
    toast('Enter a valid Sing-box inbound type.',true);
    return;
   }
   editorSettings.types=inboundProtocols(true,next.type);
  }
  editor.set(next);
  toast('JSON loaded into form. Save to apply.');
 });
 }
}
function editCoreOptions(key){
 const section=key.replace('_options',''),omit=section==='dns'?['servers','rules','final']:section==='route'?['rules','rule_set']:section==='experimental'?['v2ray_api']:[];
 const original=CoreSchema.choose(coreCatalog.schema.properties[section],{}),schema={...original,properties:Object.fromEntries(Object.entries(original.properties||{}).filter(([k])=>!omit.includes(k)))};
 let values=state.core_options[section]||{};
 if(section==='dns'){values={...state.settings.dns_options,...values};delete values.independent_cache;}
 if(section==='route')values={final:'direct',default_domain_resolver:state.settings.dns_final,...values};
 let editor;
 openModal(coreLabels[key]||CoreSchema.title(section),'Saving validates and applies changes automatically.',`${coreFeatureHelp[key]?'<p class="hint-box">'+e(coreFeatureHelp[key])+'</p>':''}${section==='dns'?`<div class="form-grid">${selectField('Default resolver','default_resolver',state.dns_servers.map(d=>[d.tag,d.label?d.label+' · '+d.tag:d.tag]),state.settings.dns_final)}</div>`:''}<div id="native-fields" class="schema-editor"></div>`,async form=>{
  await api('core-options',{revision:state.revision,section,options:editor.value(),...(section==='dns'?{default_resolver:form.elements.default_resolver.value}:{})});await load();toast('Saved and applied.');
 });
 editor=CoreSchema.mount($('#native-fields'),schema,values,{fixed:true,grouped:true,help:section==='ntp'?{write_to_system:'Requires permission to change the host clock. Keep off with the standard unprivileged NARA service.'}:{},scope:section,references:coreReferences()});
}

function subscriptionURL(client) {
 const custom=state.settings.subscription_url?.trim();
 let base;
 if(custom){base=new URL(custom);if(base.pathname==='/')base.pathname=accessSettings.sub_path+'/';}
 else{
  const current=new URL(location.href),panel=state.settings.public_url?.trim()?new URL(state.settings.public_url):current;
  const host=(accessSettings.subscription_host||accessSettings.public_host||panel.hostname).replace(/^\[|\]$/g,'');
  base=new URL((accessSettings.subscription_scheme||'http')+'://'+(host.includes(':')?'['+host+']':host));
  base.port=String(accessSettings.subscription_port);base.pathname=accessSettings.sub_path+'/';
 }
 return base.href.replace(/\/$/,'')+'/'+encodeURIComponent(client.token);
}

const clientShareData=new Map();
function subscriptionPayload(client,format='sing-box') {
 const url=subscriptionURL(client);
 if(['json','auto','clash','mihomo','happ'].includes(format))return url+'?format='+format;
 const access=clientShareData.get(client.id);if(format==='portal'&&access?.portal_url)return access.portal_url;
 if(format.startsWith('config:')){const link=access?.links?.[Number(format.slice(7))];if(link)return link.url;}
 if(format==='sing-box')return 'sing-box://import-remote-profile?url='+encodeURIComponent(url)+'#'+encodeURIComponent(client.name||'Nara');
 throw new Error('Unsupported subscription format.');
}
function subscriptionShare(client,format='sing-box') {
 const sub=subscriptionPayload(client,format);
 let qr,qrReady=false;
 try { qr=`<div class="subscription-qr">${NaraQR.svg(sub)}</div>`;qrReady=true; }
 catch { qr='<p class="note">This link is too long for a QR code. Copy the subscription link below.</p>'; }
 const display=format==='sing-box'?'sing-box://import-remote-profile?url='+subscriptionURL(client)+'#'+(client.name||'Nara'):sub;
 const link=format==='sing-box'?`<a class="subscription-url subscription-import" dir="ltr" href="${e(sub)}">${e(display)}</a>`:`<div class="subscription-url" dir="ltr">${e(display)}</div>`;
 const help=format==='auto'?'Detect the requesting app from its User-Agent. Unknown apps receive Sing-box JSON.':['clash','mihomo','happ'].includes(format)?'Only compatible configurations are included. Use Sing-box JSON for Snell or unsupported settings.':format==='portal'?'Give this private page to the account owner to view their usage, service time, all connection links and QR codes.':format.startsWith('config:')?'Individual proxy configuration. For settings that do not fit a connection URI, use the full JSON subscription.':format==='sing-box'?'Scan with the official Sing-box app or use Copy import link to copy it in the app’s format.':'For clients that accept a Sing-box JSON subscription URL. You can also paste this URL into a remote profile.';
 return `<div class="subscription-share" data-client-id="${e(client.id)}">${qr}<div class="subscription-access"><label>Connection format<select class="subscription-format" aria-label="Connection format"><option value="sing-box"${format==='sing-box'?' selected':''}>Sing-box app (recommended)</option><option value="json"${format==='json'?' selected':''}>JSON subscription URL</option>${(clientShareData.get(client.id)?.links||[]).map((link,index)=>`<option value="config:${index}" ${format==='config:'+index?'selected':''}>Configuration Link${(clientShareData.get(client.id)?.links||[]).length>1?' · '+e(link.name):''}</option>`).join('')}${clientShareData.get(client.id)?.portal_url?`<option value="portal" ${format==='portal'?'selected':''}>Private service page · all links & usage</option>`:''}${[['auto','Automatic · User-Agent'],['clash','Clash · classic'],['mihomo','Mihomo / Clash Meta'],['happ','Happ']].map(([key,label])=>`<option value="${key}" ${format===key?'selected':''}>${label}</option>`).join('')}</select></label><p class="note">${help}</p>${link}<div class="inline-buttons">${btn(format==='sing-box'?'Copy import link':'Copy link','copy-sub','code','sm',`data-id="${e(client.id)}"`)}${qrReady?btn('Download QR','download-qr','qr','sm',`data-id="${e(client.id)}"`):''}${btn('Download config','export','download','sm',`data-id="${e(client.id)}"`)}</div></div></div>`;
}
function changeSubscriptionFormat(target) {
 const share=target.closest('.subscription-share'),client=state.clients.find(c=>c.id===share.dataset.clientId);
 if(!client){$('#modal').close();toast('Client no longer exists.',true);return;}
 share.outerHTML=subscriptionShare(client,target.value);
 $('.subscription-format',$('#modal')).focus();
}
function selectedSubscriptionFormat(target) {
 return $('.subscription-format',target.closest('.subscription-share')).value;
}
async function copySubscription(client,format='sing-box') {
 const text=subscriptionPayload(client,format);
 if(navigator.clipboard?.writeText) {
  try {await navigator.clipboard.writeText(text);toast('Subscription link copied.');return;} catch {}
 }
 // The Clipboard API is unavailable on ordinary HTTP origins.
 const previous=document.activeElement,input=document.createElement('textarea');
 input.className='clipboard-copy';input.value=text;input.readOnly=true;
 ($('#modal').open?$('#modal'):document.body).append(input);
 let copied=false;
 try {input.select();copied=Boolean(document.execCommand?.('copy'));} catch {}
 finally {input.remove();previous?.focus();}
 if(!copied)throw new Error(format==='sing-box'?'Could not copy automatically. Scan the QR code to import the profile.':'Could not copy automatically. Select and copy the subscription link shown above.');
 toast('Subscription link copied.');
}
function subscriptionQR(id) {
 const client=state.clients.find(c=>c.id===id);
 openModal('Subscription QR code',e(client.name),`${subscriptionShare(client)}<p class="note">Keep this QR code private. Anyone with it can access this account's subscription.</p>`);
}
async function downloadQR(client,format='sing-box') {
 const svg=NaraQR.svg(subscriptionPayload(client,format));
 const image=new Image();
 image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 await image.decode();
 const canvas=document.createElement('canvas');
 canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
 const context=canvas.getContext('2d');
 if (!context) throw new Error('Could not create the QR image.');
 context.drawImage(image,0,0);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if (!blob) throw new Error('Could not download the QR image.');
 const url=URL.createObjectURL(blob),anchor=document.createElement('a');
 anchor.href=url;anchor.download='nara-subscription-'+format.replace(/[^a-z0-9_-]/gi,'-')+'-'+client.id.slice(0,8)+'.png';anchor.click();
 setTimeout(()=>URL.revokeObjectURL(url),3000);
 toast('Subscription QR code downloaded.');
}
async function details(id) {
 const session=csrf,access=await api('client-links/'+encodeURIComponent(id));if(session!==csrf)return;clientShareData.set(id,access);
 const c=state.clients.find(x=>x.id===id);const usage=dashboard.totals[c.id]||{};
 openModal(e(c.name),'Account details and connection access',`<div class="detail-stats"><div><small>Total usage</small><b>${e(size(total(c)))}</b></div><div><small>Remaining traffic</small><b>${c.quota_bytes?e(size(Math.max(0,c.quota_bytes-total(c)))):'∞'}</b></div><div><small>Account status</small><b>${badge(...status(c))}</b></div></div>${info('Upload / download',`<span class="mono">${e(size(usage.upload||0))} / ${e(size(usage.download||0))}</span>`)}${info('Expires',c.activation_days&&!c.activated_at?e(c.activation_days+' days from first traffic'):date(c.expires_at))}${c.activated_at?info('First traffic',date(c.activated_at)):''}${c.reset_days?info('Next quota reset',c.next_reset_at?date(c.next_reset_at):e(c.reset_days+' days from first traffic')):''}${info('UUID',`<span class="mono">${e(c.uuid)}</span>`)}${info('Inbounds',c.inbound_ids.map(id=>e(state.inbounds.find(i=>i.id===id)?.tag||id)).join(', '))}<div class="inline-buttons section-gap">${btn('Traffic history','insights-chart','traffic','sm',`data-kind="client" data-id="${e(c.id)}"`)}</div><br><h3>Connection links & QR</h3>${subscriptionShare(c)}<p class="note">Exports use the active configuration. Keep this subscription link private: it contains account credentials.</p><div class="destructive-zone">${btn('Reset usage','reset-traffic','refresh','sm',`data-id="${id}"`)}${btn('Rotate subscription link','rotate-token','key','sm',`data-id="${id}"`)}${access.telegram_paired?btn('Disconnect Telegram','delivery-unpair','notifications','sm',`data-id="${id}"`):''}</div>`);
}
function confirmAction(title,text,run,label='Confirm') {openModal(title,'',`<p class="confirm-text">${e(text)}</p>`,run,label);}
async function handle(action,target) {
 const id=target.dataset.id,collection=target.dataset.collection;
 if(action.startsWith('net-'))return handleNetwork(action,target);
 if(action.startsWith('fleet-'))return handleFleet(action,target);
 if(action.startsWith('batch-'))return handleBatch(action);
 if(action.startsWith('delegate-'))return handleDelegate(action);
 if(action==='team-list')return teamList();
 if(action.startsWith('team-'))return editMember(action,id);
 if(action.startsWith('ops-'))return handleOperations(action,target);
 if(action==='import-openvpn')return importOpenVPNProfile();
 if(action==='import-wireguard')return importWireGuardProfile();
 if(action.startsWith('delivery-'))return handleDelivery(action,target);
 if(action.startsWith('insights-'))return handleInsights(action,target);
 if(action.startsWith('transfer-'))return handleTransfer(action,target);
 if(action.startsWith('admin-'))return handleAdmin(action,target);
 if(action.startsWith('integration-'))return handleIntegration(action,target);
 if(action.startsWith('clients-'))return handleClients(action,target);
 if(action.startsWith('dns-rule-'))return handleDNSRule(action,target);
 if(action.startsWith('route-'))return handleRouting(action,target);
 if(action==='update-panel')return updatePanel(id);
 if(action==='update-core')return updatePanel(id,true);
 if(action==='close')return $('#modal').close();
 if(action==='new-inbound')return editInbound();
 if(action==='new-client')return editClient();
 if(action==='self-signed')return createSelfSigned();
 if(action==='settings-device-zone'){const input=$('#settings-form [name=time_zone]');input.value=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';updateZonePreview();return;}
 if(action==='import-tls')return editTLS();
 if(action==='new-dns')return editCoreRecord(dnsTab);
 if(action==='core-new')return editCoreRecord(collection||(page==='dns'?dnsTab:page==='routing'?routingTab:coreTab));
 if(action==='core-edit')return editCoreRecord(collection,state[collection].find(x=>x.id===id));
 if(action==='core-options')return editCoreOptions(id);
 if(action==='core-tab'){if(collection==='dns')dnsTab=id;else if(collection==='routing')routingTab=id;else coreTab=id;return render();}
 if(action==='core-move'){await api('reorder-rules',{collection,id,revision:state.revision});await load();return;}
 if(action==='standalone-inbound')return chooseStandaloneInbound();
 if(action==='dns-tab'){dnsTab=id;return render();}
 if(action==='page'){pageNumber=Number(id);return render();}
 if(action==='edit') {const item=state[collection].find(x=>x.id===id);return collection==='clients'?editClient(item):collection==='inbounds'?(item.mode==='native'?editCoreRecord(collection,item):editInbound(item)):collection==='tls'?editTLS(item):editCoreRecord(collection,item);}
 if(action==='delete')return confirmAction('Delete item','Delete this item? Remove its references from other settings first.',async()=>{await api('delete',{revision:state.revision,collection,id});await load();toast('Deleted and applied.');},'Delete');
 if(action==='apply'){await api('apply',{revision:state.revision});await load();toast('The core is running.');return;}
 if(action==='stop')return confirmAction('Stop Sing-box','All client connections will disconnect. The core will stay stopped until you start it from the panel.',async()=>{await api('stop',{});await load();toast('Core stopped.');},'Stop');
 if(action==='check'){await api('check',{});toast('Configuration validated by the core.');return;}
 if(action==='config'){previewConfig=await api('config');openModal('Server config','Current settings. Contains confidential client credentials.',`<pre class="code">${e(JSON.stringify(previewConfig,null,2))}</pre><p class="note">TLS paths refer to files in the current configuration generation.</p>`);return;}
 if(action==='client-details')return details(id);
 if(action==='subscription-qr')return subscriptionQR(id);
 if(action==='download-qr')return downloadQR(state.clients.find(c=>c.id===id),selectedSubscriptionFormat(target));
 if(action==='export'){const config=await api('export/'+id);download('nara-'+id.slice(0,8)+'.json',config);toast('Client configuration downloaded.');return;}
 if(action==='download-cert'){const t=state.tls.find(x=>x.id===id);return download(t.server_name+'.crt',t.certificate,'application/x-pem-file');}
 if(action==='copy-sub')return copySubscription(state.clients.find(x=>x.id===id),selectedSubscriptionFormat(target));
 if(action==='rotate-token'||action==='reset-traffic')return confirmAction(action==='rotate-token'?'Rotate subscription link':'Reset traffic usage',action==='rotate-token'?'The previous subscription link will stop working immediately. Previously downloaded configurations remain valid.':'Reset this account\'s traffic usage to zero? The account is reactivated automatically if its other limits allow access.',async()=>{await api(action,{id,revision:state.revision});await load();toast('Done.');});
 if(action==='move-rule'){
  const index=state.dns_rules.findIndex(r=>r.id===id);if(index<=0)return;
  // Explicit ordered update, validated atomically by the server.
  await api('reorder-rules',{revision:state.revision,id});await load();toast('Rule order saved and applied.');return;
 }
 if(action==='change-password')return editAdminCredentials();
}
async function submitPanelForm(event){
 const form=event.target;if(!['modal-form','login-form','settings-form','access-form','telegram-form','traffic-settings-form','traffic-alert-form','email-form'].includes(form.id))return;event.preventDefault();if(form.dataset.submitting==='true')return;form.dataset.submitting='true';form.setAttribute('aria-busy','true');const busy=$('#verification-status',form);if(busy)busy.textContent=form.dataset.busyMessage||'Checking your administrator credentials…';const submit=event.submitter||$('[type=submit]',form),label=submit?.textContent;if(submit){submit.disabled=true;submit.textContent=form.dataset.busyLabel||'Saving…';}
 try {
  if(form.id==='login-form'){const result=await api('login',Object.fromEntries(new FormData(form)));if(result.two_factor_required){$('#login-2fa').hidden=false;form.elements.code.required=true;form.elements.code.focus();$('#login-error').textContent='Enter your authenticator or recovery code.';return;}csrf=result.csrf;form.elements.password.value='';form.elements.code.value='';form.elements.code.required=false;$('#login-2fa').hidden=true;$('#login-error').textContent='';await boot();}
  else if(form.id==='modal-form'&&modalSubmit){$('#form-error').textContent='';const close=await modalSubmit(form);if(close!==false&&form.isConnected&&$('#modal-form')===form)$('#modal').close();}
  else if(form.id==='email-form'){saveEmailForm(form);}
  else if(form.id==='telegram-form'){await saveTelegram(form);}
  else if(form.id==='access-form'){await saveAccess(form);}
  else if(['traffic-settings-form','traffic-alert-form'].includes(form.id)){await saveTrafficSettings(form);}
  else if(form.id==='settings-form'){await saveSettings(form);}
 }catch(err){if(form.id==='modal-form'){const error=$('#form-error',form);if(error){error.textContent=err.message;if(err.uncertain&&form.classList.contains('verification-form')){const retry=document.createElement('button');retry.type='button';retry.className='btn sm';retry.dataset.action='integration-telegram-reload';retry.textContent='Load saved preferences';error.append(document.createElement('br'),retry);}error.tabIndex=-1;error.focus();}}else if(form.id==='login-form')$('#login-error').textContent=err.message;else toast(err.message,true);}finally{delete form.dataset.submitting;form.removeAttribute('aria-busy');if(busy)busy.textContent='';if(form.classList.contains('verification-form')){form.elements.current.value='';if(form.elements.code)form.elements.code.value='';}if(submit){submit.disabled=form.dataset.previewRequired==='true'&&!form.dataset.previewId;submit.textContent=label;}}
}
document.addEventListener('click',async event=>{const target=event.target.closest('[data-action]');if(!target)return;event.preventDefault();target.disabled=true;try{await handle(target.dataset.action,target);}catch(err){toast(err.message,true);}finally{target.disabled=false;}});

$('#modal').addEventListener('close',()=>{if(!$('#modal').open){modalSubmit=null;$('#modal-body').replaceChildren();}});
document.addEventListener('submit',submitPanelForm);
document.addEventListener('input',event=>{if(event.target.id==='client-search'){const pos=event.target.selectionStart;search=event.target.value;pageNumber=1;selectedClients.clear();render();const input=$('#client-search');input.focus();input.setSelectionRange(pos,pos);}});
document.addEventListener('change',event=>{if(event.target.id==='admin-avatar-file'){uploadAdminAvatar(event.target.files?.[0]).catch(error=>toast(error.message,true));return;}if(changeClientControl(event.target))return;if(event.target.matches('.subscription-format'))changeSubscriptionFormat(event.target);else if(event.target.id==='client-filter'){filter=event.target.value;pageNumber=1;render();}});
window.addEventListener('hashchange',()=>{if($('#modal').open)$('#modal').close();search='';filter='all';pageNumber=1;selectedClients.clear();$('.sidebar').classList.remove('open');render();});
$('#refresh').innerHTML=icon('refresh');$('#refresh').addEventListener('click',async()=>{try{await load();toast('Server data refreshed.');}catch(err){toast(err.message,true);}});
$('#logout').addEventListener('click',async()=>{try{await api('logout',{});showLogin();}catch(err){toast(err.message,true);}});
$('#mobile-menu').addEventListener('click',()=>$('.sidebar').classList.toggle('open'));
document.addEventListener('input',event=>{if(event.target.matches('#settings-form [name=skin],#settings-form [name=color_mode]'))previewAppearance();if(event.target.matches('#settings-form [name=time_zone]'))updateZonePreview();});
document.addEventListener('change',event=>{if(event.target.matches('#telegram-form [name=event],#telegram-form [name=summary_hour],#telegram-form [name=summary_minute]'))updateSummarySchedule();});
document.addEventListener('click',event=>{const anchor=event.target.closest('.settings-contents a');if(anchor){event.preventDefault();$(anchor.getAttribute('href'))?.scrollIntoView({behavior:'smooth',block:'start'});}if($('.sidebar').classList.contains('open')&&!event.target.closest('.sidebar,#mobile-menu'))$('.sidebar').classList.remove('open');});
$('#modal').addEventListener('close',()=>{if(!$('#modal').open){$('#modal-body').replaceChildren();modalSubmit=null;previewConfig=null;}});
let lastRefreshError=0;
setInterval(()=>{if(csrf&&!accessChangePending&&!document.hidden&&!$('#modal').open)load(true).catch(err=>{if(Date.now()-lastRefreshError>60000){lastRefreshError=Date.now();toast(err.message,true);}});},5000);
$('#content').innerHTML='<div class="loading"><span class="logo">N</span>Loading your server…</div>';
boot();
