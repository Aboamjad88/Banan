import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageHeader, validateInventory } from '../release/validate-ios-screenshot-inventory.mjs';

// Synthetic headers, deliberately not photos or upload-ready screenshot assets.
function png(w,h,id=0) {
  const b=Buffer.alloc(45);
  Buffer.from([137,80,78,71,13,10,26,10]).copy(b);
  b.writeUInt32BE(13,8); b.write('IHDR',12); b.writeUInt32BE(w,16); b.writeUInt32BE(h,20);
  b.writeUInt8(id,28); b.write('IEND',37);
  return b;
}
function jpeg(w,h) {
  const b=Buffer.from([0xff,0xd8,0xff,0xc0,0,11,8,0,0,0,0,1,1,0x11,0,0xff,0xd9]);
  b.writeUInt16BE(h,7); b.writeUInt16BE(w,9);
  return b;
}
const medium=()=>png(1179,2556);
const large=()=>png(1320,2868);
const iphone={supportsIpad:false};
test('reads supported PNG and JPEG header sizes',()=>{
  assert.deepEqual(imageHeader(medium()),{format:'png',width:1179,height:2556});
  assert.deepEqual(imageHeader(jpeg(1320,2868)),{format:'jpeg',width:1320,height:2868});
});
test('validates medium and large iPhone capture groups',()=>{
  assert.equal(validateInventory([medium(),large()],iphone)['iphone-dynamic-large'],1);
});
test('supports large Face ID fallback with medium Dynamic Island',()=>{
  assert.equal(validateInventory([png(1206,2622),jpeg(1242,2688)],iphone)['iphone-face-large'],1);
});
test('requires explicit signed device family',()=>{
  assert.throws(()=>validateInventory([medium(),large()],{}),/device family/);
});
test('requires mandatory portrait capture groups',()=>{
  assert.throws(()=>validateInventory([large()],iphone),/medium/);
  assert.throws(()=>validateInventory([medium()],iphone),/large/);
});
test('requires iPad 13 when app supports iPad',()=>{
  assert.throws(()=>validateInventory([medium(),large()],{supportsIpad:true}),/iPad/);
  assert.equal(validateInventory([medium(),large(),png(2064,2752)],{supportsIpad:true})['ipad-13'],1);
  assert.throws(()=>validateInventory([medium(),large(),png(2048,2732)],iphone),/iPhone-only/);
});
test('rejects unsupported dimensions and malformed files',()=>{
  assert.throws(()=>validateInventory([medium(),png(2868,1320)],iphone),/dimensions/);
  assert.throws(()=>validateInventory([medium(),Buffer.from('not a screenshot')],iphone),/PNG or JPEG/);
  const truncated=jpeg(1320,2868).subarray(0,-1);
  assert.throws(()=>imageHeader(truncated),/PNG or JPEG/);
});
test('rejects duplicate captures and groups with more than ten captures',()=>{
  assert.throws(()=>validateInventory([medium(),medium(),large()],iphone),/Duplicate/);
  assert.throws(()=>validateInventory([large(),...Array.from({length:11},(_,i)=>png(1179,2556,i))],iphone),/More than 10/);
});
