# SMS authentication proposal for approval

Prepared December 17, 2026. Phone authentication remains disabled. No provider account, paid build or SMS was ordered.

## Recommendation

Evaluate Twilio Verify in Banana-Test first. Supabase supports its Verify integration and recommends it for phone authentication. Obtain a written Somalia Verify rate and delivery confirmation before activating it.

Twilio lists Somalia outbound Programmable Messaging at US$0.3703 per SMS segment, with possible carrier fees and a US$0.001 failed-message processing fee. Verify separately lists US$0.05 per successful verification plus channel delivery charges. The published Programmable Messaging rate is a planning proxy only. It is not a confirmed Verify Somalia quote.

| Successful verifications | Illustrative cost if one segment at US$0.3703 and the Verify base fee applies |
| --- | --- |
| 100 | US$42.03 |
| 1,000 | US$420.30 |
| 10,000 | US$4,203.00 |

These estimates exclude retries, failed delivery attempts, extra segments, carrier fees, taxes and any other service fees. Uncompleted attempts may still incur delivery charges.

## Somalia coverage

Twilio publishes a Somalia route and sender guidance for +252. Its guidance says numeric sender IDs are prohibited on Somtel. Delivery to Golis, Somtel and other Bosaso networks has not been verified. Ask for route availability, sender requirements, delivery rates and an all-in Verify quote. Test only with consenting staging testers after approval.

## Approval gates

- Approve provider terms, privacy disclosures, a spending ceiling and the exact paid pilot before enabling the provider.
- Use staging credentials only. Verify server-side CAPTCHA, SMS rate limits, expiry, attempt limits, abuse controls and alerts.
- Measure delivery and login recovery on local networks. Test number recycling and account takeover safeguards.
- Keep production disabled until a separate release approval.

## Sources

- [Supabase phone authentication](https://supabase.com/docs/guides/auth/phone-login)
- [Twilio Verify pricing](https://www.twilio.com/en-us/verify/pricing)
- [Twilio Somalia SMS pricing](https://www.twilio.com/en-us/sms/pricing/so)
- [Twilio Somalia SMS guidelines](https://www.twilio.com/en-us/guidelines/so/sms)
