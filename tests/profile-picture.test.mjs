import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source=await readFile(new URL('../mobile/src/profilePicture.js',import.meta.url),'utf8');
const {profilePictureUri,profilePictures}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('only bounded JPEG strings can become avatar sources',()=>{
 assert.equal(profilePictureUri('/9j/AAAAAAAABBBB'),'data:image/jpeg;base64,/9j/AAAAAAAABBBB');
 for(const value of [null,'https://example.com/photo.jpg','/9j/INVALID!','/9j/'+ 'A'.repeat(65536)])assert.equal(profilePictureUri(value),undefined);
});
test('photo lookup is bounded, deduplicated, and gracefully falls back', async()=>{
 const rows=await profilePictures({rpc:async(name,args)=>{
 assert.equal(name,'banana_profile_pictures');assert.deepEqual(args.p_ids,['a','b']);
 return {data:[{user_id:'a',jpeg:'/9j/AAAAAAAABBBB',approved:true},{user_id:'b',jpeg:'https://example.com'}]};
 }},['a','b','a']);
 assert.equal(rows.size,1);assert.equal(rows.get('a').approved,true);
 assert.equal((await profilePictures({rpc:async()=>({error:{}})},['a'])).size,0);
});
