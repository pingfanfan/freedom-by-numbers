import {readFile,writeFile,mkdir} from 'node:fs/promises';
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
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const json=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const publicConfig={name:config.name,siteUrl,owner:config.owner,feedbackUrl:config.feedbackUrl,analytics:config.analytics};
const csp="default-src 'self'; script-src 'self' https://static.cloudflareinsights.com https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://www.google-analytics.com https://*.google-analytics.com; font-src 'self'; connect-src 'self' https://cloudflareinsights.com https://*.cloudflareinsights.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com; object-src 'none'; base-uri 'self'; form-action 'self'";
const dist=path.join(root,'dist');await mkdir(dist,{recursive:true});
await writeFile(path.join(dist,'runtime-config.js'),`// Public deployment settings only. Never put API secrets here.\nexport const siteConfig=${json(publicConfig)};\n`);
const pages=['index.html','about.html','privacy.html','404.html'];
for(const filename of pages){
  let html=await readFile(filename==='index.html'?path.join(dist,filename):path.join(root,'site-templates',filename),'utf8');
  const canonical=pageUrl(filename);
  const title=filename==='index.html'?config.name+' · 免费财务自由计算器':filename==='about.html'?'关于 '+config.name:filename==='privacy.html'?'隐私说明 · '+config.name:'页面未找到 · '+config.name;
  const robots=config.indexing&&filename!=='404.html'?'index,follow':'noindex,nofollow';
  const schema=filename==='index.html'?{'@context':'https://schema.org','@type':'WebApplication',name:config.name,url:canonical,description:config.description,applicationCategory:'FinanceApplication',operatingSystem:'Web',inLanguage:'zh-CN',offers:{'@type':'Offer',price:'0',priceCurrency:'CNY'},author:{'@type':'Person',name:config.owner.name,url:config.owner.url}}:null;
  const head=`<!-- site-meta:start -->\n<title>${esc(title)}</title>\n<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">\n<meta name="referrer" content="strict-origin-when-cross-origin">\n<meta name="description" content="${esc(config.description)}">\n<meta name="robots" content="${robots}">\n<link rel="canonical" href="${esc(canonical)}">\n<meta property="og:type" content="website">\n<meta property="og:locale" content="zh_CN">\n<meta property="og:site_name" content="${esc(config.name)}">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${esc(config.description)}">\n<meta property="og:url" content="${esc(canonical)}">\n<meta property="og:image" content="${esc(new URL('social-card.png',base).href)}">\n<meta name="twitter:card" content="summary_large_image">\n<link rel="manifest" href="${esc(sitePath)}manifest.webmanifest">\n<link rel="apple-touch-icon" href="${esc(sitePath)}icons/apple-touch-icon.png">\n${schema?`<script type="application/ld+json">${json(schema)}</script>\n`:''}<!-- site-meta:end -->`;
  html=html.replace(/<!-- site-meta:start -->[\s\S]*?<!-- site-meta:end -->/,head);
  if(filename==='privacy.html'){
    const providers=[config.analytics.cloudflareToken?'Cloudflare Web Analytics':'',config.analytics.ga4MeasurementId?'Google Analytics 4':''].filter(Boolean);
    html=html.replace(/<!-- stats-status:start -->[\s\S]*?<!-- stats-status:end -->/,`<!-- stats-status:start --><p>${providers.length?'本站已配置 '+providers.map(esc).join('、')+'。在你允许后才会加载统计。':'本站当前未启用第三方访问统计。'}</p><!-- stats-status:end -->`);
  }
  html=html.replaceAll('@@OWNER_NAME@@',esc(config.owner.name)).replaceAll('@@OWNER_URL@@',esc(config.owner.url)).replaceAll('@@UPDATED_AT@@',esc(config.updatedAt)).replaceAll('@@BASE_PATH@@',esc(sitePath));
  await writeFile(path.join(dist,filename),html);
}
await writeFile(path.join(dist,'robots.txt'),config.indexing?`User-agent: *\nAllow: ${sitePath}\nDisallow: ${sitePath}404.html\nSitemap: ${new URL('sitemap.xml',base).href}\n`:'User-agent: *\nDisallow: /\n');
await writeFile(path.join(dist,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['index.html','about.html','privacy.html'].map(p=>`<url><loc>${esc(pageUrl(p))}</loc><lastmod>${esc(config.updatedAt)}</lastmod></url>`).join('')}</urlset>\n`);
await writeFile(path.join(dist,'manifest.webmanifest'),JSON.stringify({name:config.name+' · 财务自由计算器',short_name:config.name,lang:'zh-CN',start_url:sitePath,scope:sitePath,display:'standalone',background_color:'#f6f7f9',theme_color:'#242d3e',icons:[{src:sitePath+'icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:sitePath+'icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'}]},null,2)+'\n');
await writeFile(path.join(dist,'.nojekyll'),'');
await writeFile(path.join(dist,'_headers'),`/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: ${csp}; frame-ancestors 'self'; upgrade-insecure-requests\n  Cache-Control: public, max-age=0, must-revalidate\n\n/icons/*\n  Cache-Control: public, max-age=86400\n\n/social-card.png\n  Cache-Control: public, max-age=86400\n`);
console.log(`Prepared ${config.name}: ${siteUrl}; indexing=${config.indexing}; analytics=${Boolean(config.analytics.cloudflareToken||config.analytics.ga4MeasurementId)}.`);
