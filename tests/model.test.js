import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS,calculate,depletion,realMonthlyRate,matrixAxes,milestoneMonth} from '../dist/model.js';

test('zero real return reaches a known target with month-end savings',()=>{
  const r=calculate({...DEFAULTS,savings:0,income:10000,expense:0,goalExpense:1000,returnRate:2,inflation:2,withdrawal:4});
  assert.equal(r.target,300000);assert.equal(r.months,30);assert.equal(r.points[30].assets,300000);
});
test('nominal rates are deflated before monthly compounding',()=>{
  const m=realMonthlyRate(6,2);assert.ok(Math.abs(Math.pow(1+m,12)-1.06/1.02)<1e-12);
});
test('default target, income coverage, principal and milestone are consistent',()=>{
  const r=calculate(DEFAULTS);assert.equal(r.target,3000000);assert.equal(r.monthlySurplus,15000);assert.equal(r.passiveIncome,10000);assert.ok(r.months>0);assert.ok(r.points[r.months-1].assets<r.target);assert.ok(r.points[r.months].assets>=r.target);assert.equal(milestoneMonth(r,r.target),r.months);
  const half=calculate({...DEFAULTS,coverage:50});assert.equal(half.target,1500000);assert.ok(half.months<r.months);
});
test('already free and unattainable scenarios remain distinct',()=>{
  assert.equal(calculate({...DEFAULTS,savings:3000000}).months,0);
  assert.equal(calculate({...DEFAULTS,savings:0,income:0,expense:10000,returnRate:0,inflation:2}).months,null);
  const r=calculate({...DEFAULTS,savings:1000,income:0,expense:10000,returnRate:0,inflation:0});assert.equal(r.points[1].assets,0);assert.ok(r.points.every(p=>p.assets>=0));
});
test('depletion uses the same month-end convention at zero real return',()=>{
  assert.equal(depletion(120000,120000,0).months,12);
  assert.equal(depletion(0,120000,0).months,0);
  const d=depletion(120000,120000,realMonthlyRate(-5,2));assert.ok(d.months<12);
});
test('constant-yield sustainability is separate from a 100-year censoring limit',()=>{
  assert.deepEqual(depletion(1000000,12000,.001),{months:Infinity,sustainable:true});
  assert.deepEqual(depletion(2000000,10000,0),{months:Infinity,sustainable:false});
});
test('matrix keeps exact user values and deduplicates matching presets',()=>{
  const a=matrixAxes(DEFAULTS);assert.equal(a.savings.filter(s=>s===500000).length,1);assert.ok(a.expenses.includes(120000));
  const b=matrixAxes({...DEFAULTS,savings:543210,goalExpense:8123});assert.ok(b.savings.includes(543210));assert.ok(b.expenses.includes(97476));
});
