import clsx from 'clsx';
import { History, ListChecks, LogOut, ShoppingBag, UserCog } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { errMsg } from '../../lib/format';
import { Toggle } from '../../components/ui';
import DeliveryHome from './DeliveryHome';
import DeliveryOrderPage from './DeliveryOrderPage';
import DeliveryHistory from './DeliveryHistory';
import StaffOrderPage from './StaffOrderPage';
import StaffOrdersList from './StaffOrdersList';
import DeliveryAccount from './DeliveryAccount';

export default function DeliveryApp() {
  const { profile, signOut } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [online, setOnline] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { void api.getMyRiderStatus().then((s) => setOnline(!!s?.is_online)).catch(() => setOnline(false)); }, []);
  useEffect(() => { document.title = 'VV Delivery'; }, []);
  // heartbeat so the admin sees "last seen"
  useEffect(() => {
    if (!online) return;
    const t = setInterval(() => { void api.setOnline(true).catch(() => undefined); }, 120_000);
    return () => clearInterval(t);
  }, [online]);

  const toggle = async (v: boolean) => {
    setBusy(true);
    try { await api.setOnline(v); setOnline(v); toast.success(v ? 'You are online — new deliveries can be assigned' : 'You are offline'); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-gray-50">
      <header className="sticky top-0 z-30 bg-ink px-4 pb-3 pt-4 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-brand-200">VV Foods Delivery</p>
            <p className="font-bold">{profile?.full_name || 'Delivery partner'}</p>
          </div>
          <button onClick={async () => { await signOut(); nav('/login'); }} aria-label="Sign out" className="rounded-full p-2 hover:bg-brand-600"><LogOut className="h-5 w-5" /></button>
        </div>
        <div className={clsx('mt-3 flex items-center justify-between rounded-2xl px-4 py-3', online ? 'bg-green-600' : 'bg-brand-600')}>
          <span className="font-semibold">{online == null ? '…' : online ? 'You are ONLINE' : 'You are OFFLINE'}</span>
          <Toggle checked={!!online} onChange={toggle} disabled={busy || online == null} label="Online" />
        </div>
      </header>
      <main className="flex-1 p-4 pb-24">
        <Routes>
          <Route index element={<DeliveryHome online={!!online} />} />
          <Route path="order/:id" element={<DeliveryOrderPage />} />
          <Route path="history" element={<DeliveryHistory />} />
          <Route path="staff" element={<StaffOrderPage />} />
          <Route path="staff-orders" element={<StaffOrdersList />} />
          <Route path="account" element={<DeliveryAccount />} />
        </Routes>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md border-t bg-white pb-safe">
        {[
          { to: '/delivery', label: 'Deliveries', icon: ListChecks, end: true },
          { to: '/delivery/staff', label: 'Staff food', icon: ShoppingBag },
          { to: '/delivery/history', label: 'Earnings', icon: History },
          { to: '/delivery/account', label: 'Account', icon: UserCog },
        ].map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx('flex flex-1 flex-col items-center py-2 text-xs font-semibold', isActive || (to === '/delivery/staff' && pathname.startsWith('/delivery/staff')) ? 'text-brand-700' : 'text-gray-500')}>
            <Icon className="h-5 w-5" /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
