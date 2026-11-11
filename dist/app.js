import {DEFAULTS,calculate,depletion,matrixAxes,durationClass,milestoneMonth} from './model.js';

const $=id=>document.getElementById(id);
const money = value => new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0}).format(value);
const compact = value => {
  if(value>=100000000) return `${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(value/100000000)}亿`;
  if(value>=10000) return `${new Intl.NumberFormat('zh-CN',{maximumFractionDigits:value>=10000000?0:1}).format(value/10000)}万`;
  return money(value);
};
const KEY='freedom-by-numbers-v1';
const inputs={savings:$('savings'),income:$('income'),expense:$('expense'),goalExpense:$('goal-expense'),coverage:$('coverage'),returnRate:$('return-rate'),inflation:$('inflation'),withdrawal:$('withdrawal'),age:$('age'),firstYears:$('first-years'),secondYears:$('second-years'),secondRate:$('second-rate'),finalRate:$('final-rate')};
let profile={...DEFAULTS};
let result;
let axes;
let hasStored=false;
let toastTimer;
let chartState;
let selectedCell=null;
let saveAllowed=true;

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
  const currentSavings=Math.round(profile.savings);
  $('matrix-assumption').textContent=`${rateSummary(profile)} · 通胀 ${profile.inflation}%`;
  $('matrix-head').innerHTML=`<tr><th scope="col"><span class="axis-arrow">存款 →</span>每年支出 ↓</th>${axes.savings.map(s=>`<th scope="col" class="${s===currentSavings?'personal-column':''}"><span class="col-amount">¥${compact(s)}</span>${s===currentSavings?'<small class="you-tag">你的存款</small>':`<small>可投资资产</small>`}</th>`).join('')}</tr>`;
  $('matrix-body').innerHTML=axes.expenses.map((annual,i)=>`<tr><th scope="row" class="${annual===axes.annualTarget?'personal-row':''}">¥${compact(annual)}<small>${annual===axes.annualTarget?'你的目标 · ':''}月均 ¥${compact(annual/12)}</small></th>${axes.savings.map((s,j)=>{
    const d=depletion(s,annual,result.ratePlan);
    const current=s===currentSavings&&annual===axes.annualTarget;
    return `<td><button type="button" class="${durationClass(d.months)}${current?' current-cell':''}" data-row="${i}" data-col="${j}" aria-label="存款${money(s)}元，每年支出${money(annual)}元：${durationText(d)}${current?'，你的当前位置':''}" aria-pressed="false">${durationText(d)}</button></td>`;
  }).join('')}</tr>`).join('');
  selectedCell=null;
  const d=depletion(currentSavings,axes.annualTarget,result.ratePlan);
  $('matrix-detail').textContent=`你现在的存款 ¥${compact(currentSavings)}，按目标生活支出及所设利率路径：${d.sustainable?'永远花不完':`预计可支撑约 ${durationText(d)}`}。`;
}

function render(){
  result=calculate(profile);
  renderSummary();renderChart();renderMilestones();renderInsight();renderMatrix();
}

function onChange(){
  if(readInputs()){
    hasStored=true;saveAllowed=true;render();storeProfile();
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
document.querySelectorAll('[name="rate-mode"]').forEach(input=>input.addEventListener('change',onChange));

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
$('milestone-tab').addEventListener('click',()=>activateTab('milestone'));
document.querySelector('.segmented').addEventListener('keydown',e=>{
  if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){
    e.preventDefault();const n=e.key==='Home'?'chart':e.key==='End'?'milestone':$('chart-tab').getAttribute('aria-selected')==='true'?'milestone':'chart';activateTab(n);$(`${n}-tab`).focus();
  }
});

function openMethod(){$('method-dialog').showModal();}
document.querySelectorAll('[data-open-method]').forEach(b=>b.addEventListener('click',openMethod));
$('close-dialog').addEventListener('click',()=>$('method-dialog').close());
$('method-dialog').addEventListener('click',e=>{if(e.target===$('method-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});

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
    const W=1500,H=540+rows*67;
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
    const tx=55,ty=379,labelW=150,cellGap=10,cellW=(W-110-labelW)/cols;
    ctx.font=font(13);ctx.fillStyle='#697181';ctx.fillText('存款 →',tx,ty+18);ctx.fillText('年支出 ↓',tx,ty+40);
    exportAxes.savings.forEach((s,j)=>{ctx.textAlign='center';ctx.font=font(16,500);ctx.fillStyle=s===Math.round(exportProfile.savings)?'#3e50b7':'#535b6a';ctx.fillText(`¥${compact(s)}`,tx+labelW+(j+.5)*cellW,ty+24);if(s===Math.round(exportProfile.savings)){ctx.font=font(10);ctx.fillText('你的存款',tx+labelW+(j+.5)*cellW,ty+43);}});
    const palette={'duration-short':['#f3dedb','#9f6159'],'duration-medium':['#f2e5d7','#9c7b52'],'duration-mid':['#f1edcf','#9c914f'],'duration-long':['#e4e9d4','#7d8c56'],'duration-infinite':['#dce9e1','#60806b']};
    exportAxes.expenses.forEach((annual,i)=>{const yy=ty+57+i*67;ctx.textAlign='left';ctx.font=font(16,500);ctx.fillStyle='#535b6a';ctx.fillText(`¥${compact(annual)}`,tx,yy+25);ctx.font=font(10);ctx.fillStyle='#697181';ctx.fillText(annual===exportAxes.annualTarget?'你的目标支出':`月均 ¥${money(annual/12)}`,tx,yy+44);exportAxes.savings.forEach((s,j)=>{const d=depletion(s,annual,exportResult.ratePlan);const [bg,fg]=palette[durationClass(d.months)];const xx=tx+labelW+j*cellW;roundedRect(ctx,xx,yy,cellW-cellGap,57,6,bg);const current=s===Math.round(exportProfile.savings)&&annual===exportAxes.annualTarget;if(current){ctx.strokeStyle='#4b60d2';ctx.lineWidth=2;ctx.stroke();}ctx.textAlign='center';ctx.font=font(14,500);ctx.fillStyle=fg;ctx.fillText(durationText(d),xx+(cellW-cellGap)/2,yy+34);});});
    ctx.textAlign='left';const fy=ty+57+rows*67+17;
    const legend=[['2 年以内','#f3dedb'],['2–6 年','#f2e5d7'],['6–12 年','#f1edcf'],['12–30 年','#e4e9d4'],['30 年以上','#dce9e1']];
    legend.forEach(([label,color],i)=>{const xx=55+i*190;roundedRect(ctx,xx,fy-10,22,12,3,color);ctx.font=font(11);ctx.fillStyle='#697181';ctx.fillText(label,xx+31,fy);});
    ctx.font=font(11);ctx.fillStyle='#697181';ctx.fillText('「永远花不完」基于所设利率路径及末阶段利率长期不变的数学假设，不保证现实收益，不构成投资建议。',55,fy+29);
    ctx.fillText('信息仅保存在本机浏览器 · '+new Intl.DateTimeFormat('zh-CN').format(new Date()),55,fy+50);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('image export failed');
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`我的财务自由表-${new Date().toISOString().slice(0,10)}.png`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    notify('你的专属自由表已生成，正在保存图片');
  }catch{notify('图片暂未生成，请稍后再试');}finally{button.disabled=false;$('export-top').disabled=false;}
}
$('download-button').addEventListener('click',downloadImage);
$('export-top').addEventListener('click',downloadImage);

setInputs();render();
if(hasStored)$('saved-status').textContent='已恢复你的本机规划';
activateTab('chart');
new ResizeObserver(()=>{if(!$('chart-view').hidden)renderChart();}).observe($('chart-wrap'));
