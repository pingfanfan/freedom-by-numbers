import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

test('Cloudflare loads once after consent, respects privacy signals and receives only a public site ID',async()=>{
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const fixture=await mkdtemp(path.join(tmpdir(),'freedom-consent-'));
  try{
    for(const name of ['analytics.js','analytics-policy.js'])await cp(path.join(root,'dist',name),path.join(fixture,name));
    await writeFile(path.join(fixture,'package.json'),' {"type":"module"}');
    await writeFile(path.join(fixture,'runtime-config.js'),`export const siteConfig={analytics:{cloudflareToken:'${'a'.repeat(32)}',ga4MeasurementId:''}};`);
    const moduleUrl=pathToFileURL(path.join(fixture,'analytics.js')).href;
    for(const scenario of [{choice:null},{choice:'no'},{choice:'yes',dnt:'1'},{choice:'yes',gpc:true},{choice:'yes'},{choice:'yes',storageFails:true}]){
      const run=spawnSync(process.execPath,['--input-type=module','-e',`
        const scenario=${JSON.stringify(scenario)};
        const scripts=[];
        Object.defineProperty(globalThis,'navigator',{value:{doNotTrack:scenario.dnt,globalPrivacyControl:scenario.gpc},configurable:true});
        globalThis.localStorage={getItem(){if(scenario.storageFails)throw Error('blocked');return scenario.choice;}};
        globalThis.document={createElement(){return {dataset:{}};},head:{append(script){scripts.push(script);}}};
        const analytics=await import(${JSON.stringify(moduleUrl)});
        analytics.initAnalytics();analytics.initAnalytics();
        console.log(JSON.stringify(scripts));
      `],{encoding:'utf8'});
      assert.equal(run.status,0,run.stderr);
      const scripts=JSON.parse(run.stdout);
      const allowed=scenario.choice==='yes'&&!scenario.dnt&&!scenario.gpc&&!scenario.storageFails;
      assert.equal(scripts.length,allowed?1:0,JSON.stringify(scenario));
      if(allowed){
        assert.equal(scripts[0].src,'https://static.cloudflareinsights.com/beacon.min.js');
        assert.equal(scripts[0].type,'module');
        assert.deepEqual(JSON.parse(scripts[0].dataset.cfBeacon),{token:'a'.repeat(32),spa:false});
      }
    }
  }finally{await rm(fixture,{recursive:true,force:true});}
});
