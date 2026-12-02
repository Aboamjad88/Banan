import { timingSafeEqual } from 'node:crypto';
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';
import { processPhotoCleanup } from './worker.mjs';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const encoding = new TextEncoder();
  const expected = encoding.encode(Deno.env.get('PHOTO_CLEANUP_TOKEN') ?? '');
  const supplied = encoding.encode(request.headers.get('x-photo-cleanup-token') ?? '');
  if (!expected.length || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return new Response(null, { status: 401 });
  }

  try {
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(20000) }) },
    });
    return Response.json(await processPhotoCleanup(client));
  } catch (error) {
    console.error('Photo cleanup worker failed', error);
    return new Response(null, { status: 500 });
  }
});
