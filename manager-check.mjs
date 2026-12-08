// Read-only diagnostic for Manager hosted custom buttons and external iframes.
const button=document.getElementById('managerCheck');
const status=document.getElementById('managerStatus');
const trusted=o=>{try{const u=new URL(o);return u.protocol==='https:'&&(u.hostname==='manager.cloud'||u.hostname.endsWith('.manager.cloud'));}catch{return false;}};
async function direct(){
 const q=new URL(location.href).searchParams.get('q');
 if(!q)throw Error('Same-origin Manager page has no q context parameter.');
 const url=new URL('/api4/bank-or-cash-accounts',location.origin);url.searchParams.set('q',q);
 const r=await fetch(url,{credentials:'same-origin',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Manager direct API returned HTTP '+r.status);
 if(!r.headers.get('content-type')?.includes('json'))throw Error('Manager direct API did not return JSON');
 return r.json();
}
function bridge(){
 return new Promise((resolve,reject)=>{
  if(window.parent===window)return reject(Error('Open APO inside Manager.'));
  const requestId=crypto.randomUUID();let timer;
  function cleanup(){clearTimeout(timer);window.removeEventListener('message',receive);}
  function receive(e){
   if(e.source!==window.parent||!trusted(e.origin)||e.data?.requestId!==requestId||typeof e.data?.type!=='string'||!e.data.type.endsWith('-response'))return;
   cleanup();resolve(e.data.body);
  }
  window.addEventListener('message',receive);
  timer=setTimeout(()=>{cleanup();reject(Error('No matching Manager bridge response. Mode: external iframe.'));},10000);
  // Official protocol: only a read-only path and random correlation ID are sent.
  window.parent.postMessage({type:'api-request',method:'GET',path:'/api4/bank-or-cash-accounts',requestId},'*');
 });
}
button.onclick=async()=>{
 button.disabled=true;const mode=trusted(location.origin)?'Manager same-origin':'External iframe';
 status.textContent='APO diagnostic v0.3 · '+mode+' · Checking…';
 try{
  const body=await (trusted(location.origin)?direct():bridge());
  if(!Array.isArray(body))throw Error('Response received but expected list was not returned.');
  status.textContent='APO diagnostic v0.3 · '+mode+' · Connection verified. No records changed.';
 }catch(e){status.textContent='APO diagnostic v0.3 · '+mode+' · '+e.message;}finally{button.disabled=false;}
};