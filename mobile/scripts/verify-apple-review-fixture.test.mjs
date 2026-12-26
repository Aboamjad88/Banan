import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseInputs,verifyReviewFixture,TITLE} from './verify-apple-review-fixture.mjs';
const reviewer='11111111-1111-4111-8111-111111111111',seller='22222222-2222-4222-8222-222222222222',listing='33333333-3333-4333-8333-333333333333';
const env={BANANA_REVIEW_FIXTURE_VERIFY:'approved-production-review-fixture-only',BANANA_REVIEW_URL:'https://htmxeutnqgrzzrwchbpp.supabase.co',BANANA_REVIEW_PUBLISHABLE_KEY:'sb_publishable_fictional',BANANA_REVIEWER_EMAIL:'demo+banana-apple-reviewer@example.invalid',BANANA_REVIEWER_PASSWORD:'fictional-reviewer-password',BANANA_REVIEWER_ID:reviewer,BANANA_DEMO_SELLER_EMAIL:'demo+banana-apple-seller@example.invalid',BANANA_DEMO_SELLER_PASSWORD:'fictional-seller-password',BANANA_DEMO_SELLER_ID:seller,BANANA_DEMO_LISTING_ID:listing};
function mockFactory({wrongUser=false,notEligible=false,moderator=false,wrongPhoto=false,wrongListing=false,duplicatePhoto=false,relativePhoto=false}={}) {
  let index=0; const calls=[];
  const config=parseInputs(env);
  const fixturePath=seller+'/'+listing+'/0.jpg';
  return {calls,factory:(url,key,opts)=>{
    assert.equal(url,config.url); assert.equal(key,config.key); assert.equal(opts.auth.persistSession,false);
    const role=index++; const person=role===0?config.reviewer:config.seller;
    let who=null;
    const out=(table)=>{
      if(table==='profiles') return {data:{id:person.id,name:role===0?'Banana Apple Review':'Banana Demo Seller',city:'Bosaso'}};
      if(table==='listings') return {data:{id:listing,seller_id:seller,title:wrongListing?'real item':TITLE,city:'Bosaso',category:'Furniture',price:1,sold:false,banana_review_state:'approved',banana_published:true}};
      if(table==='listing_photos') return {data:[{path:wrongPhoto?'other/customer.jpg':fixturePath}]};
      throw new Error('unexpected table');
    };
    const from=table=>({select:fields=>{
      calls.push([table,fields]); const filters={};
      const builder={eq:(k,v)=>{filters[k]=v;return builder;},order:()=>builder,limit:()=>{assert.equal(filters.listing_id,listing);return Promise.resolve(out(table));},maybeSingle:()=>{
        if(table==='profiles')assert.equal(filters.id,person.id);
        if(table==='listings')assert.deepEqual(filters,{id:listing,seller_id:seller,title:TITLE});
        return Promise.resolve(out(table));
      }};
      return builder;
    }});
    return {from,auth:{
      signInWithPassword:async input=>{assert.ok(role<2);assert.equal(input.email,person.email);who=wrongUser?'44444444-4444-4444-8444-444444444444':person.id;return {data:{user:{id:who},session:{}}};},
      getUser:async()=>({data:{user:{id:who,email:person.email,email_confirmed_at:'fictional'}}}),
      signOut:async input=>{assert.equal(input.scope,'local');calls.push(['signout',role]);}
    },rpc:async (name,params)=>{
      calls.push([name,params]); if(name==='banana_admin_queue'){assert.equal(params.p_limit,0);return {error:{code:moderator?'22023':'42501'}};}
      return {data:!notEligible};
    },storage:{from:bucket=>{assert.equal(bucket,'photos');return {createSignedUrls:async(paths,ttl)=>{
      assert.equal(ttl,60);assert.deepEqual(paths,[fixturePath]);const item={path:fixturePath,signedUrl:(relativePhoto?'/object/sign/photos/':config.url+'/storage/v1/object/sign/photos/')+fixturePath+'?token=fictional'};
      return {data:duplicatePhoto?[item,item]:[item]};
    }}}}};
  }};
}
test('accepts explicit, isolated fixture inputs only',()=>{
  const c=parseInputs(env);assert.equal(c.listingId,listing);
  for(const patch of [{BANANA_REVIEW_FIXTURE_VERIFY:''},{BANANA_REVIEW_URL:'https://cfusfmmlvifkfjymhexo.supabase.co'},{BANANA_REVIEW_PUBLISHABLE_KEY:'sb_secret_fake'},{BANANA_REVIEWER_EMAIL:'real@example.invalid'},{BANANA_DEMO_SELLER_ID:reviewer},{BANANA_DEMO_LISTING_ID:'invalid'},{BANANA_DEMO_SELLER_PASSWORD:env.BANANA_REVIEWER_PASSWORD}])assert.throws(()=>parseInputs({...env,...patch}));
});
test('checks both accounts and guest exact fixture with no mutations',async()=>{
  const m=mockFactory();assert.equal(await verifyReviewFixture(parseInputs(env),m.factory),true);
  assert.equal(m.calls.filter(c=>c[0]==='banana_admin_queue').length,2);
  assert.equal(m.calls.filter(c=>c[0]==='signout').length,2);
});
for(const scenario of ['wrongUser','notEligible','moderator','wrongPhoto','wrongListing','duplicatePhoto']){
  test('fails closed: '+scenario,async()=>{const m=mockFactory({[scenario]:true});await assert.rejects(verifyReviewFixture(parseInputs(env),m.factory));assert.equal(m.calls.filter(c=>c[0]==='signout').length,2);});
}

test('accepts safe relative Supabase photo URLs',async()=>{const m=mockFactory({relativePhoto:true});assert.equal(await verifyReviewFixture(parseInputs(env),m.factory),true);});
