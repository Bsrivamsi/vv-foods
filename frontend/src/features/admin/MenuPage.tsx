import { ImagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import type { MenuItemInput } from '../../api/types';
import { useCatalog } from '../../context/CatalogContext';
import type { MenuItem } from '../../types/db';
import { errMsg, imgUrl, inr } from '../../lib/format';
import { fieldErrors, menuItemSchema } from '../../lib/validation';
import { Button, Card, EmptyState, ErrorState, Input, Modal, PageLoader, Select, Textarea, Toggle, VegDot } from '../../components/ui';
import { PageHeader } from './PageHeader';

export default function MenuPage() {
  const { menu, categories, loading, error, reload } = useCatalog();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [editing, setEditing] = useState<MenuItem | null | undefined>(undefined);
  useEffect(() => { document.title = 'Menu · VV Admin'; void reload(); }, [reload]);

  const list = useMemo(() => menu.filter((m) => (!cat || m.category_id === cat) && (!q || m.name.toLowerCase().includes(q.toLowerCase()))), [menu, q, cat]);

  const patch = async (m: MenuItem, p: Partial<Pick<MenuItem, 'is_available' | 'is_bestseller'>>) => {
    try { await api.patchMenuItem(m.id, p); await reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const del = async (m: MenuItem) => {
    if (!confirm(`Delete "${m.name}"? Past orders keep their copy of the item.`)) return;
    try { await api.deleteMenuItem(m.id); toast.success('Deleted'); await reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div>
      <PageHeader title="Menu" subtitle={`${menu.length} items · ${menu.filter((m) => !m.is_available).length} sold out`}
        actions={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" /> Add item</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items" aria-label="Search items" className="w-full rounded-xl border border-gray-300 py-2.5 pl-9 pr-3 text-sm" />
        </label>
        <div className="w-full sm:w-60">
          <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
      </div>
      {!list.length ? <Card><EmptyState title="No items" body="Add your first dish." /></Card> : (
        <Card className="divide-y">
          {list.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-3 p-3">
              {m.image_url ? <img src={imgUrl(m.image_url)!} alt="" className="h-14 w-14 rounded-xl object-cover" loading="lazy" /> : <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gray-100 text-gray-400"><ImagePlus className="h-5 w-5" /></div>}
              <div className="min-w-[160px] flex-1">
                <p className="flex items-center gap-2 font-semibold"><VegDot veg={m.is_veg} /> {m.name}</p>
                <p className="text-xs text-gray-500">{categories.find((c) => c.id === m.category_id)?.name} · {m.variants.length ? m.variants.map((v) => `${v.name} ${inr(v.price)}`).join(' / ') : inr(m.price)}</p>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-600">In stock <Toggle size="sm" checked={m.is_available} onChange={(v) => patch(m, { is_available: v })} label={`${m.name} available`} /></label>
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-600">Bestseller <Toggle size="sm" checked={m.is_bestseller} onChange={(v) => patch(m, { is_bestseller: v })} label={`${m.name} bestseller`} /></label>
              <button className="rounded-lg p-2 hover:bg-gray-100" onClick={() => setEditing(m)} aria-label={`Edit ${m.name}`}><Pencil className="h-4 w-4" /></button>
              <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => del(m)} aria-label={`Delete ${m.name}`}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </Card>
      )}
      {editing !== undefined && <MenuItemEditor item={editing} onClose={() => setEditing(undefined)} onSaved={async () => { setEditing(undefined); await reload(); }} />}
    </div>
  );
}

function MenuItemEditor({ item, onClose, onSaved }: { item: MenuItem | null; onClose: () => void; onSaved: () => void }) {
  const { categories } = useCatalog();
  const [f, setF] = useState({
    name: item?.name ?? '', description: item?.description ?? '', price: String(item?.price ?? ''), category_id: item?.category_id ?? categories[0]?.id ?? '',
    spice_level: String(item?.spice_level ?? 0), prep_minutes: String(item?.prep_minutes ?? 20),
  });
  const [isVeg, setVeg] = useState(item?.is_veg ?? true);
  const [available, setAvailable] = useState(item?.is_available ?? true);
  const [bestseller, setBestseller] = useState(item?.is_bestseller ?? false);
  const [image, setImage] = useState<string | null>(item?.image_url ?? null);
  const [variants, setVariants] = useState<MenuItemInput['variants']>(item?.variants.map((v) => ({ id: v.id, name: v.name, price: v.price, sort: v.sort, is_available: v.is_available })) ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast.error('Use a JPG, PNG or WebP image'); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error('Image must be under 2 MB'); return; }
    setUploading(true);
    try { setImage(await api.uploadImage(file)); } catch (e) { toast.error(errMsg(e)); } finally { setUploading(false); }
  };

  const save = async () => {
    const p = menuItemSchema.safeParse(f);
    if (!p.success) { setErrors(fieldErrors(p.error)); return; }
    if (variants.some((v) => !v.name.trim() || !(Number(v.price) >= 0))) { setErrors({ variants: 'Each option needs a name and price' }); return; }
    setErrors({}); setBusy(true);
    try {
      const vs = variants.map((v, i) => ({ ...v, name: v.name.trim(), price: Number(v.price), sort: i }));
      await api.saveMenuItem({
        id: item?.id, ...p.data, price: vs.length ? Math.min(...vs.map((v) => v.price)) : p.data.price,
        is_veg: isVeg, is_available: available, is_bestseller: bestseller, image_url: image, sort: item?.sort ?? 999, variants: vs,
      });
      toast.success('Saved');
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} wide title={item ? `Edit ${item.name}` : 'Add menu item'} footer={<Button block loading={busy} onClick={save}>Save item</Button>}>
      <div className="grid gap-4 md:grid-cols-[180px_1fr]">
        <div>
          <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-2xl bg-gray-100">
            {image ? <img src={imgUrl(image)!} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-8 w-8 text-gray-400" />}
            {uploading && <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm">Uploading…</div>}
          </div>
          <label className="mt-2 block cursor-pointer rounded-xl border border-dashed p-2 text-center text-xs font-semibold text-brand-700 hover:bg-brand-50">
            {image ? 'Change photo' : 'Upload photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
          </label>
          {image && <button className="mt-1 w-full text-xs text-red-600" onClick={() => setImage(null)}>Remove photo</button>}
        </div>
        <div className="space-y-3">
          <Input label="Name" value={f.name} onChange={set('name')} error={errors.name} />
          <Textarea label="Description" value={f.description} onChange={set('description')} maxLength={300} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={f.category_id} onChange={set('category_id')} error={errors.category_id}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Input label={variants.length ? 'Base price (uses options)' : 'Price (₹)'} type="number" min={0} value={f.price} onChange={set('price')} error={errors.price} disabled={variants.length > 0} />
            <Select label="Spice level" value={f.spice_level} onChange={set('spice_level')}>
              <option value="0">Not spicy</option><option value="1">Mild 🌶️</option><option value="2">Medium 🌶️🌶️</option><option value="3">Hot 🌶️🌶️🌶️</option>
            </Select>
            <Input label="Prep time (min)" type="number" min={0} value={f.prep_minutes} onChange={set('prep_minutes')} error={errors.prep_minutes} />
          </div>
          <div className="flex flex-wrap gap-5 text-sm font-semibold">
            <label className="flex items-center gap-2"><Toggle size="sm" checked={isVeg} onChange={setVeg} label="Vegetarian" /> <VegDot veg={isVeg} /> {isVeg ? 'Veg' : 'Non-veg'}</label>
            <label className="flex items-center gap-2"><Toggle size="sm" checked={available} onChange={setAvailable} label="Available" /> Available</label>
            <label className="flex items-center gap-2"><Toggle size="sm" checked={bestseller} onChange={setBestseller} label="Bestseller" /> Bestseller</label>
          </div>
          <div className="rounded-xl border p-3">
            <div className="flex items-center justify-between"><p className="text-sm font-bold">Options (e.g. Half / Full)</p>
              <Button size="sm" variant="outline" onClick={() => setVariants((v) => [...v, { name: '', price: Number(f.price) || 0, sort: v.length, is_available: true }])}><Plus className="h-3 w-3" /> Add option</Button></div>
            {variants.length === 0 && <p className="mt-1 text-xs text-gray-500">No options — the item has a single price.</p>}
            {variants.map((v, i) => (
              <div key={i} className="mt-2 flex items-center gap-2">
                <Input aria-label="Option name" placeholder="Half" value={v.name} onChange={(e) => setVariants((vs) => vs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <Input aria-label="Option price" type="number" min={0} className="w-28" value={String(v.price)} onChange={(e) => setVariants((vs) => vs.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))} />
                <Toggle size="sm" checked={v.is_available} onChange={(val) => setVariants((vs) => vs.map((x, j) => (j === i ? { ...x, is_available: val } : x)))} label="Option available" />
                <button onClick={() => setVariants((vs) => vs.filter((_, j) => j !== i))} className="p-1 text-red-600" aria-label="Remove option"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {errors.variants && <p className="mt-1 text-xs text-red-600">{errors.variants}</p>}
          </div>
        </div>
      </div>
    </Modal>
  );
}
