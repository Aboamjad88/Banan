import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createPrivateViewGate, updatePrivateViewGate, isPrivateViewCurrent } from '../mobile/src/privateViewGate.js';

test('private views reject reads before activation and after hiding', () => {
  const gate = createPrivateViewGate();
  assert.equal(isPrivateViewCurrent(gate, gate.version), false);
  const read = updatePrivateViewGate(gate, true);
  assert.equal(isPrivateViewCurrent(gate, read), true);
  updatePrivateViewGate(gate, false);
  assert.equal(isPrivateViewCurrent(gate, read), false);
});

test('resuming never makes an earlier read current again', () => {
  const gate = createPrivateViewGate();
  const oldRead = updatePrivateViewGate(gate, true);
  updatePrivateViewGate(gate, false);
  updatePrivateViewGate(gate, false);
  const newRead = updatePrivateViewGate(gate, true);
  assert.equal(isPrivateViewCurrent(gate, oldRead), false);
  assert.equal(isPrivateViewCurrent(gate, newRead), true);
});

test('a different view cannot reactivate a hidden gate', () => {
  const first = createPrivateViewGate();
  const second = createPrivateViewGate();
  const read = updatePrivateViewGate(first, true);
  updatePrivateViewGate(first, false);
  updatePrivateViewGate(second, true);
  assert.equal(isPrivateViewCurrent(first, read), false);
});

test('conversation screens clear private state and guard asynchronous results', async () => {
  const hook = await readFile(new URL('../mobile/src/usePrivateView.js', import.meta.url), 'utf8');
  assert.match(hook, /AppState\.addEventListener/);
  assert.match(hook, /updatePrivateViewGate\(gate\.current, false\)/);
  assert.match(hook, /onHide\(\)/);
  for (const path of ['inbox.jsx', 'chat/[id].jsx']) {
    const screen = await readFile(new URL('../mobile/src/app/' + path, import.meta.url), 'utf8');
    assert.match(screen, /usePrivateView\(hide, resume\)/);
    assert.match(screen, /isPrivateViewCurrent\(/);
  }
});
