import { createContext, useContext } from 'react';
import type { Db } from './lib/data';

export type Tab = 'search' | 'cards' | 'wallet' | 'manage';

export type AppCtx = {
  db: Db;
  owned: string[];
  setOwned: (ids: string[]) => void;
  openMerchant: (entityKey: string) => void;
  openCard: (product: string) => void;
  goTab: (t: Tab) => void;
};

export const Ctx = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp ngoài Ctx');
  return v;
}

/** Tên hiển thị của thẻ, kèm bậc nếu có */
export function cardLabel(c: { bank: string; name: string }) {
  return `${c.bank} ${c.name}`;
}
