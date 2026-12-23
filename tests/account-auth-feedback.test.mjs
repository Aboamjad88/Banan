import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {accountAuthFailureMessage, isAccountRateLimited, RESET_REQUEST_NOTICE} from '../mobile/src/accountAuthFeedback.js';

test('rate limits are recognized without displaying provider messages', () => {
  for (const error of [{status: 429}, {code: 'over_email_send_rate_limit'}, {code: 'over_request_rate_limit'}]) {
    assert.equal(isAccountRateLimited(error), true);
    assert.match(accountAuthFailureMessage('signUp', error), /wait a few minutes/i);
  }
  for (const error of [null, '429', {status: 400, message: 'private provider detail'}]) {
    assert.equal(isAccountRateLimited(error), false);
    assert.doesNotMatch(accountAuthFailureMessage('signIn', error), /private provider detail/);
  }
});

test('recovery rate limits use the same neutral notice as a successful request', () => {
  assert.equal(accountAuthFailureMessage('reset', {status: 429}), RESET_REQUEST_NOTICE);
  assert.equal(accountAuthFailureMessage('reset', {code: 'over_email_send_rate_limit'}), RESET_REQUEST_NOTICE);
  const screen = readFileSync(new URL('../mobile/src/app/account.jsx', import.meta.url), 'utf8');
  assert.match(screen, /setStatus\(RESET_REQUEST_NOTICE\)/);
  assert.match(screen, /accountAuthFailureMessage\(action, error\)/);
});
