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
const config = { url: 'https://cfusfmmlvifkfjymhexo.supabase.co', anonKey: 'sb_publishable_test' };
const page = items => items.map((item, index) => ({ item, cursor_at: '2026-12-01T00:00:00Z', cursor_id: String(index) }));

test('a failed queue can be retried, and moderator controls disappear on a permission error', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus'];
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
    async rpc(name) { assert.equal(name, 'banana_admin_queue'); const result = responses.shift(); return result.data ? { data: page(result.data) } : result; },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: element },
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } },
    setTimeout,
  });
  await flush();
  assert.equal(ui.get('#reload').hidden, false);
  assert.equal(ui.get('#aiTestStatus').hidden, true);
  ui.get('#reload').onclick();
  await flush();
  assert.equal(ui.get('#reports').children.length, 1);
  assert.equal(ui.get('#queues').hidden, false);
  assert.equal(ui.get('#aiTestStatus').hidden, false);
  ui.get('#reload').onclick();
  await flush();
  assert.equal(ui.get('#reports').children.length, 0);
  assert.equal(ui.get('#queues').hidden, true);
  assert.equal(ui.get('#reload').hidden, true);
  assert.equal(ui.get('#status').textContent, 'Moderator access required.');
  assert.equal(ui.get('#aiTestStatus').hidden, true);
});

test('the moderator can review signed photos and cannot approve when one is unavailable', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus'];
  const ui = new Map(selectors.map(id => [id, element()]));
  const client = {
    auth: {
      async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; },
      onAuthStateChange() {},
    },
    async rpc(name, args) {
      assert.equal(name, 'banana_admin_queue');
      return { data: page(args.p_queue === 'new' ? [{
        id: 'listing', title: 'Used phone', paths: ['visible.jpg', 'missing.jpg'], revision: 1,
      }] : []) };
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, 'photos');
        return {
          async createSignedUrls(paths, seconds) {
            assert.deepEqual([...paths], ['visible.jpg', 'missing.jpg']);
            assert.equal(seconds, 300);
            return { data: [
              { path: 'visible.jpg', signedUrl: config.url + '/storage/v1/object/sign/photos/visible.jpg?token=abc' },
              { path: 'missing.jpg', error: 'Missing file' },
            ] };
          },
        };
      },
    },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: tag => ({ ...element(), tag }) },
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } }, setTimeout,
  });
  await flush();
  ui.get('#queues').onclick({ target: { closest: () => ({ dataset: { queue: 'new' } }) } });
  await flush();
  const [card] = ui.get('#reports').children;
  assert.deepEqual(card.children.filter(node => node.tag === 'img').map(node => node.src), [config.url + '/storage/v1/object/sign/photos/visible.jpg?token=abc']);
  assert.equal(card.children.find(node => node.textContent === 'Approve').disabled, true);
});

test('approval requires every signed image to load successfully', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus'];
  const ui = new Map(selectors.map(id => [id, element()]));
  const client = {
    auth: {
      async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; },
      onAuthStateChange() {},
    },
    async rpc(name, args) {
      assert.equal(name, 'banana_admin_queue');
      return { data: page(args.p_queue === 'new' ? [{
        id: 'listing', title: 'Phone', city: 'Bosaso', category: 'Electronics',
        price: 25, paths: ['one.jpg', 'two.jpg'], revision: 1,
      }] : []) };
    },
    storage: {
      from() {
        return { async createSignedUrls(paths) {
          return { data: paths.map(path => ({ path, signedUrl: config.url + '/storage/v1/object/sign/photos/' + path + '?token=abc' })) };
        } };
      },
    },
  };
  runInNewContext(script, {
    document: {
      querySelector: id => ui.get(id),
      createElement: tag => ({ ...element(), tag, dataset: {}, querySelector() { return null; } }),
    },
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } },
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
  assert.equal(approve.disabled, true, 'duplicate events cannot stand in for another photo');
  photos[1].onload();
  assert.equal(approve.disabled, false, 'all loaded images allow approval');
  photos[1].onerror();
  assert.equal(approve.disabled, true, 'a failed image must block approval again');
});

test('signed-out visitors cannot see moderation controls or load queues', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus'];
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
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } },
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

test('loading another page keeps existing cards and uses the returned cursor', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus'];
  const ui = new Map(selectors.map(id => [id, element()]));
  const calls = [];
  const client = {
    auth: {
      async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; },
      onAuthStateChange() {},
    },
    async rpc(name, args) {
      assert.equal(name, 'banana_admin_queue');
      calls.push(args);
      const items = calls.length === 1
        ? Array.from({ length: 50 }, (_, i) => ({ id: String(i), listing_title: 'Listing ' + i }))
        : [{ id: '50', listing_title: 'Older listing' }];
      return { data: page(items) };
    },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: element },
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } }, setTimeout,
  });
  await flush();
  assert.equal(ui.get('#reports').children.length, 50);
  assert.equal(ui.get('#more').hidden, false);
  ui.get('#more').onclick();
  await flush();
  assert.equal(calls[1].p_after_id, '49');
  assert.equal(calls[1].p_after_at, '2026-12-01T00:00:00Z');
  assert.equal(ui.get('#reports').children.length, 51);
  assert.equal(ui.get('#more').hidden, true);
});

test('admin preview refuses production or missing configuration before creating a client', async () => {
  for (const supplied of [undefined, { url: 'https://production.supabase.co', anonKey: 'sb_publishable_test' }]) {
    const status = element();
    let created = false;
    runInNewContext(script, {
      document: { querySelector: id => id === '#status' ? status : element() },
      window: { BANANA_ADMIN_CONFIG: supplied, supabase: { createClient: () => { created = true; } } },
    });
    await flush();
    assert.equal(created, false);
    assert.match(status.textContent, /Banana-Test/);
  }
});

test('moderator sessions are not persisted or imported from URL fragments', async () => {
  let options;
  const ui = new Map(['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus']
    .map(id => [id, element()]));
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: element },
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: (_url, _key, opts) => {
      options = opts;
      return { auth: {
        async getSession() { return { data: { session: null } }; },
        onAuthStateChange() {},
      } };
    } } }, setTimeout,
  });
  await flush();
  assert.equal(options.auth.persistSession, false);
  assert.equal(options.auth.detectSessionInUrl, false);
  assert.equal(options.auth.autoRefreshToken, true);
});

test('sign-out immediately hides moderator data and blocks stale responses until retry succeeds', async () => {
  const ui = new Map(['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus']
    .map(id => [id, element()]));
  let session = { user: { id: 'moderator' } };
  let resolveQueue, resolveSignout, authChange;
  let queueCalls = 0;
  let signoutCalls = 0;
  const client = {
    auth: {
      async getSession() { return { data: { session } }; },
      onAuthStateChange(callback) { authChange = callback; },
      async signOut() {
        if (++signoutCalls === 1) return new Promise(resolve => { resolveSignout = resolve; });
        session = null;
        return {};
      },
    },
    async rpc() {
      if (++queueCalls === 1) return { data: page([{ id: 'one', listing_title: 'Private report' }]) };
      return new Promise(resolve => { resolveQueue = resolve; });
    },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: element },
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } }, setTimeout,
  });
  await flush();
  assert.equal(ui.get('#reports').children.length, 1);
  ui.get('#reload').onclick();
  await flush();
  const pendingSignout = ui.get('#signout').onclick();
  assert.equal(ui.get('#reports').children.length, 0);
  assert.equal(ui.get('#queues').hidden, true);
  resolveQueue({ data: page([{ id: 'two', listing_title: 'Stale report' }]) });
  resolveSignout({ error: { code: 'network_error' } });
  await pendingSignout;
  authChange('SIGNED_IN', { user: { id: 'another' } });
  ui.get('#reload').onclick();
  await flush();
  assert.equal(queueCalls, 2);
  assert.equal(ui.get('#reports').children.length, 0);
  assert.match(ui.get('#status').textContent, /Could not sign out/);
  await ui.get('#signout').onclick();
  await flush();
  assert.equal(ui.get('#signout').hidden, true);
  assert.equal(ui.get('#reports').children.length, 0);
});

test('a revoked moderator loses visible reports when an action is denied', async () => {
  const ui = new Map(['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus']
    .map(id => [id, element()]));
  const client = {
    auth: { async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; }, onAuthStateChange() {} },
    async rpc(name, args) {
      if (name === 'banana_admin_queue') return { data: page(args.p_queue === 'messages' ? [{ id: '1', body: 'Private message' }] : []) };
      return { error: { code: '42501' } };
    },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: element },
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } }, setTimeout,
  });
  await flush();
  ui.get('#queues').onclick({ target: { closest: () => ({ dataset: { queue: 'messages' } }) } });
  await flush();
  const card = ui.get('#reports').children[0];
  const close = card.children.find(node => node.textContent === 'Close report');
  await close.onclick();
  assert.equal(ui.get('#reports').children.length, 0);
  assert.equal(ui.get('#queues').hidden, true);
  assert.match(ui.get('#status').textContent, /Moderator access required/);
});

test('already closed message reports are not presented as newly closed', async () => {
  const ui = new Map(['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus']
    .map(id => [id, element()]));
  const client = {
    auth: { async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; }, onAuthStateChange() {} },
    async rpc(name, args) {
      if (name === 'banana_admin_queue') return { data: page(args.p_queue === 'messages' ? [{ id: '1', body: 'Private message' }] : []) };
      return { data: false };
    },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: element },
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } }, setTimeout,
  });
  await flush();
  ui.get('#queues').onclick({ target: { closest: () => ({ dataset: { queue: 'messages' } }) } });
  await flush();
  await ui.get('#reports').children[0].children.find(node => node.textContent === 'Close report').onclick();
  assert.match(ui.get('#actionNotice').textContent, /already closed or is unavailable/);
});

test('hiding the admin tab clears reports and discards an in-flight queue', async () => {
  const ui = new Map(['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus']
    .map(id => [id, element()]));
  let visibilityChanged;
  let release;
  let calls = 0;
  const document = {
    hidden: false,
    querySelector: id => ui.get(id),
    createElement: element,
    addEventListener(event, handler) { if (event === 'visibilitychange') visibilityChanged = handler; },
  };
  const client = {
    auth: {
      async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; },
      onAuthStateChange() {},
    },
    async rpc() {
      calls++;
      if (calls === 2) return new Promise(resolve => { release = resolve; });
      return { data: page([{ id: '1', listing_title: 'Private report' }]) };
    },
  };
  runInNewContext(script, {
    document, URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } }, setTimeout,
  });
  await flush();
  assert.equal(ui.get('#reports').children.length, 1);
  ui.get('#reload').onclick();
  await flush();
  document.hidden = true;
  visibilityChanged();
  release({ data: page([{ id: '2', listing_title: 'Stale private report' }]) });
  await flush();
  assert.equal(ui.get('#reports').children.length, 0);
  assert.equal(ui.get('#queues').hidden, true);
  document.hidden = false;
  visibilityChanged();
  await flush();
  assert.equal(calls, 3);
  assert.equal(ui.get('#reports').children.length, 1);
});

test('an obsolete pagination response cannot unlock a newer request', async () => {
  const ui = new Map(['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus']
    .map(id => [id, element()]));
  let calls = 0;
  let oldPage, newPage;
  const firstPage = page(Array.from({ length: 50 }, (_, index) => ({ id: String(index), listing_title: 'Report' })));
  const client = {
    auth: {
      async getSession() { return { data: { session: { user: { id: 'moderator' } } } }; },
      onAuthStateChange() {},
    },
    async rpc() {
      calls++;
      if (calls === 2) return new Promise(resolve => { oldPage = resolve; });
      if (calls === 4) return new Promise(resolve => { newPage = resolve; });
      return { data: firstPage };
    },
  };
  runInNewContext(script, {
    document: { querySelector: id => ui.get(id), createElement: element },
    URL, window: { BANANA_ADMIN_CONFIG: config, supabase: { createClient: () => client } }, setTimeout,
  });
  await flush();
  ui.get('#more').onclick();
  await flush();
  ui.get('#reload').onclick();
  await flush();
  ui.get('#more').onclick();
  await flush();
  assert.equal(calls, 4);
  assert.equal(ui.get('#more').disabled, true);
  oldPage({ data: [] });
  await flush();
  assert.equal(ui.get('#more').disabled, true);
  assert.equal(ui.get('#reports').children.length, 50);
  newPage({ data: [{ item: { id: 'next', listing_title: 'Next report' }, cursor_at: '2026-12-02T00:00:00Z', cursor_id: 'next' }] });
  await flush();
  assert.equal(ui.get('#more').disabled, false);
  assert.equal(ui.get('#reports').children.length, 51);
});

test('web moderator shows safe reason labels and prioritizes only the current page', async () => {
  const selectors = ['#signin', '#signout', '#status', '#queues', '#history', '#reports', '#reload', '#actionNotice', '#more', '#aiTestStatus'];
  const ui = new Map(selectors.map(id => [id, element()]));
  const data = Array.from({ length: 50 }, (_,i) => ({id:String(i),title:'Listing '+i,paths:[],revision:1}));
  data[0].moderation_flags = [];
  data[48].moderation_flags = ['<script>'];
  data[49].moderation_flags = ['possible_duplicate','external_link','possible_harmful_language'];
  const calls = [];
  const client = {
    auth: {async getSession(){return {data:{session:{user:{id:'moderator'}}}};},onAuthStateChange(){}},
    async rpc(name,args){assert.equal(name,'banana_admin_queue');calls.push(args);return {data:page(args.p_queue==='new' && !args.p_after_id ? data : [])};}
  };
  runInNewContext(script, {
    document: {querySelector:id=>ui.get(id),createElement:tag=>({...element(),tag})},
    URL,window:{BANANA_ADMIN_CONFIG:config,supabase:{createClient:()=>client}},setTimeout
  });
  await flush();
  ui.get('#queues').onclick({target:{closest:()=>({dataset:{queue:'new'}})}});
  await flush();
  const cards=ui.get('#reports').children;
  assert.equal(cards[0].children[0].textContent,'Listing 49');
  const text=card=>card.children.find(el=>el.className==='screening').textContent;
  assert.match(text(cards[0]),/Possible duplicate listing.*External link.*Possible harmful language.*not confirmed violations.*AI text screening is off/);
  assert.match(text(cards[1]),/No automated text or spam flags.*Review photos.*Manual review required/);
  assert.match(text(cards.find(c=>c.children[0].textContent==='Listing 48')),/unavailable.*Manual review/);
  assert.equal(cards.every(c=>c.children.find(el=>el.textContent==='Approve').disabled),true);
  ui.get('#more').onclick(); await flush();
  assert.equal(calls.at(-1).p_after_id,'49');
});

test('web photo checks show file warnings and retain manual visual review', async () => {
  const selectors=['#signin','#signout','#status','#queues','#history','#reports','#reload','#actionNotice','#more','#aiTestStatus'];
  const ui=new Map(selectors.map(id=>[id,element()]));
  const data=[{id:'0',title:'Normal',paths:[],revision:1,photo_integrity_flags:[]},
    {id:'1',title:'Flagged',paths:[],revision:1,photo_integrity_flags:['photo_unavailable']},
    {id:'2',title:'Unknown',paths:[],revision:1,photo_integrity_flags:['<script>']}];
  const client={auth:{async getSession(){return {data:{session:{user:{id:'moderator'}}}};},onAuthStateChange(){}},
    async rpc(name,args){assert.equal(name,'banana_admin_queue');return {data:page(args.p_queue==='new'?data:[])};}};
  runInNewContext(script,{document:{querySelector:id=>ui.get(id),createElement:tag=>({...element(),tag})},URL,
    window:{BANANA_ADMIN_CONFIG:config,supabase:{createClient:()=>client}},setTimeout});
  await flush();ui.get('#queues').onclick({target:{closest:()=>({dataset:{queue:'new'}})}});await flush();
  const cards=ui.get('#reports').children;
  assert.equal(cards[0].children[0].textContent,'Flagged');
  const text=card=>card.children.filter(el=>el.className==='screening').at(-1).textContent;
  assert.match(text(cards[0]),/Photo file unavailable.*AI image-content screening is not enabled/);
  assert.match(text(cards[1]),/No photo file flags.*review the actual photos/);
  assert.match(text(cards[2]),/unavailable.*review the actual photos/);
  assert.equal(cards.every(c=>c.children.find(el=>el.textContent==='Approve').disabled),true);
});

test('staging benchmark is explicitly historical and not a live listing clearance',()=>{assert.match(html,/Fictional AI connection test completed.*AI screening of actual listings is off.*Manual review required/);});

test('web priority sorting never equates unflagged or incomplete listings with approval', async()=>{
 const selectors=['#signin','#signout','#status','#queues','#history','#reports','#reload','#actionNotice','#more','#aiTestStatus'];
 const ui=new Map(selectors.map(id=>[id,element()]));
 const data=[
  {id:'0',title:'Manual',paths:[],revision:1,moderation_flags:[],photo_integrity_flags:[]},
  {id:'1',title:'Incomplete',paths:[],revision:1,photo_integrity_flags:[]},
  {id:'2',title:'Other',paths:[],revision:1,moderation_flags:['external_link','possible_duplicate','high_posting_frequency'],photo_integrity_flags:[]},
  {id:'3',title:'Serious',paths:[],revision:1,moderation_flags:['possible_harmful_language'],photo_integrity_flags:[]},
  {id:'4',title:'Photo',paths:[],revision:1,moderation_flags:[],photo_integrity_flags:['photo_unavailable']}
 ];
 const calls=[];
 const client={auth:{async getSession(){return {data:{session:{user:{id:'moderator'}}}};},onAuthStateChange(){}},
 async rpc(name,args){calls.push(name);return {data:page(args.p_queue==='new'?data:[])};}};
 runInNewContext(script,{document:{querySelector:id=>ui.get(id),createElement:tag=>({...element(),tag})},URL,
 window:{BANANA_ADMIN_CONFIG:config,supabase:{createClient:()=>client}},setTimeout});
 await flush();ui.get('#queues').onclick({target:{closest:()=>({dataset:{queue:'new'}})}});await flush();
 const cards=ui.get('#reports').children;assert.deepEqual(cards.map(x=>x.children[0].textContent),['Serious','Other','Photo','Incomplete','Manual']);
 const priority=card=>card.children.find(el=>el.className==='priority').textContent;
 assert.match(priority(cards[0]),/Priority review.*possible serious risk/);
 assert.match(priority(cards[3]),/Screening incomplete/);
 assert.match(priority(cards[4]),/Manual review/);
 assert.match(ui.get('#status').textContent,/1 priority.*2 other flags.*1 incomplete.*1 manual.*Every listing needs manual review/);
 assert.equal(cards.every(c=>c.children.find(el=>el.textContent==='Approve').disabled),true);
 assert.ok(calls.every(name=>name==='banana_admin_queue'));
});
test('web approval requires an explicit confirmation and rechecks loaded photos',async()=>{
 const selectors=['#signin','#signout','#status','#queues','#history','#reports','#reload','#actionNotice','#more','#aiTestStatus'];
 const ui=new Map(selectors.map(id=>[id,element()]));
 let accept=false,confirmCount=0,writeCount=0,failDuringConfirm=false,photo=null;
 const item={id:'listing',title:'Fictional item',paths:['fixture.jpg'],revision:1,moderation_flags:['possible_harmful_language'],photo_integrity_flags:[]};
 const client={auth:{async getSession(){return {data:{session:{user:{id:'moderator'}}}};},onAuthStateChange(){}},
 async rpc(name,args){if(name==='banana_admin_queue')return {data:page(args.p_queue==='new' ? [item] : [])};
 assert.equal(name,'banana_review_listing');assert.equal(args.p_approve,true);writeCount++;return {data:true};},
 storage:{from(){return {async createSignedUrls(paths){return {data:paths.map(path=>({path,signedUrl:config.url+'/storage/v1/object/sign/photos/'+path+'?token=abc'}))};}};}}};
 runInNewContext(script,{document:{querySelector:id=>ui.get(id),createElement:tag=>({...element(),tag,dataset:{},querySelector(){return null;}})},URL,
 window:{BANANA_ADMIN_CONFIG:config,supabase:{createClient:()=>client},confirm(message){confirmCount++;assert.match(message,/personally reviewed/);if(failDuringConfirm)photo.onerror();return accept;}},setTimeout});
 await flush();ui.get('#queues').onclick({target:{closest:()=>({dataset:{queue:'new'}})}});await flush();
 let card=ui.get('#reports').children[0];photo=card.children.find(n=>n.tag==='img');let approve=card.children.find(n=>n.textContent==='Approve');
 await approve.onclick();assert.equal(confirmCount,0);assert.equal(writeCount,0);
 photo.onload();await approve.onclick();assert.equal(confirmCount,1);assert.equal(writeCount,0);
 accept=true;failDuringConfirm=true;await approve.onclick();assert.equal(confirmCount,2);assert.equal(writeCount,0);
 failDuringConfirm=false;ui.get('#reload').onclick();await flush();
 card=ui.get('#reports').children[0];photo=card.children.find(n=>n.tag==='img');approve=card.children.find(n=>n.textContent==='Approve');
 photo.onload();await approve.onclick();assert.equal(confirmCount,3);assert.equal(writeCount,1);
});
