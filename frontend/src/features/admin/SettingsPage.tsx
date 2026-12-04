import { Crosshair } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { api } from '../../api';
import { useCatalog } from '../../context/CatalogContext';
import type { RestaurantSettings } from '../../types/db';
import { errMsg, hoursLabel } from '../../lib/format';
import { getCurrentPosition, type LatLng } from '../../lib/geo';
import { fieldErrors } from '../../lib/validation';
import { MapPicker } from '../../components/maps';
import { Button, Card, ErrorState, Input, PageLoader, Toggle } from '../../components/ui';
import { PageHeader } from './PageHeader';

const schema = z.object({
  open_time: z.string().regex(/^\d{2}:\d{2}$/), close_time: z.string().regex(/^\d{2}:\d{2}$/),
  delivery_fee: z.coerce.number().min(0), free_delivery_above: z.coerce.number().min(0), min_order: z.coerce.number().min(0),
  delivery_radius_km: z.coerce.number().positive().max(50), gst_percent: z.coerce.number().min(0).max(28),
  packaging_fee: z.coerce.number().min(0), rider_fee_per_delivery: z.coerce.number().min(0),
  prep_time_minutes: z.coerce.number().int('Whole minutes').min(1, 'At least 1 minute').max(180), avg_speed_kmph: z.coerce.number().min(5, 'At least 5 km/h').max(80),
  restaurant_name: z.string().trim().min(2), phone: z.string().trim().max(30), email: z.string().trim().max(100),
  address: z.string().trim().max(300), fssai_no: z.string().trim().max(30), gstin: z.string().trim().max(20),
});
type Form = Record<keyof z.infer<typeof schema>, string>;

export default function SettingsPage() {
  const { settings, loading, error, reload } = useCatalog();
  const [f, setF] = useState<Form | null>(null);
  const [pos, setPos] = useState<LatLng | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState(false);
  useEffect(() => { document.title = 'Settings · VV Admin'; }, []);
  useEffect(() => {
    if (!settings || f) return;
    const s = settings;
    setF({
      open_time: s.open_time.slice(0, 5), close_time: s.close_time.slice(0, 5), delivery_fee: String(s.delivery_fee), free_delivery_above: String(s.free_delivery_above),
      min_order: String(s.min_order), delivery_radius_km: String(s.delivery_radius_km), gst_percent: String(s.gst_percent), packaging_fee: String(s.packaging_fee),
      rider_fee_per_delivery: String(s.rider_fee_per_delivery), prep_time_minutes: String(s.prep_time_minutes ?? 20), avg_speed_kmph: String(s.avg_speed_kmph ?? 20), restaurant_name: s.restaurant_name, phone: s.phone ?? '', email: s.email ?? '', address: s.address ?? '',
      fssai_no: s.fssai_no ?? '', gstin: s.gstin ?? '',
    });
    setPos({ lat: s.lat, lng: s.lng });
  }, [settings, f]);
  const onPick = useCallback((p: LatLng) => setPos(p), []);

  if (loading || (!f && !error)) return <PageLoader />;
  if (error || !settings || !f || !pos) return <ErrorState message={error ?? 'Failed to load'} onRetry={reload} />;

  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const toggleOpen = async (v: boolean) => {
    setToggling(true);
    try { await api.updateSettings({ is_open: v }); await reload(); toast.success(v ? 'Accepting orders' : 'Store closed for orders'); } catch (e) { toast.error(errMsg(e)); } finally { setToggling(false); }
  };
  const save = async () => {
    const p = schema.safeParse(f);
    if (!p.success) { setErrors(fieldErrors(p.error)); toast.error('Please fix the highlighted fields'); return; }
    setErrors({}); setBusy(true);
    try {
      const d = p.data;
      const patch: Partial<RestaurantSettings> = { ...d, phone: d.phone || null, email: d.email || null, address: d.address || null, fssai_no: d.fssai_no || null, gstin: d.gstin || null, lat: pos.lat, lng: pos.lng };
      await api.updateSettings(patch); await reload(); toast.success('Settings saved');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader title="Restaurant settings" />
      <Card className="flex items-center justify-between gap-4 p-5">
        <div>
          <p className="text-lg font-bold">{settings.is_open ? 'Accepting orders' : 'Not accepting orders'}</p>
          <p className="text-sm text-gray-500">Master switch. Orders are also limited to opening hours ({hoursLabel(settings)} IST).</p>
        </div>
        <Toggle checked={settings.is_open} onChange={toggleOpen} disabled={toggling} label="Accepting orders" />
      </Card>

      <Card className="grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-bold sm:col-span-2">Hours &amp; charges</h2>
        <Input label="Opens at (IST)" type="time" value={f.open_time} onChange={set('open_time')} error={errors.open_time} />
        <Input label="Closes at (IST)" type="time" value={f.close_time} onChange={set('close_time')} error={errors.close_time} hint="Can be after midnight, e.g. 01:00. Same as open = 24h." />
        <Input label="Minimum order (₹)" type="number" value={f.min_order} onChange={set('min_order')} error={errors.min_order} />
        <Input label="Delivery fee (₹)" type="number" value={f.delivery_fee} onChange={set('delivery_fee')} error={errors.delivery_fee} />
        <Input label="Free delivery above (₹)" type="number" value={f.free_delivery_above} onChange={set('free_delivery_above')} error={errors.free_delivery_above} />
        <Input label="Packaging fee (₹ per order)" type="number" value={f.packaging_fee} onChange={set('packaging_fee')} error={errors.packaging_fee} />
        <Input label="GST %" type="number" step="0.5" value={f.gst_percent} onChange={set('gst_percent')} error={errors.gst_percent} hint="Restaurants: usually 5% (no ITC)" />
        <Input label="Rider payout per delivery (₹)" type="number" value={f.rider_fee_per_delivery} onChange={set('rider_fee_per_delivery')} error={errors.rider_fee_per_delivery} />
        <Input label="Food preparation time (minutes)" type="number" value={f.prep_time_minutes} onChange={set('prep_time_minutes')} error={errors.prep_time_minutes} hint="Customers see a “Food ready in mm:ss” countdown from when you accept. Slower dishes (menu prep time) extend it." />
        <Input label="Average rider speed (km/h)" type="number" value={f.avg_speed_kmph} onChange={set('avg_speed_kmph')} error={errors.avg_speed_kmph} hint="Used for the delivery countdown: 5 min + distance at this speed." />
      </Card>

      <Card className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Kitchen location &amp; delivery radius</h2>
          <Button size="sm" variant="outline" onClick={async () => { try { setPos(await getCurrentPosition()); } catch (e) { toast.error(errMsg(e)); } }}><Crosshair className="h-4 w-4" /> Use my location</Button>
        </div>
        <Input label="Delivery radius (km)" type="number" step="0.5" value={f.delivery_radius_km} onChange={set('delivery_radius_km')} error={errors.delivery_radius_km} />
        <MapPicker value={pos} onChange={onPick} restaurant={pos} radiusKm={Number(f.delivery_radius_km) || 0} className="h-72" />
        <p className="text-xs text-gray-500">Drag the pin to your kitchen. {pos.lat.toFixed(5)}, {pos.lng.toFixed(5)}</p>
      </Card>

      <Card className="grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-bold sm:col-span-2">Business details (footer, bills, policy pages)</h2>
        <Input label="Restaurant name" value={f.restaurant_name} onChange={set('restaurant_name')} error={errors.restaurant_name} />
        <Input label="Phone" value={f.phone} onChange={set('phone')} />
        <Input label="Email" value={f.email} onChange={set('email')} />
        <Input label="Address" value={f.address} onChange={set('address')} />
        <Input label="FSSAI licence no." value={f.fssai_no} onChange={set('fssai_no')} />
        <Input label="GSTIN" value={f.gstin} onChange={set('gstin')} />
      </Card>
      <div className="sticky bottom-4 flex justify-end"><Button size="lg" loading={busy} onClick={save}>Save settings</Button></div>
    </div>
  );
}
