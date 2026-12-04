import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../../context/CatalogContext';
import { hoursLabel } from '../../lib/format';
import { Logo } from './CustomerLayout';

export function Footer() {
  const { settings } = useCatalog();
  return (
    <footer className="no-print mt-16 bg-ink pb-24 text-stone-300 sm:pb-0">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-stone-400">Authentic Hyderabadi &amp; Indian kitchen. Slow-cooked dum biryani, tandoor and home-style curries, delivered hot by our own riders.</p>
          {settings && <p className="mt-4 inline-flex items-center gap-2 text-sm"><Clock className="h-4 w-4 text-saffron-300" /> {hoursLabel(settings)} (IST)</p>}
        </div>
        <div className="space-y-2.5 text-sm">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-white">Contact</p>
          {settings?.address && <p className="flex gap-2 text-stone-400"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-saffron-300" /> {settings.address}</p>}
          {settings?.phone && <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-saffron-300" /><a className="hover:text-white" href={`tel:${settings.phone.replace(/\s/g, '')}`}>{settings.phone}</a></p>}
          {settings?.email && <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-saffron-300" /><a className="hover:text-white" href={`mailto:${settings.email}`}>{settings.email}</a></p>}
        </div>
        <div className="text-sm">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-white">Policies</p>
          <ul className="space-y-2.5">
            <li><Link className="hover:text-white" to="/terms">Terms &amp; Conditions</Link></li>
            <li><Link className="hover:text-white" to="/privacy">Privacy Policy</Link></li>
            <li><Link className="hover:text-white" to="/refund">Refund &amp; Cancellation</Link></li>
            <li><Link className="hover:text-white" to="/contact">Contact us</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-5 text-xs text-stone-500 sm:flex-row sm:justify-between sm:px-6">
          <span>© {new Date().getFullYear()} VV Foods. All prices in INR.</span>
          <span>{settings?.fssai_no && <>FSSAI Lic. No: {settings.fssai_no}</>}{settings?.gstin && <> · GSTIN: {settings.gstin}</>}</span>
        </div>
      </div>
    </footer>
  );
}
