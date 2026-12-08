import {allocate} from './costing.mjs';
import {importRecipe,consolidate} from './bom.mjs';
import {previewCost,batchMinor} from './valuation.mjs';
let costRows=null,recalculatedRows=null;
window.addEventListener('apo-recalculated-costs',e=>{recalculatedRows=e.detail;invalidate();updateCosts();});
window.addEventListener('apo-costs',e=>{costRows=e.detail;render();});
let inventory=null,history=[],recipes=new Map();
let imported=false;
let combined=true;
const drafts=new Map();
function clearImported(){if(imported){materials=[];imported=false;}}
window.addEventListener('apo-history',e=>{history=e.detail;recipes.clear();drafts.clear();clearImported();for(const o of outputs)o.source='';render();});
let next=0;
const id=()=>String(++next);
let outputs=[{id:id(),name:'Chocolate Cake',quantity:20,weight:15},{id:id(),name:'Vanilla Cake',quantity:30,weight:10},{id:id(),name:'Cookies',quantity:50,weight:7}];
const make=(name,quantity,cost,basis,drivers)=>({id:id(),name,quantity,cost,basis,unit:'g',drivers:Object.fromEntries(outputs.map((o,i)=>[o.id,drivers[i]]))});
let materials=[make('Flour',510,100000,'bom',[8,5,4])];
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const $=x=>document.getElementById(x);
function invalidate(){$('result').replaceChildren();$('error').textContent='';}
function field(title,obj,key,type='text'){const l=el('label',title),i=el('input');i.type=type;i.value=obj[key]??'';if(type==='number'){i.step='any';i.min='0';}i.addEventListener('input',()=>{obj[key]=type==='number'?(i.value===''?NaN:Number(i.value)):i.value;if(key==='quantity'&&outputs.includes(obj)&&imported){clearImported();document.getElementById('materials').replaceChildren();}invalidate();updateCosts();});l.append(i);return l;}
function itemField(title,obj,isMaterial=false){
 if(!inventory)return field(title,obj,'name');
 const l=el('label',title),s=el('select'),empty=el('option','Select inventory item');empty.value='';s.append(empty);
 for(const item of inventory){const o=el('option',item.code?item.code+' — '+item.name:item.name);o.value=item.key;s.append(o);}
 s.value=obj.itemKey||'';s.onchange=()=>{const item=inventory.find(x=>x.key===s.value);obj.itemKey=item?.key||'';obj.name=item?.name||'';if(isMaterial){obj.unit=item?.unit||'';obj.cost=NaN;for(const o of outputs)obj.drivers[o.id]=combined?1:NaN;}else {recipes.delete(obj.id);drafts.delete(obj.id);obj.source='';clearImported();for(const m of materials)m.drivers[obj.id]=combined?1:NaN;}render();};l.append(s);return l;
}
window.addEventListener('apo-inventory',e=>{inventory=e.detail;combined=true;recipes.clear();drafts.clear();imported=false;outputs=[{id:id(),name:'',quantity:1,weight:NaN}];materials=[];render();});
function costField(m){if(!inventory)return field('Sample batch cost',m,'cost','number');const l=el('label','Manager unit cost / batch estimate');const p=el('output');p.dataset.costLine=m.id;l.append(p);return l;}
function updateCosts(){for(const m of materials){const p=[...document.querySelectorAll('[data-cost-line]')].find(x=>x.dataset.costLine===m.id);if(!p)continue;try{const c=previewCost(costRows,recalculatedRows,m.itemKey,$('productionDate').value);p.textContent=c.unitCost.toLocaleString(undefined,{maximumFractionDigits:8})+' / '+(m.unit||'inventory unit')+' · '+c.date+' · '+c.source+' · Batch '+(batchMinor(m.quantity,c.unitCost)/100).toFixed(2);}catch(e){p.textContent=e.message;}}}
function button(text,fn){const b=el('button',text);b.type='button';b.className='remove';b.onclick=fn;return b;}
function recipeField(o){
 const l=el('label','Recipe source'),s=el('select');
 const add=(v,t)=>{const opt=el('option',t);opt.value=v;s.append(opt);};
 add('','Choose recipe');add('manual','Create / edit BOM');
 let count=0;
 for(const [i,row] of history.entries()){const p=row.item;if(p?.finishedInventoryItem!==o.itemKey)continue;count++;add(String(i),(p.date||'Undated')+' · '+(p.reference||'No reference')+' · Qty '+p.qty);}
 s.disabled=!o.itemKey;s.value=o.source??'';
 s.onchange=()=>{clearImported();recipes.delete(o.id);o.source='';try{if(s.value==='manual'){o.source='manual';if(!drafts.has(o.id))drafts.set(o.id,[{key:'',qty:NaN}]);}else if(s.value!==''){recipes.set(o.id,importRecipe(history[Number(s.value)],o.itemKey,inventory));o.source=s.value;}render();}catch(e){render();$('error').textContent=e.message;}};
 l.append(s,el('small',count+' matching historical orders'));return l;
}
function manualEditor(o){
 const box=el('div');box.className='material';box.append(el('h3','BOM for '+o.name),el('p','Enter raw material quantity per one finished unit, in its Manager inventory unit. Recipe is held in this session only.'));
 const rows=drafts.get(o.id)||[];const dirty=()=>{recipes.delete(o.id);clearImported();$('materials').replaceChildren();invalidate();};
 for(const line of rows){const row=el('div');row.className='line';const l=el('label','Raw material'),s=el('select');const blank=el('option','Select material');blank.value='';s.append(blank);for(const i of inventory.filter(i=>i.key!==o.itemKey)){const opt=el('option',i.name+(i.unit?' ('+i.unit+')':''));opt.value=i.key;s.append(opt);}s.value=line.key;s.onchange=()=>{line.key=s.value;dirty();};l.append(s);const q=el('label','Quantity per finished unit'),input=el('input');input.type='number';input.min='0';input.step='any';input.value=Number.isFinite(line.qty)?line.qty:'';input.oninput=()=>{line.qty=input.value===''?NaN:Number(input.value);dirty();};q.append(input);row.append(l,q,button('Remove',()=>{rows.splice(rows.indexOf(line),1);dirty();render();}));box.append(row);}
 box.append(button('Add BOM material',()=>{rows.push({key:'',qty:NaN});dirty();render();}));
 const save=el('button',recipes.has(o.id)?'Recipe ready — update':'Use this BOM');save.type='button';save.onclick=()=>{try{const map=new Map();if(!rows.length)throw Error('Add at least one material');for(const l of rows){if(!inventory.some(i=>i.key===l.key)||l.key===o.itemKey||!Number.isFinite(l.qty)||l.qty<=0)throw Error('Select valid materials and positive quantities');if(map.has(l.key))throw Error('Duplicate BOM material');map.set(l.key,l.qty);}clearImported();recipes.set(o.id,map);render();}catch(e){$('error').textContent=e.message;}};box.append(save);return box;
}
const generate=el('button','Generate materials from selected recipes');generate.type='button';generate.hidden=true;$('addOutput').after(generate);generate.onclick=()=>{try{const lines=consolidate(outputs,recipes,inventory);materials=lines.map(x=>({id:id(),itemKey:x.item.key,name:x.item.name,unit:x.item.unit||'unit',quantity:x.quantity,cost:NaN,basis:'bom',drivers:x.drivers}));imported=true;render();}catch(e){$('error').textContent=e.message;}};
function render(){generate.hidden=!inventory||combined;mode.value=combined?'combined':'recipes';invalidate();$('outputs').replaceChildren();$('materials').replaceChildren();
 for(const o of outputs){const row=el('div');row.className='line';row.append(itemField('Finished item',o),field('Quantity',o,'quantity','number'),field('Unit weight (same unit)',o,'weight','number'));if(inventory&&!combined)row.append(recipeField(o));row.append(button('Remove',()=>{clearImported();recipes.delete(o.id);drafts.delete(o.id);outputs=outputs.filter(x=>x!==o);for(const m of materials)delete m.drivers[o.id];render();}));$('outputs').append(row);if(inventory&&!combined&&o.source==='manual')$('outputs').append(manualEditor(o));}
 for(const m of materials){const box=el('div');box.className='material';const row=el('div');row.className='line';const label=el('label','Allocation basis'),select=el('select');for(const [v,t] of (combined?[['weight','Shared by finished weight'],['units','Shared by output quantity']]:[['bom','BOM consumption'],['weight','Finished weight'],['units','Output units']])){const opt=el('option',t);opt.value=v;select.append(opt);}select.value=m.basis;select.onchange=()=>{m.basis=select.value;invalidate();};label.append(select);row.append(itemField('Material',m,true),field('Actual quantity',m,'quantity','number'),field('Inventory unit',m,'unit'),costField(m),label,button('Remove',()=>{materials=materials.filter(x=>x!==m);render();}));box.append(row);const drivers=el('div');drivers.className='line';for(const o of outputs){if(combined){const l=el('label',o.name||'Unnamed output'),c=el('input');c.type='checkbox';c.checked=m.drivers[o.id]===1;c.onchange=()=>{m.drivers[o.id]=c.checked?1:0;invalidate();};l.append(c);drivers.append(l);}else drivers.append(field(o.name||'Unnamed output',m.drivers,o.id,'number'));}box.append(drivers);$('materials').append(box);}
 updateCosts();
}
$('addOutput').onclick=()=>{clearImported();const o={id:id(),name:'',quantity:1,weight:NaN};outputs.push(o);for(const m of materials)m.drivers[o.id]=combined?1:NaN;render();};
$('addMaterial').onclick=()=>{materials.push(make('',NaN,NaN,combined?'weight':'bom',outputs.map(()=>combined?1:NaN)));render();};
$('currency').oninput=invalidate;
const now=new Date();$('productionDate').value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');$('productionDate').onchange=()=>{invalidate();updateCosts();};
$('calculate').onclick=()=>{invalidate();try{if(inventory&&(outputs.some(o=>!o.itemKey)||materials.some(m=>!m.itemKey)||new Set(outputs.map(o=>o.itemKey)).size!==outputs.length||new Set(materials.map(m=>m.itemKey)).size!==materials.length))throw Error('Select unique Manager items for each output and material');if(inventory&&materials.some(m=>outputs.some(o=>o.itemKey===m.itemKey)))throw Error('A finished item cannot also be a raw material in the same batch');if(outputs.some(o=>!o.name.trim())||materials.some(m=>!m.name.trim()||(!inventory&&!m.unit.trim())))throw Error('Item names and material units required');const currency=$('currency').value.toUpperCase();if(!/^[A-Z]{3}$/.test(currency))throw Error('Enter a three-letter currency code');const money=n=>new Intl.NumberFormat(undefined,{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);const r=allocate(outputs,materials.map(m=>{if(inventory){try{return {...m,unit:m.unit||'inventory unit',costMinor:batchMinor(m.quantity,previewCost(costRows,recalculatedRows,m.itemKey,$('productionDate').value).unitCost)};}catch(e){throw Error(m.name+': '+e.message);}}if(!Number.isFinite(m.cost)||m.cost<0||Math.abs(m.cost*100-Math.round(m.cost*100))>1e-6)throw Error('Use nonnegative costs with at most two decimals');return {...m,costMinor:Math.round(m.cost*100)};}));const root=$('result');root.append(el('h3','Total material cost: '+money(r.batchCostMinor)));if(inventory)root.append(el('p','Estimate only. Sources: '+materials.map(m=>m.name+' — '+previewCost(costRows,recalculatedRows,m.itemKey,$('productionDate').value).source).join('; ')+'. Recalculated costs are not saved accounting entries.'));const table=(headers,rows)=>{const wrap=el('div');wrap.className='scroll';const t=el('table');const head=el('tr');for(const h of headers)head.append(el('th',h));t.append(head);for(const cells of rows){const tr=el('tr');for(const c of cells)tr.append(el('td',String(c)));t.append(tr);}wrap.append(t);root.append(wrap);};table(['Finished good','Quantity','Total cost','Unit cost'],r.outputs.map(o=>[outputs.find(x=>x.id===o.id).name,o.quantity,money(o.costMinor),money(o.unitCostMinor)]));root.append(el('h3','Material allocation detail'));table(['Material','Finished good','Allocated quantity','Share','Cost'],r.materials.flatMap(m=>m.allocations.map(a=>[materials.find(x=>x.id===m.id).name,outputs.find(x=>x.id===a.id).name,a.quantity.toPrecision(8)+' '+m.unit,(a.share*100).toFixed(2)+'%',money(a.costMinor)])));}catch(e){$('error').textContent=e.message;}};
const mode=$('bomMode');mode.onchange=()=>{if(materials.length&&!window.confirm('Changing BOM mode clears material lines. Continue?')){mode.value=combined?'combined':'recipes';return;}combined=mode.value==='combined';materials=[];imported=false;render();};
combined=true;materials=[make('Flour',510,100000,'weight',[1,1,1])];for(const o of outputs)o.weight=Number(o.weight);
render();