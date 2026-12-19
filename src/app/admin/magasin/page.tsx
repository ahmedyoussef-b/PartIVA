'use client';

import { useEffect, useMemo, useState } from 'react';
import { Package, Plus, RefreshCw, Save, Search, Trash2, ChevronDown, ChevronRight } from 'lucide-react';

type Row = {
  catalogId: string;
  name: string;
  type: string | null;
  category: string;
  footprint: string;
  symbol?: string;
  supplier: string | null;
  supplierRef: string | null;
  price: number | null;
  currency: string | null;
  stockStatus: string | null;
  stock: number | null;
  updatedAt: string | null;
};

const emptyForm = { name: '', type: '', category: '', symbol: '', footprint: '', supplier: '', supplierRef: '', price: '', currency: 'DT', stock: '', stockStatus: 'in_stock' };

export default function MagasinPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [editing, setEditing] = useState<Record<string, Partial<Row>>>({});
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  async function load() {
    setLoading(true); setErr(null);
    try {
      const res = await fetch(`/api/pcb/sourcing/audit?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      const data = json.data || [];
      setRows(data);
      // open all groups by default
      const groups: Record<string, boolean> = {};
      for (const r of data) groups[groupKey(r)] = true;
      setOpenGroups((prev) => ({ ...groups, ...prev }));
    } catch (e: unknown) { setErr(String((e as { message?: unknown })?.message || e)); }
    finally { setLoading(false); }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- mount data load; synchronous loading reset is intentional
  useEffect(() => { load(); }, []);

  async function createItem() {
    setMsg(null); setErr(null);
    try {
      const res = await fetch('/api/pcb/sourcing/audit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: form.name, type: form.type, category: form.category || 'misc', symbol: form.symbol || form.name, footprint: form.footprint, supplier: form.supplier, supplierRef: form.supplierRef }) });
      const json = await res.json();
      if (!res.ok || json?.error) throw new Error(json?.error || `HTTP ${res.status}`);
      const id = json.id;
      await fetch('/api/pcb/sourcing/audit', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, price: form.price === '' ? 0 : Number(form.price), stock: form.stock === '' ? 0 : Number(form.stock), currency: form.currency || 'DT', stockStatus: form.stockStatus }) });
      setForm({ ...emptyForm }); setMsg('Composant ajouté.'); await load();
    } catch (e: unknown) { setErr(String((e as { message?: unknown })?.message || e)); }
  }

  function startEdit(r: Row) { setEditing((p) => ({ ...p, [r.catalogId]: { ...r } })); }
  function changeEdit(id: string, key: string, value: string | number) { setEditing((p) => ({ ...p, [id]: { ...(p[id] || {}), [key]: value } })); }
  async function saveEdit(id: string) {
    const e = editing[id]; if (!e) return;
    setMsg(null); setErr(null);
    try {
      const res = await fetch('/api/pcb/sourcing/audit', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, name: e.name, type: e.type, category: e.category, symbol: e.symbol, footprint: e.footprint, supplier: e.supplier, supplierRef: e.supplierRef, price: e.price, stock: e.stock, currency: e.currency || 'DT', stockStatus: e.stockStatus }) });
      const json = await res.json(); if (!res.ok || json?.error) throw new Error(json?.error || `HTTP ${res.status}`);
      setEditing((p) => { const n = { ...p }; delete n[id]; return n; }); setMsg('Composant mis à jour.'); await load();
    } catch (e: unknown) { setErr(String((e as { message?: unknown })?.message || e)); }
  }
  async function deleteByName(name: string) {
    if (!confirm(`Supprimer "${name}" ?`)) return;
    setMsg(null); setErr(null);
    try {
      const res = await fetch('/api/pcb/sourcing/audit', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
      const json = await res.json(); if (!res.ok || json?.error) throw new Error(json?.error || `HTTP ${res.status}`);
      setMsg(`Supprimé (${json.deleted ?? 0}).`); await load();
    } catch (e: unknown) { setErr(String((e as { message?: unknown })?.message || e)); }
  }

  const totalValue = rows.reduce((acc, r) => acc + (Number(r.price || 0) * Number(r.stock || 0)), 0);
  const groups = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const r of rows) {
      const k = groupKey(r);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(r);
    }
    return Array.from(map.entries()).sort((a,b)=>a[0].localeCompare(b[0]));
  }, [rows]);

  return (
    <div className="space-y-6 p-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Package className="h-6 w-6" />Magasin composants</h1>
          <p className="text-sm text-muted-foreground">Stock local (BDD locale). Affichage organisé par composant/catégorie. Sert à vérifier disponibilité et estimer le coût carte.</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent/10"><RefreshCw className="h-4 w-4" /> Actualiser</button>
      </div>

      {msg && <div className="rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-800">{msg}</div>}
      {err && <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      <div className="grid gap-3 md:grid-cols-4">
        <div className="rounded-lg border p-4"><div className="text-xs text-muted-foreground">Références</div><div className="text-2xl font-semibold">{rows.length}</div></div>
        <div className="rounded-lg border p-4"><div className="text-xs text-muted-foreground">Catégories</div><div className="text-2xl font-semibold">{groups.length}</div></div>
        <div className="rounded-lg border p-4"><div className="text-xs text-muted-foreground">Stock total (unités)</div><div className="text-2xl font-semibold">{rows.reduce((a,r)=>a+Number(r.stock||0),0)}</div></div>
        <div className="rounded-lg border p-4"><div className="text-xs text-muted-foreground">Valeur estimée</div><div className="text-2xl font-semibold">{totalValue.toFixed(2)} DT</div></div>
      </div>

      <section className="rounded-lg border bg-card p-4 space-y-3">
        <h2 className="font-semibold flex items-center gap-2"><Plus className="h-4 w-4" />Ajouter un composant</h2>
        <div className="grid gap-2 md:grid-cols-4">
          {([['name','Nom*'],['type','Type'],['category','Catégorie'],['symbol','Symbole'],['footprint','Empreinte'],['supplier','Fournisseur'],['supplierRef','Réf fournisseur'],['price','Prix (DT)'],['currency','Devise'],['stock','Stock'],['stockStatus','Statut stock']] as const).map(([k,label]) => (
            <label key={k} className="text-xs space-y-1"><span className="text-muted-foreground">{label}</span><input className="w-full rounded-md border bg-background px-2 py-2 text-sm" value={(form as unknown as Record<string, string>)[k]} onChange={(e)=>setForm((p)=>({ ...p, [k]: e.target.value }))} /></label>
          ))}
        </div>
        <button onClick={createItem} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground">Ajouter</button>
      </section>

      <section className="rounded-lg border bg-card p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Rechercher..." className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
          <button onClick={load} className="rounded-md border px-3 py-2 text-sm">Rechercher</button>
        </div>

        {loading ? <div className="text-sm text-muted-foreground">Chargement...</div>
        : groups.length === 0 ? <div className="text-sm text-muted-foreground">Aucun composant.</div>
        : groups.map(([group, items]) => {
          const open = openGroups[group] ?? true;
          const groupValue = items.reduce((a,r)=>a + (Number(r.price||0)*Number(r.stock||0)), 0);
          return (
            <div key={group} className="rounded-lg border">
              <button className="w-full flex items-center justify-between gap-3 p-3 text-left hover:bg-accent/5" onClick={()=>setOpenGroups((p)=>({ ...p, [group]: !open }))}>
                <div className="flex items-center gap-2">
                  {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <span className="font-semibold">{group}</span>
                  <span className="text-xs text-muted-foreground">{items.length} composant(s)</span>
                </div>
                <div className="text-xs text-muted-foreground">Stock {items.reduce((a,r)=>a+Number(r.stock||0),0)} • Valeur {groupValue.toFixed(2)} DT</div>
              </button>
              {open && (
                <div className="border-t p-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {items.map((r) => {
                    const e = editing[r.catalogId]; const isEditing = !!e;
                    const v = (k: keyof Row): string | number => ((e && e[k] !== undefined ? e[k] : r[k]) ?? '') as string | number;
                    return (
                      <div key={r.catalogId} className="rounded-md border p-3 space-y-2 bg-background">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            {isEditing ? <input className="w-full border rounded px-2 py-1 text-sm font-medium" value={v('name') || ''} onChange={(ev)=>changeEdit(r.catalogId,'name',ev.target.value)} /> : <div className="font-semibold truncate">{r.name}</div>}
                            <div className="text-xs text-muted-foreground">{r.type || 'type ?'} • {r.category || 'catégorie ?'}</div>
                          </div>
                          <div className="text-xs rounded border px-2 py-1">{Number(r.stock||0)} en stock</div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <Field label="Empreinte" editing={isEditing} value={v('footprint') || ''} onChange={(val)=>changeEdit(r.catalogId,'footprint',val)} fallback={r.footprint || '-'} />
                          <Field label="Symbole" editing={isEditing} value={v('symbol') || ''} onChange={(val)=>changeEdit(r.catalogId,'symbol',val)} fallback={r.symbol || '-'} />
                          <Field label="Fournisseur" editing={isEditing} value={v('supplier') || ''} onChange={(val)=>changeEdit(r.catalogId,'supplier',val)} fallback={r.supplier || '-'} />
                          <Field label="Réf fournisseur" editing={isEditing} value={v('supplierRef') || ''} onChange={(val)=>changeEdit(r.catalogId,'supplierRef',val)} fallback={r.supplierRef || '-'} />
                          <Field label="Prix (DT)" editing={isEditing} value={v('price') ?? ''} onChange={(val)=>changeEdit(r.catalogId,'price',val)} fallback={String(r.price ?? '-')} />
                          <Field label="Stock" editing={isEditing} value={v('stock') ?? ''} onChange={(val)=>changeEdit(r.catalogId,'stock',val)} fallback={String(r.stock ?? 0)} />
                          <Field label="Statut" editing={isEditing} value={v('stockStatus') || ''} onChange={(val)=>changeEdit(r.catalogId,'stockStatus',val)} fallback={r.stockStatus || '-'} />
                          <Field label="Devise" editing={isEditing} value={v('currency') || 'DT'} onChange={(val)=>changeEdit(r.catalogId,'currency',val)} fallback={r.currency || 'DT'} />
                        </div>

                        <div className="flex gap-2 pt-1">
                          {isEditing ? (
                            <button onClick={()=>saveEdit(r.catalogId)} className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs"><Save className="h-3.5 w-3.5" />Sauver</button>
                          ) : (
                            <button onClick={()=>startEdit(r)} className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs">Éditer</button>
                          )}
                          <button onClick={()=>deleteByName(r.name)} className="inline-flex items-center gap-1 rounded border border-red-300 px-2 py-1 text-xs text-red-700"><Trash2 className="h-3.5 w-3.5" />Supprimer</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

function groupKey(r: Row) {
  const cat = (r.category || 'autre').trim();
  const type = (r.type || '').trim();
  return type ? `${cat} / ${type}` : cat;
}

function Field({ label, editing, value, onChange, fallback }: { label: string; editing: boolean; value: string | number; onChange: (v: string) => void; fallback: string }) {
  return (
    <label className="space-y-1">
      <div className="text-muted-foreground">{label}</div>
      {editing ? <input className="w-full border rounded px-2 py-1" value={value} onChange={(e)=>onChange(e.target.value)} /> : <div className="font-medium break-words">{fallback}</div>}
    </label>
  );
}
