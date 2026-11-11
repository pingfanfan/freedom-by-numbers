import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS,calculate,depletion,realMonthlyRate,createRatePlan,matrixAxes,milestoneMonth} from '../dist/model.js';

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

test('matrix includes both actual spending and the personal freedom target',()=>{
  const p={...DEFAULTS,savings:543210,expense:8123,goalExpense:15000,coverage:80,withdrawal:3};
  const a=matrixAxes(p);
  assert.equal(a.annualCurrent,97476);assert.equal(a.annualTarget,180000);
  assert.equal(a.currentSavings,543210);assert.equal(a.targetSavings,4800000);
  assert.ok(a.expenses.includes(a.annualCurrent));assert.ok(a.expenses.includes(a.annualTarget));
  assert.ok(a.savings.includes(a.currentSavings));assert.ok(a.savings.includes(a.targetSavings));
  assert.equal(a.targetSavings,Math.round(calculate(p).target));
});

test('coincident current and freedom states use one matrix coordinate',()=>{
  const p={...DEFAULTS,savings:3000000,expense:10000};
  const a=matrixAxes(p);
  assert.equal(a.currentSavings,a.targetSavings);assert.equal(a.annualCurrent,a.annualTarget);
  assert.equal(a.savings.filter(s=>s===3000000).length,1);
  assert.equal(a.expenses.filter(s=>s===120000).length,1);
});

test('staged rates switch after the exact last month of each phase',()=>{
  const p={...DEFAULTS,rateMode:'staged',firstYears:1,secondYears:1,returnRate:12,secondRate:0,finalRate:-10,inflation:0,income:0,expense:0,savings:100000};
  const r=calculate(p);
  assert.ok(Math.abs(r.points[12].assets-112000)<1e-6);
  assert.ok(Math.abs(r.points[24].assets-112000)<1e-6);
  assert.ok(Math.abs(r.points[36].assets-100800)<1e-6);
  assert.equal(r.ratePlan.terminalMonth,25);
  assert.equal(r.ratePlan.monthlyRates[11],realMonthlyRate(12,0));
  assert.equal(r.ratePlan.monthlyRates[12],0);
  assert.equal(r.ratePlan.monthlyRates[24],realMonthlyRate(-10,0));
});

test('equal staged rates reproduce the fixed-rate accumulation and drawdown',()=>{
  const fixed=calculate(DEFAULTS);
  const staged=calculate({...DEFAULTS,rateMode:'staged',secondRate:6,finalRate:6});
  assert.equal(staged.months,fixed.months);
  assert.equal(staged.points[600].assets,fixed.points[600].assets);
  assert.deepEqual(depletion(500000,120000,staged.ratePlan),depletion(500000,120000,fixed.monthlyRate));
});

test('a high early rate cannot establish perpetual coverage when later rates fall',()=>{
  const p={...DEFAULTS,rateMode:'staged',firstYears:1,secondYears:1,returnRate:10,secondRate:10,finalRate:0,inflation:0};
  assert.equal(depletion(1000000,50000,realMonthlyRate(10,0)).sustainable,true);
  const d=depletion(1000000,50000,createRatePlan(p));
  assert.equal(d.sustainable,false);assert.ok(Number.isFinite(d.months));
});

test('assets must survive early losses before a profitable terminal phase',()=>{
  const plan=createRatePlan({...DEFAULTS,rateMode:'staged',firstYears:1,secondYears:1,returnRate:-10,secondRate:-10,finalRate:20,inflation:0});
  const d=depletion(10000,120000,plan);
  assert.equal(d.sustainable,false);assert.ok(d.months<1);
  assert.equal(depletion(3000000,12000,plan).sustainable,true);
});

test('lower later rates delay the personal target and preserve inflation treatment',()=>{
  const fixed=calculate(DEFAULTS),staged=calculate({...DEFAULTS,rateMode:'staged'});
  assert.ok(staged.months>fixed.months);
  assert.equal(staged.ratePlan.monthlyRates[60],realMonthlyRate(4,2));
  assert.equal(staged.ratePlan.monthlyRates[120],realMonthlyRate(3,2));
  assert.equal(staged.points[60].assets,fixed.points[60].assets);
});
