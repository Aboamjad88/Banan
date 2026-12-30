// Offline adapter exercises the actual installed Supabase SDK method shapes
// with a no-network fake. No real service key or hosted adapter. An access
// fence that verifies all data APIs/session revocation remains mandatory.
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const tokenPattern=/^[0-9a-f]{32}$/;
const digestPattern=/^[0-9a-f]{64}$/;
const fict=/^\+1[2-9][0-9]{2}55501[0-9]{2}$/;
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const match=(regex,x)=>typeof x==='string'&&regex.test(x);
const valid=(o)=>match(idPattern,o.accountId)&&match(fict,o.phone)&&match(tokenPattern,o.claimId);
const goodUser=(result,id,phone)=>{
  const u=result?.data?.user;
  return !result?.error&&u?.id===id&&(u.phone===phone||u.phone===phone.slice(1))&&
    typeof u.phone_confirmed_at==='string'&&Number.isFinite(Date.parse(u.phone_confirmed_at))&&!result?.data?.session;
};
export function createIdentityJournalReview({db,admin,accessFence,enabled=false}){
  if(typeof db?.query!=='function'||admin?.mode!=='fictional-no-network'||
    !['createUser','updateUserById','getUserById'].every(k=>typeof admin[k]==='function')||
    !['verifyProvisionFence','lockAndRevoke','verifyRecoveryFence'].every(k=>typeof accessFence?.[k]==='function'))throw Error('Offline identity review dependencies unavailable');
  const run=async(name,args)=>(await db.query('select banana_phone_ownership_review.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') result',args)).rows[0]?.result;
  const quarantine=async(id,op)=>{try{await run('quarantine',[id,op]);}catch{/* pending row remains blocked by token/data fences */}};
  return Object.freeze({
    async lookupRecovery({locator}){
      if(!enabled||!match(tokenPattern,locator))return null;
      try{return await run('lookup_recovery',[locator]);}catch{return null;}
    },
    async provision(o){
      if(!enabled||!valid(o)||!match(tokenPattern,o.recoveryLocator)||!match(digestPattern,o.recoveryDigest)||
         typeof o.password!=='string'||!o.consent)return null;
      const op=token();let pending=false;
      try{
        pending=await run('begin_provision',[o.accountId,o.phone.slice(1),o.claimId,o.recoveryLocator,o.recoveryDigest,op])===true;
        if(!pending)return null;
        // No mutating Auth call if the independent access barrier is absent.
        if(await accessFence.verifyProvisionFence({accountId:o.accountId,operationId:op})!==true)throw Error('access fence unavailable');
        const result=await admin.createUser({id:o.accountId,phone:o.phone,password:o.password,phone_confirm:true,user_metadata:o.consent});
        if(!goodUser(result,o.accountId,o.phone)||!goodUser(await admin.getUserById(o.accountId),o.accountId,o.phone))throw Error('provider mismatch');
        if(await run('finalize_identity',[o.accountId,op])!==true)throw Error('not finalized');
        return o.accountId;
      }catch{if(pending)await quarantine(o.accountId,op);return null;}
    },
    async recover(o){
      if(!enabled||!valid(o)||!match(tokenPattern,o.expectedLocator)||!match(digestPattern,o.expectedDigest)||
        !match(tokenPattern,o.nextLocator)||!match(digestPattern,o.nextDigest)||typeof o.newPassword!=='string')return false;
      const op=token();let pending=false;
      try{
        pending=await run('begin_recovery',[o.accountId,o.phone.slice(1),o.claimId,o.expectedLocator,o.expectedDigest,o.nextLocator,o.nextDigest,op])===true;
        if(!pending)return false;
        // Must block prior JWTs on all protected resources, invalidate old
        // refresh/session records and stop new sessions until finalization.
        if(await accessFence.lockAndRevoke({accountId:o.accountId,operationId:op})!==true)throw Error('session fence unavailable');
        const result=await admin.updateUserById(o.accountId,{phone:o.phone,phone_confirm:true,password:o.newPassword});
        if(!goodUser(result,o.accountId,o.phone)||!goodUser(await admin.getUserById(o.accountId),o.accountId,o.phone))throw Error('provider mismatch');
        if(await accessFence.verifyRecoveryFence({accountId:o.accountId,operationId:op})!==true)throw Error('session fence not proven');
        if(await run('finalize_identity',[o.accountId,op])!==true)throw Error('not finalized');
        return true;
      }catch{if(pending)await quarantine(o.accountId,op);return false;}
    },
  });
}
