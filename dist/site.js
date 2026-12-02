import {siteConfig} from './runtime-config.js';
import {initAnalytics,analyticsChoice,setAnalyticsChoice,trackingConfigured,trackingBlocked,track} from './analytics.js';

initAnalytics();
const banner=document.createElement('aside');banner.className='analytics-banner';banner.setAttribute('aria-label','访问统计偏好');banner.hidden=true;
const analyticsScope=siteConfig.analytics.ga4MeasurementId?'页面访问、性能和功能使用情况':'页面访问和性能';
banner.innerHTML='<div><strong>帮助改进这个免费工具</strong><p>允许统计'+analyticsScope+'，统计不包含你填写的存款、收入或支出。你可以随时修改选择。</p></div><div class="analytics-actions"><button type="button" class="primary-button" data-choice="yes">允许访问统计</button><button type="button" class="download-button" data-choice="no">暂不允许</button><a href="./privacy.html">隐私说明 ↗</a></div>';
document.body.append(banner);
if(trackingConfigured&&!trackingBlocked&&analyticsChoice()===null)banner.hidden=false;
banner.addEventListener('click',e=>{
  const choice=e.target.closest('[data-choice]');if(!choice)return;
  if(setAnalyticsChoice(choice.dataset.choice==='yes'))banner.hidden=true;
  else showStatus('浏览器未允许保存偏好，本次不会启用统计。');
});
document.querySelectorAll('[data-analytics-settings]').forEach(button=>button.addEventListener('click',()=>{
  if(!trackingConfigured){showStatus('本站当前尚未启用第三方访问统计。');return;}
  if(trackingBlocked){showStatus('已尊重浏览器的拒绝跟踪设置，访问统计未启用。');return;}
  banner.hidden=false;banner.querySelector('button').focus();
}));

document.querySelectorAll('[data-share-tool]').forEach(button=>button.addEventListener('click',async()=>{
  // Share the public tool, never the current URL's query string or form data.
  const url=new URL(siteConfig.siteUrl).href;
  try{
    if(navigator.share)await navigator.share({title:siteConfig.name+' · 财务自由计算器',text:'输入自己的资产和收支，生成专属财务自由表。',url});
    else if(navigator.clipboard){await navigator.clipboard.writeText(url);showStatus('工具链接已复制，不包含你的财务资料。');}
    else{showStatus('请复制地址栏中的网站地址进行分享。');return;}
    track('share_tool');
  }catch(error){if(error.name!=='AbortError')showStatus('暂未完成分享，可以复制地址栏中的网站地址。');}
}));

document.querySelectorAll('[data-feedback-link]').forEach(link=>{
  if(siteConfig.feedbackUrl){link.href=siteConfig.feedbackUrl;link.hidden=false;}
});

let timer;
function showStatus(message){
  let status=document.getElementById('site-status');
  if(!status){status=document.createElement('div');status.id='site-status';status.className='toast';status.setAttribute('role','status');document.body.append(status);}
  status.textContent=message;status.hidden=false;clearTimeout(timer);timer=setTimeout(()=>status.hidden=true,4000);
}
