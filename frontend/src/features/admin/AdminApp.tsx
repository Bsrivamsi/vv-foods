import clsx from 'clsx';
import { BarChart3, Bike, ClipboardList, ExternalLink, KeyRound, LayoutGrid, LogOut, Settings, Tag, UserCog, Users, UtensilsCrossed } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCatalog } from '../../context/CatalogContext';
import { PageLoader } from '../../components/ui';
import OrdersBoard from './OrdersBoard';

const MenuPage = lazy(() => import('./MenuPage'));
const CategoriesPage = lazy(() => import('./CategoriesPage'));
const CouponsPage = lazy(() => import('./CouponsPage'));
const RidersPage = lazy(() => import('./RidersPage'));
const CustomersPage = lazy(() => import('./CustomersPage'));
const SettingsPage = lazy(() => import('./SettingsPage'));
const ReportsPage = lazy(() => import('./ReportsPage'));
const AccountPage = lazy(() => import('./AccountPage'));

const NAV = [
  { to: '/admin', label: 'Orders', icon: ClipboardList, end: true },
  { to: '/admin/menu', label: 'Menu', icon: UtensilsCrossed },
  { to: '/admin/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/admin/coupons', label: 'Coupons', icon: Tag },
  { to: '/admin/riders', label: 'Riders', icon: Bike },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
  { to: '/admin/account', label: 'My account', icon: UserCog },
];

export default function AdminApp() {
  const { profile, signOut } = useAuth();
  const { openNow } = useCatalog();
  const nav = useNavigate();
  return (
    <div className="min-h-screen bg-gray-50 lg:flex">
      <aside className="no-print hidden w-60 shrink-0 flex-col bg-ink text-stone-300 lg:flex">
        <div className="px-5 py-5">
          <Link to="/admin" className="font-display text-2xl font-extrabold text-white">VV Foods</Link>
          <p className="text-xs text-stone-400">Restaurant dashboard</p>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx('flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold', isActive ? 'bg-brand-500 text-white' : 'text-stone-300 hover:bg-white/10 hover:text-white')}>
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-2 border-t border-white/10 p-4 text-xs">
          <p className="flex items-center gap-2"><span className={clsx('h-2 w-2 rounded-full', openNow ? 'bg-green-400' : 'bg-red-400')} /> {openNow ? 'Accepting orders' : 'Closed'}</p>
          <p className="truncate text-stone-400">{profile?.full_name || profile?.email}</p>
          <Link to="/admin/account" className="flex items-center gap-1 hover:text-white"><KeyRound className="h-3 w-3" /> Change password</Link>
          <Link to="/" className="flex items-center gap-1 hover:text-white"><ExternalLink className="h-3 w-3" /> View store</Link>
          <button onClick={async () => { await signOut(); nav('/'); }} className="flex items-center gap-1 hover:text-white"><LogOut className="h-3 w-3" /> Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 border-b bg-white lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Link to="/admin" className="font-display text-xl font-extrabold text-ink">VV Admin</Link>
            <div className="flex items-center gap-2">
              <span className={clsx('rounded-full px-2 py-0.5 text-xs font-bold', openNow ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700')}>{openNow ? 'Open' : 'Closed'}</span>
              <Link to="/" aria-label="View store" className="rounded-full p-2 text-gray-600 hover:bg-gray-100"><ExternalLink className="h-4 w-4" /></Link>
              <button onClick={async () => { await signOut(); nav('/'); }} className="flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-800 hover:bg-gray-200"><LogOut className="h-4 w-4" /> Sign out</button>
            </div>
          </div>
          <nav className="scrollbar-none flex gap-1 overflow-x-auto px-3 pb-2">
            {NAV.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx('whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold', isActive ? 'bg-brand-500 text-white' : 'bg-gray-100 text-gray-700')}>{label}</NavLink>
            ))}
          </nav>
        </header>
        <main className="p-4 lg:p-6">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route index element={<OrdersBoard />} />
              <Route path="menu" element={<MenuPage />} />
              <Route path="categories" element={<CategoriesPage />} />
              <Route path="coupons" element={<CouponsPage />} />
              <Route path="riders" element={<RidersPage />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="account" element={<AccountPage />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
