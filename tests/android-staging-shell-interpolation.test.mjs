import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/android-staging-eas.yml', import.meta.url), 'utf8');

test('Android staging workflow never embeds GitHub secrets or variables directly in shell scripts', () => {
  const lines = workflow.split(/\r?\n/);
  let inRun = false;
  let indent = 0;
  for (const [index, line] of lines.entries()) {
    const currentIndent = line.match(/^ */)[0].length;
    if (inRun && line.trim() && currentIndent <= indent) inRun = false;
    if (/^\s*run:\s*\|\s*$/.test(line)) {
      inRun = true;
      indent = currentIndent;
      continue;
    }
    if (/^\s*run:\s*[^|]/.test(line)) {
      assert.doesNotMatch(line, /\$\{\{\s*(?:secrets|vars)\./, `Unsafe expression in inline run at line ${index + 1}`);
    }
    if (inRun) {
      assert.doesNotMatch(line, /\$\{\{\s*(?:secrets|vars)\./, `Unsafe expression in shell at line ${index + 1}`);
    }
  }
});

test('Android staging workflow keeps permissions read-only and manually triggered', () => {
  assert.match(workflow, /^on:\s*\n\s*workflow_dispatch:/m);
  assert.match(workflow, /^permissions:\s*\n\s*contents: read/m);
  assert.doesNotMatch(workflow, /^\s*(?:push|pull_request|schedule|workflow_run):/m);
  assert.match(workflow, /persist-credentials: false/);
});
