import {DEFAULTS,calculate,depletion,matrixAxes,durationClass,milestoneMonth} from './model.js';
import {track} from './analytics.js';

const $=id=>document.getElementById(id);
const money = value => new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0}).format(value);
const compact = value => {
  if(value>=100000000) return `${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(value/100000000)}亿`;
  if(value>=10000) return `${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:value>=10000000?0:1}).format(value/10000)}万`;
  return money(value);
};
const KEY='freedom-by-numbers-v1';
const inputs={savings:$('savings'),income:$('income'),expense:$('expense'),goalExpense:$('goal-expense'),coverage:$('coverage'),returnRate:$('return-rate'),inflation:$('inflation'),withdrawal:$('withdrawal'),age:$('age'),firstYears:$('first-years'),secondYears:$('second-years'),secondRate:$('second-rate'),finalRate:$('final-rate')};
const quickConfigs=[
  {key:'savings',label:'当前可投资资产',min:0,max:5000000,step:10000,presets:[0,100000,300000,500000,1000000,2000000,3000000,5000000,10000000]},
  {key:'income',label:'税后月收入',min:0,max:100000,step:1000,presets:[0,5000,8000,10000,15000,20000,25000,30000,50000,100000]},
  {key:'expense',label:'当前月支出',min:0,max:50000,step:500,presets:[0,3000,5000,6000,8000,10000,15000,20000,30000,50000]},
  {key:'goalExpense',label:'目标生活支出',min:1,max:50000,step:500,presets:[3000,5000,6000,8000,10000,15000,20000,30000,50000,100000]},
  ...['returnRate','secondRate','finalRate'].map((key,i)=>({key,label:['年化利率','第二阶段年化利率','此后长期年化利率'][i],min:-10,max:20,step:0.5,rate:true,presets:[-5,0,2,3,4,5,6,8,10,11,15,20]}))
];
const quickControls=new Map();
let profile={...DEFAULTS};
let result;
let axes;
let hasStored=false;
let toastTimer;
let chartState;
let selectedCell=null;
let saveAllowed=true;
let usageTracked=false;

function notify(message){
  $('toast').textContent=message;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);
}

function validProfile(p){
  return p && Object.entries(DEFAULTS).filter(([key])=>key!=='rateMode').every(([key])=>key==='age'&&p[key]===null || Number.isFinite(p[key])) && p.savings>=0 && p.savings<=1e11 && p.income>=0 && p.income<=1e9 && p.expense>=0 && p.expense<=1e9 && p.goalExpense>0 && p.goalExpense<=1e9 && p.coverage>=25 && p.coverage<=150 && p.returnRate>=-10 && p.returnRate<=20 && p.inflation>=0 && p.inflation<=15 && p.withdrawal>=1 && p.withdrawal<=10 && (p.age===null || p.age>=18&&p.age<=90&&Number.isInteger(p.age)) && ['fixed','staged'].includes(p.rateMode) && [p.firstYears,p.secondYears].every(y=>Number.isInteger(y)&&y>=1&&y<=50) && p.firstYears+p.secondYears<=99 && [p.secondRate,p.finalRate].every(r=>r>=-10&&r<=20);
}

try {
  const saved=JSON.parse(localStorage.getItem(KEY));
  const migrated=saved&&typeof saved==='object'&&!Array.isArray(saved)?{...DEFAULTS,...saved}:null;
  if(validProfile(migrated)){profile=migrated;hasStored=true;}
} catch { /* Browser storage may be disabled. The calculator works without it. */ }

function setInputs(){
  quickControls.forEach(control=>control.max=control.config.max);
  for(const [key,input]of Object.entries(inputs)) input.value=profile[key]===null?'':(['savings','income','expense','goalExpense'].includes(key)?new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(profile[key]):profile[key]);
  document.querySelectorAll('[name="rate-mode"]').forEach(input=>input.checked=input.value===profile.rateMode);
  setRateModeUI(profile.rateMode);
  document.querySelectorAll('[aria-invalid]').forEach(e=>e.removeAttribute('aria-invalid'));
  document.querySelectorAll('.field-error').forEach(e=>e.textContent='');
}

function setRateModeUI(mode){
  const staged=mode==='staged';
  $('rate-table').classList.toggle('is-staged',staged);
  for(const id of ['rate-table-head','first-duration','second-stage','final-stage'])$(id).hidden=!staged;
  $('rate-first-label').textContent=staged?'第一阶段':'年化利率';
  inputs.returnRate.setAttribute('aria-label',staged?'第一阶段年化利率':'固定年化利率');
  for(const key of ['firstYears','secondYears','secondRate','finalRate'])inputs[key].disabled=!staged;
  for(const key of ['secondRate','finalRate']){
    const control=quickControls.get(key);
    if(control){control.element.hidden=!staged;control.range.disabled=!staged;control.select.disabled=!staged;}
  }
}

function presetLabel(value,rate){
  if(rate)return `${value}%`;
  if(value>=100000000)return `${value/100000000}亿`;
  if(value>=10000)return `${value/10000}万`;
  return `${value}元`;
}

function mountQuickControls(){
  for(const config of quickConfigs){
    const element=document.createElement('div');element.className='quick-tools';
    const range=document.createElement('input');range.type='range';range.id=`${inputs[config.key].id}-slider`;range.min=config.min;range.max=config.max;
    // A continuous thumb preserves exact typed amounts. Dragging and keyboard
    // actions use the configured convenient increment without rounding input on sync.
    range.step='any';range.setAttribute('aria-label',`拖动调整${config.label}`);
    const select=document.createElement('select');select.id=`${inputs[config.key].id}-presets`;select.setAttribute('aria-label',`${config.label}常用选项`);
    select.add(new Option('自定义',''));
    for(const value of config.presets)select.add(new Option(presetLabel(value,config.rate),String(value)));
    element.append(range,select);
    const host=inputs[config.key].closest(config.rate?'.rate-row':'.money-input');host.insertAdjacentElement('afterend',element);
    const control={config,element,range,select,max:config.max};quickControls.set(config.key,control);
    const applyValue=value=>{
      const rounded=config.rate?Number(value.toFixed(2)):Math.round(value*100)/100;
      inputs[config.key].value=config.rate?String(rounded):new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(rounded);
      onChange();
    };
    range.addEventListener('input',()=>{
      const value=Math.max(config.min,Math.min(control.max,Math.round(Number(range.value)/config.step)*config.step));
      applyValue(value);
    });
    range.addEventListener('keydown',e=>{
      const changes={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-10,PageUp:10};
      if(!(e.key in changes)&&e.key!=='Home'&&e.key!=='End')return;
      e.preventDefault();
      const value=e.key==='Home'?config.min:e.key==='End'?control.max:Number(range.value)+changes[e.key]*config.step;
      applyValue(Math.max(config.min,Math.min(control.max,value)));
    });
    select.addEventListener('change',()=>{
      if(select.value===''){inputs[config.key].focus();return;}
      applyValue(Number(select.value));
    });
  }
}

function syncQuickControls(){
  for(const [key,control]of quickControls){
    const {config,range,select}=control,value=profile[key];
    if(!config.rate)control.max=Math.max(control.max,Math.ceil(value/config.max)*config.max);
    range.max=control.max;range.value=value;
    range.disabled=inputs[key].disabled;select.disabled=inputs[key].disabled;
    const progress=(value-config.min)/(control.max-config.min)*100;
    range.style.setProperty('--range-progress',`${Math.max(0,Math.min(100,progress))}%`);
    range.setAttribute('aria-valuetext',config.rate?`${value}%`:`${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(value)}元`);
    range.title=`${config.label}：${presetLabel(value,config.rate)}；拖动按 ${presetLabel(config.step,config.rate)} 调整`;
    select.value=config.presets.includes(value)?String(value):'';
  }
}

function rateSummary(p){
  return p.rateMode==='staged'?`前${p.firstYears}年 ${p.returnRate}% → 再${p.secondYears}年 ${p.secondRate}% → 此后 ${p.finalRate}%`:`固定年化 ${p.returnRate}%`;
}

function getInputValue(input){
  const raw=input.value.replace(/[,，\s]/g,'');
  if(!raw || !/^\d+(?:\.\d{0,2})?$/.test(raw))return NaN;
  return Number(raw);
}

function readInputs(){
  const next={...profile};
  next.rateMode=document.querySelector('[name="rate-mode"]:checked').value;
  setRateModeUI(next.rateMode);
  let valid=true;
  for(const key of ['savings','income','expense','goalExpense']){
    const input=inputs[key];
    const value=getInputValue(input);
    const max=key==='savings'?1e11:1e9;
    let error='';
    if(!Number.isFinite(value))error='请输入有效金额（最多两位小数）';
    else if(value<0 || key==='goalExpense'&&value<=0)error='请输入大于 0 的目标支出';
    else if(value>max)error=`金额请不超过 ${compact(max)}元`;
    $(input.id+'-error').textContent=error;
    input.setAttribute('aria-invalid',error?'true':'false');
    if(error)valid=false;else next[key]=value;
  }
  const bounds={returnRate:[-10,20],inflation:[0,15],withdrawal:[1,10],age:[18,90],...(next.rateMode==='staged'?{firstYears:[1,50],secondYears:[1,50],secondRate:[-10,20],finalRate:[-10,20]}:{})};
  let advancedError='',rateError='';
  const names={returnRate:'年化利率',inflation:'通胀率',withdrawal:'提取比例',age:'年龄',firstYears:'第一阶段年数',secondYears:'第二阶段年数',secondRate:'第二阶段利率',finalRate:'长期利率'};
  for(const [key,[min,max]]of Object.entries(bounds)){
    const input=inputs[key];
    if(key==='age'&&input.value===''){next.age=null;input.setAttribute('aria-invalid','false');continue;}
    const value=Number(input.value);
    const integer=key==='age'||key.endsWith('Years');
    if(input.value===''||!Number.isFinite(value)||value<min||value>max || integer&&!Number.isInteger(value)){
      const message=`请将${names[key]}设在 ${min}–${max}${integer?(key==='age'?' 岁（整数）':' 年（整数）'):'%'}之间`;
      if(['returnRate','firstYears','secondYears','secondRate','finalRate'].includes(key))rateError=message;else advancedError=message;
      input.setAttribute('aria-invalid','true');valid=false;
    }else{next[key]=value;input.setAttribute('aria-invalid','false');}
  }
  if(!rateError&&next.rateMode==='staged'&&next.firstYears+next.secondYears>99){rateError='前两个阶段的总时长请不超过 99 年';valid=false;}
  $('rate-error').textContent=rateError;
  $('advanced-error').textContent=advancedError;
  next.coverage=Number(inputs.coverage.value);
  if(valid){profile=next;return true;}
  $('saved-status').textContent='请先完善输入';
  return false;
}

function storeProfile(){
  if(!saveAllowed){$('saved-status').textContent='仅在当前页面计算';return;}
  try{localStorage.setItem(KEY,JSON.stringify(profile));$('saved-status').textContent='已保存在本机';}catch{$('saved-status').textContent='仅在当前页面计算';}
}

function durationText(d){
  if(d.sustainable)return '永远花不完';
  if(!Number.isFinite(d.months))return '100年以上';
  if(d.months===0)return '无可用存款';
  if(d.months<12)return `${Number(d.months.toFixed(1))}个月`;
  const years=d.months/12;
  return `${Number(years.toFixed(1))}年`;
}

function timeText(months,html=false){
  if(months===null)return '100年内未达成';
  if(months===0)return '已达成目标';
  const y=Math.floor(months/12),m=months%12;
  if(html) return `${y?`${y}<span>年</span>`:''}${m?`${m}<span>个月</span>`:''}`;
  return `${y?y+'年':''}${m?m+'个月':''}`;
}

function dateText(months){
  const date=new Date();date.setMonth(date.getMonth()+months);
  return `${date.getFullYear()} 年 ${date.getMonth()+1} 月`;
}

function renderSummary(){
  syncQuickControls();
  $('coverage-value').textContent=`${profile.coverage}%`;
  const pct=(profile.coverage-25)/125*100;
  inputs.coverage.style.background=`linear-gradient(to right,var(--green) ${pct}%,#e5e8f0 ${pct}%)`;
  const sr=profile.income?result.monthlySurplus/profile.income*100:0;
  $('monthly-surplus').innerHTML=`${result.monthlySurplus<0?'−':''}¥${money(Math.abs(result.monthlySurplus))} <small>${profile.income===0?'暂无收入':`储蓄率 ${Math.round(sr)}%`}</small>`;
  $('monthly-surplus').parentElement.classList.toggle('negative',result.monthlySurplus<0);
  document.querySelectorAll('[data-goal]').forEach(b=>b.classList.toggle('active',Number(b.dataset.goal)===profile.goalExpense));
  $('assumption-preview').textContent=`${profile.rateMode==='staged'?'分阶段利率':`利率 ${profile.returnRate}%`} · 通胀 ${profile.inflation}%`;
  $('rate-description').textContent=rateSummary(profile)+(profile.rateMode==='staged'?'；最后阶段利率保持不变。':'；全程保持不变。');
  $('example-badge').hidden=hasStored;
  $('time-value').innerHTML=timeText(result.months,true);
  $('time-value').classList.toggle('long-value',result.months===null||result.months===0);
  if(result.months===null){
    $('time-foot').textContent=result.monthlySurplus<=0?'试着增加结余，或调整生活目标':'试着调整结余、支出或计算假设';
  }else if(result.months===0){
    $('time-foot').textContent='按当前提取比例，已达到目标资产';
  }else{
    const age=profile.age===null?'':` · 约 ${Math.floor(profile.age+result.months/12)} 岁`;
    $('time-foot').innerHTML=`预计 ${dateText(result.months)}${age}<span>↗</span>`;
  }
  const val=result.target/10000;
  $('target-value').innerHTML=`<span>¥</span>${val<10000?Number(val.toFixed(1)):(val/10000).toFixed(1)}<small>${val<10000?'万':'亿'}</small>`;
  $('target-value').classList.toggle('small-number',val>=1000&&val<10000);
  $('target-foot').textContent=`每月被动收入 ¥${money(result.passiveIncome)}`;
  $('progress-value').innerHTML=`${result.progress>=10000?'9,999+':result.progress.toFixed(1)}<small>%</small>`;
  $('progress-value').classList.toggle('small-number',result.progress>=1000);
  $('progress-bar').style.width=`${Math.min(100,result.progress)}%`;
  $('progress-foot').textContent=result.progress>=100?'已达到当前设定的目标资产':'当前可投资资产 / 目标资产';
}

function renderChart(){
  const svg=$('growth-chart');
  const bounds=svg.getBoundingClientRect();
  const width=Math.max(300,Math.round(bounds.width)||780),height=Math.round(bounds.height)||245,left=width<450?32:41,right=12,top=23,bottom=27;
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  const plotWidth=width-left-right,plotHeight=height-top-bottom;
  const years=result.months===null?30:Math.max(15,Math.min(100,Math.ceil(result.months/12/5)*5+5));
  const points=result.points.filter(p=>p.month<=years*12 && p.month%3===0);
  const rawMax=Math.max(result.target, ...points.map(p=>Math.max(p.assets,p.principal)))*1.12;
  const rawStep=rawMax/4;
  const mag=Math.pow(10,Math.floor(Math.log10(rawStep||1)));
  const normalized=rawStep/mag;
  const step=(normalized<=1?1:normalized<=2?2:normalized<=2.5?2.5:normalized<=5?5:10)*mag;
  const max=step*4;
  const x=month=>left+month/(years*12)*plotWidth;
  const y=value=>top+plotHeight-Math.min(value/max,1.1)*plotHeight;
  chartState={years,points,x,y,left,top,bottom,max,plotWidth,plotHeight,width,height};
  let out=`<defs><linearGradient id="asset-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--chart-fill)" stop-opacity=".45"/><stop offset="100%" stop-color="var(--chart-fill)" stop-opacity=".18"/></linearGradient></defs>`;
  for(let i=0;i<=4;i++){
    const v=step*i,yy=y(v);
    out+=`<line x1="${left}" y1="${yy}" x2="${width-right}" y2="${yy}" class="chart-grid"/><text x="${left-12}" y="${yy+3}" text-anchor="end" class="chart-axis">${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(v/10000)}</text>`;
  }
  const spacing=years<=20?5:years<=50?10:20;
  for(let yr=0;yr<=years;yr+=spacing){out+=`<text x="${x(yr*12)}" y="${height-7}" text-anchor="${yr===0?'start':yr===years?'end':'middle'}" class="chart-axis">${yr===0?'现在':yr+'年后'}</text>`;}
  const makePath=(key)=>points.map((p,i)=>`${i?'L':'M'}${x(p.month).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
  const path=makePath('assets'),principalPath=makePath('principal');
  out+=`<path d="${path} L ${x(points.at(-1).month)},${y(0)} L ${left},${y(0)} Z" fill="url(#asset-fill)"/><path d="${principalPath}" fill="none" stroke="var(--chart-principal)" stroke-width="1.7" stroke-dasharray="4 4"/><path d="${path}" fill="none" stroke="var(--chart-line)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`;
  const targetY=y(result.target);
  out+=`<line x1="${left}" y1="${targetY}" x2="${width-right}" y2="${targetY}" stroke="var(--chart-goal)" stroke-dasharray="4 5" stroke-width="1"/><rect x="${left+6}" y="${targetY-17}" width="${Math.min(220,90+compact(result.target).length*5)}" height="15" fill="#fff" fill-opacity=".8" rx="3"/><text x="${left+10}" y="${targetY-6}" class="chart-annotation">自由目标 ¥${compact(result.target)}</text>`;
  if(result.months!==null&&result.months<=years*12){
    const xx=x(result.months),yy=y(result.target);
    out+=`<line x1="${xx}" y1="${yy}" x2="${xx}" y2="${y(0)}" stroke="var(--chart-goal)" stroke-dasharray="3 4" stroke-width="1"/><circle cx="${xx}" cy="${yy}" r="6" fill="var(--chart-marker)" stroke="#fff" stroke-width="2"/><circle cx="${xx}" cy="${yy}" r="3" fill="var(--chart-line)"/><rect x="${Math.min(width-133,Math.max(left+4,xx-62))}" y="${Math.max(1,yy-34)}" width="124" height="23" rx="5" fill="var(--chart-marker)"/><text x="${Math.min(width-71,Math.max(left+66,xx))}" y="${Math.max(16,yy-19)}" text-anchor="middle" style="font:10px var(--font);fill:var(--accent-text)">${result.months===0?'已达成目标':`约 ${timeText(result.months)}达成`}</text>`;
  }
  out+=`<g id="hover-marker" visibility="hidden"><line id="hover-line" x1="0" y1="${top}" x2="0" y2="${y(0)}" stroke="var(--chart-goal)" stroke-width="1" stroke-dasharray="3 3"/><circle id="hover-dot" r="4" fill="var(--chart-line)" stroke="#fff" stroke-width="2"/></g>`;
  svg.innerHTML=out;
  const end=points.at(-1);
  svg.setAttribute('aria-label',`资产增长曲线：当前资产${money(profile.savings)}元，${years}年后预计${money(end.assets)}元；自由目标${money(result.target)}元，${result.months===null?'100年内未达成':timeText(result.months)+'达成'}。金额均按今日购买力计。`);
}

function renderMilestones(){
  const levels=[.25,.5,.75,1];
  const labels=['第一阶段','完成一半','接近目标','达到目标'];
  $('milestone-list').innerHTML=levels.map((level,i)=>{
    const month=milestoneMonth(result,result.target*level);
    return `<div class="milestone-item"><span>${level*100}% · ${labels[i]}</span><i>${month===0?'✓':'✧'}</i><h3>¥${compact(result.target*level)}</h3><p>${month===0?'当前资产已超过此节点':month===null?'当前假设下，100 年内未达成':`${timeText(month)}后 · ${dateText(month)}`}</p></div>`;
  }).join('');
}

function renderInsight(){
  let content;
  if(result.months===0)content=`按当前假设，你的资产已达到目标。记得为收益波动和计划外支出留一点余地。`;
  else if(result.monthlySurplus<0)content=`当前每月收支缺口为 <strong>¥${money(-result.monthlySurplus)}</strong>。调整收入或支出，看看路线会怎样变化。`;
  else{
    const extra=calculate({...profile,income:profile.income+1000});
    if(result.months!==null&&extra.months!==null&&result.months>extra.months){
      content=`如果每月多积累 <strong>¥1,000</strong>，预计可以提前 <strong>${timeText(result.months-extra.months)}</strong>，抵达你的自由目标。`;
    }else if(result.months===null&&extra.months!==null)content=`如果每月多积累 <strong>¥1,000</strong>，按当前假设，可在 <strong>${timeText(extra.months)}</strong>后达到目标。`;
    else content=`当前月结余为 <strong>¥${money(result.monthlySurplus)}</strong>。试着调整生活目标或计算假设，找到适合自己的节奏。`;
  }
  $('insight-text').innerHTML=content;
}

function renderMatrix(){
  axes=matrixAxes(profile);
  const {currentSavings,targetSavings,annualCurrent,annualTarget}=axes;
  const currentDuration=depletion(currentSavings,annualCurrent,result.ratePlan);
  const targetDuration=depletion(targetSavings,annualTarget,result.ratePlan);
  $('matrix-assumption').textContent=`${rateSummary(profile)} · 通胀 ${profile.inflation}%`;
  $('matrix-comparison').innerHTML=`
    <article class="state-summary state-now"><div class="state-summary-heading"><h3><i></i>现在的状态</h3><button type="button" class="text-button" data-state-view="now">在表中查看 ↘</button></div><div class="state-asset">¥${compact(currentSavings)}<span>当前可投资资产</span></div><dl><div><dt>每月税后收入</dt><dd>¥${money(profile.income)}</dd></div><div><dt>当前月支出</dt><dd>¥${money(profile.expense)}</dd></div><div><dt>每月结余</dt><dd>¥${money(result.monthlySurplus)}</dd></div><div><dt>不计工资可支撑</dt><dd>${durationText(currentDuration)}</dd></div></dl></article>
    <article class="state-summary state-freedom"><div class="state-summary-heading"><h3><i></i>财富自由目标</h3><button type="button" class="text-button" data-state-view="freedom">在表中查看 ↘</button></div><div class="state-asset">¥${compact(targetSavings)}<span>目标资产 · 覆盖 ${profile.coverage}% 支出</span></div><dl><div><dt>目标月支出</dt><dd>¥${money(profile.goalExpense)}</dd></div><div><dt>按提取比例的月度收入</dt><dd>¥${money(result.passiveIncome)}</dd></div><div><dt>预计达成时间</dt><dd>${timeText(result.months)}</dd></div><div><dt>按目标支出可支撑</dt><dd>${durationText(targetDuration)}</dd></div></dl></article>`;
  $('matrix-head').innerHTML=`<tr><th scope="col"><span class="axis-arrow">存款 →</span>每年支出 ↓</th>${axes.savings.map(s=>{
    const now=s===currentSavings,freedom=s===targetSavings;
    return `<th scope="col" class="${now?'personal-column':''} ${freedom?'freedom-column':''}"><span class="col-amount">¥${compact(s)}</span>${now||freedom?`<small class="you-tag ${!now?'freedom-tag':''}">${now&&freedom?'当前 / 自由目标':now?'当前存款':'自由目标'}</small>`:'<small>可投资资产</small>'}</th>`;
  }).join('')}</tr>`;
  $('matrix-body').innerHTML=axes.expenses.map((annual,i)=>{
    const actual=annual===annualCurrent,target=annual===annualTarget;
    const rowLabel=actual&&target?'当前 / 目标支出':actual?'当前支出':target?'目标支出':'';
    return `<tr><th scope="row" class="${actual?'personal-row':''} ${target?'freedom-row':''}">¥${compact(annual)}<small>${rowLabel?rowLabel+' · ':''}月均 ¥${compact(annual/12)}</small></th>${axes.savings.map((s,j)=>{
      const d=depletion(s,annual,result.ratePlan);
      const now=s===currentSavings&&actual,freedom=s===targetSavings&&target;
      const label=now&&freedom?'现在 / 自由目标':now?'现在':freedom?'自由目标':'';
      return `<td><button type="button" class="${durationClass(d.months)}${now?' current-cell':''}${freedom?' freedom-cell':''}${label?' marked-cell':''}" data-row="${i}" data-col="${j}" aria-label="存款${money(s)}元，每年支出${money(annual)}元：${durationText(d)}${label?'，'+label:''}" aria-pressed="false">${label?`<span class="cell-state-label">${label}</span>`:''}<span>${durationText(d)}</span></button></td>`;
    }).join('')}</tr>`;
  }).join('');
  selectedCell=null;
  $('matrix-detail').textContent=`现在：¥${compact(currentSavings)} / 年支出 ¥${compact(annualCurrent)}，${durationText(currentDuration)}；自由目标：¥${compact(targetSavings)} / 年支出 ¥${compact(annualTarget)}，${durationText(targetDuration)}。`;
}

function render(){
  result=calculate(profile);
  renderSummary();renderChart();renderMilestones();renderInsight();renderMatrix();
}

function onChange(){
  if(readInputs()){
    hasStored=true;saveAllowed=true;render();storeProfile();
    if(!usageTracked&&track('calculator_used'))usageTracked=true;
  }
}

for(const input of Object.values(inputs)){
  input.addEventListener('input',onChange);
  if(['savings','income','expense','goal-expense'].includes(input.id)){
    input.addEventListener('blur',()=>{
      const n=getInputValue(input);
      if(Number.isFinite(n))input.value=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(n);
    });
  }
}
document.querySelectorAll('[name="rate-mode"]').forEach(input=>input.addEventListener('change',()=>{onChange();track('change_rate_mode');}));

$('profile-form').addEventListener('submit',e=>e.preventDefault());
document.querySelectorAll('[data-goal]').forEach(button=>button.addEventListener('click',()=>{inputs.goalExpense.value=money(Number(button.dataset.goal));onChange();}));
$('reset-button').addEventListener('click',()=>{
  profile={...DEFAULTS};hasStored=false;saveAllowed=true;setInputs();render();
  try{localStorage.removeItem(KEY);}catch{}
  $('saved-status').textContent='随输入实时计算';notify('已恢复示例数据，可以重新开始规划');
});
$('clear-button').addEventListener('click',()=>{
  try{localStorage.removeItem(KEY);}catch{}
  profile={...DEFAULTS};hasStored=false;saveAllowed=false;setInputs();render();
  $('saved-status').textContent='本地数据已清除';notify('本地资料已清除，页面已恢复示例');
});

function activateTab(name){
  for(const n of ['chart','milestone']){
    const active=n===name;
    $(`${n}-tab`).setAttribute('aria-selected',String(active));$(`${n}-tab`).classList.toggle('active',active);
    $(`${n}-tab`).tabIndex=active?0:-1;$(`${n}-view`).hidden=!active;
  }
  if(name==='chart'&&result)renderChart();
}
$('chart-tab').addEventListener('click',()=>activateTab('chart'));
$('milestone-tab').addEventListener('click',()=>{activateTab('milestone');track('view_milestones');});
document.querySelector('.segmented').addEventListener('keydown',e=>{
  if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){
    e.preventDefault();const n=e.key==='Home'?'chart':e.key==='End'?'milestone':$('chart-tab').getAttribute('aria-selected')==='true'?'milestone':'chart';activateTab(n);$(`${n}-tab`).focus();
  }
});

function openMethod(){$('method-dialog').showModal();}
document.querySelectorAll('[data-open-method]').forEach(b=>b.addEventListener('click',openMethod));
$('close-dialog').addEventListener('click',()=>$('method-dialog').close());
$('method-dialog').addEventListener('click',e=>{if(e.target===$('method-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});

$('matrix-comparison').addEventListener('click',e=>{
  const button=e.target.closest('[data-state-view]');if(!button)return;
  const cell=document.querySelector(button.dataset.stateView==='now'?'.current-cell':'.freedom-cell');
  if(!cell)return;
  cell.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center',inline:'center'});
  cell.focus({preventScroll:true});cell.click();track('view_matrix_state');
});

$('matrix-body').addEventListener('click',e=>{
  const button=e.target.closest('button');if(!button)return;
  if(selectedCell){selectedCell.classList.remove('selected-cell');selectedCell.setAttribute('aria-pressed','false');}
  selectedCell=button;button.classList.add('selected-cell');button.setAttribute('aria-pressed','true');
  const s=axes.savings[Number(button.dataset.col)],annual=axes.expenses[Number(button.dataset.row)];
  const d=depletion(s,annual,result.ratePlan);
  $('matrix-detail').textContent=`存款 ¥${compact(s)} · 每年支出 ¥${compact(annual)}（月均 ¥${money(annual/12)}）→ ${d.sustainable?'永远花不完（按所设利率路径，末阶段长期不变）':`预计可支撑 ${durationText(d)}`}。`;
});

$('chart-wrap').addEventListener('pointermove',e=>{
  if(!chartState)return;
  const rect=$('growth-chart').getBoundingClientRect();
  // Account for the SVG's preserved aspect ratio when the responsive viewport is taller.
  const scale=Math.min(rect.width/chartState.width,rect.height/chartState.height);
  const offsetX=(rect.width-chartState.width*scale)/2;
  const localX=(e.clientX-rect.left-offsetX)/scale;
  const month=Math.round(Math.max(0,Math.min(1,(localX-chartState.left)/chartState.plotWidth))*chartState.years*12);
  const point=result.points[month];if(!point)return;
  $('hover-marker').setAttribute('visibility','visible');
  $('hover-line').setAttribute('x1',chartState.x(month));$('hover-line').setAttribute('x2',chartState.x(month));
  $('hover-dot').setAttribute('cx',chartState.x(month));$('hover-dot').setAttribute('cy',chartState.y(point.assets));
  const tip=$('chart-tooltip');
  tip.innerHTML=`<strong>${month===0?'现在':timeText(month)+'后'}</strong>预计资产　¥${compact(point.assets)}<br>投入本金　¥${compact(point.principal)}`;
  tip.hidden=false;
  const wrapRect=$('chart-wrap').getBoundingClientRect();
  tip.style.left=`${Math.max(0,Math.min(e.clientX-wrapRect.left+12,wrapRect.width-tip.offsetWidth))}px`;
  tip.style.top='15px';
});
$('chart-wrap').addEventListener('pointerleave',()=>{$('hover-marker')?.setAttribute('visibility','hidden');$('chart-tooltip').hidden=true;});

function roundedRect(ctx,x,y,w,h,r,fill,stroke){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
}

async function downloadImage(){
  if(!readInputs()){notify('请先检查输入，再保存你的自由表');return;}
  const button=$('download-button');button.disabled=true;$('export-top').disabled=true;
  try{
    await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,1500))]);
    const exportProfile={...profile};const exportResult=calculate(exportProfile);const exportAxes=matrixAxes(exportProfile);
    const cols=exportAxes.savings.length,rows=exportAxes.expenses.length;
    const W=1500,H=709+rows*67;
    const canvas=document.createElement('canvas');canvas.width=W*2;canvas.height=H*2;
    const ctx=canvas.getContext('2d');ctx.scale(2,2);
    ctx.fillStyle='#f6f7f9';ctx.fillRect(0,0,W,H);
    const font=(size,weight=400)=>`${weight} ${size}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.font=font(17,500);ctx.fillStyle='#4b60d2';ctx.fillText('自 在 有 数   /   FREEDOM, BY NUMBERS',55,52);
    ctx.font=font(36,600);ctx.fillStyle='#20242d';ctx.fillText('我的专属财务自由表',55,111);
    ctx.font=font(15);ctx.fillStyle='#697181';ctx.fillText(`当前存款 ¥${money(exportProfile.savings)}   ·   每月收入 ¥${money(exportProfile.income)}   ·   当前月支出 ¥${money(exportProfile.expense)}`,55,150);
    const cardY=180,cw=(W-140)/3;
    const cards=[['距离目标财务自由',timeText(exportResult.months)],['目标资产（今日购买力）',`¥${compact(exportResult.target)}`],['当前自由进度',`${exportResult.progress.toFixed(1)}%`]];
    cards.forEach(([label,value],i)=>{const x=55+i*(cw+15);roundedRect(ctx,x,cardY,cw,111,10,i===0?'#edf0ff':'#fff','#e2e5eb');ctx.font=font(14);ctx.fillStyle='#697181';ctx.fillText(label,x+23,cardY+30);ctx.font=font(30,500);ctx.fillStyle='#20242d';ctx.fillText(value,x+23,cardY+77);});
    ctx.font=font(14);ctx.fillStyle='#535b6a';ctx.fillText(`目标月支出 ¥${money(exportProfile.goalExpense)} · 被动收入覆盖 ${exportProfile.coverage}% · 年提取比例 ${exportProfile.withdrawal}%`,55,326);
    ctx.fillStyle='#697181';ctx.fillText(`${rateSummary(exportProfile)} · 通胀 ${exportProfile.inflation}% · 不计工作收入 · 每月末支取`,55,352);
    const currentDuration=depletion(exportAxes.currentSavings,exportAxes.annualCurrent,exportResult.ratePlan);
    const targetDuration=depletion(exportAxes.targetSavings,exportAxes.annualTarget,exportResult.ratePlan);
    const comparison=[
      {title:'现在的状态',assets:exportAxes.currentSavings,color:'#4b60d2',detail:`月收入 ¥${money(exportProfile.income)} · 当前月支出 ¥${money(exportProfile.expense)}`,support:`不计工资可支撑：${durationText(currentDuration)}`,foot:`每月结余 ¥${money(exportResult.monthlySurplus)}`},
      {title:'财富自由目标',assets:exportAxes.targetSavings,color:'#287457',detail:`目标月支出 ¥${money(exportProfile.goalExpense)} · 目标覆盖 ${exportProfile.coverage}%`,support:`按目标支出可支撑：${durationText(targetDuration)}`,foot:`按提取比例每月可支出 ¥${money(exportResult.passiveIncome)} · ${timeText(exportResult.months)}`}
    ];
    const comparisonWidth=(W-126)/2;
    comparison.forEach((state,i)=>{const xx=55+i*(comparisonWidth+16),yy=378;roundedRect(ctx,xx,yy,comparisonWidth,140,8,'#fff','#e2e5eb');ctx.textAlign='left';ctx.font=font(13,500);ctx.fillStyle=state.color;ctx.fillText(state.title,xx+18,yy+24);ctx.font=font(24,500);ctx.fillStyle='#20242d';ctx.fillText(`¥${compact(state.assets)}`,xx+18,yy+56);ctx.font=font(12);ctx.fillStyle='#535b6a';ctx.fillText(state.detail,xx+18,yy+80);ctx.fillText(state.support,xx+18,yy+101);ctx.font=font(11);ctx.fillStyle='#697181';ctx.fillText(state.foot,xx+18,yy+123);});
    const tx=55,ty=548,labelW=150,cellGap=10,cellW=(W-110-labelW)/cols;
    ctx.font=font(13);ctx.fillStyle='#697181';ctx.fillText('存款 →',tx,ty+18);ctx.fillText('年支出 ↓',tx,ty+40);
    exportAxes.savings.forEach((s,j)=>{const now=s===exportAxes.currentSavings,freedom=s===exportAxes.targetSavings;ctx.textAlign='center';ctx.font=font(16,500);ctx.fillStyle=now?'#3e50b7':freedom?'#287457':'#535b6a';ctx.fillText(`¥${compact(s)}`,tx+labelW+(j+.5)*cellW,ty+24);if(now||freedom){ctx.font=font(10);ctx.fillText(now&&freedom?'当前 / 自由目标':now?'当前存款':'自由目标',tx+labelW+(j+.5)*cellW,ty+43);}});
    const palette={'duration-short':['#f3dedb','#9f6159'],'duration-medium':['#f2e5d7','#9c7b52'],'duration-mid':['#f1edcf','#9c914f'],'duration-long':['#e4e9d4','#7d8c56'],'duration-infinite':['#dce9e1','#60806b']};
    exportAxes.expenses.forEach((annual,i)=>{
      const yy=ty+57+i*67,actual=annual===exportAxes.annualCurrent,target=annual===exportAxes.annualTarget;
      ctx.textAlign='left';ctx.font=font(16,500);ctx.fillStyle='#535b6a';ctx.fillText(`¥${compact(annual)}`,tx,yy+25);
      ctx.font=font(10);ctx.fillStyle='#697181';ctx.fillText(actual&&target?'当前 / 目标支出':actual?'当前实际支出':target?'目标生活支出':`月均 ¥${money(annual/12)}`,tx,yy+44);
      exportAxes.savings.forEach((s,j)=>{
        const d=depletion(s,annual,exportResult.ratePlan),[bg,fg]=palette[durationClass(d.months)],xx=tx+labelW+j*cellW;
        roundedRect(ctx,xx,yy,cellW-cellGap,57,6,bg);
        const now=s===exportAxes.currentSavings&&actual,freedom=s===exportAxes.targetSavings&&target;
        if(now||freedom){ctx.strokeStyle=now?'#4b60d2':'#287457';ctx.lineWidth=2;ctx.stroke();if(now&&freedom)roundedRect(ctx,xx+3,yy+3,cellW-cellGap-6,51,4,null,'#287457');}
        ctx.textAlign='center';
        if(now||freedom){ctx.font=font(10,500);ctx.fillStyle=now?'#3e50b7':'#287457';ctx.fillText(now&&freedom?'现在 / 自由目标':now?'现在':'自由目标',xx+(cellW-cellGap)/2,yy+18);}
        ctx.font=font(14,500);ctx.fillStyle=fg;ctx.fillText(durationText(d),xx+(cellW-cellGap)/2,yy+(now||freedom?39:34));
      });
    });
    ctx.textAlign='left';const fy=ty+57+rows*67+17;
    const legend=[['2 年以内','#f3dedb'],['2–6 年','#f2e5d7'],['6–12 年','#f1edcf'],['12–30 年','#e4e9d4'],['30 年以上','#dce9e1']];
    legend.forEach(([label,color],i)=>{const xx=55+i*190;roundedRect(ctx,xx,fy-10,22,12,3,color);ctx.font=font(11);ctx.fillStyle='#697181';ctx.fillText(label,xx+31,fy);});
    ctx.font=font(11);ctx.fillStyle='#697181';ctx.fillText('蓝框：现在 · 绿框：自由目标。两种情境按同一利率路径比较；「永远花不完」依赖所设利率假设，不保证现实收益。',55,fy+29);
    ctx.fillText('信息仅保存在本机浏览器 · '+new Intl.DateTimeFormat('zh-CN').format(new Date()),55,fy+50);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('image export failed');
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`我的财务自由表-${new Date().toISOString().slice(0,10)}.png`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    notify('你的专属自由表已生成，正在保存图片');track('export_image');
  }catch{notify('图片暂未生成，请稍后再试');}finally{button.disabled=false;$('export-top').disabled=false;}
}
$('download-button').addEventListener('click',downloadImage);
$('export-top').addEventListener('click',downloadImage);

mountQuickControls();setInputs();render();
if(hasStored)$('saved-status').textContent='已恢复你的本机规划';
activateTab('chart');
new ResizeObserver(()=>{if(!$('chart-view').hidden)renderChart();}).observe($('chart-wrap'));
