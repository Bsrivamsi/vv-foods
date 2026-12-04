import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useCatalog } from '../../context/CatalogContext';
import type { Category } from '../../types/db';
import { errMsg } from '../../lib/format';
import { Button, Card, Input, Modal, Toggle } from '../../components/ui';
import { PageHeader } from './PageHeader';

export default function CategoriesPage() {
  const { categories, menu, reload } = useCatalog();
  const [editing, setEditing] = useState<Partial<Category> | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.title = 'Categories · VV Admin'; }, []);

  const save = async () => {
    if (!editing?.name?.trim()) { toast.error('Name is required'); return; }
    setBusy(true);
    try {
      await api.saveCategory({ ...editing, name: editing.name.trim(), sort: editing.sort ?? (Math.max(0, ...categories.map((c) => c.sort)) + 10) });
      toast.success('Saved'); setEditing(null); await reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const move = async (c: Category, dir: -1 | 1) => {
    const sorted = [...categories].sort((a, b) => a.sort - b.sort);
    const i = sorted.findIndex((x) => x.id === c.id);
    const other = sorted[i + dir];
    if (!other) return;
    try {
      await api.saveCategory({ id: c.id, name: c.name, sort: other.sort });
      await api.saveCategory({ id: other.id, name: other.name, sort: c.sort });
      await reload();
    } catch (e) { toast.error(errMsg(e)); }
  };
  const del = async (c: Category) => {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try { await api.deleteCategory(c.id); toast.success('Deleted'); await reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Categories" subtitle="Order here = order on the menu" actions={<Button onClick={() => setEditing({ name: '', is_active: true })}><Plus className="h-4 w-4" /> Add category</Button>} />
      <Card className="divide-y">
        {[...categories].sort((a, b) => a.sort - b.sort).map((c, i, arr) => (
          <div key={c.id} className="flex items-center gap-3 p-3">
            <div className="flex flex-col">
              <button disabled={i === 0} onClick={() => move(c, -1)} className="p-0.5 disabled:opacity-20" aria-label={`Move ${c.name} up`}><ArrowUp className="h-4 w-4" /></button>
              <button disabled={i === arr.length - 1} onClick={() => move(c, 1)} className="p-0.5 disabled:opacity-20" aria-label={`Move ${c.name} down`}><ArrowDown className="h-4 w-4" /></button>
            </div>
            <div className="flex-1"><p className="font-semibold">{c.name}</p><p className="text-xs text-gray-500">{menu.filter((m) => m.category_id === c.id).length} items</p></div>
            <label className="flex items-center gap-2 text-xs font-semibold text-gray-600">Visible
              <Toggle size="sm" checked={c.is_active} onChange={async (v) => { try { await api.saveCategory({ ...c, is_active: v }); await reload(); } catch (e) { toast.error(errMsg(e)); } }} label={`${c.name} visible`} />
            </label>
            <button className="rounded-lg p-2 hover:bg-gray-100" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil className="h-4 w-4" /></button>
            <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => del(c)} aria-label={`Delete ${c.name}`}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </Card>
      {editing && (
        <Modal open onClose={() => setEditing(null)} title={editing.id ? 'Edit category' : 'New category'} footer={<Button block loading={busy} onClick={save}>Save</Button>}>
          <Input label="Name" value={editing.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={40} autoFocus />
        </Modal>
      )}
    </div>
  );
}
