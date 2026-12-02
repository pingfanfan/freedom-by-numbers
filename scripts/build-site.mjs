import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {normalizeSiteUrl} from './site-url.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const config=JSON.parse(await readFile(path.join(root,'site.config.json'),'utf8'));
const base=normalizeSiteUrl(process.env.SITE_URL||config.siteUrl);
const siteUrl=base.href;
const sitePath=base.pathname;
const pageUrl=filename=>new URL(filename==='index.html'?'':config.hosting==='github-pages'?filename:filename.replace(/\.html$/,''),base).href;
if(config.analytics.cloudflareToken&&!/^[a-f0-9]{32}$/i.test(config.analytics.cloudflareToken))throw new Error('Invalid Cloudflare Web Analytics public site token.');
if(config.analytics.ga4MeasurementId&&!/^G-[A-Z0-9]+$/.test(config.analytics.ga4MeasurementId))throw new Error('Invalid GA4 measurement ID.');
if(config.feedbackUrl&&!/^https:\/\//.test(config.feedbackUrl)&&!/^mailto:/.test(config.feedbackUrl))throw new Error('feedbackUrl must be HTTPS or mailto.');
if(!config.owner?.name||new URL(config.owner.url).protocol!=='https:')throw new Error('A maintainer name and HTTPS profile are required.');
const verification=config.seo?.verification||{};
for(const value of Object.values(verification))if(value&&(typeof value!=='string'||!/^[A-Za-z0-9_+=\/-]{1,512}$/.test(value)))throw new Error('Search verification values must be public tokens, not HTML tags.');
const indexNowKey=config.seo?.indexNowKey||'';
if(indexNowKey&&!/^[a-f0-9]{32}$/i.test(indexNowKey))throw new Error('IndexNow requires a 32-character public verification key.');
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const json=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const publicConfig={name:config.name,siteUrl,owner:config.owner,feedbackUrl:config.feedbackUrl,analytics:config.analytics};
const csp="default-src 'self'; script-src 'self' https://static.cloudflareinsights.com https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://www.google-analytics.com https://*.google-analytics.com; font-src 'self'; connect-src 'self' https://cloudflareinsights.com https://*.cloudflareinsights.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com; object-src 'none'; base-uri 'self'; form-action 'self'";
const dist=path.join(root,'dist');await mkdir(dist,{recursive:true});
await writeFile(path.join(dist,'runtime-config.js'),`// Public deployment settings only. Never put API secrets here.\nexport const siteConfig=${json(publicConfig)};\n`);
const pageMeta={
  'index.html':{title:config.seo?.title||config.name+' · 免费财务自由计算器',description:config.description},
  'about.html':{title:'关于 '+config.name+' · 免费开源的财务规划工具',description:'了解自在有数的功能、维护者、MIT 开源协议及计算假设。无需注册，财务资料只在浏览器处理。'},
  'privacy.html':{title:'隐私说明 · '+config.name,description:'了解财务资料如何保存在本机、访问统计如何征求允许，以及如何清除本地数据和修改统计选择。'},
  'financial-freedom.html':{title:'财务自由需要多少钱？FIRE 目标资产怎么算 - '+config.name,description:'用月支出、覆盖比例和提取比例计算财务自由目标，理解通胀、储蓄率和分阶段利率对退休规划的影响。附明确假设的计算示例。'},
  'savings-runway.html':{title:'存款够花多久？看懂财务自由表与资产支撑年限 - '+config.name,description:'理解存款支撑表如何按月支取消耗资产，比较当前状态与自由目标，区分永远花不完、100 年以上和预计耗尽时间。'},
  '404.html':{title:'页面未找到 · '+config.name,description:'这个页面不存在，可以返回自在有数财务自由计算器。'}
};
const pages=Object.keys(pageMeta);
const indexedPages=pages.filter(p=>p!=='404.html');
for(const filename of pages){
  let html=await readFile(filename==='index.html'?path.join(dist,filename):path.join(root,'site-templates',filename),'utf8');
  const canonical=pageUrl(filename);
  const {title,description}=pageMeta[filename];
  const robots=config.indexing&&filename!=='404.html'?'index,follow,max-image-preview:large':'noindex,nofollow';
  const author={'@type':'Person',name:config.owner.name,url:config.owner.url};
  const schema=filename==='index.html'?{'@context':'https://schema.org','@type':'WebApplication',name:config.name,url:canonical,description,applicationCategory:'FinanceApplication',operatingSystem:'Web',inLanguage:'zh-CN',isAccessibleForFree:true,license:'https://opensource.org/license/mit',offers:{'@type':'Offer',price:'0',priceCurrency:'CNY'},author}:['financial-freedom.html','savings-runway.html'].includes(filename)?{'@context':'https://schema.org','@type':'Article',headline:title,description,inLanguage:'zh-CN',mainEntityOfPage:canonical,author}:null;
  const verificationTags=filename==='index.html'?Object.entries({google:'google-site-verification',bing:'msvalidate.01',baidu:'baidu-site-verification'}).filter(([key])=>verification[key]).map(([key,name])=>`<meta name="${name}" content="${esc(verification[key])}">`).join('\n'):'';
  const head=`<!-- site-meta:start -->\n<title>${esc(title)}</title>\n<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">\n<meta name="referrer" content="strict-origin-when-cross-origin">\n<meta name="description" content="${esc(description)}">\n<meta name="robots" content="${robots}">\n${verificationTags}\n<link rel="canonical" href="${esc(canonical)}">\n<meta property="og:type" content="${schema?.['@type']==='Article'?'article':'website'}">\n<meta property="og:locale" content="zh_CN">\n<meta property="og:site_name" content="${esc(config.name)}">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${esc(description)}">\n<meta property="og:url" content="${esc(canonical)}">\n<meta property="og:image" content="${esc(new URL('social-card.png',base).href)}">\n<meta name="twitter:card" content="summary_large_image">\n<link rel="manifest" href="${esc(sitePath)}manifest.webmanifest">\n<link rel="apple-touch-icon" href="${esc(sitePath)}icons/apple-touch-icon.png">\n${schema?`<script type="application/ld+json">${json(schema)}</script>\n`:''}<!-- site-meta:end -->`;
  html=html.replace(/<!-- site-meta:start -->[\s\S]*?<!-- site-meta:end -->/,head);
  if(filename==='privacy.html'){
    const providers=[config.analytics.cloudflareToken?'Cloudflare Web Analytics':'',config.analytics.ga4MeasurementId?'Google Analytics 4':''].filter(Boolean);
    html=html.replace(/<!-- stats-status:start -->[\s\S]*?<!-- stats-status:end -->/,`<!-- stats-status:start --><p>${providers.length?'本站已配置 '+providers.map(esc).join('、')+'。在你允许后才会加载统计。':'本站当前未启用第三方访问统计。'}</p><!-- stats-status:end -->`);
  }
  html=html.replaceAll('@@OWNER_NAME@@',esc(config.owner.name)).replaceAll('@@OWNER_URL@@',esc(config.owner.url)).replaceAll('@@UPDATED_AT@@',esc(config.updatedAt)).replaceAll('@@BASE_PATH@@',esc(sitePath));
  await writeFile(path.join(dist,filename),html);
}
await writeFile(path.join(dist,'robots.txt'),config.indexing?`User-agent: *\nAllow: ${sitePath}\nDisallow: ${sitePath}404.html\nSitemap: ${new URL('sitemap.xml',base).href}\n`:'User-agent: *\nDisallow: /\n');
await writeFile(path.join(dist,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${indexedPages.map(p=>`<url><loc>${esc(pageUrl(p))}</loc><lastmod>${esc(config.updatedAt)}</lastmod></url>`).join('')}</urlset>\n`);
if(indexNowKey){
  await writeFile(path.join(dist,indexNowKey+'.txt'),indexNowKey);
  await writeFile(path.join(dist,'indexnow.json'),JSON.stringify({host:base.hostname,key:indexNowKey,keyLocation:new URL(indexNowKey+'.txt',base).href,urlList:indexedPages.map(pageUrl)},null,2)+'\n');
}else await rm(path.join(dist,'indexnow.json'),{force:true});
await writeFile(path.join(dist,'manifest.webmanifest'),JSON.stringify({name:config.name+' · 财务自由计算器',short_name:config.name,lang:'zh-CN',start_url:sitePath,scope:sitePath,display:'standalone',background_color:'#f6f7f9',theme_color:'#242d3e',icons:[{src:sitePath+'icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:sitePath+'icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'}]},null,2)+'\n');
await writeFile(path.join(dist,'.nojekyll'),'');
await writeFile(path.join(dist,'_headers'),`/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: ${csp}; frame-ancestors 'self'; upgrade-insecure-requests\n  Cache-Control: public, max-age=0, must-revalidate\n\n/icons/*\n  Cache-Control: public, max-age=86400\n\n/social-card.png\n  Cache-Control: public, max-age=86400\n`);
console.log(`Prepared ${config.name}: ${siteUrl}; indexing=${config.indexing}; analytics=${Boolean(config.analytics.cloudflareToken||config.analytics.ga4MeasurementId)}.`);
