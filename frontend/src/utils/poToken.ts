import { BotGuardClient } from 'bgutils-js/botguard';
import { WebPoMinter } from 'bgutils-js/webpo';
import { apiFetch } from '../api/client';

let initialized = false;

export async function initBrowserPoToken(): Promise<void> {
  if (initialized) return;
  initialized = true;

  try {
    const challenge = await apiFetch<{
      visitorData: string;
      program: string;
      globalName: string;
      interpreterJs: string;
    }>('/api/potoken/challenge');

    if (!challenge.interpreterJs || !challenge.program || !challenge.visitorData) return;

    // Evaluate BotGuard interpreter in the real browser window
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

    const poToken = await minter.mintAsWebsafeString(challenge.visitorData);
    await apiFetch('/api/potoken/save', {
      method: 'POST',
      body: JSON.stringify({ poToken, visitorData: challenge.visitorData }),
    });
  } catch {
    // Non-fatal: fallback streaming still works for short previews
    initialized = false;
  }
}
