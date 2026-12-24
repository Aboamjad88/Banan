import { TERMS_VERSION, PRIVACY_NOTICE_VERSION } from './registrationEligibility';

/** @param {import('@supabase/supabase-js').SupabaseClient} client */
export async function readRulesAcceptance(client) {
  const [legal, rules] = await Promise.all([
    client.rpc('banana_account_eligibility_accepted'),
    client.rpc('banana_marketplace_rules_accepted'),
  ]);
  if (legal.error || rules.error ||
      typeof legal.data !== 'boolean' || typeof rules.data !== 'boolean' ||
      (rules.data && !legal.data)) throw new Error('Acceptance status unavailable');
  return { legal: legal.data, rules: rules.data };
}

/** @param {import('@supabase/supabase-js').SupabaseClient} client
 * @param {boolean} alreadyLegal
 * @param {boolean} confirmed
 */
export async function saveRulesAcceptance(client, alreadyLegal, confirmed) {
  if (!confirmed) throw new Error('Acceptance must be confirmed');
  if (!alreadyLegal) {
    const legal = await client.rpc('banana_accept_account_eligibility', {
      p_terms_version: TERMS_VERSION,
      p_privacy_version: PRIVACY_NOTICE_VERSION,
      p_age_confirmed: true,
      p_capacity_confirmed: true,
    });
    if (legal.error || legal.data !== true) throw new Error('Eligibility was not confirmed');
  }
  const rules = await client.rpc('banana_accept_marketplace_rules', { p_version: '2026-12' });
  if (rules.error || rules.data !== true) throw new Error('Rules acceptance was not confirmed');
}
