import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type Tab = 'jarvis' | 'mestre' | 'altar' | 'herois' | 'lobby' | 'torre' | 'inventario' | 'codice' | 'memorial' | 'save';

interface UI {
  tab: Tab;
  setTab: (t: Tab) => void;
  heroId: string | null;
  openHero: (id: string | null) => void;
}

const Ctx = createContext<UI | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>('jarvis');
  const [heroId, openHero] = useState<string | null>(null);
  const value = useMemo(() => ({ tab, setTab, heroId, openHero }), [tab, heroId]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUI() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useUI fora do UIProvider');
  return c;
}
