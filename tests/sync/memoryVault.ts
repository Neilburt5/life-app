import { createVaultApp, type VaultItem, type VaultStore } from '../../sync-worker/src/vault';

export const ORIGIN = 'https://neilburt5.github.io';

/** The vault Worker over an in-memory store, callable like `fetch`. */
export function memoryVault() {
  const vaults = new Map<string, string>();
  const rows: (VaultItem & { vault: string })[] = [];
  let seq = 0;
  const store: VaultStore = {
    getVault: async (v) => (vaults.has(v) ? { tokenHash: vaults.get(v)! } : null),
    createVault: async (v, h) => { vaults.set(v, h); },
    deleteVault: async (v) => {
      vaults.delete(v);
      for (let i = rows.length - 1; i >= 0; i--) if (rows[i].vault === v) rows.splice(i, 1);
    },
    append: async (vault, device, data) => { rows.push({ seq: ++seq, vault, device, data }); return seq; },
    list: async (v, after, limit) => rows.filter((r) => r.vault === v && r.seq > after).slice(0, limit).map(({ seq: s, device, data }) => ({ seq: s, device, data })),
  };
  const app = createVaultApp({ store, origins: [ORIGIN] });
  const fetchFn = async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const headers = new Headers(req.headers);
    if (!headers.has('Origin')) headers.set('Origin', ORIGIN);
    return app.fetch(new Request(req, { headers }));
  };
  return { fetch: fetchFn as typeof fetch, vaults, rows };
}
