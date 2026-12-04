import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CartLineInput, MenuItem } from '../types/db';
import { useCatalog } from './CatalogContext';

const KEY = 'vv-cart-v1';

export interface CartLine extends CartLineInput {
  key: string;
}
export interface CartLineView extends CartLine {
  item: MenuItem | undefined;
  name: string;
  variantName: string | null;
  price: number;
  isVeg: boolean;
  available: boolean;
}

interface CartCtx {
  lines: CartLine[];
  view: CartLineView[];
  count: number;
  subtotal: number;
  qtyOf: (itemId: string, variantId?: string | null) => number;
  qtyOfItem: (itemId: string) => number;
  add: (itemId: string, variantId?: string | null) => void;
  setQty: (key: string, qty: number) => void;
  dec: (itemId: string, variantId?: string | null) => void;
  clear: () => void;
  replace: (lines: CartLineInput[]) => void;
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

const Ctx = createContext<CartCtx | null>(null);
const keyOf = (itemId: string, variantId?: string | null) => `${itemId}:${variantId ?? ''}`;

function loadLines(): CartLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as CartLine[];
    return Array.isArray(raw) ? raw.filter((l) => l && typeof l.item_id === 'string' && l.qty > 0) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { menu } = useCatalog();
  const [lines, setLines] = useState<CartLine[]>(loadLines);
  const [isOpen, setOpen] = useState(false);

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(lines)); }, [lines]);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) setLines(loadLines()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback((itemId: string, variantId?: string | null) => {
    setLines((ls) => {
      const k = keyOf(itemId, variantId);
      const ex = ls.find((l) => l.key === k);
      if (ex) return ls.map((l) => (l.key === k ? { ...l, qty: Math.min(50, l.qty + 1) } : l));
      return [...ls, { key: k, item_id: itemId, variant_id: variantId ?? null, qty: 1 }];
    });
  }, []);
  const setQty = useCallback((key: string, qty: number) => {
    setLines((ls) => (qty <= 0 ? ls.filter((l) => l.key !== key) : ls.map((l) => (l.key === key ? { ...l, qty: Math.min(50, qty) } : l))));
  }, []);
  const dec = useCallback((itemId: string, variantId?: string | null) => {
    setLines((ls) => {
      // if variant not specified, decrement the most recently added line of this item
      const k = variantId !== undefined ? keyOf(itemId, variantId) : [...ls].reverse().find((l) => l.item_id === itemId)?.key;
      return ls.flatMap((l) => (l.key !== k ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : []));
    });
  }, []);

  const view = useMemo<CartLineView[]>(() => lines.map((l) => {
    const item = menu.find((m) => m.id === l.item_id);
    const v = item?.variants.find((x) => x.id === l.variant_id);
    return {
      ...l, item,
      name: item?.name ?? 'Unavailable item',
      variantName: v?.name ?? null,
      price: v ? v.price : item?.price ?? 0,
      isVeg: item?.is_veg ?? true,
      available: !!item && item.is_available && (!l.variant_id || (!!v && v.is_available)),
    };
  }), [lines, menu]);

  const value = useMemo<CartCtx>(() => ({
    lines, view,
    count: lines.reduce((s, l) => s + l.qty, 0),
    subtotal: view.reduce((s, l) => s + (l.available ? l.price * l.qty : 0), 0),
    qtyOf: (i, v) => lines.find((l) => l.key === keyOf(i, v))?.qty ?? 0,
    qtyOfItem: (i) => lines.filter((l) => l.item_id === i).reduce((s, l) => s + l.qty, 0),
    add, setQty, dec,
    clear: () => setLines([]),
    replace: (ls) => setLines(ls.map((l) => ({ ...l, key: keyOf(l.item_id, l.variant_id) }))),
    isOpen, open: () => setOpen(true), close: () => setOpen(false),
  }), [lines, view, add, setQty, dec, isOpen]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCart outside CartProvider');
  return v;
}
