// Build an upload manifest, not a deployment. No environment or network access.
import { readFileSync } from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
export function makeEdgeFiles(){
 const worker=read('./push-worker.mjs');
 const original="'../mobile/src/pushNotificationPolicy.mjs'";
 if(!worker.includes(original))throw Error('Shared push policy import changed');
 return [
  {name:'index.ts',content:read('./index.ts')},
  {name:'push-endpoint.mjs',content:read('./push-endpoint.mjs')},
  {name:'push-worker.mjs',content:worker.replace(original,"'./pushNotificationPolicy.mjs'")},
  {name:'pushNotificationPolicy.mjs',content:read('../mobile/src/pushNotificationPolicy.mjs')},
 ];
}
