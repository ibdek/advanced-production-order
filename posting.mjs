// Explicit test-business posting only. Never automatically retry an ambiguous write.
export function matches(p,q){
 const norm=x=>String(x??'').trim().toLowerCase();
 const lines=x=>Array.isArray(x.billOfMaterials)?x.billOfMaterials.map(l=>[l.billOfMaterials,l.qty]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))):[];
 const a=lines(p),b=lines(q);
 return norm(p.reference)===norm(q.reference)&&String(p.date).slice(0,10)===q.date&&p.finishedInventoryItem===q.finishedInventoryItem&&p.qty===q.qty&&String(p.description??'')===q.description&&a.length===b.length&&a.every((l,i)=>l[0]===b[i][0]&&Math.abs(l[1]-b[i][1])<=1e-10*Math.max(1,Math.abs(b[i][1])));
}
export async function submitPlan(plans,request,notify=()=>{}){
 if(!plans.length)throw Error('Empty plan');
 const norm=x=>String(x??'').trim().toLowerCase();
 if(new Set(plans.map(p=>norm(p.reference))).size!==plans.length)throw Error('Duplicate plan references');
 async function scan(){
  const r=await request('GET','/api4/production-order-batch');
  const b=typeof r.body==='string'?JSON.parse(r.body):r.body;
  if(r.status!==200||!Array.isArray(b?.items)||b.total!==b.items.length)throw Error('Cannot verify complete production history; posting blocked');
  return b.items.map(x=>x.item);
 }
 function classify(rows,p){const found=rows.filter(x=>norm(x?.reference)===norm(p.reference));if(!found.length)return false;if(found.length!==1||!matches(found[0],p))throw Error('Conflicting existing reference: '+p.reference);return true;}
 let rows=await scan();for(const p of plans)classify(rows,p);
 const done=[];
 for(const p of plans){
  rows=await scan();if(classify(rows,p)){done.push(p.reference);notify(done.slice());continue;}
  let response;try{response=await request('POST','/api4/production-order',{...p,automaticReference:false,addNonInventoryCostIntoProduction:false});}catch(e){throw Error('Uncertain write for '+p.reference+'. Stop and verify Manager history before retrying. Verified: '+done.join(', '));}
  if(!(response.status>=200&&response.status<300))throw Error('Manager HTTP '+response.status+' for '+p.reference+'. Stop and inspect native orders. Verified: '+done.join(', '));
  rows=await scan();if(!classify(rows,p))throw Error('Write acknowledged but not reconciled for '+p.reference+'. Do not retry blindly.');
  done.push(p.reference);notify(done.slice());
 }
 return done;
}
