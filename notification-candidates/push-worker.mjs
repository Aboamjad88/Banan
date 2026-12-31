// Deliberately outside deployable Supabase functions. No ambient credentials,
// schedules or requests. The caller must supply a trusted RPC adapter/transport.
import { notificationPayload } from '../mobile/src/pushNotificationPolicy.mjs';

const validTicket = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const unregistered = value => value?.details?.error === 'DeviceNotRegistered';

export async function dispatchPush({rpc, transport, enabled=false}) {
  if (enabled !== true) return { disabled:true, attempted:0 };
  const rows=await rpc('banana_push_claim');
  if(!Array.isArray(rows)||rows.length>50)throw Error('Invalid queue batch');
  const entries=rows.map(row=>({row,payload:notificationPayload(row),ticket:null,invalid:false}));
  const valid=entries.filter(e=>e.payload);
  let attempted=valid.length,queued=0;
  if(valid.length) {
    try {
      const response=await transport('send',valid.map(e=>e.payload));
      const tickets=response?.data;
      // A malformed/mismatched response is ambiguous: never retry automatically.
      if(Array.isArray(tickets)&&tickets.length===valid.length) {
        for(let i=0;i<valid.length;i++) {
          const value=tickets[i],entry=valid[i];
          if(value?.status==='ok'&&validTicket(value.id)){entry.ticket=value.id;queued++;}
          else if(value?.status==='error')entry.invalid=unregistered(value);
        }
      }
    } catch { /* Unknown result: avoid duplicate delivery. */ }
  }
  // Bounded concurrent RPC completion, no user-token or provider error logging.
  for(let i=0;i<entries.length;i+=5) {
    await Promise.all(entries.slice(i,i+5).map(e=>rpc('banana_push_finish',{
      p_id:e.row.event_id,p_ticket:e.ticket,p_invalid:e.invalid
    })));
  }
  return {disabled:false,attempted,queued};
}

export async function collectReceipts({rpc,transport,enabled=false}) {
  if(enabled!==true)return {disabled:true,processed:0};
  const rows=await rpc('banana_push_receipts');
  if(!Array.isArray(rows)||rows.length>100)throw Error('Invalid receipt batch');
  const valid=rows.filter(row=>validTicket(row.ticket));
  if(!valid.length)return {disabled:false,processed:0};
  const response=await transport('getReceipts',{ids:valid.map(row=>row.ticket)});
  let processed=0;
  for(const row of valid) {
    const receipt=Object.hasOwn(response?.data||{},row.ticket)?response.data[row.ticket]:null;
    if(!receipt||!['ok','error'].includes(receipt.status))continue;
    await rpc('banana_push_receipt',{p_id:row.event_id,p_accepted:receipt.status==='ok',
      p_invalid:receipt.status==='error'&&unregistered(receipt)});
    processed++;
  }
  return {disabled:false,processed};
}
