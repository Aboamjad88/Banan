import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const functionSource = (name) => html.match(new RegExp('(?:async )?function ' + name + '\\([^\\n]*\\n[\\s\\S]*?\\n\\}'))[0];

test('late chat responses cannot populate a different account', async () => {
  const result = await new Function(`
    let USER = { id: 'previous' };
    const S = { chatsB: {} };
    let finish;
    const SB = { rpc: () => new Promise(r => { finish = r; }) };
    ${functionSource('loadChats')}
    const loading = loadChats();
    USER = { id: 'current' };
    finish({ data: [{ id: 'private' }] });
    return loading.then(() => S.chatsB);
  `)();
  assert.deepEqual(result, {});
});

test('queued send is discarded if the account changed before it runs', async () => {
  const result = await new Function(`
    let USER = { id: 'previous' }, pending;
    const S = { activeChat: { id: 'chat', listingId: 'listing' } };
    const SB = { from: () => { throw new Error('unexpected write'); } };
    const byId = () => ({ id: 'listing', sellerId: 'seller' });
    const queue = (callback) => { pending = callback; return Promise.resolve(); };
    ${functionSource('sendMsg')}
    sendMsg('private text');
    USER = { id: 'current' };
    return pending();
  `)();
  assert.equal(result, undefined);
});

test('a late chat message cannot render in another thread', async () => {
  const result = await new Function(`
    let USER = { id: 'same user' }, finish;
    const S = { activeChat: { id: 'old' }, msgs: [] };
    const query = {
      select() { return this; },
      eq() { return this; },
      order() { return this; },
      limit() { return new Promise(r => { finish = r; }); }
    };
    const SB = { from: () => query };
    ${functionSource('loadMsgs')}
    const loading = loadMsgs('old');
    S.activeChat = { id: 'new' };
    finish({ data: [{ id: 'private' }] });
    return loading.then(() => S.msgs);
  `)();
  assert.deepEqual(result, []);
});

test('the web inbox opens an archived conversation by chat ID', async () => {
  const result = await new Function(`
    const S = {};
    const window = { scrollTo() {} };
    const render = () => {};
    const stopMsgs = () => {};
    const watchMsgs = () => {};
    const loadMsgs = async id => { S.loaded = id; };
    ${functionSource('openChat')}
    const archived = { id: 'retained-thread', listingId: null, buyerId: 'buyer', sellerId: 'seller' };
    return openChat(null, archived.buyerId, 'msgs', archived).then(() => ({
      archived: S.activeChat.archived, id: S.activeChat.id, loaded: S.loaded
    }));
  `)();
  assert.deepEqual(result, { archived: true, id: 'retained-thread', loaded: 'retained-thread' });
});

test('an existing web conversation can send even if its listing is outside the loaded feed', async () => {
  const sent = await new Function(`
    const USER = { id: 'buyer' };
    const S = { activeChat: { id: 'existing-chat', listingId: 'older-listing' } };
    const byId = () => null;
    const acceptMarketplaceRules = async () => true;
    let work;
    const queue = callback => (work = callback());
    const SB = { from: () => ({
      insert(row) { return { select: () => ({ single: async () => ({ data: row }) }) }; }
    }) };
    let sent;
    const addMsg = row => { sent = row; };
    const loadChats = async () => {};
    ${functionSource('sendMsg')}
    sendMsg('Still interested');
    return work.then(() => sent);
  `)();
  assert.deepEqual(sent, { chat_id: 'existing-chat', sender_id: 'buyer', body: 'Still interested' });
});
