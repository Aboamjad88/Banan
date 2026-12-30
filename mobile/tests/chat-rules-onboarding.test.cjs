const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/app/listings/[id].jsx'), 'utf8');
const body = source.slice(source.indexOf('async function openChat()'), source.indexOf('async function submitReport()'));
function fixture({ response = { data: 'chat-id' }, rules = false, account = 'buyer', checkFails = false } = {}) {
  const events = [];
  const backend = { rpc: async () => response, auth: { getSession: async () => ({ data: { session: { user: { id: account }, access_token: 'test' } } }) } };
  const focus = { current: 1 };
  const requestInFlight = { current: false };
  const openChat = new Function('backend','focus','requestInFlight','busy','canReport','userId','id','setBusy','setNotice','router','readRulesAcceptance','createRulesAcceptanceClient','Error', body + '; return openChat;')(
    backend, focus, requestInFlight, false, true, 'buyer', 'listing',
    v => events.push(['busy',v]), v => events.push(['notice',v]), { push: v => events.push(['push',v]) },
    async () => { if (checkFails) throw Error('offline'); return { rules }; }, v => v, Error);
  return { openChat, events, requestInFlight };
}
test('opens existing conversation', async () => {
  const f = fixture(); await f.openChat();
  assert.deepEqual(f.events.find(e => e[0] === 'push')[1], { pathname: '/chat/[id]', params: { id: 'chat-id' } });
});
test('routes missing acceptance to rules', async () => {
  const f = fixture({ response: { error: { code: '42501' } } }); await f.openChat();
  assert.deepEqual(f.events.find(e => e[0] === 'push'), ['push','/rules']);
  assert.equal(f.requestInFlight.current, false);
});
test('keeps other permission failures blocked', async () => {
  for (const options of [{ rules: true }, { account: 'other' }, { checkFails: true }]) {
    const f = fixture({ response: { error: { code: '42501' } }, ...options }); await f.openChat();
    assert.equal(f.events.some(e => e[0] === 'push'), false);
    assert.equal(f.requestInFlight.current, false);
  }
});
test('does not bypass other errors', async () => {
  const f = fixture({ response: { error: { code: '500' } } }); await f.openChat();
  assert.equal(f.events.some(e => e[0] === 'push'), false);
});
