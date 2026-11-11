export const DEFAULTS = Object.freeze({savings:500000,income:25000,expense:10000,goalExpense:10000,coverage:100,returnRate:6,inflation:2,withdrawal:4,age:30});
export const LIMIT_MONTHS = 1200;

export function realAnnualRate(nominal, inflation) {
  return (1 + nominal / 100) / (1 + inflation / 100) - 1;
}

export function realMonthlyRate(nominal, inflation) {
  return Math.pow(1 + realAnnualRate(nominal, inflation), 1 / 12) - 1;
}

export function calculate(profile) {
  const monthlyRate = realMonthlyRate(profile.returnRate, profile.inflation);
  const monthlySurplus = profile.income - profile.expense;
  const passiveIncome = profile.goalExpense * profile.coverage / 100;
  const target = passiveIncome * 12 / (profile.withdrawal / 100);
  let assets = profile.savings;
  let months = assets >= target ? 0 : null;
  const points = [{month:0, assets, principal:assets}];
  let principal = assets;
  for (let month = 1; month <= LIMIT_MONTHS; month++) {
    assets = Math.max(0, assets * (1 + monthlyRate) + monthlySurplus);
    principal = Math.max(0, principal + monthlySurplus);
    points.push({month, assets, principal});
    if (months === null && assets >= target) months = month;
  }
  return {monthlyRate,monthlySurplus,passiveIncome,target,months,points,progress:profile.savings / target * 100};
}

export function depletion(savings, annualExpense, monthlyRate) {
  const withdrawal = annualExpense / 12;
  if (withdrawal <= 0) return {months:Infinity,sustainable:true};
  if (savings <= 0) return {months:0,sustainable:false};
  if (monthlyRate > 0 && savings * monthlyRate >= withdrawal - 0.0000001) return {months:Infinity,sustainable:true};
  let balance = savings;
  for (let month=1;month<=LIMIT_MONTHS;month++) {
    const available = balance * (1 + monthlyRate);
    balance = available - withdrawal;
    if (balance < -0.0000001 || Math.abs(balance) < 0.0000001) return {months:month-1+Math.max(0,available)/withdrawal,sustainable:false};
  }
  return {months:Infinity,sustainable:false};
}

export function matrixAxes(profile) {
  const annualTarget = Math.round(profile.goalExpense * 12);
  // Keep the user's exact amounts, even when they are close to a preset.
  const savings = [...new Set([500000,1000000,1500000,3000000,5000000,10000000,20000000,Math.round(profile.savings)])].sort((a,b)=>a-b);
  const expenses = [...new Set([20000,30000,50000,100000,200000,300000,500000,750000,1000000,annualTarget])].sort((a,b)=>a-b);
  return {savings,expenses,annualTarget};
}

export function durationClass(months) {
  if(months<=24)return 'duration-short';
  if(months<=72)return 'duration-medium';
  if(months<=144)return 'duration-mid';
  if(months<=360)return 'duration-long';
  return 'duration-infinite';
}

export function milestoneMonth(result, target) {
  return result.points.find(p=>p.assets >= target)?.month ?? null;
}
