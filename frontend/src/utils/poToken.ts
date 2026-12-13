import { BotGuardClient } from 'bgutils-js/botguard';
import { WebPoMinter } from 'bgutils-js/webpo';
import { apiFetch } from '../api/client';

let minterPromise: Promise<WebPoMinter | null> | null = null;

async function createMinter(): Promise<WebPoMinter | null> {
  try {
    const challenge = await apiFetch<{
      visitorData: string;
      program: string;
      globalName: string;
      interpreterJs: string;
    }>('/api/potoken/challenge');

    if (!challenge.interpreterJs || !challenge.program) return null;

    const script = document.createElement('script');
    script.textContent = challenge.interpreterJs;
    document.head.appendChild(script);

    const bg = await BotGuardClient.create({
      globalObject: window,
      globalName: challenge.globalName,
      program: challenge.program,
    });

    const webPoSignalOutput: any[] = [];
    const botguardResponse = await bg.snapshot({ webPoSignalOutput });

    const itJson = await apiFetch<[string, number, number, string]>('/api/potoken/generate-it', {
      method: 'POST',
      body: JSON.stringify({ botguardResponse }),
    });

    const [integrityToken, estimatedTtlSecs, mintRefreshThreshold, websafeFallbackToken] = itJson;
    const minter = await WebPoMinter.create(
      { integrityToken, estimatedTtlSecs, mintRefreshThreshold, websafeFallbackToken },
      webPoSignalOutput
    );

    if (challenge.visitorData) {
      const sessionPot = await minter.mintAsWebsafeString(challenge.visitorData);
      await apiFetch('/api/potoken/save', {
        method: 'POST',
        body: JSON.stringify({ poToken: sessionPot, visitorData: challenge.visitorData }),
      }).catch(() => {});
    }

    return minter;
  } catch {
    minterPromise = null;
    return null;
  }
}

export function initBrowserPoToken(): Promise<WebPoMinter | null> {
  if (!minterPromise) {
    minterPromise = createMinter();
  }
  return minterPromise;
}

export async function mintVideoPoToken(videoId: string): Promise<string | null> {
  try {
    const minter = await Promise.race([
      initBrowserPoToken(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    if (!minter) return null;
    return await minter.mintAsWebsafeString(videoId);
  } catch {
    return null;
  }
}
