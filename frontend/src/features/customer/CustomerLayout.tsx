import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, MapPin, Package, ShoppingBag, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useCatalog } from '../../context/CatalogContext';
import { inr } from '../../lib/format';
import { CartDrawer } from './CartDrawer';
import { Footer } from './Footer';

export function Logo({ light }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="VV Foods home">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-base font-extrabold tracking-tight text-white shadow-md shadow-brand-500/30">VV</span>
      <span className="leading-none">
        <span className={`block text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>VV Foods</span>
        <span className={`block text-[11px] font-medium ${light ? 'text-stone-300' : 'text-ink-muted'}`}>Hyderabad · since day one</span>
      </span>
    </Link>
  );
}

function AccountMenu() {
  const { user, profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  if (!user) return (
    <div className="flex items-center gap-1">
      <Link to="/login" className="rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-stone-100">Sign in</Link>
      <Link to="/register" className="hidden rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold text-ink hover:bg-stone-50 sm:block">Create account</Link>
    </div>
  );
  const name = profile?.full_name?.split(' ')[0] || 'Account';
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-stone-100" aria-haspopup="menu" aria-expanded={open}>
        <User className="h-4 w-4" /> <span className="hidden sm:inline">{name}</span> <ChevronDown className="h-4 w-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-stone-200 bg-white py-1.5 shadow-lift" onClick={() => setOpen(false)}>
          {profile?.role === 'admin' && <Link role="menuitem" to="/admin" className="block px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-gray-50">Admin dashboard</Link>}
          {profile?.role === 'delivery' && <Link role="menuitem" to="/delivery" className="block px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-gray-50">Delivery app</Link>}
          <Link role="menuitem" to="/orders" className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50"><Package className="h-4 w-4" /> My orders</Link>
          <Link role="menuitem" to="/addresses" className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50"><MapPin className="h-4 w-4" /> Addresses</Link>
          <Link role="menuitem" to="/profile" className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50"><User className="h-4 w-4" /> Profile</Link>
          <button role="menuitem" onClick={async () => { await signOut(); nav('/'); }} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 hover:bg-gray-50"><LogOut className="h-4 w-4" /> Sign out</button>
        </div>
      )}
    </div>
  );
}

export function CustomerLayout() {
  const cart = useCart();
  const { openNow } = useCatalog();
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const showBar = cart.count > 0 && !['/checkout'].includes(loc.pathname);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <header className="no-print sticky top-0 z-30 border-b border-stone-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-1">
            <NavLink to="/orders" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-stone-100 sm:block">Orders</NavLink>
            <AccountMenu />
            <button onClick={cart.open} className="relative flex items-center gap-2 rounded-xl bg-brand-500 px-3.5 py-2 text-sm font-bold text-white shadow-md shadow-brand-500/25 hover:bg-brand-600" aria-label={`Cart, ${cart.count} items`}>
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              {cart.count > 0 && <span className="rounded-full bg-white px-1.5 text-xs font-extrabold text-brand-600">{cart.count}</span>}
            </button>
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      {showBar && (
        <div className="no-print fixed inset-x-0 bottom-0 z-30 p-3 pb-safe sm:hidden">
          <button onClick={cart.open} className="flex w-full items-center justify-between rounded-2xl bg-brand-500 px-4 py-3.5 font-bold text-white shadow-lift">
            <span>{cart.count} item{cart.count > 1 ? 's' : ''} · {inr(cart.subtotal)}</span>
            <span className="flex items-center gap-1">{openNow ? 'View cart' : 'Closed now'} <ShoppingBag className="h-4 w-4" /></span>
          </button>
        </div>
      )}
      <CartDrawer />
    </div>
  );
}
