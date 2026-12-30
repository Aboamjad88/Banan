// Apple sign-in is intentionally isolated to Banana-Test until the reviewed
// registration preparation endpoint, provider and real devices pass the gate.
const TEST_ORIGIN_SHA256 = '53ca014e334361a827834737ee6bb1ef3c89d031d576404138ea154161daeb95';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @param {string|undefined} flag
 * @param {string|undefined} url
 * @param {string} platform
 * @param {(value: string) => Promise<string>|string} hash
 * @param {() => Promise<boolean>} available
 */
export async function appleAuthEnabled(flag, url, platform, hash, available) {
  if (flag !== 'true' || platform !== 'ios' || typeof url !== 'string' ||
      !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)) return false;
  try {
    return await hash(url) === TEST_ORIGIN_SHA256 && await available() === true;
  } catch {
    return false;
  }
}

/** @typedef {import('@supabase/supabase-js').SupabaseClient['auth']} AuthClient */
/**
 * The server prepares a verified Apple account with the current signup
 * declaration. The ordinary Supabase provider then validates the ID token
 * and issues the session. Neither the client nor preparation endpoint mints
 * a session, and no unverified email/phone or password is accepted.
 * @param {{
 * enabled: boolean, accepted: boolean, version: string,
 * random: () => string, hash: (value:string) => Promise<string>,
 * authorize: (options:{nonce:string,state:string}) => Promise<{identityToken:string|null,state:string|null}>,
 * prepare: (body:{identityToken:string,nonce:string,accepted:true,version:string}) => Promise<{userId:string}>,
 * auth: Pick<AuthClient,'getSession'|'setSession'|'signOut'>,
 * isolatedAuth: Pick<AuthClient,'signInWithIdToken'>,
 * }} options
 */
export async function completeAppleSignIn({enabled, accepted, version, random, hash, authorize, prepare, auth, isolatedAuth}) {
  if (!enabled || accepted !== true || !version) throw new Error('Apple sign-in is not ready');
  async function requireSignedOut() {
    const {data,error} = await auth.getSession();
    if (error || data.session) throw new Error('An account is already signed in');
  }
  await requireSignedOut();
  const nonce = random(), state = random();
  if (!UUID.test(nonce) || !UUID.test(state) || nonce === state) throw new Error('Apple request not secure');
  const hashed = await hash(nonce);
  if (!/^[0-9a-f]{64}$/.test(hashed)) throw new Error('Apple request not secure');
  const credential = await authorize({nonce:hashed,state});
  const token = credential.identityToken;
  if (credential.state !== state || typeof token !== 'string' || token.length > 16384 ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw new Error('Apple credential not confirmed');
  const prepared = await prepare({identityToken:token,nonce,accepted:true,version});
  if (!prepared || !UUID.test(prepared.userId)) throw new Error('Apple account not prepared');
  await requireSignedOut();
  const {data,error} = await isolatedAuth.signInWithIdToken({provider:'apple',token,nonce});
  if (error) throw error;
  if (!data.session || data.user?.id !== prepared.userId || data.session.user.id !== prepared.userId) {
    throw new Error('Apple account not confirmed');
  }
  await requireSignedOut();
  const result = await auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
  if (result.error) throw result.error;
  if (result.data.session?.user.id !== prepared.userId) {
    if (result.data.session) await auth.signOut({scope:'local'});
    throw new Error('Apple account not confirmed');
  }
}

/** @param {unknown} error */
export function appleAuthFeedback(error) {
  return error && typeof error === 'object' && 'code' in error && error.code === 'ERR_REQUEST_CANCELED'
    ? 'Apple sign-in cancelled.'
    : 'Apple sign-in could not be completed. Try again or use another sign-in option.';
}
