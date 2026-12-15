import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../site/', import.meta.url));
for (const name of ['privacy.html', 'support.html', 'account-deletion.html']) {
  test(name + ' is a local, script-free draft with valid navigation', () => {
    const html = readFileSync(resolve(dir, name), 'utf8');
    assert.match(html, /<!doctype html>/i);
    assert.match(html, /<html lang="en">/);
    assert.match(html, /Content-Security-Policy/);
    assert.match(html, /Unpublished draft/i);
    assert.match(html, /Harun Warsame/);
    assert.match(html, /Bosaso, Somalia/);
    assert.match(html, /bananamarketplace015@gmail\.com/);
    assert.doesNotMatch(html, /<(script|iframe|form|img|base)\b|\son\w+\s*=/i);
    for (const [, target] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (target.startsWith('mailto:')) {
        assert.match(target, /^mailto:bananamarketplace015@gmail\.com\?/);
      } else {
        assert.match(target, /^[a-z-]+\.(html|css)$/);
        assert.ok(existsSync(resolve(dir, target)), target);
      }
    }
  });
}
