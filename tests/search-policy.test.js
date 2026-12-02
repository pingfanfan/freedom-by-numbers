import test from 'node:test';
import assert from 'node:assert/strict';
import {validateNotification} from '../scripts/search-policy.mjs';

const base={host:'example.github.io',key:'1234567890abcdef1234567890abcdef',keyLocation:'https://example.github.io/tool/1234567890abcdef1234567890abcdef.txt',urlList:['https://example.github.io/tool/','https://example.github.io/tool/financial-freedom.html']};
test('search notifications preserve the verified project scope and drop unrelated fields',()=>{
  const data=validateNotification({...base,savings:500000,urlList:[...base.urlList,base.urlList[0]]});
  assert.equal(data.urlList.length,2);
  assert.ok(!Object.hasOwn(data,'savings'));
});
test('search notifications reject other projects, hosts and URLs containing personal query data',()=>{
  for(const url of ['https://example.github.io/other/','https://other.example/tool/','https://example.github.io/tool/?income=25000','https://example.github.io/tool/#savings=500000','http://example.github.io/tool/'])assert.throws(()=>validateNotification({...base,urlList:[url]}));
  assert.throws(()=>validateNotification({...base,keyLocation:'https://other.example/tool/'+base.key+'.txt'}));
  assert.throws(()=>validateNotification({...base,key:'bad/key'}));
  assert.throws(()=>validateNotification({...base,urlList:[]}));
});
