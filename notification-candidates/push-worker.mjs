// Deliberately outside deployable Supabase functions. No ambient credentials,
// schedules or requests. The caller must supply a trusted RPC adapter/transport.
import { notificationPayload } from '../mobile/src/pushNotificationPolicy.mjs';

const validTicket = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const unregistered = value => value?.details?.error === 'DeviceNotRegistered';

export async function dispatchPush({rpc, transport, enabled=false}) {
  if (enabled !== true) return { disabled:true, attempted:0 };
  const rows=await rpc('banana_push_claim');
  if(!Array.isArray(rows)||rows.length>50)throw Error('Invalid queue batch');
  let attempted=0,queued=0;
  for(const row of rows) {
    const payload=notificationPayload(row);
    let ticket=null,invalid=false;
    if(payload) {
      attempted++;
      try {
        const response=await transport('send',payload);
        const value=Array.isArray(response?.data)?response.data[0]:response?.data;
        if(value?.status==='ok' && validTicket(value.id)) {ticket=value.id;queued++;}
        else if(value?.status==='error')invalid=unregistered(value);
      } catch {
        // Unknown result: never automatically resubmit (may already have sent).
      }
    }
    await rpc('banana_push_finish',{p_id:row.event_id,p_ticket:ticket,p_invalid:invalid});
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
