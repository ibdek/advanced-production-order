import test from 'node:test';import assert from 'node:assert/strict';import {applicableCost,batchMinor,previewCost} from './valuation.mjs';
const row=(date,unitCost,key='a')=>({item:{date,unitCost,inventoryItem:key}});
test('dated selection and future exclusion',()=>{assert.equal(applicableCost([row('2026-01-01',1500),row('2026-12-31',2000)],'a','2026-12-08').unitCost,1500);assert.equal(batchMinor(2,1500),300000);});
test('missing and conflicting costs block',()=>{assert.throws(()=>applicableCost([],'a','2026-12-08'));assert.throws(()=>applicableCost([row('2026-01-01',1),row('2026-01-01',2)],'a','2026-12-08'));});
test('explicit zero is permitted',()=>assert.equal(applicableCost([row('2026-01-01',0)],'a','2026-12-08').unitCost,0));
test('recalculated schedule fills missing saved costs',()=>{assert.equal(previewCost([], [row('2026-01-01',600).item],'a','2026-12-08').unitCost,600);});
test('future recalculated rows do not override saved costs',()=>{assert.equal(previewCost([row('2026-01-01',750)],[row('2026-12-31',800).item],'a','2026-12-08').unitCost,750);});
test('conflicting recalculated records block estimates',()=>assert.throws(()=>previewCost([], [row('2026-01-01',600).item,row('2026-01-01',700).item],'a','2026-12-08')));
