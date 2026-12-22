import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../marketplace-preview.webmanifest', import.meta.url), 'utf8'));

function extractFunction(name) {
  const start = html.indexOf('function ' + name + '(');
  assert.notEqual(start, -1);
  const end = html.indexOf('\n}', start);
  if (name === 'isBananaTestConfig') return html.slice(start, html.indexOf('\n', start));
  assert.notEqual(end, -1);
  return html.slice(start, end + 2);
}

test('staging installation identity, manifest paths and real original icon agree', () => {
  assert.equal(manifest.name, 'Banana Marketplace Beta');
  assert.equal(manifest.short_name, 'Banana Test');
  assert.equal(manifest.id, './');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="Banana Test">/);
  assert.match(html, /<link rel="manifest" href="\.\/marketplace-preview\.webmanifest">/);
  const icon = manifest.icons[0];
  assert.equal(icon.type, 'image/png');
  assert.equal(icon.src, './mobile/assets/banana-marketplace-icon.png');
  assert.ok(html.includes('<link rel="apple-touch-icon" href="' + icon.src + '">'));
  const bytes = readFileSync(new URL('../' + icon.src, import.meta.url));
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(bytes.subarray(12, 16).toString(), 'IHDR');
  assert.equal(icon.sizes, bytes.readUInt32BE(16) + 'x' + bytes.readUInt32BE(20));
});

test('installation metadata does not weaken the existing exact staging connection gate', () => {
  const check = vm.runInNewContext('(' + extractFunction('isBananaTestConfig') + ')');
  const url = 'https://cfusfmmlvifkfjymhexo.supabase.co';
  const key = 'sb_publishable_fictional_test';
  assert.equal(check({ url, anonKey: key }), true);
  for (const bad of [null, {}, { url: 'https://example.invalid', anonKey: key }, { url: url + '/', anonKey: key }, { url: 'http://cfusfmmlvifkfjymhexo.supabase.co', anonKey: key }, { url, anonKey: 'sb_secret_fictional_test' }, { url, anonKey: '' }]) {
    assert.equal(check(bad), false);
  }
  assert.match(html, /if\(!isBananaTestConfig\(CFG\)\|\|!window\.supabase\)\{S\.noCfg=true;S\.ready=true;render\(\);return\}\s*SB=window\.supabase\.createClient\(CFG\.url,CFG\.anonKey\)/);
});

test('home-screen help works without a standalone detection API, and hides in standalone mode', () => {
  const help = (navigator, window) => vm.runInNewContext('(' + extractFunction('installHelpHtml') + ')()', {
    navigator, window, esc: (x) => x, t: (x) => ({ installTitle: 'Add test app', installSteps: 'Test accounts only' })[x]
  });
  assert.match(help({}, {}), /<details class="install-help"><summary>Add test app<\/summary>/);
  assert.match(help({ standalone: false }, { matchMedia: () => ({ matches: false }) }), /Test accounts only/);
  assert.equal(help({ standalone: true }, {}), '');
  assert.equal(help({}, { matchMedia: (query) => ({ matches: query === '(display-mode: standalone)' }) }), '');
  assert.match(html, /bannerHtml\(\)\+installHelpHtml\(\)\+chipRow/);
});

test('test identity is persistent, bilingual and visible even before scripts run', () => {
  assert.match(html, /<aside id="testNotice"[^>]*>Banana Test · Test accounts and listings only\. Not the live marketplace\.<\/aside>/);
  assert.match(html, /testNotice:'Banana Test · Akoonno iyo alaab tijaabo ah oo keliya/);
  assert.match(html, /installSteps:'In Safari,[^']*Add to Home Screen[^']*Open as Web App[^']*Internet access is required\.'/);
  assert.match(html, /installSteps:'Safari dhexdiisa,[^']*Add to Home Screen[^']*Open as Web App[^']*Internet ayaa loo baahan yahay\.'/);
  assert.match(html, /testNotice\.textContent=t\('testNotice'\)/);
  assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
});

test('installation is online only and introduces no service worker or Cache API', () => {
  assert.doesNotMatch(html, /navigator\.serviceWorker|\bcaches\.(?:open|match|delete)\b/);
  assert.doesNotMatch(JSON.stringify(manifest), /https?:|service_worker|cache|offline/);
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(script);
});
