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
