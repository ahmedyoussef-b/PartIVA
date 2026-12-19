'use client';

import { useEffect, useState } from 'react';
import { Database, Folder, File, RefreshCw, Loader2, Search, HardDrive, ExternalLink, FolderPlus, FilePlus, Pencil, Trash2, Eye } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

type BddNode = { id: string; name: string; type: 'folder' | 'file'; path: string; children?: BddNode[]; size?: number };
type Stats = { ragDataFiles: number; vectorFiles: number; vectorIndexes: Array<{ name: string; count?: number; dim?: number; model?: string; updated_at?: string }> };

function normalizeTree(nodes: unknown[], fallbackBase = ''): BddNode[] {
  return (nodes || []).map((raw: unknown) => {
    const node = (raw || {}) as Record<string, unknown>;
    const path = String(node.path || fallbackBase);
    const name = String(node.name || String(path).split('/').pop() || 'Sans nom');
    const children = Array.isArray(node.children) ? (node.children as unknown[]) : undefined;
    const type = (node.type === 'folder' || node.type === 'file') ? node.type : ((children?.length ?? 0) > 0 ? 'folder' : 'file');
    const out: BddNode = { id: String(node.id || `${path}::${name}`), name, type, path };
    if (typeof node.size === 'number') out.size = node.size;
    if (children && children.length > 0) out.children = normalizeTree(children, path);
    return out;
  });
}
function filterBddTree(nodes: BddNode[], query: string): BddNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  return nodes.reduce<BddNode[]>((acc, node) => {
    const selfMatches = node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q);
    const filteredChildren = node.children ? filterBddTree(node.children, q) : undefined;
    if (selfMatches || (filteredChildren && filteredChildren.length > 0)) acc.push({ ...node, children: selfMatches && (!filteredChildren || filteredChildren.length === 0) ? node.children : filteredChildren });
    return acc;
  }, []);
}
function formatSize(size?: number) {
  if (typeof size !== 'number') return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function TreeNode({ node, level, selected, onSelect, onAction }: { node: BddNode; level: number; selected: string | null; onSelect: (n: BddNode) => void; onAction?: (action: string, n: BddNode) => void }) {
  const isSel = selected === node.id;
  const hasChildren = (node.children?.length ?? 0) > 0;
  return (
    <div>
      <div className={cn('flex items-start gap-2 rounded-sm p-2 transition-colors cursor-pointer hover:bg-accent/10', isSel ? 'bg-accent/20' : '')} style={{ marginLeft: level * 12 }} onClick={() => onSelect(node)}>
        <div className="flex-shrink-0 min-w-6 pt-0.5">{node.type === 'folder' ? <Folder className="h-4 w-4 text-foreground/60" /> : <File className="h-4 w-4 text-foreground/60" />}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className={cn('font-medium truncate text-sm', isSel ? 'underline' : '')}>{node.name}</span>
            {typeof node.size === 'number' && <span className="text-[10px] text-muted-foreground">{formatSize(node.size)}</span>}
          </div>
          <span className="text-[9px] text-muted-foreground truncate block">{node.path}</span>
        </div>
        {onAction && isSel && (
          <div className="flex items-center gap-1">
            {node.type === 'folder' && <button className="p-1 rounded hover:bg-border/20" title="Nouveau dossier" onClick={(e)=>{e.stopPropagation(); onAction('mkdir', node);}}><FolderPlus className="h-3.5 w-3.5" /></button>}
            {node.type === 'folder' && <button className="p-1 rounded hover:bg-border/20" title="Nouveau fichier" onClick={(e)=>{e.stopPropagation(); onAction('newfile', node);}}><FilePlus className="h-3.5 w-3.5" /></button>}
            <button className="p-1 rounded hover:bg-border/20" title="Renommer" onClick={(e)=>{e.stopPropagation(); onAction('rename', node);}}><Pencil className="h-3.5 w-3.5" /></button>
            <button className="p-1 rounded hover:bg-border/20 text-red-600" title="Supprimer" onClick={(e)=>{e.stopPropagation(); onAction('delete', node);}}><Trash2 className="h-3.5 w-3.5" /></button>
            {node.type === 'file' && <button className="p-1 rounded hover:bg-border/20" title="Prévisualiser" onClick={(e)=>{e.stopPropagation(); onAction('preview', node);}}><Eye className="h-3.5 w-3.5" /></button>}
            {(node.name.toLowerCase() === 'magasin' || node.path.toLowerCase() === 'magasin' || node.path.toLowerCase().startsWith('magasin/')) && <button className="p-1 rounded hover:bg-border/20" title="Ouvrir Magasin" onClick={(e)=>{e.stopPropagation(); onAction('open-magasin', node);}}><ExternalLink className="h-3.5 w-3.5" /></button>}
          </div>
        )}
      </div>
      {isSel && hasChildren && <div className="mt-1 space-y-1">{node.children!.map((child) => <TreeNode key={child.id} node={child} level={level+1} selected={selected} onSelect={onSelect} onAction={onAction} />)}</div>}
    </div>
  );
}

export default function BDDPage() {
  const router = useRouter();
  const [localFs, setLocalFs] = useState<{ nodes: BddNode[]; loading: boolean; search: string; selected: string | null; preview: { path: string; content: string; truncated?: boolean } | null; msg: string | null; err: string | null }>({ nodes: [], loading: true, search: '', selected: null, preview: null, msg: null, err: null });
  const [rag, setRag] = useState<{ local: BddNode[]; vector: BddNode[]; loading: boolean; searchLocal: string; searchVector: string; selected: string | null; stats: Stats | null; err: string | null }>({ local: [], vector: [], loading: true, searchLocal: '', searchVector: '', selected: null, stats: null, err: null });

  const loadLocalFs = async () => {
    setLocalFs((p) => ({ ...p, loading: true, err: null }));
    try {
      const res = await fetch('/api/local-fs?op=tree', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      setLocalFs((p) => ({ ...p, nodes: normalizeTree(json.tree || []), loading: false }));
    } catch (e: unknown) { setLocalFs((p) => ({ ...p, loading: false, err: String((e as { message?: unknown })?.message || e) })); }
  };

  const loadRag = async () => {
    setRag((p) => ({ ...p, loading: true, err: null }));
    try {
      const res = await fetch('/api/rag/tree', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      setRag((p) => ({ ...p, local: normalizeTree(json.local || []), vector: normalizeTree(json.vector || []), stats: json.stats || null, loading: false }));
    } catch (e: unknown) { setRag((p) => ({ ...p, loading: false, err: String((e as { message?: unknown })?.message || e) })); }
  };

  useEffect(() => { loadLocalFs(); loadRag(); }, []);

  const onLocalAction = async (action: string, node: BddNode) => {
    setLocalFs((p) => ({ ...p, msg: null, err: null }));
    try {
      if (action === 'open-magasin') { router.push('/admin/magasin'); return; }
      if (action === 'preview') {
        const res = await fetch(`/api/local-fs?op=read&path=${encodeURIComponent(node.path)}`, { cache: 'no-store' });
        const json = await res.json(); if (!res.ok || !json?.ok) throw new Error(json?.error || 'Lecture impossible');
        setLocalFs((p) => ({ ...p, preview: { path: json.path, content: json.content || '', truncated: !!json.truncated } })); return;
      }
      if (action === 'mkdir' || action === 'newfile') {
        const name = window.prompt(action === 'mkdir' ? 'Nom du dossier :' : 'Nom du fichier :');
        if (!name) return;
        const target = `${node.path}/${name}`.replace(/\\/g, '/');
        const res = await fetch('/api/local-fs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action === 'mkdir' ? { action: 'mkdir', path: target } : { action: 'write', path: target, content: '' }) });
        const json = await res.json(); if (!res.ok || !json?.ok) throw new Error(json?.error || 'Erreur');
        setLocalFs((p) => ({ ...p, msg: action === 'mkdir' ? 'Dossier créé.' : 'Fichier créé.' })); await loadLocalFs(); return;
      }
      if (action === 'rename') {
        const next = window.prompt('Nouveau nom/chemin :', node.path);
        if (!next || next === node.path) return;
        const res = await fetch('/api/local-fs', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'rename', from: node.path, to: next }) });
        const json = await res.json(); if (!res.ok || !json?.ok) throw new Error(json?.error || 'Erreur');
        setLocalFs((p) => ({ ...p, msg: 'Renommé.' })); await loadLocalFs(); return;
      }
      if (action === 'delete') {
        if (!window.confirm(`Supprimer "${node.path}" ?`)) return;
        const res = await fetch('/api/local-fs', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: node.path }) });
        const json = await res.json(); if (!res.ok || !json?.ok) throw new Error(json?.error || 'Erreur');
        setLocalFs((p) => ({ ...p, msg: 'Supprimé.', preview: p.preview?.path === node.path ? null : p.preview })); await loadLocalFs(); return;
      }
    } catch (e: unknown) { setLocalFs((p) => ({ ...p, err: String((e as { message?: unknown })?.message || e) })); }
  };

  const createRoot = async (kind: 'folder'|'file') => {
    const name = window.prompt(kind === 'folder' ? 'Nom du dossier racine :' : 'Nom du fichier racine :');
    if (!name) return;
    setLocalFs((p)=>({ ...p, err:null, msg:null }));
    try {
      const res = await fetch('/api/local-fs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(kind === 'folder' ? { action: 'mkdir', path: name } : { action: 'write', path: name, content: '' }) });
      const json = await res.json(); if (!res.ok || !json?.ok) throw new Error(json?.error || 'Erreur');
      await loadLocalFs();
    } catch (e: unknown) { setLocalFs((p)=>({ ...p, err:String((e as { message?: unknown })?.message||e) })); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Database className="h-6 w-6" />BDD</h1>
          <p className="text-sm text-muted-foreground">BDD locale (arborescence réelle <code>data/bdd-local</code>, CRUD) + RAG/vectoriel réel (<code>rag_data/</code>, <code>vector/</code>).</p>
        </div>
        <button onClick={() => { loadLocalFs(); loadRag(); }} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent/10"><RefreshCw className="h-4 w-4" /> Actualiser</button>
      </div>

      {rag.stats && (
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border p-4"><div className="text-xs text-muted-foreground">Fichiers rag_data</div><div className="text-2xl font-semibold">{rag.stats.ragDataFiles}</div></div>
          <div className="rounded-lg border p-4"><div className="text-xs text-muted-foreground">Fichiers vector</div><div className="text-2xl font-semibold">{rag.stats.vectorFiles}</div></div>
          <div className="rounded-lg border p-4"><div className="text-xs text-muted-foreground">Indexes vectoriels</div><div className="text-sm mt-1 space-y-1">{rag.stats.vectorIndexes.length === 0 ? <div className="text-muted-foreground">Aucun</div> : rag.stats.vectorIndexes.map((ix) => (<div key={ix.name} className="flex items-center gap-2"><HardDrive className="h-3.5 w-3.5" /><span className="font-medium">{ix.name}</span><span className="text-muted-foreground">{ix.count ?? '?'} entrées</span></div>))}</div></div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-lg border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-lg font-semibold">BDD locale (data/bdd-local)</h2>
            <div className="flex gap-2">
              <button onClick={() => createRoot('folder')} className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs"><FolderPlus className="h-3.5 w-3.5" />Dossier</button>
              <button onClick={() => createRoot('file')} className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs"><FilePlus className="h-3.5 w-3.5" />Fichier</button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Arborescence réelle locale (dossiers/fichiers) : ajout, renommage, suppression, prévisualisation. Le dossier <code>magasin</code> ouvre la page Magasin.</p>
          {localFs.msg && <div className="rounded border border-green-300 bg-green-50 p-2 text-xs text-green-800">{localFs.msg}</div>}
          {localFs.err && <div className="rounded border border-red-300 bg-red-50 p-2 text-xs text-red-700">{localFs.err}</div>}
          <div className="relative"><Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><input value={localFs.search} onChange={(e)=>setLocalFs((p)=>({ ...p, search:e.target.value }))} placeholder="Rechercher..." className="w-full rounded-md border bg-background px-8 py-2 text-sm" /></div>
          <div className="space-y-1 rounded-md border p-2 min-h-[260px] max-h-[520px] overflow-auto">
            {localFs.loading ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement...</div>
              : filterBddTree(localFs.nodes, localFs.search).length === 0 ? <div className="p-4 text-sm text-muted-foreground">Aucune entrée. Créez un dossier/fichier (ex: magasin).</div>
              : filterBddTree(localFs.nodes, localFs.search).map((n) => <TreeNode key={n.id} node={n} level={0} selected={localFs.selected} onSelect={(node)=>setLocalFs((p)=>({ ...p, selected: p.selected===node.id?null:node.id }))} onAction={onLocalAction} />)}
          </div>
          {localFs.preview && (
            <div className="rounded-md border p-3 space-y-2">
              <div className="flex items-center justify-between gap-2"><div className="text-sm font-medium">Prévisualisation: {localFs.preview.path}</div><button className="text-xs underline" onClick={()=>setLocalFs((p)=>({ ...p, preview:null }))}>Fermer</button></div>
              {localFs.preview.truncated && <div className="text-xs text-amber-700">Aperçu tronqué (fichier volumineux).</div>}
              <pre className="max-h-[260px] overflow-auto whitespace-pre-wrap text-xs bg-muted/30 p-2 rounded">{localFs.preview.content}</pre>
            </div>
          )}
        </section>

        <section className="rounded-lg border bg-card p-4 space-y-4">
          <div>
            <h2 className="text-lg font-semibold">RAG / Vectoriel (réel)</h2>
            <p className="text-xs text-muted-foreground">Lecture réelle des dossiers/fichiers <code>rag_data/</code> et <code>vector/</code>.</p>
          </div>
          {rag.err && <div className="rounded border border-red-300 bg-red-50 p-2 text-xs text-red-700">{rag.err}</div>}
          {rag.loading ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement...</div> : (
            <div className="grid gap-4">
              <div>
                <div className="text-sm font-medium mb-2">RAG (rag_data/)</div>
                <div className="relative mb-2"><Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><input value={rag.searchLocal} onChange={(e)=>setRag((p)=>({ ...p, searchLocal:e.target.value }))} placeholder="Rechercher..." className="w-full rounded-md border bg-background px-8 py-2 text-sm" /></div>
                <div className="space-y-1 rounded-md border p-2 min-h-[160px] max-h-[260px] overflow-auto">{filterBddTree(rag.local, rag.searchLocal).map((n)=><TreeNode key={n.id} node={n} level={0} selected={rag.selected} onSelect={(node)=>setRag((p)=>({ ...p, selected: p.selected===node.id?null:node.id }))} />)}</div>
              </div>
              <div>
                <div className="text-sm font-medium mb-2">Vectoriel (vector/)</div>
                <div className="relative mb-2"><Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><input value={rag.searchVector} onChange={(e)=>setRag((p)=>({ ...p, searchVector:e.target.value }))} placeholder="Rechercher..." className="w-full rounded-md border bg-background px-8 py-2 text-sm" /></div>
                <div className="space-y-1 rounded-md border p-2 min-h-[160px] max-h-[260px] overflow-auto">{filterBddTree(rag.vector, rag.searchVector).length===0 ? <div className="p-4 text-sm text-muted-foreground">Aucun index/fichier trouvé dans vector/.</div> : filterBddTree(rag.vector, rag.searchVector).map((n)=><TreeNode key={n.id} node={n} level={0} selected={rag.selected} onSelect={(node)=>setRag((p)=>({ ...p, selected: p.selected===node.id?null:node.id }))} />)}</div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
