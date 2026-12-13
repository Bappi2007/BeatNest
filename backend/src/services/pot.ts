import { BotGuardClient } from 'bgutils-js/botguard';
import { buildURL, getHeaders, parseLooseJSON, USER_AGENT } from 'bgutils-js/utils';
import { WebPoMinter } from 'bgutils-js/webpo';
import { JSDOM } from 'jsdom';

const REQUEST_KEY = 'O43z0dpjhgX20SCx4KAo';

let minter: WebPoMinter | null = null;
let expires = 0;
let pending: Promise<void> | null = null;

async function buildMinter(): Promise<void> {
  const dom = new JSDOM('<!DOCTYPE html><html lang="en"><head><title></title></head><body></body></html>', {
    url: 'https://www.youtube.com',
    referrer: 'https://www.youtube.com/',
    userAgent: USER_AGENT,
  });

  const page = await (
    await fetch('https://www.youtube.com', {
      headers: {
        accept: '*/*',
        'accept-language': 'en-US,en;q=0.7',
        'user-agent': USER_AGENT,
      },
    })
  ).text();

  const ytcfg = page.match(/ytcfg\.set\(({.+?})\);/s)?.[1];
  const attest = page.match(/window\.ytAtN\(\s*({[\s\S]*?})\s*\)/)?.[1];
  if (!ytcfg || !attest) {
    throw new Error('PO token: challenge not found in youtube.com HTML');
  }

  (dom.window as any).yt = { config_: JSON.parse(ytcfg) };
  Object.assign(globalThis, {
    yt: (dom.window as any).yt,
    window: dom.window,
    document: dom.window.document,
    location: dom.window.location,
    origin: dom.window.origin,
  });
  if (!('navigator' in globalThis)) {
    Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator });
  }

  const challenge = parseLooseJSON(attest)?.R?.bgChallenge;
  if (!challenge) {
    throw new Error('PO token: no bgChallenge');
  }

  const vmCode = await (
    await fetch(`https:${challenge.interpreterUrl.privateDoNotAccessOrElseTrustedResourceUrlWrappedValue}`)
  ).text();
  new Function(vmCode)();

  const client = await BotGuardClient.create({
    program: challenge.program,
    globalName: challenge.globalName,
    globalObject: globalThis,
  });

  const webPoSignalOutput: any[] = [];
  const snapshot = await client.snapshot({ webPoSignalOutput });
  const res = await fetch(buildURL('GenerateIT', true), {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify([REQUEST_KEY, snapshot]),
  });

  const [integrityToken, ttl, mintRefreshThreshold, websafeFallbackToken] = (await res.json()) as [
    string,
    number,
    number,
    string,
  ];
  minter = await WebPoMinter.create(
    { integrityToken, estimatedTtlSecs: ttl, mintRefreshThreshold, websafeFallbackToken },
    webPoSignalOutput
  );
  expires = Date.now() + (ttl - 600) * 1000;
}

export async function mintPoToken(contentBinding: string): Promise<string> {
  if (!minter || Date.now() > expires) {
    await (pending ??= buildMinter().finally(() => {
      pending = null;
    }));
  }
  return minter!.mintAsWebsafeString(contentBinding);
}

export function resetPoToken(): void {
  minter = null;
}
