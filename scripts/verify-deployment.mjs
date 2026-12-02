import {readFile} from 'node:fs/promises';
import {normalizeSiteUrl} from './site-url.mjs';
const config=JSON.parse(await readFile(new URL('../site.config.json',import.meta.url),'utf8'));
const base=normalizeSiteUrl(process.argv[2]||config.siteUrl);
for(const route of ['','about.html','privacy.html','financial-freedom.html','savings-runway.html','app.js','model.js','site.js','analytics.js','runtime-config.js','styles.css','favicon.svg','robots.txt','sitemap.xml','manifest.webmanifest','social-card.png','icons/icon-192.png','indexnow.json']){
  const response=await fetch(new URL(route,base),{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error(`${route}: HTTP ${response.status}`);
  if(route===''){
    const html=await response.text();
    if(!html.includes('财务自由规划')||!html.includes('matrix-comparison'))throw new Error('The production URL returned an unexpected application.');
    if(!html.includes(`<link rel="canonical" href="${base.href}">`))throw new Error('Canonical URL does not match the published application.');
    if(config.hosting==='github-pages'){
      if(!html.includes('http-equiv="Content-Security-Policy"')||!html.includes('name="referrer" content="strict-origin-when-cross-origin"'))throw new Error('GitHub Pages must include HTML security policies.');
    }else{
      for(const header of ['content-security-policy','x-content-type-options','referrer-policy'])if(!response.headers.has(header))throw new Error(`Missing response header: ${header}`);
    }
  }
  if(route==='manifest.webmanifest'){
    const manifest=await response.json();
    if(manifest.start_url!==base.pathname||manifest.scope!==base.pathname)throw new Error('App shortcut points outside the calculator.');
  }
  console.log(`OK ${route||'/'}`);
}
const missing=await fetch(new URL('__this_page_does_not_exist__/nested',base),{signal:AbortSignal.timeout(15000)});
if(missing.status!==404)throw new Error(`Unknown routes must return 404, received ${missing.status}`);
if(!(await missing.text()).includes('这个页面没有找到。'))throw new Error('Missing the calculator custom 404 page.');
console.log('Production routes, assets, URL prefix, security policies and 404 verified.');
