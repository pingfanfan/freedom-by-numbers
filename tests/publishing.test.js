import test from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,rm,access} from 'node:fs/promises';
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
      assert.ok((await load('robots.txt')).includes(`Sitemap: ${siteUrl}sitemap.xml`));
      const missing=await load('404.html');
      assert.ok(missing.includes(`href="${base.pathname}styles.css"`));
      assert.ok(missing.includes(`href="${base.pathname}">返回`));
      assert.ok(!missing.includes('@@BASE_PATH@@'));
      await access(path.join(fixture,'dist','.nojekyll'));
    }
  }finally{await rm(fixture,{recursive:true,force:true});}
});
