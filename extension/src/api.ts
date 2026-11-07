import {BRIDGE} from '../../src/game/practice/protocol';

export class BridgeHttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function bridgeRequest<T>(
  origin: string, action: string, data: unknown, token = '', preview = '', retry = false,
  transport: typeof fetch = fetch,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await transport(origin + BRIDGE + '/extension/' + action, {
        method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? {Authorization: 'Bearer ' + token} : {}),
          ...(preview ? {'X-CodeVerse-Preview-Key': preview} : {}),
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify(data),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new BridgeHttpError(response.status, result?.error ?? 'CodeVerse backend returned ' + response.status + '.');
      if (!result || typeof result !== 'object') throw new BridgeHttpError(502, 'Invalid CodeVerse response.');
      return result as T;
    } catch (error) {
      const transient = !(error instanceof BridgeHttpError) || [502,503,504].includes(error.status);
      if (!retry || attempt > 0 || !transient) {
        if (error instanceof BridgeHttpError) throw error;
        throw new Error('CodeVerse is unreachable. Check the backend and try again.');
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
}
