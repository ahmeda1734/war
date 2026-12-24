/** The copy in one file (`npm run offline`): opened from a phone or a computer without internet, against the computer only. */
import { DefaultLoadingManager } from 'three';

export const OFFLINE = import.meta.env.MODE === 'offline';

// everything in public/, put into the page as text by tools/offline.mjs
const files = (globalThis as { KH_FILES?: Record<string, string> }).KH_FILES ?? {}; const urls = new Map<string, string>();
const TYPE: Record<string, string> = { glb: 'model/gltf-binary', webp: 'image/webp', mp3: 'audio/mpeg' };
const local = (url: string) => {
  const key = url.replace(/^\.?\//, ''); let u = urls.get(key); if (u) return u; const text = files[key]; if (text === undefined) return url;
  const raw = atob(text), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); u = URL.createObjectURL(new Blob([b], { type: TYPE[key.split('.').pop()!] ?? '' })); urls.set(key, u); delete files[key]; return u;
};
/** Behind the address of everything in public/ stands what was in it when the page was built. */
const fresh = (url: string) => (/^(\.?\/)?(models|tex|sfx|music)\//.test(url) ? `${url}?v=${__FILES__}` : url);
DefaultLoadingManager.setURLModifier(OFFLINE ? local : fresh);
export const urlOf = (path: string) => { const u = import.meta.env.BASE_URL + path; return OFFLINE ? local(u) : fresh(u); };

/** What the browser keeps between visits. A page opened as a file may not be allowed any. */
export const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* then only for this visit */ } },
};
/** What this one page remembers when it is loaded again, and forgets when it is closed. */
export const again = {
  get(k: string) { try { return sessionStorage.getItem(k) ?? ''; } catch { return ''; } },
  set(k: string, v: string) { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch { /* then he has to press once more */ } },
};
