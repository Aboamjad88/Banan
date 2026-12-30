import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mayShowModeratorLink } from '../mobile/src/moderatorAccess.js';

test('moderator menu uses server authority with a bounded non-content projection and fails closed', async () => {
  function fixture(data, error = null) {
    return { rpc(name, args) {
      assert.equal(name, 'banana_admin_queue');
      assert.equal(args.p_limit, 1);
      return { select(columns) { assert.equal(columns, 'cursor_id'); return Promise.resolve({ data, error }); } };
    } };
  }
  assert.equal(await mayShowModeratorLink(fixture([], null)), true);
  assert.equal(await mayShowModeratorLink(fixture([{ cursor_id: '123' }])), true);
  assert.equal(await mayShowModeratorLink(fixture(null, { code: '42501' })), false);
  assert.equal(await mayShowModeratorLink(fixture(null)), false);
  assert.equal(await mayShowModeratorLink(fixture([{}])), false);
  assert.equal(await mayShowModeratorLink(fixture([{ cursor_id: '1' }, { cursor_id: '2' }])), false);
  assert.equal(await mayShowModeratorLink({ rpc() { throw Error('offline'); } }), false);
});

test('native browse layout keeps approved-only listing filters and signed photo path', () => {
  const source = readFileSync(new URL('../mobile/src/app/index.jsx', import.meta.url), 'utf8');
  for (const route of ['/sell', '/inbox', '/account', '/saved']) assert.ok(source.includes('href="' + route + '"'));
  assert.match(source, /numColumns=\{columns\}/);
  assert.match(source, /signListingPhotos\(client, photos\.data\.map/);
  assert.ok(source.includes(".eq('banana_published', true).eq('banana_review_state', 'approved').eq('hidden', false)"));
  assert.match(source, /coverPhotoLabel\(photoStatus/);
});

test('account screen wraps the consent text and mounts the moderator link per verified session', () => {
  const source = readFileSync(new URL('../mobile/src/app/account.jsx', import.meta.url), 'utf8');
  assert.match(source, /<ModeratorLink key=\{session\.user\.id\}/);
  assert.match(source, /return allowed \? <Link href="\/moderation"/);
  assert.match(source, /<Text style=\{styles\.consentText\}>\{t\("I confirm I am at least 18 and legally able to accept these terms where I live\. If local law requires a higher age, I meet it\. I agree to the Terms of Service and acknowledge the Privacy Policy\."\)\}<\/Text>/);
  assert.match(source, /consentText: \{ flex: 1, flexShrink: 1/);
});

test('Banana browse keeps the approved slogan and yellow brand header', () => {
  const source = readFileSync(new URL('../mobile/src/app/index.jsx', import.meta.url), 'utf8');
  assert.match(source, /<Text style=\{styles.tagline\}>\{t\("Save Money\. Make Money\."\)\}<\/Text>/);
  assert.match(source, /header: \{ backgroundColor: '#ffd21f'/);
});

test('browse resets signed thumbnails and results when the authenticated account changes', () => {
  const source = readFileSync(new URL('../mobile/src/app/index.jsx', import.meta.url), 'utf8');
  assert.match(source, /<MarketplaceFeed key=\{userId \|\| 'visitor'\} userId=\{userId\}/);
  const effect = source.slice(source.indexOf('useFocusEffect(useCallback'), source.indexOf('const load = async'));
  assert.match(effect, /setStatus\(request \? 'refreshing' : 'loading'\)/);
  assert.match(effect, /setItems\(\[\]\)/);
  assert.match(effect, /setHasOlder\(false\)/);
  assert.match(source, /current = false;\s*clearTimeout\(timer\)/);
});
