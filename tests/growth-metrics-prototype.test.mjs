import test from 'node:test';
import assert from 'node:assert/strict';
import {eligibleInteraction,uniqueSignedInViews,responseMedian,priceDropEvent} from './growth-metrics-prototype.mjs';
test('reviews require real two-way non-self eligible interaction',()=>{
 const base={buyer:'b',seller:'s',actor:'b',approved:true,blocked:false,buyerSent:true,sellerSent:true};
 assert.equal(eligibleInteraction(base),true);
 for(const changes of [{actor:'s'},{seller:'b'},{blocked:true},{buyerSent:false},{sellerSent:false},{approved:false}])assert.equal(eligibleInteraction({...base,...changes}),false);
});
test('view counter excludes owners, guests, private listings and duplicate daily views',()=>{
 const e={listing:'l',actor:'b',owner:'s',day:'2026-12-31',authenticated:true,approved:true,hidden:false};
 assert.equal(uniqueSignedInViews([e,e,{...e,actor:'s'},{...e,authenticated:false},{...e,hidden:true},{...e,approved:false}]),1);
 assert.equal(uniqueSignedInViews([e,{...e,day:'2027-01-01'}]),2);
});
test('return no response time until threshold; median skips unusable chats',()=>{
 const e={buyerFirst:0,sellerFirstReply:10}; const rows=[e,{...e,sellerFirstReply:20},{...e,blocked:true},{...e,deleted:true}];
 assert.equal(responseMedian(rows),null);
 assert.equal(responseMedian([...rows,{...e,sellerFirstReply:30},{...e,sellerFirstReply:40},{...e,sellerFirstReply:50}]),30);
});
test('price drop alert requires opt-in, visible available item, actual decrease and no replay',()=>{
 const e={watching:true,approved:true,available:true,oldPrice:100,newPrice:80,alreadyDelivered:false};
 assert.equal(priceDropEvent(e),true);
 for(const changes of [{watching:false},{approved:false},{available:false},{newPrice:100},{newPrice:101},{alreadyDelivered:true}])assert.equal(priceDropEvent({...e,...changes}),false);
});
