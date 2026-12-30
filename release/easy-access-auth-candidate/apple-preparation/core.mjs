// Development candidate. No database changes or custom token issuance.
// The caller must supply a SIGNATURE-VERIFIED Apple JWT payload, never a
// decoded/unverified token. The endpoint validates JWT signature before this.
export const AUDIENCE = 'com.bananamarketplace.app.staging';
export const ISSUER = 'https://appleid.apple.com';
export const TERMS_VERSION = '2026-12-15';
export const STAGING_URL = 'https://cfusfmmlvifkfjymhexo.supabase.co';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validatedRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).sort().join(',') !== 'accepted,identityToken,nonce,version' ||
      body.accepted !== true || body.version !== TERMS_VERSION ||
      typeof body.nonce !== 'string' || !UUID.test(body.nonce) ||
      typeof body.identityToken !== 'string' || body.identityToken.length > 16384 ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(body.identityToken)) {
    throw new Error('invalid request');
  }
  return body;
}

export async function verifyAppleClaims(body, verify, now = new Date()) {
  const request = validatedRequest(body);
  const claims = await verify(request.identityToken);
  const nowSeconds = Math.floor(now.getTime()/1000);
  const nonce = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.nonce)))]
    .map(byte => byte.toString(16).padStart(2,'0')).join('');
  if (!claims || claims.iss !== ISSUER || claims.aud !== AUDIENCE || claims.nonce !== nonce ||
      typeof claims.iat !== 'number' || !Number.isFinite(claims.iat) || claims.iat < nowSeconds - 300 || claims.iat > nowSeconds + 10 ||
      typeof claims.exp !== 'number' || !Number.isFinite(claims.exp) || claims.exp <= nowSeconds ||
      typeof claims.sub !== 'string' || !/^[A-Za-z0-9._-]{1,255}$/.test(claims.sub)) {
    throw new Error('invalid credential');
  }
  // For an existing verified Apple identity a fresh valid subject is enough.
  // Creating a new email-backed auth account additionally requires a verified
  // email from Apple's signed identity token (including a private relay).
  const email = (claims.email_verified === true || claims.email_verified === 'true') &&
    typeof claims.email === 'string' && claims.email.length <= 254 &&
    /^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/.test(claims.email)
      ? claims.email : null;
  return {subject:claims.sub,email};
}

export async function prepareAppleAccount({body,verify,reserve,create,now = new Date()}) {
  const {subject,email} = await verifyAppleClaims(body,verify,now);
  const reservation = await reserve(subject,email);
  if (reservation?.status === 'existing' && UUID.test(reservation.userId)) {
    return {userId:reservation.userId};
  }
  if (reservation?.status !== 'create' || !email) throw new Error('account unavailable');
  const created = await create({
    email,
    email_confirm:true,
    app_metadata:{banana_apple_preparation_subject:subject},
    user_metadata:{
      minimum_age_confirmed_at:now.toISOString(),
      minimum_age_confirmed:true,
      legal_capacity_confirmed:true,
      terms_version_accepted:TERMS_VERSION,
      privacy_notice_version_acknowledged:TERMS_VERSION,
    },
  });
  if (created && UUID.test(created)) return {userId:created};
  // A concurrent request may have prepared the SAME Apple subject. Never
  // update an existing email account or resolve a collision using email alone.
  const retry = await reserve(subject,email);
  if (retry?.status === 'existing' && UUID.test(retry.userId)) return {userId:retry.userId};
  throw new Error('account unavailable');
}
