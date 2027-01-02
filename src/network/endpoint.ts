export const DEFAULT_REALTIME_ENDPOINT='https://codeverse-browser-bridge-staging.onrender.com';
const legacy='https://codeverse-championships-staging.onrender.com';
// Preserve explicit custom endpoints; migrate only the retired staging default.
export function initialRealtimeEndpoint(configured:unknown,saved:string){
  const endpoint=typeof configured==='string'&&configured.trim()?configured.trim():saved.trim();
  return endpoint.replace(/\/$/,'')===legacy?DEFAULT_REALTIME_ENDPOINT:endpoint||DEFAULT_REALTIME_ENDPOINT;
}
