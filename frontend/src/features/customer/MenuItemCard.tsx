import clsx from 'clsx';
import { Clock, Flame, Plus } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '../../context/CartContext';
import { imgUrl, inr } from '../../lib/format';
import type { MenuItem } from '../../types/db';
import { Button, Modal, QtyStepper, VegDot } from '../../components/ui';

export function VariantPicker({ item, open, onClose }: { item: MenuItem; open: boolean; onClose: () => void }) {
  const cart = useCart();
  const options = item.variants.filter((v) => v.is_available);
  const [sel, setSel] = useState(options[0]?.id ?? '');
  const img = imgUrl(item.image_url);
  return (
    <Modal open={open} onClose={onClose} title={item.name}
      footer={<Button block size="lg" onClick={() => { cart.add(item.id, sel); onClose(); }} disabled={!sel}>Add to cart · {inr(options.find((o) => o.id === sel)?.price ?? 0)}</Button>}>
      {img && <img src={img} alt={item.name} className="mb-4 aspect-[16/9] w-full rounded-2xl object-cover" />}
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-ink-soft">Choose a portion</legend>
        <div className="space-y-2">
          {options.map((v) => (
            <label key={v.id} className={clsx('flex cursor-pointer items-center justify-between rounded-xl border-2 px-4 py-3 transition', sel === v.id ? 'border-brand-500 bg-brand-50' : 'border-stone-200 hover:border-stone-300')}>
              <span className="flex items-center gap-3">
                <input type="radio" name="variant" value={v.id} checked={sel === v.id} onChange={() => setSel(v.id)} className="h-4 w-4 accent-brand-500" />
                <span className="font-semibold">{v.name}</span>
              </span>
              <span className="font-bold">{inr(v.price)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </Modal>
  );
}

function Spice({ level }: { level: number }) {
  if (!level) return null;
  return (
    <span className="inline-flex items-center" title={`Spice level ${level}/3`} aria-label={`Spice level ${level} of 3`}>
      {Array.from({ length: 3 }, (_, i) => (
        <Flame key={i} className={clsx('h-3.5 w-3.5', i < level ? 'fill-red-500 text-red-500' : 'text-stone-300')} />
      ))}
    </span>
  );
}

/** Add button / quantity stepper used on every dish card. */
function AddControl({ item, disabled }: { item: MenuItem; disabled?: boolean }) {
  const cart = useCart();
  const [picker, setPicker] = useState(false);
  const hasVariants = item.variants.some((v) => v.is_available);
  const qty = cart.qtyOfItem(item.id);
  const add = () => (hasVariants ? setPicker(true) : cart.add(item.id, null));
  return (
    <>
      {!item.is_available ? (
        <span className="rounded-xl bg-stone-100 px-3 py-2 text-xs font-bold uppercase tracking-wide text-stone-500">Sold out</span>
      ) : qty > 0 ? (
        <QtyStepper qty={qty} onInc={add} onDec={() => cart.dec(item.id)} disabled={disabled} />
      ) : (
        <button onClick={add} disabled={disabled} aria-label={`Add ${item.name}`}
          className="inline-flex h-9 items-center gap-1 rounded-xl border-2 border-brand-500 bg-white px-4 text-sm font-extrabold uppercase tracking-wide text-brand-600 transition hover:bg-brand-500 hover:text-white disabled:opacity-50">
          Add <Plus className="h-4 w-4" strokeWidth={3} />
        </button>
      )}
      {picker && <VariantPicker item={item} open={picker} onClose={() => setPicker(false)} />}
    </>
  );
}

/** Photo-first dish card for the menu grid. */
export function MenuItemCard({ item, disabled }: { item: MenuItem; disabled?: boolean }) {
  const hasVariants = item.variants.some((v) => v.is_available);
  const minPrice = hasVariants ? Math.min(...item.variants.filter((v) => v.is_available).map((v) => v.price)) : item.price;
  const soldOut = !item.is_available;
  const img = imgUrl(item.image_url);

  return (
    <article className={clsx('group flex flex-row-reverse overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lift min-[480px]:flex-col', soldOut && 'opacity-70')}>
      {/* photo: square thumbnail on the right on small phones, full-width on top from 480px */}
      <div className="relative m-3 h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-saffron-100 to-brand-100 min-[480px]:m-0 min-[480px]:aspect-[4/3] min-[480px]:h-auto min-[480px]:w-full min-[480px]:rounded-none">
        {img ? (
          <img src={img} alt={item.name} loading="lazy" width={480} height={360}
            className={clsx('h-full w-full object-cover transition duration-500 group-hover:scale-105', soldOut && 'grayscale')} />
        ) : (
          <span className="flex h-full items-center justify-center text-5xl font-extrabold text-brand-200">{item.name[0]}</span>
        )}
        <div className="absolute left-2 top-2 flex items-center gap-1.5 min-[480px]:left-3 min-[480px]:top-3">
          <VegDot veg={item.is_veg} className="shadow" />
          {item.is_bestseller && (
            <span className="hidden rounded-md bg-saffron-400 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-ink shadow min-[480px]:inline">Bestseller</span>
          )}
        </div>
        {soldOut && <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-1 text-center text-[11px] font-bold uppercase tracking-wider text-white">Sold out</span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-4 pr-1 min-[480px]:pr-4">
        {item.is_bestseller && <span className="mb-1 text-[11px] font-extrabold uppercase tracking-wide text-saffron-600 min-[480px]:hidden">★ Bestseller</span>}
        <h3 className="text-[15px] font-bold leading-snug text-ink">{item.name}</h3>
        <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-muted">{item.description}</p>
        <div className="mt-2 flex items-center gap-3 text-xs text-ink-muted">
          <Spice level={item.spice_level} />
          {item.prep_minutes > 0 && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {item.prep_minutes} min</span>}
        </div>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-3 min-[480px]:pt-4">
          <div>
            {hasVariants && <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">from</p>}
            <p className="text-lg font-extrabold leading-none text-ink">{inr(minPrice)}</p>
          </div>
          <div className="flex flex-col items-end">
            <AddControl item={item} disabled={disabled} />
            {hasVariants && !soldOut && <span className="mt-1 text-[10px] text-ink-muted">Half / Full</span>}
          </div>
        </div>
      </div>
    </article>
  );
}

/** Compact horizontal card for the Bestsellers rail. */
export function BestsellerCard({ item }: { item: MenuItem }) {
  const hasVariants = item.variants.some((v) => v.is_available);
  const minPrice = hasVariants ? Math.min(...item.variants.filter((v) => v.is_available).map((v) => v.price)) : item.price;
  const img = imgUrl(item.image_url);
  return (
    <article className="group relative w-64 shrink-0 overflow-hidden rounded-2xl bg-ink shadow-card sm:w-72">
      {img && <img src={img} alt={item.name} loading="lazy" className="h-44 w-full object-cover opacity-90 transition duration-500 group-hover:scale-105" />}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
      <div className="absolute left-3 top-3"><VegDot veg={item.is_veg} className="shadow" /></div>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3.5">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-white">{item.name}</h3>
          <p className="text-sm font-semibold text-saffron-300">{hasVariants && 'from '}{inr(minPrice)}</p>
        </div>
        <AddControl item={item} />
      </div>
    </article>
  );
}
