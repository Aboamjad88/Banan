import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const html = await readFile(new URL('../admin.html', import.meta.url), 'utf8');
const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

function element() {
  return {
    children: [], hidden: true, textContent: '',
    append(item) { this.children.push(item); },
    replaceChildren() { this.children.length = 0; },
    setAttribute() {},
    querySelectorAll() { return []; },
  };
}

const flush = () => new Promise(setImmediate);

test('a failed queue can be retried, and moderator controls disappear on a permission error', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice'];
  const ui = new Map(selectors.map(id => [id, element()]));
  const responses = [
    { error: { code: '503' } },
    { data: [{ id: 'report', listing_title: 'Listing', reason: 'scam' }] },
    { error: { code: '42501' } },
  ];
  const client = {
    auth: {
      async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; },
      onAuthStateChange() {},
    },
    async rpc() { return responses.shift(); },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: element },
    window: { supabase: { createClient: () => client } },
    setTimeout,
  });
  await flush();
  assert.equal(ui.get('#reload').hidden, false);
  ui.get('#reload').onclick();
  await flush();
  assert.equal(ui.get('#reports').children.length, 1);
  assert.equal(ui.get('#queues').hidden, false);
  ui.get('#reload').onclick();
  await flush();
  assert.equal(ui.get('#reports').children.length, 0);
  assert.equal(ui.get('#queues').hidden, true);
  assert.equal(ui.get('#reload').hidden, true);
  assert.equal(ui.get('#status').textContent, 'Moderator access required.');
});

test('the moderator can review signed photos and cannot approve when one is unavailable', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice'];
  const ui = new Map(selectors.map(id => [id, element()]));
  const client = {
    auth: {
      async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; },
      onAuthStateChange() {},
    },
    async rpc(name) {
      return { data: name === 'banana_pending_listings' ? [{
        id: 'listing', title: 'Used phone', paths: ['visible.jpg', 'missing.jpg'], revision: 1,
      }] : [] };
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, 'photos');
        return {
          async createSignedUrls(paths, seconds) {
            assert.deepEqual([...paths], ['visible.jpg', 'missing.jpg']);
            assert.equal(seconds, 300);
            return { data: [
              { path: 'visible.jpg', signedUrl: 'https://example.test/signed' },
              { path: 'missing.jpg', error: 'Missing file' },
            ] };
          },
        };
      },
    },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: tag => ({ ...element(), tag }) },
    window: { supabase: { createClient: () => client } }, setTimeout,
  });
  await flush();
  ui.get('#queues').onclick({ target: { closest: () => ({ dataset: { queue: 'new' } }) } });
  await flush();
  const [card] = ui.get('#reports').children;
  assert.deepEqual(card.children.filter(node => node.tag === 'img').map(node => node.src), ['https://example.test/signed']);
  assert.equal(card.children.find(node => node.textContent === 'Approve').disabled, true);
});

test('approval requires every signed image to load successfully', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice'];
  const ui = new Map(selectors.map(id => [id, element()]));
  const client = {
    auth: {
      async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; },
      onAuthStateChange() {},
    },
    async rpc(name) {
      return { data: name === 'banana_pending_listings' ? [{
        id: 'listing', title: 'Phone', city: 'Bosaso', category: 'Electronics',
        price: 25, paths: ['one.jpg', 'two.jpg'], revision: 1,
      }] : [] };
    },
    storage: {
      from() {
        return { async createSignedUrls(paths) {
          return { data: paths.map(path => ({ path, signedUrl: 'https://example.test/' + path })) };
        } };
      },
    },
  };
  runInNewContext(script, {
    document: {
      querySelector: id => ui.get(id),
      createElement: tag => ({ ...element(), tag, dataset: {}, querySelector() { return null; } }),
    },
    window: { supabase: { createClient: () => client } },
    setTimeout,
  });
  await flush();
  ui.get('#queues').onclick({ target: { closest: () => ({ dataset: { queue: 'new' } }) } });
  await flush();
  const [card] = ui.get('#reports').children;
  const photos = card.children.filter(node => node.tag === 'img');
  const approve = card.children.find(node => node.textContent === 'Approve');
  assert.equal(photos.length, 2);
  assert.equal(approve.disabled, true, 'signed URLs alone must not enable approval');
  photos[0].onload();
  assert.equal(approve.disabled, true, 'one loaded image is not sufficient');
  photos[0].onload();
  assert.equal(approve.disabled, true, 'duplicate load events must not count as another image');
  photos[1].onload();
  assert.equal(approve.disabled, false, 'all loaded images allow approval');
  photos[1].onerror();
  assert.equal(approve.disabled, true, 'a failed image must block approval again');
});

test('signed-out visitors cannot see moderation controls or load queues', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice'];
  const ui = new Map(selectors.map(id => [id, element()]));
  let calls = 0;
  const client = {
    auth: {
      async getSession() { return { data: { session: null } }; },
      onAuthStateChange() {},
    },
    async rpc() { calls++; return { data: [] }; },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: element },
    window: { supabase: { createClient: () => client } },
    setTimeout,
  });
  await flush();
  assert.equal(ui.get('#signin').hidden, false);
  assert.equal(ui.get('#signout').hidden, true);
  assert.equal(ui.get('#queues').hidden, true);
  assert.equal(ui.get('#reload').hidden, true);
  assert.equal(ui.get('#reports').children.length, 0);
  assert.equal(calls, 0, 'signed-out users must not request moderation data');
  assert.equal(ui.get('#status').textContent, 'Sign in with a moderator account.');
});
