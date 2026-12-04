import clsx from 'clsx';
import { Bike, Clock, LayoutList, MapPin, Search, Star, Ticket, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useCatalog } from '../../context/CatalogContext';
import { fmtClock, hoursLabel, imgUrl, inr } from '../../lib/format';
import { ErrorState, PageLoader, Toggle, VegDot } from '../../components/ui';
import type { Category } from '../../types/db';
import { BestsellerCard, MenuItemCard } from './MenuItemCard';

const HEADER_OFFSET = 150; // sticky header + filter bar height

export default function HomePage() {
  const { settings, categories, menu, offers, loading, error, reload, openNow } = useCatalog();
  const [q, setQ] = useState('');
  const [vegOnly, setVegOnly] = useState(() => localStorage.getItem('vv-veg-only') === '1');
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [inMenu, setInMenu] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => { localStorage.setItem('vv-veg-only', vegOnly ? '1' : '0'); }, [vegOnly]);
  useEffect(() => { document.title = 'VV Foods — Order Biryani, Tandoor & Indian Food Online in Hyderabad'; }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return menu.filter((m) => (!vegOnly || m.is_veg) && (!term || m.name.toLowerCase().includes(term) || m.description.toLowerCase().includes(term)));
  }, [menu, q, vegOnly]);

  const cats = categories.filter((c) => c.is_active && filtered.some((m) => m.category_id === c.id));
  const countOf = (c: Category) => filtered.filter((m) => m.category_id === c.id).length;
  const bestsellers = filtered.filter((m) => m.is_bestseller && m.is_available);

  // scroll-spy: highlight the category in view
  useEffect(() => {
    const obs = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setActiveCat(vis.target.getAttribute('data-cat'));
    }, { rootMargin: `-${HEADER_OFFSET + 10}px 0px -55% 0px` });
    Object.values(sectionRefs.current).forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, [cats.length, q, vegOnly]);

  // show the floating "Menu" button only once the visitor reaches the menu
  useEffect(() => {
    const onScroll = () => {
      const el = document.getElementById('menu');
      setInMenu(!!el && el.getBoundingClientRect().top < 200);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [loading]);

  // keep the active tab visible in the horizontal tab bar
  useEffect(() => {
    if (!activeCat || !tabsRef.current) return;
    const el = tabsRef.current.querySelector<HTMLElement>(`[data-tab="${activeCat}"]`);
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [activeCat]);

  const jump = (id: string) => {
    setSheet(false);
    const el = sectionRefs.current[id];
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET, behavior: 'smooth' });
  };
  const toMenu = () => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });

  if (loading) return <PageLoader label="Loading menu…" />;
  if (error || !settings) return <ErrorState message={error ?? 'Could not load the menu'} onRetry={reload} />;

  return (
    <div>
      {/* ---------- Hero ---------- */}
      <section className="relative isolate overflow-hidden bg-ink">
        <img src={imgUrl('images/hero.webp')!} alt="" aria-hidden className="absolute inset-0 -z-10 h-full w-full object-cover object-right" fetchPriority="high" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-black/55 to-black/10" />
        <div className="mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 sm:pb-20 sm:pt-24 lg:pb-28 lg:pt-28">
          <span className={clsx('inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold backdrop-blur',
            openNow ? 'bg-green-500/20 text-green-200 ring-1 ring-green-400/40' : 'bg-red-500/20 text-red-100 ring-1 ring-red-400/40')}>
            <span className={clsx('h-2 w-2 rounded-full', openNow ? 'animate-pulse bg-green-400' : 'bg-red-400')} />
            {openNow ? 'Open now · taking orders' : settings.is_open ? `Closed · opens at ${fmtClock(settings.open_time)}` : 'Not taking orders right now'}
          </span>
          <h1 className="text-balance mt-4 max-w-2xl text-4xl font-extrabold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
            Hyderabad's favourite <span className="text-saffron-300">dum biryani</span>, delivered hot.
          </h1>
          <p className="mt-4 max-w-lg text-base text-stone-200 sm:text-lg">Biryani, tandoor, curries and dosas from our kitchen in Madhapur — brought to your door by our own riders.</p>

          <form onSubmit={(e) => { e.preventDefault(); toMenu(); }} className="mt-7 flex max-w-xl items-center gap-2 rounded-2xl bg-white p-1.5 shadow-lift">
            <Search className="ml-3 h-5 w-5 shrink-0 text-stone-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search biryani, paneer, dosa…" aria-label="Search the menu"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink placeholder:text-stone-400 focus:outline-none" />
            <button className="rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-600">Order now</button>
          </form>

          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-200">
            <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-saffron-300" /> {hoursLabel(settings)}</span>
            <span className="inline-flex items-center gap-1.5"><Bike className="h-4 w-4 text-saffron-300" /> Free delivery above {inr(settings.free_delivery_above)}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-saffron-300" /> Within {settings.delivery_radius_km} km</span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* ---------- Offers ---------- */}
        {offers.length > 0 && (
          <section aria-label="Offers" className="scrollbar-none -mx-4 mt-6 flex gap-3 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
            {offers.map((o) => (
              <button key={o.id} onClick={() => { void navigator.clipboard?.writeText(o.code); toast.success(`${o.code} copied — apply it at checkout`); }}
                className="flex min-w-[260px] items-center gap-3 rounded-2xl border border-dashed border-brand-300 bg-gradient-to-r from-brand-50 to-white px-4 py-3 text-left transition hover:border-brand-500">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white"><Ticket className="h-5 w-5" /></span>
                <span>
                  <span className="block text-sm font-extrabold text-ink">{o.type === 'flat' ? `₹${o.value} OFF` : `${o.value}% OFF`}</span>
                  <span className="block text-xs text-ink-muted">{o.description || `On orders above ${inr(o.min_order)}`}</span>
                  <span className="mt-0.5 block text-xs font-bold tracking-wide text-brand-600">USE {o.code}</span>
                </span>
              </button>
            ))}
          </section>
        )}

        {/* ---------- Category circles ---------- */}
        <section className="mt-10" aria-labelledby="cats-h">
          <h2 id="cats-h" className="text-xl font-extrabold text-ink sm:text-2xl">What are you craving?</h2>
          <div className="scrollbar-none -mx-4 mt-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:gap-6 sm:px-6">
            {categories.filter((c) => c.is_active).map((c) => {
              const has = cats.some((x) => x.id === c.id);
              return (
                <button key={c.id} onClick={() => has && jump(c.id)} disabled={!has}
                  className="group flex w-20 shrink-0 flex-col items-center gap-2 disabled:opacity-40 sm:w-24">
                  <span className="relative block h-20 w-20 overflow-hidden rounded-full bg-stone-100 ring-2 ring-transparent ring-offset-2 ring-offset-cream transition group-hover:ring-brand-400 sm:h-24 sm:w-24">
                    {c.image ? <img src={imgUrl(c.image)!} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
                      : <span className="flex h-full items-center justify-center text-2xl font-extrabold text-brand-300">{c.name[0]}</span>}
                  </span>
                  <span className="text-center text-xs font-semibold leading-tight text-ink-soft sm:text-sm">{c.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ---------- Bestsellers ---------- */}
        {!q && bestsellers.length > 0 && (
          <section className="mt-10" aria-labelledby="bs">
            <h2 id="bs" className="flex items-center gap-2 text-xl font-extrabold text-ink sm:text-2xl"><Star className="h-5 w-5 fill-saffron-400 text-saffron-400" /> Bestsellers</h2>
            <p className="text-sm text-ink-muted">The dishes Hyderabad orders again and again.</p>
            <div className="scrollbar-none -mx-4 mt-4 flex gap-4 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6">
              {bestsellers.map((m) => <BestsellerCard key={m.id} item={m} />)}
            </div>
          </section>
        )}
      </div>

      {/* ---------- Menu ---------- */}
      <div id="menu" className="mx-auto mt-8 max-w-7xl px-4 sm:px-6">
        {/* sticky filter bar */}
        <div className="sticky top-16 z-20 -mx-4 border-b border-stone-200 bg-cream/95 px-4 pb-3 pt-3 backdrop-blur sm:-mx-6 sm:px-6">
          <div className="flex items-center gap-3">
            <h2 className="hidden text-2xl font-extrabold text-ink lg:block lg:w-56">Menu</h2>
            <label className="relative flex-1">
              <span className="sr-only">Search the menu</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the menu" type="search"
                className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-9 text-sm shadow-sm focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100" />
              {q && <button onClick={() => setQ('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:bg-stone-100" aria-label="Clear search"><X className="h-4 w-4" /></button>}
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 shadow-sm">
              <VegDot veg />
              <span className="hidden text-sm font-semibold text-ink-soft sm:inline">Veg only</span>
              <Toggle checked={vegOnly} onChange={setVegOnly} label="Veg only" size="sm" />
            </div>
          </div>
          {/* category tabs (mobile / tablet) */}
          <nav ref={tabsRef} aria-label="Menu categories" className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:hidden">
            {cats.map((c) => (
              <button key={c.id} data-tab={c.id} onClick={() => jump(c.id)}
                className={clsx('whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold transition',
                  activeCat === c.id ? 'bg-ink text-white' : 'bg-white text-ink-soft ring-1 ring-stone-200 hover:ring-stone-300')}>
                {c.name}
              </button>
            ))}
          </nav>
        </div>

        <div className="lg:flex lg:gap-8">
          {/* category sidebar (desktop) */}
          <aside className="hidden lg:block lg:w-56 lg:shrink-0">
            <nav aria-label="Menu categories" className="sticky top-[150px] mt-6 space-y-1">
              {cats.map((c) => (
                <button key={c.id} onClick={() => jump(c.id)}
                  className={clsx('flex w-full items-center justify-between rounded-xl border-l-4 px-3 py-2.5 text-left text-sm font-semibold transition',
                    activeCat === c.id ? 'border-brand-500 bg-white text-brand-600 shadow-card' : 'border-transparent text-ink-soft hover:bg-white/70')}>
                  <span>{c.name}</span>
                  <span className={clsx('rounded-full px-2 py-0.5 text-xs', activeCat === c.id ? 'bg-brand-50 text-brand-600' : 'bg-stone-100 text-ink-muted')}>{countOf(c)}</span>
                </button>
              ))}
            </nav>
          </aside>

          <div className="min-w-0 flex-1 pb-6">
            {cats.length === 0 ? (
              <div className="py-20 text-center">
                <p className="text-lg font-bold text-ink">No dishes match “{q}”{vegOnly && ' in veg'}</p>
                <button onClick={() => { setQ(''); setVegOnly(false); }} className="mt-2 text-sm font-semibold text-brand-600 hover:underline">Clear filters</button>
              </div>
            ) : cats.map((c) => (
              <section key={c.id} data-cat={c.id} ref={(el) => { sectionRefs.current[c.id] = el; }} className="pt-8" aria-labelledby={`cat-${c.id}`}>
                <div className="mb-4 flex items-baseline gap-3">
                  <h2 id={`cat-${c.id}`} className="text-xl font-extrabold text-ink sm:text-2xl">{c.name}</h2>
                  <span className="text-sm font-medium text-ink-muted">{countOf(c)} {countOf(c) === 1 ? 'dish' : 'dishes'}</span>
                </div>
                <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-3">
                  {filtered.filter((m) => m.category_id === c.id).map((m) => <MenuItemCard key={m.id} item={m} />)}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>

      {/* ---------- Floating menu button + category sheet (mobile) ---------- */}
      {cats.length > 1 && inMenu && (
        <button onClick={() => setSheet(true)}
          className="no-print fixed bottom-24 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-bold text-white shadow-lift sm:bottom-6 lg:hidden">
          <LayoutList className="h-4 w-4" /> Menu
        </button>
      )}
      {sheet && (
        <div className="fixed inset-0 z-40 flex items-end justify-end bg-black/40 p-4 lg:hidden" onClick={() => setSheet(false)}>
          <div className="mb-20 w-72 overflow-hidden rounded-2xl bg-ink py-2 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {cats.map((c) => (
              <button key={c.id} onClick={() => jump(c.id)} className={clsx('flex w-full items-center justify-between px-5 py-2.5 text-left text-sm', activeCat === c.id ? 'font-bold text-saffron-300' : 'text-stone-200 hover:bg-white/10')}>
                <span>{c.name}</span><span className="text-xs text-stone-400">{countOf(c)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
