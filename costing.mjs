// Allocate actual batch material quantities and costs using explicit consumption drivers.
const positive = (v, label) => { if(typeof v !== 'number' || !Number.isFinite(v) || v <= 0) throw Error(label+' must be positive'); return v; };
export function allocate(outputs, materials) {
 if(!Array.isArray(outputs)||!outputs.length||!Array.isArray(materials)||!materials.length) throw Error('Outputs and materials required');
 const ids=new Set();
 for(const o of outputs){if(typeof o.id!=='string'||!o.id||ids.has(o.id)) throw Error('Unique output IDs required');ids.add(o.id);positive(o.quantity,'Output quantity');}
 const totals=outputs.map(o=>({id:o.id,quantity:o.quantity,costMinor:0}));
 let batchCost=0; const seen=new Set();
 const lines=materials.map(m=>{
  if(typeof m.id!=='string'||!m.id||seen.has(m.id))throw Error('Unique material IDs required');seen.add(m.id);
  positive(m.quantity,'Material quantity');
  if(!Number.isSafeInteger(m.costMinor)||m.costMinor<0)throw Error('Invalid material cost');
  batchCost+=m.costMinor;if(!Number.isSafeInteger(batchCost))throw Error('Batch cost exceeds precision');
  if(!m.drivers||typeof m.drivers!=='object'||Array.isArray(m.drivers))throw Error('Explicit drivers required');
  for(const id of Object.keys(m.drivers))if(!ids.has(id))throw Error('Unknown output driver');
  const weights=outputs.map(o=>{
   if(!Object.hasOwn(m.drivers,o.id))throw Error('Missing driver for '+o.id);
   const d=m.drivers[o.id];if(typeof d!=='number'||!Number.isFinite(d)||d<0)throw Error('Invalid driver');
   if(m.basis==='bom'||m.basis==='units')return d*o.quantity;
   if(m.basis==='weight')return d===0?0:d*o.quantity*positive(o.weight,'Unit weight');
   throw Error('Unknown allocation basis');
  });
  const sum=positive(weights.reduce((a,b)=>a+b,0),'Total driver');
  const exact=weights.map(w=>m.costMinor*(w/sum));
  const cents=exact.map(Math.floor);
  const remainder=m.costMinor-cents.reduce((a,b)=>a+b,0);
  if(remainder<0||remainder>outputs.length)throw Error('Allocation precision exceeded');
  const rank=weights.map((w,i)=>({i,w,f:exact[i]-cents[i]})).filter(x=>x.w>0).sort((a,b)=>b.f-a.f||a.i-b.i);
  if(remainder>rank.length)throw Error('Allocation precision exceeded');
  for(let i=0;i<remainder;i++)cents[rank[i].i]++;
  const allocations=outputs.map((o,i)=>{totals[i].costMinor+=cents[i];return {id:o.id,quantity:m.quantity*(weights[i]/sum),costMinor:cents[i],share:weights[i]/sum};});
  return {id:m.id,unit:m.unit,basis:m.basis,allocations};
 });
 return {batchCostMinor:batchCost,outputs:totals.map(o=>({...o,unitCostMinor:o.costMinor/o.quantity})),materials:lines};
}
