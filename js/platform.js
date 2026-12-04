// Which site the game runs on. The website is the default and behaves exactly
// as before; the CrazyGames build (window.PLATFORM = 'crazygames', set by
// scripts/build-crazygames.sh, or ?platform=crazygames for testing) changes a
// few things for that portal:
//   - no Escape key (it leaves fullscreen there): P and the on-screen buttons pause
//   - no links out (share, WhatsApp, invites), no Multiplayer
//   - no own backend: no online leaderboard and no PostHog analytics
//   - the CrazyGames SDK v3: loading and gameplay events, happytime, its mute
//     setting, and its data module for the save
// See https://docs.crazygames.com/sdk/intro/

const query = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams();
  }
})();

export const PLATFORM = String(globalThis.PLATFORM || query.get('platform') || 'web').toLowerCase();
export const isCrazy = PLATFORM === 'crazygames';

const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const SAVE_KEY = 'the-court.save';

// What the SDK said, for the game and the tests.
export const crazy = { ready: false, env: null, muted: false, playing: false, calls: [], onMute: null };

const sdk = () => (crazy.ready && window.CrazyGames && window.CrazyGames.SDK) || null;

function call(fn) {
  const s = sdk();
  crazy.calls.push(fn); // the tests read this list
  if (crazy.calls.length > 200) crazy.calls.splice(0, 100);
  if (!s) return;
  try {
    const r = s.game[fn]();
    if (r && r.catch) r.catch(() => {});
  } catch {
    /* outside CrazyGames every SDK call throws: the game carries on */
  }
}

function loadScript() {
  if (window.CrazyGames && window.CrazyGames.SDK) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = SDK_URL;
    s.onload = () => ok();
    s.onerror = () => fail(new Error('sdk'));
    document.head.appendChild(s);
  });
}

// Start the SDK (CrazyGames build only). Never throws, never blocks the game
// for long: without the SDK the game simply runs on its own.
export async function initPlatform() {
  if (!isCrazy) return;
  try {
    await Promise.race([
      (async () => {
        await loadScript();
        await window.CrazyGames.SDK.init();
        crazy.ready = true;
        crazy.env = window.CrazyGames.SDK.environment;
        const st = window.CrazyGames.SDK.game.settings || {};
        crazy.muted = !!st.muteAudio;
        window.CrazyGames.SDK.game.addSettingsChangeListener((s) => {
          crazy.muted = !!(s && s.muteAudio);
          if (crazy.onMute) crazy.onMute(crazy.muted);
        });
      })(),
      new Promise((_, fail) => setTimeout(() => fail(new Error('timeout')), 6000)),
    ]);
  } catch {
    crazy.ready = !!(window.CrazyGames && window.CrazyGames.SDK && crazy.env);
  }
}

export const loadingStart = () => isCrazy && call('loadingStart');
export const loadingStop = () => isCrazy && call('loadingStop');
export const happytime = () => isCrazy && call('happytime');

// gameplayStart while a court is being played, gameplayStop for any break
// (pause, menus, the end of a court). Only changes are sent.
export function setGameplay(on) {
  if (!isCrazy || on === crazy.playing) return;
  crazy.playing = on;
  call(on ? 'gameplayStart' : 'gameplayStop');
}

// The save: the SDK's data module (cloud save for signed-in players) with
// the browser's own storage as the fallback. Same load/save/clear shape as
// js/save.js LocalStore; the newer of the two copies wins on load.
export class CrazyStore {
  constructor(local) {
    this.local = local;
  }

  data() {
    const s = sdk();
    return s && s.data ? s.data : null;
  }

  async load() {
    const mine = await this.local.load();
    let theirs = null;
    try {
      const d = this.data();
      const txt = d && d.getItem(SAVE_KEY);
      theirs = txt ? JSON.parse(txt) : null;
    } catch {
      theirs = null;
    }
    if (!theirs) return mine;
    if (!mine) return theirs;
    return (theirs.updatedAt || 0) >= (mine.updatedAt || 0) ? theirs : mine;
  }

  async save(data) {
    await this.local.save(data);
    try {
      const d = this.data();
      if (d) d.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      /* the local copy is kept */
    }
  }

  async clear() {
    await this.local.clear();
    try {
      const d = this.data();
      if (d) d.removeItem(SAVE_KEY);
    } catch {
      /* nothing stored */
    }
  }
}
