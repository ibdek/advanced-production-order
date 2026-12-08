// Read-only diagnostic. Only response types and counts are displayed, never accounting values.
const button=document.getElementById('managerCheck');
const status=document.getElementById('managerStatus');
const trusted=o=>{try{const u=new URL(o);return u.protocol==='https:'&&(u.hostname==='manager.cloud'||u.hostname.endsWith('.manager.cloud'));}catch{return false;}};
function bridge(path){
 return new Promise((resolve,reject)=>{
  if(window.parent===window)return reject(Error('Open APO inside Manager.'));
  const requestId=crypto.randomUUID();let timer;
  function cleanup(){clearTimeout(timer);window.removeEventListener('message',receive);}
  function receive(e){
   if(e.source!==window.parent||!trusted(e.origin)||e.data?.requestId!==requestId||typeof e.data?.type!=='string'||!e.data.type.endsWith('-response'))return;
   cleanup();resolve(e.data);
  }
  window.addEventListener('message',receive);
  timer=setTimeout(()=>{cleanup();reject(Error('No matching Manager bridge response.'));},10000);
  let target='*';try{const o=new URL(document.referrer).origin;if(trusted(o))target=o;}catch{}
  window.parent.postMessage({type:'api-request',method:'GET',path,requestId},target);
 });
}
function decode(v){if(typeof v==='string'){try{return JSON.parse(v);}catch{}}return v;}
const safeKeys=['body','data','result','response','items','records','rows','results','value','accounts','inventoryItems','inventory-items','list','status','statusCode','error','success','ok','type','requestId','total','count','next','pagination'];
function shape(v,depth=0){
 v=decode(v);
 if(v===null)return 'null';if(Array.isArray(v))return 'array('+v.length+')';
 if(typeof v!=='object')return typeof v;
 if(depth>=3)return 'object';
 const keys=Object.keys(v),known=keys.filter(k=>safeKeys.includes(k));
 return 'object{'+known.map(k=>k+':'+((k==='status'||k==='statusCode')&&Number.isInteger(v[k])?v[k]:shape(v[k],depth+1))).join(', ')+(keys.length>known.length?', '+(keys.length-known.length)+' other fields':'')+'}';
}
button.onclick=async()=>{
 button.disabled=true;status.textContent='APO diagnostic v0.5 · Checking…';
 const lines=[];
 try{
 for(const [label,path] of [['Inventory','/api4/inventory-item-batch'],['Accounts','/api4/bank-or-cash-account-batch']]){
  try{const response=await bridge(path);lines.push(label+': '+shape(response)); if(label==='Inventory' && response.status>=200 && response.status<300){const body=decode(response.body); const sample=Array.isArray(body)?body[0]:null; if(sample && typeof sample==='object'){const allowed=['Key','Name','Code','UnitName','BillOfMaterials','key','name','code','unitName','billOfMaterials','InventoryItem','inventoryItem','Quantity','quantity','Lines','lines','Id','id'];lines.push('Inventory record fields: '+Object.keys(sample).filter(k=>allowed.includes(k)).join(', '));}}}catch(e){lines.push(label+': '+e.message);}
  status.textContent='APO diagnostic v0.5 · '+lines.join(' | ');
 }
 }finally{button.disabled=false;}
};