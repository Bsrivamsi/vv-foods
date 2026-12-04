import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import type { Address } from '../../types/db';
import { useAsync } from '../../lib/hooks';
import { errMsg } from '../../lib/format';
import { Badge, Button, Card, EmptyState, ErrorState, PageLoader } from '../../components/ui';
import { AddressFormModal } from './AddressForm';

export default function AddressesPage() {
  const { data, loading, error, reload } = useAsync(() => api.listAddresses(), []);
  const [editing, setEditing] = useState<Address | null | undefined>(undefined);

  const del = async (a: Address) => {
    if (!confirm(`Delete "${a.label}"?`)) return;
    try { await api.deleteAddress(a.id); toast.success('Deleted'); void reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const makeDefault = async (a: Address) => {
    try { await api.saveAddress({ ...a, is_default: true }); void reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-extrabold text-ink">Addresses</h1>
        <Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" /> Add new</Button>
      </div>
      <div className="mt-6 space-y-3">
        {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
          <Card><EmptyState icon={<MapPin className="h-12 w-12" />} title="No saved addresses" body="Add your home or office to check out faster." action={<Button onClick={() => setEditing(null)}>Add address</Button>} /></Card>
        ) : data.map((a) => (
          <Card key={a.id} className="flex items-start gap-3 p-4">
            <MapPin className="mt-0.5 h-5 w-5 text-brand-600" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-semibold">{a.label} {a.is_default && <Badge className="bg-green-100 text-green-800">Default</Badge>}</p>
              <p className="text-sm text-gray-600">{a.line}</p>
              {a.landmark && <p className="text-xs text-gray-500">Landmark: {a.landmark}</p>}
              {!a.is_default && <button className="mt-1 text-xs font-semibold text-brand-700" onClick={() => makeDefault(a)}>Set as default</button>}
            </div>
            <button onClick={() => setEditing(a)} className="rounded-lg p-2 hover:bg-gray-100" aria-label={`Edit ${a.label}`}><Pencil className="h-4 w-4" /></button>
            <button onClick={() => del(a)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label={`Delete ${a.label}`}><Trash2 className="h-4 w-4" /></button>
          </Card>
        ))}
      </div>
      {editing !== undefined && (
        <AddressFormModal open initial={editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); void reload(); }} />
      )}
    </div>
  );
}
