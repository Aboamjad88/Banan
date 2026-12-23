/** @typedef {{kind: 'code', code: string, flowId: string|null} | {kind: 'error'}} AccountAuthLink */

/**
 * Accept only the account callback generated for this app instance.
 * @param {string} raw
 * @param {string} expected
 * @returns {AccountAuthLink|null}
 */
export function parseAccountAuthLink(raw, expected) {
  try {
    const actual = new URL(raw), target = new URL(expected);
    if (actual.username || actual.password || actual.protocol !== target.protocol ||
        actual.host !== target.host || actual.pathname !== target.pathname) return null;
    const query = actual.searchParams, fragment = new URLSearchParams(actual.hash.slice(1));
    if ([query, fragment].some(params => ['error', 'error_code', 'error_description',
      'access_token', 'refresh_token'].some(key => params.has(key)))) return { kind: 'error' };
    const codes = query.getAll('code'), flows = query.getAll('sb_flow_id');
    if (!codes.length) return null;
    if (codes.length !== 1 || !codes[0] || flows.length > 1 ||
        (flows.length === 1 && !/^[a-zA-Z0-9_-]{8,64}$/.test(flows[0]))) return { kind: 'error' };
    return { kind: 'code', code: codes[0], flowId: flows[0] ?? null };
  } catch {
    return null;
  }
}

/** @typedef {'confirmed'|'recovery'|'invalid'} ExchangeResult */
/** @typedef {{promise: Promise<ExchangeResult>, delivered: boolean, settled: boolean}} Exchange */
/** @type {Map<string, Exchange>} */
const exchanges = new Map();

/**
 * Share a one-time exchange across screen remounts. A mounted screen claims
 * the result once, so reopening Account cannot exchange an already used code.
 * @param {import('@supabase/supabase-js').SupabaseClient['auth']} auth
 * @param {string} code
 * @param {string|null} flowId
 * @returns {Exchange|null}
 */
export function startAccountAuthExchange(auth, code, flowId) {
  const previous = exchanges.get(code);
  if (previous) return previous;
  if (exchanges.size >= 16) {
    const oldest = [...exchanges].find(([, entry]) => entry.settled);
    if (!oldest) return null;
    exchanges.delete(oldest[0]);
  }
  const promise = (async () => {
    /** @type {ExchangeResult} */
    let result = 'invalid';
    /** @type {{unsubscribe: () => void}|null} */
    let subscription = null;
    let recovery = false;
    try {
      subscription = auth.onAuthStateChange(event => {
        if (event === 'PASSWORD_RECOVERY') recovery = true;
      }).data.subscription;
      const { data, error } = await auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
      if (!error && data.session) result = recovery ? 'recovery' : 'confirmed';
    } catch {
      // Provider errors and callback URLs must never be displayed.
    } finally {
      try { subscription?.unsubscribe(); } catch { /* Cleanup is best effort. */ }
    }
    return result;
  })();
  const entry = { promise, delivered: false, settled: false };
  exchanges.set(code, entry);
  void promise.then(() => { entry.settled = true; });
  return entry;
}
