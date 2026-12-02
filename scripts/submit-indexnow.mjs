import {readFile} from 'node:fs/promises';
import {validateNotification} from './search-policy.mjs';

const data=validateNotification(JSON.parse(await readFile(process.argv[2]||'dist/indexnow.json','utf8')));
let verified=false;
for(let attempt=0;attempt<4;attempt++){
  const response=await fetch(data.keyLocation,{signal:AbortSignal.timeout(15000)});
  if(response.ok&&(await response.text()).trim()===data.key){verified=true;break;}
  if(attempt<3)await new Promise(resolve=>setTimeout(resolve,5000));
}
if(!verified)throw new Error('Published IndexNow verification file is not ready; no URLs were submitted.');
const response=await fetch('https://api.indexnow.org/indexnow',{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
if(response.status!==200&&response.status!==202)throw new Error(`IndexNow rejected the notification: HTTP ${response.status}.`);
console.log(`IndexNow received ${data.urlList.length} canonical URLs: HTTP ${response.status}. ${response.status===202?'Key validation is pending. ':''}Receipt does not guarantee indexing or ranking.`);
