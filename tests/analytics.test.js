import test from 'node:test';
import assert from 'node:assert/strict';
import {eventPayload,isTrackingBlocked} from '../dist/analytics-policy.js';

test('event API rejects arbitrary event names and never accepts financial fields',()=>{
  assert.equal(eventPayload('savings_500000','https://tool.example','/'),null);
  const payload=eventPayload('calculator_used','https://tool.example','/',{savings:500000,income:25000,age:30});
  assert.deepEqual(payload,{name:'calculator_used',parameters:{page_location:'https://tool.example/',page_path:'/'}});
  assert.ok(!JSON.stringify(payload).includes('500000'));
});
test('event location strips query parameters and fragments',()=>{
  const payload=eventPayload('export_image','https://tool.example','/calculator?income=25000#savings=500000');
  assert.equal(payload.parameters.page_location,'https://tool.example/calculator');
  assert.equal(payload.parameters.page_path,'/calculator');
});
test('browser privacy signals prevent tracking',()=>{
  assert.equal(isTrackingBlocked({globalPrivacyControl:true}),true);
  assert.equal(isTrackingBlocked({doNotTrack:'1'}),true);
  assert.equal(isTrackingBlocked({doNotTrack:'yes'}),true);
  assert.equal(isTrackingBlocked({doNotTrack:'0'}),false);
});
