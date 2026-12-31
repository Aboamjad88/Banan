import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {growthMetricsEnabled,metricArgs,readMetrics} from '../mobile/src/growthMetrics.js';
const id='6aabbccd-1234-4abc-abcd-012345678900';
const sql=fs.readFileSync(new URL('../database-candidates/growth-metrics.sql',import.meta.url),'utf8');
test('growth RPC is stage-only, default-off',()=>{
  assert.equal(growthMetricsEnabled('https://cfusfmmlvifkfjymhexo.supabase.co','true'),true);
  assert.equal(growthMetricsEnabled('https://cfusfmmlvifkfjymhexo.supabase.co',undefined),false);
  assert.equal(growthMetricsEnabled('https://production.supabase.co','true'),false);
});
test('client cannot supply other actor or moderator action',()=>{
  assert.throws(()=>metricArgs('moderate_rating',id,{stars:5}));
  assert.throws(()=>metricArgs('rate',id,{stars:6}));
  assert.throws(()=>metricArgs('watch','invalid'));
  assert.throws(()=>metricArgs('ack',id,{price:-1}));
  assert.deepEqual(metricArgs('rate',id,{stars:4,actor:id}),{p_action:'rate',p_listing:id,p_stars:4});
  assert.deepEqual(metricArgs('alerts'),{p_action:'alerts'});
});
test('incomplete or invalid metrics never produce false reviews or views',()=>{
  assert.equal(readMetrics({views_30_days:-1}),null);
  const result=readMetrics({views_30_days:7,rating_average:5,rating_buyers:2,response_minutes:-5});
  assert.equal(result.rating,null);assert.equal(result.minutes,null);
  assert.equal(readMetrics({views_30_days:0,rating_average:4.5,rating_buyers:3,response_minutes:15}).rating,4.5);
});
test('candidate private tables use RLS and deny direct client access',()=>{
  for(const table of ['ratings','views','watches']) assert.match(sql,new RegExp('alter table banana_growth_private\\.'+table+' enable row level security'));
  assert.match(sql,/revoke all on all tables in schema banana_growth_private from public, anon, authenticated/);
  assert.match(sql,/security definer set search_path = ''/);
  assert.match(sql,/returns jsonb language sql security invoker/);
  assert.match(sql,/actor uuid := auth.uid\(\)/);
});
test('candidate protects ratings, views, response thresholds and price alerts',()=>{
  for (const marker of ['primary key (listing_id,buyer_id)','primary key (listing_id, viewer_id, day)','actor=l.seller_id','active_account(actor)','banana_marketplace_rules_accepted()','interacted(l.id,actor,l.seller_id)','review_count>=3','reply_count>=5','distinct on (buyer_id)','watcher_id=actor','x.price < w.baseline','p_price<>l.price','state=\'pending\'','banana_private.moderators','on delete cascade']) assert.ok(sql.includes(marker),marker);
});
test('price alert parsing rejects malformed or private watch data',async()=>{
  const {readAlerts,readWatches}=await import('../mobile/src/growthMetrics.js');
  assert.deepEqual(readAlerts([{listing_id:id,title:'Test',previous_price:100,current_price:80},{listing_id:id,title:'Invalid',previous_price:80,current_price:100}]),[{listing_id:id,title:'Test',previous_price:100,current_price:80}]);
  assert.deepEqual(readWatches([{listing_id:id,title:'Private title',available:false},{listing_id:id,title:null,available:false}]),[{listing_id:id,title:null,available:false}]);
});
test('hosted rollback test runs exact candidate and contains no commit',()=>{
  const scenario=fs.readFileSync(new URL('../database-candidates/growth-rollback-test.sql',import.meta.url),'utf8');
  assert.ok(scenario.startsWith(sql.trimEnd().slice(0,-'commit;'.length)));
  assert.doesNotMatch(scenario,/^\s*commit\s*;/im);
  assert.match(scenario,/rollback;\s*select 'rollback-only scenario passed'/);
});
test('rating moderation route requires a live session, flag and private RPC',()=>{
  const source=fs.readFileSync(new URL('../mobile/src/app/rating-review.jsx',import.meta.url),'utf8');
  assert.match(source,/!metricsEnabled \|\| !session/);
  assert.match(source,/createRulesAcceptanceClient\(token\)/);
  assert.match(source,/p_action:'moderate_queue'/);
  assert.match(source,/p_action:'moderate_rating'/);
  assert.match(source,/Alert\.alert/);
  assert.match(source,/generation.current\+\+;pending.current=false;setRows\(\[\]\);setAllowed\(false\)/);
});

test('test project checks fail closed without embedding a live host in client source',()=>{
  const url='https://cfusfmmlvifkfjymhexo.supabase.co';
  for(const bad of [url+'/',url+'\n',url+'.evil.example',url+'?x=1',url.replace('https:','http:'),'https://banana-offline-production.invalid',undefined]){
    assert.equal(growthMetricsEnabled(bad,'true'),false);
  }
  for(const name of ['growthFeatures.js','growthMetrics.js']){
    const source=fs.readFileSync(new URL('../mobile/src/'+name,import.meta.url),'utf8');
    assert.doesNotMatch(source,/[a-z0-9]{20}\.supabase\.co/);
  }
});
