import test from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,writeFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {normalizeSiteUrl} from '../scripts/site-url.mjs';

test('published URL supports a project prefix and rejects credentials or private query values',()=>{
  assert.equal(normalizeSiteUrl('https://example.github.io/tool').href,'https://example.github.io/tool/');
  for(const url of ['http://example.com/','https://user:pass@example.com/','https://example.com/?savings=100','https://example.com/#income=100'])assert.throws(()=>normalizeSiteUrl(url));
});

test('built Pages site keeps the application prefix in metadata, sharing, shortcuts and nested 404 links',async()=>{
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const fixture=await mkdtemp(path.join(tmpdir(),'freedom-publishing-'));
  try{
    for(const item of ['scripts','dist','site-templates','site.config.json'])await cp(path.join(root,item),path.join(fixture,item),{recursive:true});
    for(const siteUrl of ['https://example.github.io/my-calculator/','https://calculator.example/']){
      const build=spawnSync(process.execPath,['scripts/build-site.mjs'],{cwd:fixture,env:{...process.env,SITE_URL:siteUrl},encoding:'utf8'});
      assert.equal(build.status,0,build.stderr);
      const base=new URL(siteUrl),load=name=>readFile(path.join(fixture,'dist',name),'utf8');
      const html=await load('index.html');
      assert.ok(html.includes(`<link rel="canonical" href="${siteUrl}">`));
      assert.ok(html.includes(`content="${siteUrl}social-card.png"`));
      assert.ok(html.includes('http-equiv="Content-Security-Policy"'));
      assert.ok((await load('about.html')).includes(`href="${siteUrl}about.html"`));
      const runtime=await load('runtime-config.js');
      assert.equal(JSON.parse(runtime.match(/export const siteConfig=(.*);/)[1]).siteUrl,siteUrl);
      const manifest=JSON.parse(await load('manifest.webmanifest'));
      assert.equal(manifest.start_url,base.pathname);
      assert.equal(manifest.scope,base.pathname);
      assert.ok(manifest.icons.every(icon=>icon.src.startsWith(base.pathname+'icons/')));
      assert.ok((await load('sitemap.xml')).includes(`<loc>${siteUrl}privacy.html</loc>`));
      assert.ok((await load('sitemap.xml')).includes(`<loc>${siteUrl}financial-freedom.html</loc>`));
      assert.ok((await load('financial-freedom.html')).includes('财务自由需要多少钱？'));
      assert.ok((await load('savings-runway.html')).includes('存款够花多久？'));
      assert.ok(!html.includes('google-site-verification'));
      const notification=JSON.parse(await load('indexnow.json'));
      assert.equal(notification.keyLocation,siteUrl+notification.key+'.txt');
      assert.ok(notification.urlList.every(url=>url.startsWith(siteUrl)&&!url.includes('?')));
      assert.equal(await load(notification.key+'.txt'),notification.key);
      assert.equal(new Set(notification.urlList).size,5);
      assert.ok((await load('robots.txt')).includes(`Sitemap: ${siteUrl}sitemap.xml`));
      const missing=await load('404.html');
      assert.ok(missing.includes(`href="${base.pathname}styles.css"`));
      assert.ok(missing.includes(`href="${base.pathname}">返回`));
      assert.ok(!missing.includes('@@BASE_PATH@@'));
      await access(path.join(fixture,'dist','.nojekyll'));
    }
  }finally{await rm(fixture,{recursive:true,force:true});}
});


test('search verification is published only when supplied, rejects HTML, and can disable notifications',async()=>{
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const fixture=await mkdtemp(path.join(tmpdir(),'freedom-search-build-'));
  try{
    for(const item of ['scripts','dist','site-templates','site.config.json'])await cp(path.join(root,item),path.join(fixture,item),{recursive:true});
    const configPath=path.join(fixture,'site.config.json');
    const config=JSON.parse(await readFile(configPath,'utf8'));
    config.seo.verification.google='test-google-verification';
    config.seo.verification.bing='0123456789ABCDEF0123456789ABCDEF';
    const run=()=>spawnSync(process.execPath,['scripts/build-site.mjs'],{cwd:fixture,encoding:'utf8'});
    await writeFile(configPath,JSON.stringify(config));
    assert.equal(run().status,0);
    const home=await readFile(path.join(fixture,'dist/index.html'),'utf8');
    assert.ok(home.includes('name="google-site-verification" content="test-google-verification"'));
    assert.ok(home.includes('name="msvalidate.01"'));
    assert.ok(!(await readFile(path.join(fixture,'dist/about.html'),'utf8')).includes('google-site-verification'));
    config.seo.verification.google='<meta name="fake">';
    await writeFile(configPath,JSON.stringify(config));
    assert.notEqual(run().status,0);
    config.seo.verification.google='';
    config.seo.indexNowKey='';
    await writeFile(configPath,JSON.stringify(config));
    assert.equal(run().status,0);
    await assert.rejects(access(path.join(fixture,'dist/indexnow.json')));
  }finally{await rm(fixture,{recursive:true,force:true});}
});
