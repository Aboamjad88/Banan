import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RULES_VERSION, needsRulesScreen, recentKey, readRecent, rememberRecent, previousHigherPrice, offerDraft, testListingShare } from '../mobile/src/growthFeatures.js';
const id='12345678-1234-1234-1234-123456789abc';
const other='12345678-1234-1234-1234-123456789abd';
const listing={id,title:'Test item',price:100,banana_published:true,banana_review_state:'approved',hidden:false};
const source=path=>readFileSync(new URL(path,import.meta.url),'utf8');
test('rules onboarding is versioned, no loops on rules/legal/account, and accepted users continue',()=>{
 assert.equal(RULES_VERSION,'2026-12');
 assert.equal(needsRulesScreen('/',false),true);
 assert.equal(needsRulesScreen('/',true),false);
 for(const p of ['/rules','/terms','/privacy','/account','/support'])assert.equal(needsRulesScreen(p,false),false);
 const gate=source('../mobile/src/StartupRulesGate.jsx');
 assert.match(gate,/readRulesAcceptance\(createRulesAcceptanceClient\(session.access_token\)\)/);
 assert.match(gate,/getItemAsync\(GUEST_KEY\)/);
 assert.doesNotMatch(gate,/saveRulesAcceptance|signInAnonymously/);
});
test('history is scoped, bounded, deduplicated and rejects private or invalid rows',()=>{
 assert.notEqual(recentKey(id),recentKey(other)); assert.notEqual(recentKey(id),recentKey(undefined));
 assert.deepEqual(readRecent('malformed'),[]);
 let rows=rememberRecent([],listing);
 assert.equal(rows.length,1); assert.equal(rememberRecent(rows,{...listing,price:80}).length,1);
 for(const invalid of [{...listing,hidden:true},{...listing,banana_published:false},{...listing,banana_review_state:'pending'},{...listing,id:'bad'}])assert.equal(rememberRecent(rows,invalid),rows);
 assert.equal(readRecent(JSON.stringify(Array(50).fill({id,price:100}))).length,20);
 assert.equal(previousHigherPrice(rows,{id,price:90}),100);
 assert.equal(previousHigherPrice(rows,{id,price:120}),null);
});
test('offer amount is a validated draft and never an automatic payment or message',()=>{
 for(const v of ['0','-1','NaN','2e3','7;delete','99999999','12.345','','  '])assert.equal(offerDraft(v),'');
 assert.equal(offerDraft('125.5'),'My offer is $125.50.');
 const listing=source('../mobile/src/app/listings/[id].jsx');
 assert.match(listing,/offerDraft\(amount\)/);
 assert.match(listing,/params: \{ id: data, \.\.\.\(draft \? \{ offer: amount \}/);
 const chat=source('../mobile/src/app/chat/[id].jsx');
 assert.match(chat,/useState\(\(\) => offerDraft\(initialOffer\)\)/);
 assert.match(chat,/async function send\(\)/);
});
test('sharing is test-only and rejects nonpublic or malformed listing data',()=>{
 const url='https://cfusfmmlvifkfjymhexo.supabase.co';
 assert.match(testListingShare(listing,url).message,/#listing=12345678-1234-1234-1234-123456789abc/);
 assert.equal(testListingShare(listing,'https://production.example'),null);
 assert.equal(testListingShare({...listing,hidden:true},url),null);
 assert.equal(testListingShare({...listing,id:'https://example.com'},url),null);
 const web=source('../index.html');
 assert.match(web,/async function openSharedListing/);
 assert.match(web,/eq\('id',match\[1\]\)\.eq\('banana_published',true\)\.eq\('banana_review_state','approved'\)\.eq\('hidden',false\)/);
});
test('similar and recent listing reads always filter public approval and availability',()=>{
 const recent=source('../mobile/src/app/recent.jsx');
 const listing=source('../mobile/src/app/listings/[id].jsx');
 assert.match(recent,/eq\('banana_review_state', 'approved'\)\.eq\('hidden', false\)\.eq\('sold', false\)/);
 assert.match(listing,/eq\('banana_review_state', 'approved'\)\.eq\('hidden', false\)\.eq\('sold', false\)/);
 assert.match(listing,/neq\('id', id\)/);
});
