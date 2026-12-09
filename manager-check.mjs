// Read-only diagnostic. Only response types and counts are displayed, never accounting values.
const button=document.getElementById('managerCheck');
const status=document.getElementById('managerStatus');
const trusted=o=>{try{const u=new URL(o);return u.protocol==='https:'&&(u.hostname==='manager.cloud'||u.hostname.endsWith('.manager.cloud'));}catch{return false;}};
function bridge(path,method='GET',body){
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
  if(method!=='GET'&&target==='*'){cleanup();reject(Error('Trusted Manager origin unavailable; write blocked'));return;}window.parent.postMessage({type:'api-request',method,path,requestId,...(body===undefined?{}:{body})},target);
 });
}
window.apoRequest=(method,path,body)=>bridge(path,method,body);
function decode(v){return typeof v==='string'?JSON.parse(v):v;}
const allowed=['billofmaterial','billofmaterialsquantity','billofmaterialsitem','billofmaterialsitems','inventoryitemkey','unitprice','productionqty','key','id','name','code','itemname','itemcode','unitname','unit','billofmaterials','bom','qty','quantity','inventoryitem','inactive','data','value','object','item','fields','unitcost','cost','date','amount','productionstage','lines','hasbillofmaterials','productionquantity','yield','total','items','skip','take','limit','offset','page','pagesize','next','pagination'];
function fields(v,depth=0){if(!v||typeof v!=='object')return typeof v;if(depth>6)return 'object';if(Array.isArray(v))return 'array('+v.length+')'+(v.length?' '+fields(v[0],depth+1):'');return '{'+Object.keys(v).filter(k=>allowed.includes(k.toLowerCase())).map(k=>k+':'+fields(v[k],depth+1)).join(', ')+'; '+Object.keys(v).length+' fields}';}
function get(row,names){for(const k of Object.keys(row))if(names.includes(k.toLowerCase()))return row[k];}
function normalize(row){const nested=get(row,['data','value','object','item']);const r=nested&&typeof nested==='object'&&!Array.isArray(nested)?nested:row;const key=get(row,['key','id'])??get(r,['key','id']);const name=get(r,['itemname','name']);const code=get(r,['itemcode','code']);const inactive=get(r,['inactive']);if(typeof key!=='string'||typeof name!=='string'||!name.trim())return null;return {key,name,unit:typeof get(r,['unitname','unit'])==='string'?get(r,['unitname','unit']):'',code:typeof code==='string'?code:'',inactive:inactive===true};}
// Display schema names only, never record values. Inspect all records, not just the first.
function schema(rows){
 const map=new Map();
 function walk(v,path,depth){if(depth>5||v===null||v===undefined)return;const t=Array.isArray(v)?'array':typeof v;if(path){if(!map.has(path))map.set(path,new Set());map.get(path).add(t);}
 if(Array.isArray(v)){for(const x of v.slice(0,30))walk(x,path+'[]',depth+1);}
 else if(t==='object'){for(const [k,x] of Object.entries(v)){if(!/^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(k))continue;walk(x,path?path+'.'+k:k,depth+1);}}
 }
 for(const row of rows.slice(0,100))walk(row,'',0);
 return [...map].map(([k,v])=>k+': '+[...v].join('/')).sort().join('\n');
}
function showSchema(title,rows){const d=document.createElement('details');const s=document.createElement('summary');s.textContent=title;const p=document.createElement('pre');p.style.whiteSpace='pre-wrap';p.textContent=schema(rows);d.append(s,p);panel.append(d);}
const panel=document.createElement('div');status.after(panel);
async function valuationProbe(active){
 const box=document.createElement('div');box.className='material';panel.append(box);
 const title=document.createElement('h3');title.textContent='Inventory valuation diagnostic';box.append(title);
 const select=document.createElement('select');for(const i of active){const o=document.createElement('option');o.value=i.key;o.textContent=i.name;select.append(o);}box.append(select);
 const run=document.createElement('button');run.textContent='Inspect selected item valuation';run.type='button';box.append(run);
 const out=document.createElement('pre');out.style.whiteSpace='pre-wrap';box.append(out);
 run.onclick=async()=>{run.disabled=true;out.textContent='Checking…';const lines=[];try{
 for(const path of ['/api4/recalculated-inventory-unit-costs','/api4/inventory-item-view?key='+encodeURIComponent(select.value)]){
 try{const res=await bridge(path);const b=decode(res.body);lines.push(path.split('?')[0]+' HTTP '+res.status+'\n'+schema([b])); if(path.includes('inventory-item-view')&&res.status===200){lines.push('View title: '+String(b.title||'')+'\nFields:\n'+(Array.isArray(b.fields)?b.fields.map(x=>String(x.key||'')+' | '+String(x.label||'')+' | '+String(x.text||'')).join('\n'):'none')+'\nColumns:\n'+JSON.stringify(b.table?.columns||[]).slice(0,4000));}}catch(e){lines.push(path.split('?')[0]+': '+e.message);}out.textContent=lines.join('\n\n');}
 }finally{run.disabled=false;}};
}
// Probe documented report collections, then inspect existing report views without creating reports.
function reportProbe(){
 const box=document.createElement('div');box.className='material';panel.append(box);
 const title=document.createElement('h3');title.textContent='Inventory valuation reports';box.append(title);
 const run=document.createElement('button');run.type='button';run.textContent='Find valuation reports';box.append(run);
 const out=document.createElement('pre');out.style.whiteSpace='pre-wrap';box.append(out);
 run.onclick=async()=>{run.disabled=true;out.textContent='Checking…';const lines=[];try{
 for(const resource of ['inventory-value-summary','inventory-quantity-summary','inventory-costing-calculation-worksheet']){
 try{const res=await bridge('/api4/'+resource+'-batch');const b=decode(res.body);lines.push(resource+' HTTP '+res.status+' · '+(Array.isArray(b?.items)?b.items.length+' reports returned':'unexpected response')+'\n'+schema([b]));
 if(res.status===200&&Array.isArray(b?.items)&&b.items.length){const row=b.items[0];if(typeof row.key==='string'&&row.key){const view=await bridge('/api4/'+resource+'-view?key='+encodeURIComponent(row.key));const v=decode(view.body);lines.push(resource+' view HTTP '+view.status+'\n'+schema([v]));if(view.status===200){const cols=v?.table?.columns;lines.push('Column labels: '+(Array.isArray(cols)?cols.map(c=>typeof c==='string'?c:String(c?.label??c?.text??c?.title??c?.name??c?.key??'unlabelled')).join(' | '):'none'));}}}
 }catch(e){lines.push(resource+': '+e.message);}out.textContent=lines.join('\n\n');}
 }finally{run.disabled=false;}};
}
button.textContent='Load Manager inventory';
button.onclick=async()=>{
 button.disabled=true;panel.replaceChildren();window.dispatchEvent(new CustomEvent('apo-costs',{detail:null}));window.dispatchEvent(new CustomEvent('apo-recalculated-costs',{detail:null}));window.dispatchEvent(new CustomEvent('apo-history',{detail:[]}));status.textContent='APO diagnostic v0.18 · Loading inventory…';
 try{
 const response=await bridge('/api4/inventory-item-batch');
 if(response.status!==200)throw Error('Inventory HTTP '+response.status);
 const body=decode(response.body);if(!Array.isArray(body?.items))throw Error('Expected body.items');
 const rows=body.items.map(normalize);const valid=rows.filter(Boolean);const active=valid.filter(r=>!r.inactive);
 status.textContent='APO diagnostic v0.18 · Inventory HTTP 200 · '+body.items.length+' returned · '+valid.length+' recognized · '+active.length+' active · Total '+(Number.isFinite(body.total)?body.total:'unknown')+' · Schema '+fields(body);
 const label=document.createElement('label');label.textContent='Live inventory selector — read-only preview';const select=document.createElement('select');const placeholder=document.createElement('option');placeholder.textContent='Select an inventory item';placeholder.value='';select.append(placeholder);
 for(const r of active.sort((a,b)=>a.name.localeCompare(b.name))){const option=document.createElement('option');option.value=r.key;option.textContent=r.code?r.code+' — '+r.name:r.name;select.append(option);}select.disabled=!active.length;label.append(select);panel.append(label);
 showSchema('Inventory schema — field names only',body.items);await valuationProbe(active);reportProbe();
 const note=document.createElement('p');note.textContent='Inventory loaded. Use the button below to replace the sample form with live item selectors. Existing draft entries will be cleared.';panel.append(note);
 const use=document.createElement('button');use.type='button';use.textContent='Use live inventory in production form';use.disabled=!active.length||valid.length!==body.items.length||body.total!==body.items.length;use.onclick=()=>{window.dispatchEvent(new CustomEvent('apo-inventory',{detail:active}));use.disabled=true;note.textContent='Live inventory enabled. Enter batch quantities; costs use dated Manager records when available.';};panel.append(use);
 try{const history=await bridge('/api4/production-order-batch');const h=decode(history.body);const p=document.createElement('p');p.textContent='Production order history HTTP '+history.status+' · '+(Array.isArray(h?.items)?h.items.length+' returned, total '+(Number.isFinite(h.total)?h.total:'unknown'):'unexpected response');panel.append(p);if(history.status===200&&Array.isArray(h?.items)){showSchema('Production order schema — field names only',h.items);window.dispatchEvent(new CustomEvent('apo-history',{detail:h.items}));const counts=new Map();for(const row of h.items){const key=row.item?.finishedInventoryItem;const item=active.find(i=>i.key===key);const label=item?item.name:'Unmatched inventory identifier';counts.set(label,(counts.get(label)||0)+1);}const d=document.createElement('details'),s=document.createElement('summary'),p=document.createElement('p');s.textContent='Historical orders by finished product';p.textContent=[...counts].map(([name,n])=>name+': '+n).join(' | ');d.append(s,p);panel.append(d);}}catch{const p=document.createElement('p');p.textContent='Production order history unavailable.';panel.append(p);}
 try{const cost=await bridge('/api4/inventory-unit-cost-batch');const p=document.createElement('p');const cb=decode(cost.body);if(cost.status===200&&Array.isArray(cb?.items)&&cb.total===cb.items.length){window.dispatchEvent(new CustomEvent('apo-costs',{detail:cb.items}));p.textContent='Manager unit cost records loaded: '+cb.items.length+' · Exact item matches: '+cb.items.filter(x=>active.some(i=>i.key===x.item?.inventoryItem)).length; const d=document.createElement('details'),su=document.createElement('summary'),pre=document.createElement('pre');su.textContent='Saved cost coverage by inventory item';pre.style.whiteSpace='pre-wrap';pre.textContent=cb.items.map(x=>{const i=active.find(i=>i.key===x.item?.inventoryItem);return (i?.name||'Unmatched inventory identifier')+' · '+(typeof x.item?.date==='string'?x.item.date.slice(0,10):'Unknown date');}).join('\n');d.append(su,pre);panel.append(d);}else{p.textContent='Unit cost records unavailable or incomplete; costing blocked.';}panel.append(p);}catch{const p=document.createElement('p');p.textContent='Unit cost endpoint did not respond.';panel.append(p);}
 try{const rec=await bridge('/api4/recalculated-inventory-unit-costs');const data=decode(rec.body);const p=document.createElement('p');if(rec.status===200&&Array.isArray(data)&&data.every(x=>x&&typeof x.inventoryItem==='string'&&typeof x.date==='string'&&typeof x.unitCost==='number')){window.dispatchEvent(new CustomEvent('apo-recalculated-costs',{detail:data}));p.textContent='Recalculated cost records: '+data.length+' · Matching inventory items: '+new Set(data.filter(x=>active.some(i=>i.key===x.inventoryItem)).map(x=>x.inventoryItem)).size;}else p.textContent='Recalculated cost schedule unavailable or unexpected format (HTTP '+rec.status+').';panel.append(p);}catch{const p=document.createElement('p');p.textContent='Recalculated cost schedule unavailable.';panel.append(p);}
 }catch(e){status.textContent='APO diagnostic v0.18 · '+e.message;}finally{button.disabled=false;}
};