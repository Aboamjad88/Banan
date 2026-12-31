// Synthetic acceptance model, deliberately disconnected from clients and Supabase.
export function eligibleInteraction({buyer,seller,actor,approved,blocked,buyerSent,sellerSent}) {
  return Boolean(buyer && seller && actor === buyer && buyer !== seller && approved && !blocked && buyerSent && sellerSent);
}
export function uniqueSignedInViews(events) {
  return new Set(events.filter(e=>e.authenticated && e.approved && !e.hidden && e.actor && e.actor!==e.owner &&
    typeof e.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.day)).map(e=>JSON.stringify([e.listing,e.actor,e.day]))).size;
}
export function responseMedian(conversations, minimum=5) {
  const delays=conversations.filter(c=>!c.blocked && !c.deleted && Number.isFinite(c.buyerFirst) && Number.isFinite(c.sellerFirstReply) && c.sellerFirstReply>=c.buyerFirst)
    .map(c=>c.sellerFirstReply-c.buyerFirst).sort((a,b)=>a-b);
  if(delays.length<minimum)return null;
  const m=Math.floor(delays.length/2);
  return delays.length%2?delays[m]:(delays[m-1]+delays[m])/2;
}
export function priceDropEvent({watching,approved,available,oldPrice,newPrice,alreadyDelivered}) {
  return Boolean(watching && approved && available && !alreadyDelivered && Number.isFinite(oldPrice) && Number.isFinite(newPrice) && oldPrice>newPrice && newPrice>=0);
}
