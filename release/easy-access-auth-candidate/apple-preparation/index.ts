// Isolated review candidate, not under supabase/functions and not deployed.
// The caller is pre-authentication; Apple signature validation is mandatory.
// Provider activation and real account-linking tests remain gates. The
// verified-token reservation RPC enforces global and per-subject limits. Never place an admin/service-role key in the application.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@6.1.3';
import { AUDIENCE, ISSUER, STAGING_URL, prepareAppleAccount } from './core.mjs';

const jwks = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'), { timeoutDuration: 5000 });
const response = (status: number, body: object) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type':'application/json', 'cache-control':'no-store' },
});

Deno.serve(async req => {
  // Default to off; refuse all other projects, including live production.
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (url !== STAGING_URL || !key || Deno.env.get('BANANA_APPLE_PREPARATION_ENABLED') !== 'true') {
    return response(503, {error:'Unavailable'});
  }
  if (req.method !== 'POST' || !req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return response(400,{error:'Unavailable'});
  }
  try {
    const reader = req.body?.getReader();
    if (!reader) return response(400,{error:'Unavailable'});
    const decoder = new TextDecoder('utf-8',{fatal:true});
    let text = '', size = 0;
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 20000) { await reader.cancel(); return response(413,{error:'Unavailable'}); }
      text += decoder.decode(value,{stream:true});
    }
    text += decoder.decode();
    const body = JSON.parse(text);
    const admin = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const prepared = await prepareAppleAccount({
      body,
      verify: async (token: string) => (await jwtVerify(token,jwks,{
        issuer:ISSUER,audience:AUDIENCE,algorithms:['RS256'],maxTokenAge:'5m',clockTolerance:10,
        requiredClaims:['iss','aud','sub','iat','exp','nonce'],
      })).payload,
      reserve: async (subject: string, email: string|null) => {
        const {data,error} = await admin.rpc('banana_apple_prepare_reserve',{p_subject:subject,p_email:email});
        if (error || !data || typeof data.status !== 'string') throw new Error('Unavailable');
        return data;
      },
      create: async (attributes: Parameters<typeof admin.auth.admin.createUser>[0]) => {
        const {data,error} = await admin.auth.admin.createUser(attributes);
        if (error) {
          if (error.code === 'email_exists' || error.code === 'user_already_exists') return null;
          throw new Error('Unavailable');
        }
        return data.user?.id ?? null;
      },
    });
    return response(200,prepared);
  } catch {
    // Do not echo Apple tokens, email, raw provider errors, or admin details.
    return response(400,{error:'Unable to prepare Apple account'});
  }
});
