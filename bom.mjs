export function importRecipe(row, finishedKey, inventory){
 const p=row?.item;
 if(!p||p.finishedInventoryItem!==finishedKey||!Number.isFinite(p.qty)||p.qty<=0||!Array.isArray(p.billOfMaterials)||!p.billOfMaterials.length)throw Error('Invalid source production order');
 const lines=new Map();
 for(const l of p.billOfMaterials){
  const key=l.billOfMaterials,q=l.qty;
  if(key===finishedKey||!inventory.some(i=>i.key===key)||!Number.isFinite(q)||q<=0)throw Error('Source contains unavailable, self-consuming or nonpositive material; review manually');
  lines.set(key,(lines.get(key)||0)+q/p.qty);
 }
 return lines;
}
export function consolidate(outputs,recipes,inventory){
 if(!outputs.length||new Set(outputs.map(o=>o.itemKey)).size!==outputs.length)throw Error('Select unique finished items');
 const result=new Map();
 for(const o of outputs){
  if(!Number.isFinite(o.quantity)||o.quantity<=0)throw Error('Enter positive output quantities');
  const recipe=recipes.get(o.id);if(!recipe?.size)throw Error('Choose a source recipe for '+o.name);
  for(const [key,q] of recipe){
   const item=inventory.find(i=>i.key===key);if(!item)throw Error('Material unavailable');
   if(outputs.some(x=>x.itemKey===key))throw Error('Intermediate production requires separate batches');
   if(!result.has(key))result.set(key,{item,quantity:0,drivers:Object.fromEntries(outputs.map(x=>[x.id,0]))});
   const line=result.get(key);line.drivers[o.id]=q;line.quantity+=q*o.quantity;
   if(!Number.isFinite(line.quantity))throw Error('Material quantity exceeds precision');
  }
 }
 return [...result.values()];
}
