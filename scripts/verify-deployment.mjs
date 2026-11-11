import {readFile} from 'node:fs/promises';
const config=JSON.parse(await readFile(new URL('../site.config.json',import.meta.url),'utf8'));
const origin=new URL(process.argv[2]||config.siteUrl);
if(origin.protocol!=='https:')throw new Error('Use the production HTTPS URL.');
for(const route of ['/','/about.html','/privacy.html','/app.js','/model.js','/site.js','/runtime-config.js','/robots.txt','/sitemap.xml','/manifest.webmanifest','/social-card.png']){
  const response=await fetch(new URL(route,origin),{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error(`${route}: HTTP ${response.status}`);
  if(route==='/'){
    const html=await response.text();
    if(!html.includes('财务自由规划')||!html.includes('matrix-comparison'))throw new Error('The production URL returned an unexpected application.');
    for(const header of ['content-security-policy','x-content-type-options','referrer-policy'])if(!response.headers.has(header))throw new Error(`Missing response header: ${header}`);
  }
  console.log(`OK ${route}`);
}
const missing=await fetch(new URL('/__this_page_does_not_exist__',origin),{signal:AbortSignal.timeout(15000)});
if(missing.status!==404)throw new Error(`Unknown routes must return 404, received ${missing.status}`);
console.log('Production routes, assets, headers and 404 verified.');
