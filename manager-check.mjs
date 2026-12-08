// Read-only Manager API4 connectivity diagnostic. No data leaves the iframe.
const button=document.getElementById('managerCheck');
const status=document.getElementById('managerStatus');
function request(path){
 return new Promise((resolve,reject)=>{
  if(window.parent===window)return reject(new Error('Open APO inside Manager.'));
  let origin;
  try{origin=new URL(document.referrer).origin;if(origin==='null')throw Error();}catch{return reject(new Error('Manager parent origin unavailable.'));}
  const requestId=crypto.randomUUID();
  let timer;
  const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',receive);};
  function receive(event){
   if(event.source!==window.parent||event.origin!==origin||event.data?.type!=='api-request-response'||event.data?.requestId!==requestId)return;
   cleanup();resolve(event.data.body);
  }
  window.addEventListener('message',receive);
  timer=setTimeout(()=>{cleanup();reject(new Error('No matching Manager response within 10 seconds.'));},10000);
  window.parent.postMessage({type:'api-request',method:'GET',path,requestId},origin);
 });
}
button.onclick=async()=>{
 button.disabled=true;status.textContent='Checking read-only API connection…';
 try{
  const body=await request('/api4/bank-or-cash-accounts');
  if(!Array.isArray(body))throw Error('Manager replied, but the response was not the expected list. Check API permissions or response schema.');
  status.textContent='Manager responded with a list. Read-only API bridge verified; no records changed.';
 }catch(e){status.textContent=e.message;}finally{button.disabled=false;}
};