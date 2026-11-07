import {APP_ORIGIN, HOST_PERMISSION} from './config';
import {practiceLink} from '../../src/game/practice/protocol';

export const node = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export async function worker<T>(message: Record<string, unknown>): Promise<T> {
  const response = await chrome.runtime.sendMessage(message);
  if (!response || response.error) throw new Error(response?.error ?? 'Extension background unavailable. Reload the extension.');
  return response.value as T;
}
export function status(message: string) { node('status').textContent = message; }
let busy = false;
export async function run(task: () => Promise<void>) {
  if (busy) return;
  busy = true;
  document.body.setAttribute('aria-busy','true');
  status('');
  try { await task(); }
  catch (error) { status(error instanceof Error?error.message:'Request failed.'); }
  finally { busy = false; document.body.removeAttribute('aria-busy'); }
}
export async function access() {
  if (!await chrome.permissions.request({origins:[HOST_PERMISSION]})) throw new Error('Allow access to the CodeVerse backend to continue.');
}
export async function connection() {
  const state = await worker<{username?:string;fingerprint?:string;hasPreviewKey:boolean}>({action:'status'});
  node('account').textContent = state.username ? 'Connected as ' + state.username : 'Account disconnected';
  return state;
}
node('history').addEventListener('click',()=>void chrome.tabs.create({url:practiceLink(APP_ORIGIN)}));
