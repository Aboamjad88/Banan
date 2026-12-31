// Deployment candidate, only for Banana-Test. verify_jwt must remain true.
// package-edge.mjs makes the self-contained upload manifest. No secrets in repository.
import { createPushEndpoint } from './push-endpoint.mjs';

Deno.serve(createPushEndpoint({env:(name:string)=>name==='BANANA_PUSH_DELIVERY_ENABLED'?'false':Deno.env.get(name)}));
