// Concrete private SQL + CSPRNG adapter, offline review only.
// Enforced fictional numbers and transport: cannot deliver real messages.
const encoder=new TextEncoder();
const token=/^[0-9a-f]{32}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const fictional=/^\+1[2-9][0-9]{2}55501[0-9]{2}$/;
const codePattern=/^[0-9]{6}$/;
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const randomToken=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
const isToken=s=>typeof s==='string'&&token.test(s);
const isId=s=>typeof s==='string'&&uuid.test(s);
const isClient=s=>typeof s==='string'&&s.length>0&&s.length<=128;
function randomCode(){
  // Rejection sampling avoids modulo bias.
  const u=new Uint32Array(1);
  do{crypto.getRandomValues(u);}while(u[0]>=4294000000);
  return String(u[0]%1000000).padStart(6,'0');
}
export async function createDurableOwnershipReview({db,pepper,transport,enabled=false}){
  if(typeof db?.query!=='function'||!(pepper instanceof Uint8Array)||pepper.length!==32||
     transport?.mode!=='fictional-no-delivery'||typeof transport?.send!=='function')throw new Error('Offline ownership dependencies unavailable');
  const key=await crypto.subtle.importKey('raw',pepper.slice(),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const digest=async p=>hex(await crypto.subtle.sign('HMAC',key,encoder.encode(JSON.stringify(p))));
  const clientDigest=c=>digest(['banana-phone-client-v1',c]);
  const codeDigest=(id,phone,purpose,client,code)=>digest(['banana-phone-code-v1',id,phone,purpose,client,code]);
  const run=async (name,args)=>{
    // name is selected by this module, never from caller input.
    const placeholders=args.map((_,i)=>'$'+(i+1)).join(',');
    return (await db.query('select banana_phone_ownership_review.'+name+'('+placeholders+') as result',args)).rows[0]?.result;
  };
  const validPurpose=p=>p==='signup'||p==='recovery';
  const validPhone=p=>typeof p==='string'&&fictional.test(p);
  return Object.freeze({
    async begin({phone,purpose,accountId,trustedClient}){
      const id=randomToken(); // opaque decoy even when suppressed
      if(!enabled||!validPhone(phone)||!validPurpose(purpose)||!isId(accountId)||!isClient(trustedClient))return id;
      try{
        const c=await clientDigest(trustedClient),code=randomCode();
        const d=await codeDigest(id,phone,purpose,c,code);
        if(await run('reserve_delivery',[id,accountId,phone.slice(1),purpose,c,d])!==true)return id;
        let delivered=false;
        try{delivered=(await transport.send({phone,code,challengeId:id}))===true;}catch{/* counted, never retry automatically */}
        await run('record_delivery',[id,delivered]);
      }catch{/* always return opaque handle; no error or code in logs */}
      return id;
    },
    async claim({challengeId,code,phone,purpose,trustedClient,accountId=null}){
      if(!enabled||!isToken(challengeId)||!validPhone(phone)||!validPurpose(purpose)||!isClient(trustedClient)||
         typeof code!=='string'||!codePattern.test(code)||(accountId!==null&&!isId(accountId))||
         (purpose==='recovery'&&!isId(accountId)))return null;
      try{
        const c=await clientDigest(trustedClient),d=await codeDigest(challengeId,phone,purpose,c,code);
        const out=await run('claim_code',[challengeId,phone.slice(1),purpose,c,d,accountId,randomToken()]);
        if(!out||out.challengeId!==challengeId||out.phone!==phone.slice(1)||out.purpose!==purpose||
           !isId(out.accountId)||!isToken(out.claimId)||(accountId&&out.accountId!==accountId))return null;
        return {...out,phone,trustedClient};
      }catch{return null;}
    },
    async transfer({claimId,accountId,phone,purpose}){
      if(!enabled||!isToken(claimId)||!isId(accountId)||!validPhone(phone)||!validPurpose(purpose))return false;
      try{return (await run('transfer_claim',[claimId,accountId,phone.slice(1),purpose]))===true;}catch{return false;}
    },
  });
}
