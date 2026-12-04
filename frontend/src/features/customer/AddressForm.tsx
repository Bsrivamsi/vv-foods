import { Crosshair } from 'lucide-react';
import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useCatalog } from '../../context/CatalogContext';
import type { Address } from '../../types/db';
import { distanceKm, getCurrentPosition, reverseGeocode, type LatLng } from '../../lib/geo';
import { errMsg } from '../../lib/format';
import { addressSchema, fieldErrors } from '../../lib/validation';
import { MapPicker } from '../../components/maps';
import { Button, Input, Modal } from '../../components/ui';

export function AddressFormModal({ open, onClose, onSaved, initial }: {
  open: boolean; onClose: () => void; onSaved: (a: Address) => void; initial?: Address | null;
}) {
  const { settings } = useCatalog();
  const restaurant = { lat: settings?.lat ?? 17.4483, lng: settings?.lng ?? 78.3915 };
  const [pos, setPos] = useState<LatLng>(initial ? { lat: initial.lat, lng: initial.lng } : restaurant);
  const [moved, setMoved] = useState(!!initial);
  const [label, setLabel] = useState(initial?.label ?? 'Home');
  const [line, setLine] = useState(initial?.line ?? '');
  const [landmark, setLandmark] = useState(initial?.landmark ?? '');
  const [isDefault, setIsDefault] = useState(initial?.is_default ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);

  const dist = distanceKm(restaurant, pos);
  const outside = settings ? dist > settings.delivery_radius_km : false;
  const onPick = useCallback((p: LatLng) => { setPos(p); setMoved(true); }, []);

  const locate = async () => {
    setLocating(true);
    try {
      const p = await getCurrentPosition();
      setPos(p); setMoved(true);
      if (!line.trim()) {
        const name = await reverseGeocode(p);
        if (name) setLine(name);
      }
    } catch (e) {
      toast.error(errMsg(e));
    } finally { setLocating(false); }
  };

  const save = async () => {
    const parsed = addressSchema.safeParse({ label, line, landmark });
    if (!parsed.success) { setErrors(fieldErrors(parsed.error)); return; }
    if (!moved) { setErrors({ map: 'Drop the pin on your exact location (tap the map or use your location).' }); return; }
    setErrors({});
    setBusy(true);
    try {
      const saved = await api.saveAddress({
        id: initial?.id, label: parsed.data.label, line: parsed.data.line, landmark: parsed.data.landmark || null,
        lat: pos.lat, lng: pos.lng, is_default: isDefault,
      });
      toast.success('Address saved');
      onSaved(saved);
    } catch (e) {
      toast.error(errMsg(e));
    } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit address' : 'Add delivery address'} wide
      footer={<Button block loading={busy} onClick={save}>Save address</Button>}>
      <div className="space-y-4">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-gray-700">Pin your location</p>
            <Button size="sm" variant="outline" onClick={locate} loading={locating}><Crosshair className="h-4 w-4" /> Use my location</Button>
          </div>
          {settings && <MapPicker value={pos} onChange={onPick} restaurant={restaurant} radiusKm={settings.delivery_radius_km} />}
          <p className={`mt-2 text-xs ${outside ? 'font-semibold text-red-600' : 'text-gray-500'}`}>
            {outside ? `This pin is ${dist.toFixed(1)} km away — outside our ${settings?.delivery_radius_km} km delivery area.` : `Drag the pin or tap the map. ${dist.toFixed(1)} km from VV Foods.`}
          </p>
          {errors.map && <p className="text-xs text-red-600" role="alert">{errors.map}</p>}
        </div>
        <div className="flex gap-2">
          {['Home', 'Work', 'Other'].map((l) => (
            <button key={l} type="button" onClick={() => setLabel(l)} className={`rounded-full border px-3 py-1 text-sm font-semibold ${label === l ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-200'}`}>{l}</button>
          ))}
        </div>
        <Input label="Label" value={label} onChange={(e) => setLabel(e.target.value)} error={errors.label} maxLength={30} />
        <Input label="Flat / house no., building, street, area" value={line} onChange={(e) => setLine(e.target.value)} error={errors.line} autoComplete="street-address" />
        <Input label="Landmark (optional)" value={landmark} onChange={(e) => setLandmark(e.target.value)} error={errors.landmark} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-700" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} /> Make this my default address</label>
      </div>
    </Modal>
  );
}
