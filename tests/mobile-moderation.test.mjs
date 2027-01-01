import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { mergeModerationItems, moderationAction, moderationPage, moderationPageSize, moderationResult, moderationFlagLabels, moderationScreeningText, photoFlagLabels, photoScreeningText, aiTestSummary, reviewPriority, compareReviewPriority } from '../mobile/src/moderationApi.js';

function clientWith(data, error = null) {
  const calls = [];
  return { calls, async rpc(name, args) { calls.push({ name, args }); return { data, error }; } };
}
const row = n => ({ item: { id: String(n) }, cursor_at: '2026-12-15T00:00:00Z', cursor_id: String(n) });

test('moderation pages use bounded keyset cursors and reviewed listings only', async () => {
  const rows = Array.from({ length: moderationPageSize }, (_, i) => row(i));
  const client = clientWith(rows);
  const first = await moderationPage(client, 'listings', true);
  assert.equal(first.items.length, moderationPageSize);
  assert.deepEqual(first.cursor, { at: rows.at(-1).cursor_at, id: rows.at(-1).cursor_id });
  assert.deepEqual(client.calls[0], { name: 'banana_admin_queue', args: {
    p_queue: 'listings', p_reviewed: true, p_after_at: null, p_after_id: null, p_limit: moderationPageSize,
  } });
  await assert.rejects(moderationPage(client, 'listings', true, first.cursor), /Invalid moderation response/);
  assert.equal(client.calls[1].args.p_after_id, '19');
  assert.equal((await moderationPage(clientWith([]), 'messages')).cursor, null);
});

test('moderation pages reject duplicate or mismatched item identities', async () => {
  for (const rows of [[row(1), row(1)], [{ ...row(1), item: { id: 'other' } }]]) {
    await assert.rejects(moderationPage(clientWith(rows), 'messages'), /Invalid moderation response/);
  }
  const account = { ...row(1), item: { user_id: '1' } };
  assert.equal((await moderationPage(clientWith([account]), 'accounts')).items.length, 1);
  await assert.rejects(moderationPage(clientWith([row(1)]), 'accounts'), /Invalid moderation response/);
});

test('invalid moderation requests and responses fail closed', async () => {
  const client = clientWith([]);
  for (const args of [['unknown'], ['messages', true], ['new', false, { at: 'bad', id: '1' }],
    ['new', false, { at: '2026-12-15', id: '../x' }]]) {
    await assert.rejects(moderationPage(client, ...args), /Invalid moderation page/);
  }
  assert.equal(client.calls.length, 0);
  for (const data of [null, [null], [{ ...row(1), cursor_id: '../x' }], Array.from({ length: 21 }, (_, i) => row(i))]) {
    await assert.rejects(moderationPage(clientWith(data), 'new'), /Invalid moderation response/);
  }
  const denied = { code: '42501' };
  await assert.rejects(moderationPage(clientWith(null, denied), 'messages'), error => error === denied);
});

test('moderation actions call only the matching protected RPC', async () => {
  const client = clientWith(true);
  const cases = [
    ['resolve', { id: 'report' }, 'banana_review_report', { p_report_id: 'report', p_decision: 'resolved' }],
    ['dismiss', { id: 'report' }, 'banana_review_report', { p_report_id: 'report', p_decision: 'dismissed' }],
    ['remove', { id: 'report' }, 'banana_remove_reported_listing', { p_report_id: 'report' }],
    ['approve', { id: 'listing', revision: 2 }, 'banana_review_listing', { p_id: 'listing', p_revision: 2, p_approve: true }],
    ['decline', { id: 'listing', revision: 2 }, 'banana_review_listing', { p_id: 'listing', p_revision: 2, p_approve: false }],
    ['close', { id: '123' }, 'banana_close_message_report', { p_id: '123' }],
    ['complete', { user_id: 'user' }, 'banana_complete_account_deletion', { p_user_id: 'user' }],
  ];
  for (const [action, item, name, args] of cases) {
    await moderationAction(client, action, item);
    assert.deepEqual(client.calls.at(-1), { name, args });
  }
});

test('invalid actions cannot issue RPCs and denials propagate', async () => {
  const client = clientWith(true);
  for (const [action, item] of [['approve', { id: 'x', revision: -1 }], ['close', { id: '../x' }],
    ['complete', {}], ['unknown', { id: 'x' }]]) {
    await assert.rejects(moderationAction(client, action, item), /Invalid moderation action/);
  }
  assert.equal(client.calls.length, 0);
  const denied = { code: '42501' };
  await assert.rejects(moderationAction(clientWith(null, denied), 'close', { id: '123' }), error => error === denied);
  assert.match(moderationResult('close', false), /already closed/);
  assert.match(moderationResult('approve', false), /changed or was already reviewed/);
  assert.match(moderationResult('complete', false), /already completed/);
});

test('native dashboard invalidates sensitive state on blur, background and permission loss', async () => {
  const source = await readFile(new URL('../mobile/src/app/moderation.jsx', import.meta.url), 'utf8');
  assert.match(source, /generation\.current\+\+/);
  assert.match(source, /version !== generation\.current\) return/);
  assert.match(source, /AppState\.addEventListener\('change'/);
  assert.match(source, /code === '42501'\) failed\(error\)/);
  assert.match(source, /loaded\.length === item\.photos\.length && !failed/);
});

test('approval is rechecked after confirmation and photo failures invalidate it', async () => {
  const source = await readFile(new URL('../mobile/src/app/moderation.jsx', import.meta.url), 'utf8');
  assert.match(source, /if \(!isAllowed\(\)\)/);
  assert.match(source, /action !== 'approve' \|\| approvalAllowed\.current/);
  assert.match(source, /onError=\{\(\) => \{ approvalAllowed\.current = false; setFailed\(true\); \}\}/);
  assert.match(source, /return \(\) => \{ approvalAllowed\.current = false; \};/);
});


test('overlapping moderation pages update entries without duplicates or older revisions', () => {
  const first = [{ id: 'a', revision: 3 }, { id: 'b', revision: 1 }];
  assert.deepEqual(mergeModerationItems('new', first, [
    { id: 'a', revision: 2 }, { id: 'b', revision: 2 }, { id: 'c', revision: 1 },
  ]), [{ id: 'a', revision: 3 }, { id: 'b', revision: 2 }, { id: 'c', revision: 1 }]);
  assert.deepEqual(mergeModerationItems('accounts', [{ user_id: 'u' }], [{ user_id: 'u' }]), [{ user_id: 'u' }]);
  assert.equal(first[1].revision, 1);
});

test('automated moderation labels are allowlisted and do not falsely signal safety', () => {
  assert.deepEqual(moderationFlagLabels(['external_link','external_link','possible_duplicate']), ['External link','Possible duplicate listing']);
  for (const value of [null, undefined, 'external_link', ['constructor'], ['__proto__'], ['<script>'], [null], Array(9).fill('external_link')]) {
    assert.equal(moderationFlagLabels(value), null);
    assert.match(moderationScreeningText(value), /unavailable.*Manual review/);
  }
  assert.match(moderationScreeningText([]), /No automated text or spam flags.*Review photos/);
  assert.match(moderationScreeningText(['possible_duplicate']), /Review first: Possible duplicate listing.*not confirmed violations/);
});

test('new listings are prioritized only within the page, without changing the server cursor', async () => {
  const rows = Array.from({length: moderationPageSize}, (_,i) => row(i));
  rows[19].item.moderation_flags = ['external_link','possible_duplicate'];
  rows[18].item.moderation_flags = ['external_link'];
  const client = clientWith(rows);
  const p = await moderationPage(client,'new');
  assert.deepEqual(p.items.slice(0,3).map(r=>r.id),['19','18','0']);
  assert.equal(p.cursor.id,'19');
  const reports = await moderationPage(client,'listings');
  assert.equal(reports.items[0].id,'0');
});

test('native new-listing moderation shows screening labels without relaxing photo gates', async () => {
  const source = await readFile(new URL('../mobile/src/app/moderation.jsx', import.meta.url), 'utf8');
  assert.match(source, /moderationScreeningText\(item\.moderation_flags\)/);
  assert.match(source, /button\('approve', 'Approve', !canApprove\)/);
});

test('photo file flags use known labels and never claim image content is safe', () => {
  assert.deepEqual(photoFlagLabels(['photo_unavailable','possible_repeated_photo']),['Photo file unavailable','Possible repeated photo']);
  assert.match(photoScreeningText([]),/No photo file flags.*AI image-content screening is not enabled/);
  for (const value of [undefined, null, 'photo_unavailable', ['constructor'], ['<script>'], Array(6).fill('photo_unavailable')]) {
    assert.equal(photoFlagLabels(value),null);
    assert.match(photoScreeningText(value),/unavailable.*review the actual photos/);
  }
});
test('photo alerts prioritize the current page without changing the last server cursor or approving listings', async () => {
  const rows=Array.from({length:moderationPageSize},(_,i)=>row(i));
  rows[19].item.photo_integrity_flags=['photo_unavailable'];
  rows[18].item.photo_integrity_flags=['possible_repeated_photo','photo_file_needs_review'];
  const client=clientWith(rows); const result=await moderationPage(client,'new');
  assert.deepEqual(result.items.slice(0,3).map(x=>x.id),['18','19','0']);
  assert.equal(result.cursor.id,'19');assert.equal(client.calls.length,1);
  const source=await readFile(new URL('../mobile/src/app/moderation.jsx',import.meta.url),'utf8');
  assert.match(source,/photoScreeningText\(item\.photo_integrity_flags\)/);
  assert.match(source,/button\('approve', 'Approve', !canApprove\)/);
});

test('Somali fallback flag and missing AI screen never imply clearance',()=>{assert.deepEqual(moderationFlagLabels(['possible_harmful_language']),['Possible harmful language (review)']);assert.match(moderationScreeningText(['possible_harmful_language']),/Possible harmful language.*not confirmed violations.*Manual review required/);assert.match(moderationScreeningText([]),/AI text screening is off.*Manual review required/);});

test('historical fictional benchmark restricted to exact staging backend and authorized UI',async()=>{assert.match(aiTestSummary('https://cfusfmmlvifkfjymhexo.supabase.co'),/Fictional AI connection test completed.*AI screening of actual listings is off.*Manual review required/);for(const url of [null,undefined,'https://production.supabase.co','https://cfusfmmlvifkfjymhexo.supabase.co.evil.invalid'])assert.equal(aiTestSummary(url),null);const src=await readFile(new URL('../mobile/src/app/moderation.jsx',import.meta.url),'utf8');assert.match(src,/allowed \? aiTestSummary\(backendUrl\) : null/);});

test('priority review distinguishes serious risk, other flags, missing checks and manual review',()=>{
 const complete=(flags=[],photos=[])=>({moderation_flags:flags,photo_integrity_flags:photos});
 const safe=complete(), unavailable={photo_integrity_flags:[]};
 const other=complete(['external_link','possible_duplicate','high_posting_frequency']);
 const serious=complete(['possible_harmful_language']);
 const photoAlert=complete([],['photo_unavailable']);
 const order=[safe,unavailable,other,serious,photoAlert].sort(compareReviewPriority);
 assert.deepEqual(order,[serious,other,photoAlert,unavailable,safe]);
 assert.match(reviewPriority(serious).label,/Priority review.*possible serious risk/);
 assert.match(reviewPriority({...serious,photo_integrity_flags:null}).label,/Some checks unavailable/);
 assert.match(reviewPriority(unavailable).label,/Screening incomplete/);
 assert.match(reviewPriority(safe).label,/Manual review/);
 assert.equal(reviewPriority({moderation_flags:['constructor'],photo_integrity_flags:[]}).rank,1);
});
test('serious risk outranks many minor flags and preserves server cursor, without review writes',async()=>{
 const rows=Array.from({length:moderationPageSize},(_,i)=>({...row(i),item:{id:String(i),moderation_flags:[],photo_integrity_flags:[]}}));
 rows[1].item.moderation_flags=['external_link','possible_duplicate','high_posting_frequency'];
 rows[19].item.moderation_flags=['possible_harmful_language'];
 const client=clientWith(rows); const result=await moderationPage(client,'new');
 assert.deepEqual(result.items.slice(0,2).map(x=>x.id),['19','1']);
 assert.equal(result.cursor.id,'19');
 assert.equal(client.calls.length,1);assert.equal(client.calls[0].name,'banana_admin_queue');
});
test('native priority is displayed, but human confirmation and photo loading remain necessary',async()=>{
 const source=await readFile(new URL('../mobile/src/app/moderation.jsx',import.meta.url),'utf8');
 assert.match(source,/reviewPriority\(item\)/);
 assert.match(source,/personally reviewed the details and all photos/);
 assert.match(source,/button\('approve', 'Approve', !canApprove\)/);
 assert.match(source,/Every listing needs manual review/);
});
