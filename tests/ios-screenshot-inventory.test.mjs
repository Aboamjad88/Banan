import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { imageHeader, validateInventory } from '../release/validate-ios-screenshot-inventory.mjs';

// Synthetic images are used only as local test fixtures.
function chunk(type, data) {
  const body=Buffer.concat([Buffer.from(type),data]);
  let crc=0xffffffff;
  for (const byte of body) {
    crc ^= byte;
    for (let bit=0; bit<8; bit++) crc=(crc>>>1)^(0xedb88320 & -(crc & 1));
  }
  const length=Buffer.alloc(4), checksum=Buffer.alloc(4);
  length.writeUInt32BE(data.length); checksum.writeUInt32BE((crc^0xffffffff)>>>0);
  return Buffer.concat([length,body,checksum]);
}
const compressedPixels=new Map();
function png(w,h,id=0) {
  const header=Buffer.alloc(13);
  header.writeUInt32BE(w); header.writeUInt32BE(h,4); header[8]=8; header[9]=2;
  const size=w+'x'+h;
  if (!compressedPixels.has(size)) compressedPixels.set(size,deflateSync(Buffer.alloc((w*3+1)*h)));
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('tEXt',Buffer.from('fixture\0'+id)),chunk('IDAT',compressedPixels.get(size)),chunk('IEND',Buffer.alloc(0))]);
}
// JPEG fixtures exercise header parsing only.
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
test('rejects corrupted PNG data even when the header and dimensions are valid',()=>{
  const corrupt=medium(); corrupt[corrupt.length-1]^=1;
  assert.throws(()=>validateInventory([corrupt,large()],iphone),/checksum/);
  const truncated=medium().subarray(0,-1);
  assert.throws(()=>validateInventory([truncated,large()],iphone));
});
test('requires one display size within each screenshot group',()=>{
  assert.throws(()=>validateInventory([medium(),png(1206,2622),large()],iphone),/one display size/);
});
