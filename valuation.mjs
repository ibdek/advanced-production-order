// Manager's dated unit-cost records, not purchase prices or guessed averages.
export function dateKey(value){if(typeof value!=='string')return null;const m=value.match(/^(\d{4}-\d{2}-\d{2})(?:T.*)?$/);if(!m)return null;const d=new Date(m[1]+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===m[1]?m[1]:null;}
export function applicableCost(rows,key,date){
 if(!Array.isArray(rows)||!dateKey(date))throw Error('Unit cost records unavailable or invalid production date');
 const matches=rows.filter(r=>r.item?.inventoryItem===key).map(r=>r.item);
 if(matches.some(x=>!dateKey(x.date)))throw Error('Unrecognized cost date');
 const eligible=matches.filter(x=>dateKey(x.date)<=date).sort((a,b)=>dateKey(b.date).localeCompare(dateKey(a.date)));
 if(!eligible.length)throw Error('No dated inventory unit cost available');
 const first=eligible[0],day=dateKey(first.date);
 if(!Number.isFinite(first.unitCost)||first.unitCost<0||eligible.some(x=>dateKey(x.date)===day&&x.unitCost!==first.unitCost))throw Error('Invalid or conflicting unit costs');
 return {unitCost:first.unitCost,date:day};
}
export function batchMinor(quantity,unitCost){const n=Math.round(quantity*unitCost*100);if(!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(unitCost)||unitCost<0||!Number.isSafeInteger(n))throw Error('Invalid material quantity or cost');return n;}

 // Recalculated records are a separate proposed valuation schedule, not saved postings.
export function previewCost(saved,recalculated,key,date){
 if(Array.isArray(recalculated)&&recalculated.some(x=>x?.inventoryItem===key&&(!dateKey(x.date)||dateKey(x.date)<=date))){
  return {...applicableCost(recalculated.map(item=>({item})),key,date),source:'Recalculated estimate'};
 }
 return {...applicableCost(saved,key,date),source:'Saved unit cost'};
}
