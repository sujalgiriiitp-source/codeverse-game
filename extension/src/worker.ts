import {bridgeRequest, BridgeHttpError} from './api';
import {API_ORIGIN, APP_ORIGIN} from './config';

interface Session {token: string; username: string; expiresAt: number}
interface Pairing {verifier: string; challenge: string; expiresAt: number}
type Message =
  | {action: 'status'|'begin'|'sync'|'disconnect'}
  | {action: 'exchange'; code: string}
  | {action: 'preview'; key: string}
  | {action: 'record'; record: Record<string, unknown>};
const sessionStore = chrome.storage.session;

function secret() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function handle(message: Message) {
  const storage = await sessionStore.get(['session','pairing','preview']);
  let session = storage.session as Session | undefined;
  let pairing = storage.pairing as Pairing | undefined;
  const preview = typeof storage.preview === 'string' ? storage.preview : '';
  if (session && session.expiresAt <= Date.now()) {
    await sessionStore.remove('session');
    session = undefined;
  }
  if (pairing && pairing.expiresAt <= Date.now()) {
    await sessionStore.remove('pairing');
    pairing = undefined;
  }
  switch (message.action) {
    case 'status': return {username: session?.username, fingerprint: pairing?.challenge.slice(0,12), hasPreviewKey: !!preview};
    case 'preview':
      if (typeof message.key !== 'string' || message.key.length > 256) throw new Error('Invalid preview key.');
      await sessionStore.set({preview: message.key});
      return {ok: true};
    case 'begin': {
      if (session) throw new Error('Disconnect the current account before pairing.');
      const verifier = secret();
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
      const challenge = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,'0')).join('');
      await sessionStore.set({pairing:{verifier,challenge,expiresAt:Date.now()+600000}});
      const url = new URL('/', APP_ORIGIN);
      url.searchParams.set('bridge','pair');
      url.searchParams.set('challenge',challenge);
      url.searchParams.set('extension','chrome-extension://' + chrome.runtime.id);
      await chrome.tabs.create({url:url.href});
      return {fingerprint:challenge.slice(0,12)};
    }
    case 'exchange': {
      if (!pairing || session) throw new Error('Start a fresh pairing from this extension.');
      const result = await bridgeRequest<{token:string;username:string;expiresInSeconds:number}>(
        API_ORIGIN,'exchange',{code:message.code.trim(),verifier:pairing.verifier},'',preview);
      await sessionStore.set({session:{token:result.token,username:result.username,expiresAt:Date.now()+result.expiresInSeconds*1000}});
      await sessionStore.remove('pairing');
      return {username:result.username};
    }
    case 'sync':
    case 'record':
    case 'disconnect': {
      if (!session) throw new Error('Pair your CodeVerse account first.');
      try {
        const result = await bridgeRequest(API_ORIGIN,message.action,
          message.action==='record'?message.record:{},session.token,preview,message.action!=='disconnect');
        if (message.action==='disconnect') await sessionStore.remove(['session','pairing','preview']);
        return result;
      } catch (error) {
        if (error instanceof BridgeHttpError && error.status===401 && /expired or was revoked/.test(error.message)) {
          await sessionStore.remove('session');
          if (message.action==='disconnect') return {ok:true};
        }
        throw error;
      }
    }
    default: throw new Error('Unsupported extension action.');
  }
}

// Only our packaged UI may send messages. No page script or content script is installed.
let queue: Promise<unknown> = Promise.resolve();
chrome.runtime.onMessage.addListener((message: Message, sender, respond) => {
  if (sender.id !== chrome.runtime.id ||
      ![chrome.runtime.getURL('popup.html'),chrome.runtime.getURL('options.html')].includes(sender.url??'') ||
      !message || typeof message.action !== 'string') return false;
  const task = queue.then(() => handle(message));
  queue = task.catch(() => {});
  void task.then(value => respond({value}), error => respond({error:error instanceof Error?error.message:'Bridge request failed.'}));
  return true;
});
