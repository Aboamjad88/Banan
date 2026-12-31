const copy = {
  en: { message: 'You have a new message.', approved: 'Your listing was approved.', price_drop: 'An item you watch has a lower price.', sold: 'A saved item has been sold.' },
  so: { message: 'Waxaad heshay fariin cusub.', approved: 'Xayeysiiskaaga waa la ansixiyey.', price_drop: 'Qiimaha alaab aad la socoto waa la dhimay.', sold: 'Alaab aad kaydsatay waa la iibiyey.' },
};
const routes = { message: '/inbox', approved: '/my-listings', price_drop: '/price-alerts', sold: '/saved' };
export function notificationRoute(kind) {
  return typeof kind === 'string' && Object.hasOwn(routes,kind) ? routes[kind] : null;
}
export function notificationPayload(row) {
  if (!row || !notificationRoute(row.kind) || !/^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]{10,200}\]$/.test(row.token || '')) return null;
  return { to: row.token, title: 'Banana Marketplace', body: copy[row.language === 'so' ? 'so' : 'en'][row.kind],
    sound: 'default', ttl: 900, data: { kind: row.kind } };
}
