import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api';
import type { Category, Coupon, MenuItem, RestaurantSettings } from '../types/db';
import { errMsg } from '../lib/format';
import { isOpenNow } from '../lib/pricing';
import { useInterval } from '../lib/hooks';

interface CatalogCtx {
  settings: RestaurantSettings | null;
  categories: Category[];
  menu: MenuItem[];
  offers: Coupon[];
  loading: boolean;
  error: string | null;
  openNow: boolean;
  reload: () => Promise<void>;
}

const Ctx = createContext<CatalogCtx | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [offers, setOffers] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const reload = useCallback(async () => {
    try {
      const [s, c, m, o] = await Promise.all([api.getSettings(), api.listCategories(), api.listMenu(), api.listPublicCoupons().catch(() => [])]);
      setSettings(s); setCategories(c); setMenu(m); setOffers(o); setError(null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);
  // refresh open/closed + availability every 2 minutes
  useInterval(() => { void reload(); setTick((t) => t + 1); }, 120_000);

  const value = useMemo<CatalogCtx>(() => ({
    settings, categories, menu, offers, loading, error, reload,
    openNow: settings ? isOpenNow(settings) : false,
  }), [settings, categories, menu, offers, loading, error, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCatalog outside CatalogProvider');
  return v;
}
