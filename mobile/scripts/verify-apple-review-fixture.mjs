// Reviewer fixture verification only; no account creation, legal acceptance,
// listing publication, moderation, storage mutation or real customer reads.
// Credentials must be injected into a private environment, never into Git.
import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const TARGET = 'https://htmxeutnqgrzzrwchbpp.supabase.co';
export const TITLE = 'DEMO - Apple review only - not for sale';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function requireCheck(condition, label) {
  if (!condition) throw new Error(label);
}
export function parseInputs(env) {
  requireCheck(env.BANANA_REVIEW_FIXTURE_VERIFY === 'approved-production-review-fixture-only', 'Explicit fixture verification approval required');
  requireCheck(env.BANANA_REVIEW_URL === TARGET, 'Exact production backend required');
  requireCheck(/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.BANANA_REVIEW_PUBLISHABLE_KEY || ''), 'Publishable key required; privileged keys prohibited');
  const makeAccount = role => {
    const email = env['BANANA_' + role + '_EMAIL'];
    const password = env['BANANA_' + role + '_PASSWORD'];
    const id = env['BANANA_' + role + '_ID'];
    requireCheck(typeof email === 'string' && /^[^\s@]+\+banana-apple-[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(email), 'Use designated plus-addressed fictional fixture email');
    requireCheck(typeof password === 'string' && password.length >= 16, 'Dedicated strong fixture password required');
    requireCheck(UUID.test(id || ''), 'Exact allocated fixture account ID required');
    return { email, password, id };
  };
  const reviewer = makeAccount('REVIEWER');
  const seller = makeAccount('DEMO_SELLER');
  requireCheck(reviewer.id !== seller.id && reviewer.email.toLowerCase() !== seller.email.toLowerCase() && reviewer.password !== seller.password, 'Fixture accounts must be separate');
  requireCheck(UUID.test(env.BANANA_DEMO_LISTING_ID || ''), 'Exact fictional fixture listing ID required');
  return { reviewer, seller, listingId:env.BANANA_DEMO_LISTING_ID, url:TARGET, key:env.BANANA_REVIEW_PUBLISHABLE_KEY };
}

export async function verifyAccount(client, account, expectedName) {
  const login = await client.auth.signInWithPassword({ email: account.email, password: account.password });
  requireCheck(!login.error && login.data?.user?.id === account.id && !!login.data?.session, 'Fixture sign-in failed or wrong account');
  const result = await client.auth.getUser();
  const user = result.data?.user;
  requireCheck(!result.error && user?.id === account.id && user.email?.toLowerCase() === account.email.toLowerCase() && !!user.email_confirmed_at, 'Fixture email/identity not verified');
  const { data:profile, error } = await client.from('profiles').select('id,name,city').eq('id',account.id).maybeSingle();
  requireCheck(!error && profile?.id === account.id && profile.name === expectedName && profile.city === 'Bosaso', 'Fixture profile did not match');
  const [legal,rules] = await Promise.all([client.rpc('banana_account_eligibility_accepted'),client.rpc('banana_marketplace_rules_accepted')]);
  requireCheck(!legal.error && legal.data === true && !rules.error && rules.data === true, 'Fixture consent not current; accept only through actual app flow');
  // Proven function checks moderator membership BEFORE validating p_limit.
  // An invalid limit of zero ensures no moderation rows can be returned,
  // even if the fixture unexpectedly has moderator privileges.
  const denied = await client.rpc('banana_admin_queue',{p_queue:'listings',p_reviewed:false,p_after_at:null,p_after_id:null,p_limit:0});
  requireCheck(denied.error?.code === '42501' && !denied.data, 'Fixture moderator denial not confirmed');
}

export async function verifyExactListing(client, config) {
  const { data:listing,error } = await client.from('listings')
    .select('id,seller_id,title,city,category,price,sold,banana_review_state,banana_published')
    .eq('id',config.listingId).eq('seller_id',config.seller.id).eq('title',TITLE).maybeSingle();
  requireCheck(!error && listing?.id === config.listingId && listing.seller_id === config.seller.id &&
    listing.title === TITLE && listing.city === 'Bosaso' && listing.category === 'Furniture' &&
    Number(listing.price) === 1 && listing.sold === false && listing.banana_review_state === 'approved' &&
    listing.banana_published === true, 'Approved fictional listing did not match');
  const result = await client.from('listing_photos').select('path').eq('listing_id',config.listingId).order('position').limit(4);
  const photos = result.data;
  requireCheck(!result.error && Array.isArray(photos) && photos.length >= 1 && photos.length <= 4, 'Fixture photo inventory unavailable');
  const paths = photos.map(p=>p.path);
  requireCheck(paths.every((p,i)=>p===config.seller.id+'/'+config.listingId+'/'+i+'.jpg'), 'Fixture photo path mismatch');
  const signed = await client.storage.from('photos').createSignedUrls(paths,60);
  requireCheck(!signed.error && Array.isArray(signed.data) && signed.data.length === paths.length, 'Fixture photo access failed');
  for (const photo of signed.data) {
    requireCheck(photo && paths.includes(photo.path) && !photo.error && typeof photo.signedUrl==='string', 'Fixture signed photo unavailable');
    const raw = photo.signedUrl.startsWith('/object/sign/') ? config.url + '/storage/v1' + photo.signedUrl : photo.signedUrl;
    requireCheck(!/[\u0000-\u0020\u007f\\#]/.test(raw), 'Fixture signed photo URL unsafe');
    const url = new URL(raw,config.url);
    requireCheck(url.origin===config.url && !url.username && !url.password && !url.hash && url.pathname==='/storage/v1/object/sign/photos/'+photo.path && !!url.searchParams.get('token'), 'Fixture signed photo URL unsafe');
  }
  requireCheck(new Set(signed.data.map(p=>p.path)).size===paths.length, 'Duplicate fixture signed photo');
}

export async function verifyReviewFixture(config, factory=createClient) {
  const opts = {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
  const reviewer = factory(config.url,config.key,opts);
  const seller = factory(config.url,config.key,opts);
  const guest = factory(config.url,config.key,opts);
  try {
    await verifyAccount(reviewer,config.reviewer,'Banana Apple Review');
    await verifyAccount(seller,config.seller,'Banana Demo Seller');
    await verifyExactListing(reviewer,config);
    await verifyExactListing(guest,config);
    return true;
  } finally {
    // Revoke only the temporary local sessions; never sign out other devices.
    await Promise.allSettled([reviewer.auth.signOut({scope:'local'}),seller.auth.signOut({scope:'local'})]);
  }
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    await verifyReviewFixture(parseInputs(process.env));
    console.log('PASS: dedicated reviewer and demo seller access, current consent, moderator denial, exact fictional listing and photo access.');
  } catch {
    // Never print vendor errors, bearer URLs, emails, UUIDs, passwords or tokens.
    console.error('FAIL: fixture readiness not established; inspect only in a private authorized session.');
    process.exitCode=1;
  }
}
