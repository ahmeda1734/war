/** Browser storage that never throws. Private windows and embedded pages may refuse it; then values live until the tab closes. */
function safe(pick: () => Storage) {
  const mem = new Map<string, string>(); let real: Storage | null = null;
  try { real = pick(); real.getItem('rayat'); } catch { real = null; }
  return {
    getItem(k: string): string | null { try { if (real) return real.getItem(k); } catch { /* refused */ } return mem.get(k) ?? null; },
    setItem(k: string, v: string) { try { if (real) { real.setItem(k, v); return; } } catch { /* full or refused */ } mem.set(k, v); },
    removeItem(k: string) { mem.delete(k); try { real?.removeItem(k); } catch { /* refused */ } },
  };
}
export const local = safe(() => window.localStorage), session = safe(() => window.sessionStorage);
