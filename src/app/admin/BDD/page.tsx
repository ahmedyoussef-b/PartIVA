'use client';

import { useEffect, useState } from 'react';
import { Database, Folder, File, RefreshCw, Loader2, Search, XCircle, Plus, HardDrive } from 'lucide-react';
import { cn } from '@/lib/utils';

type BddNode = {
  id: string;
  name: string;
  type: 'folder' | 'file';
  path: string;
  children?: BddNode[];
  size?: number;
};

type Stats = {
  ragDataFiles: number;
  vectorFiles: number;
  vectorIndexes: Array<{ name: string; count?: number; dim?: number; model?: string; updated_at?: string }>;
};

type BddTreeState = {
  local: BddNode[];
  vector: BddNode[];
  loadingLocal: boolean;
  loadingVector: boolean;
  searchLocal: string;
  searchVector: string;
  stats: Stats | null;
  error: string | null;
};

const initialState: BddTreeState = {
  local: [],
  vector: [],
  loadingLocal: true,
  loadingVector: true,
  searchLocal: '',
  searchVector: '',
  stats: null,
  error: null,
};

function normalizeTree(nodes: any[], fallbackBase = ''): BddNode[] {
  return (nodes || []).map((node: any) => {
    const path = node.path || fallbackBase;
    const name = node.name || String(path).split('/').pop() || 'Sans nom';
    const type = node.type || ((node.children?.length ?? 0) > 0 ? 'folder' : 'file');
    const out: BddNode = {
      id: node.id || `${path}::${name}`,
      name,
      type,
      path,
    };
    if (typeof node.size === 'number') out.size = node.size;
    if (node.children && node.children.length > 0) out.children = normalizeTree(node.children, path);
    return out;
  });
}

function filterBddTree(nodes: BddNode[], query: string): BddNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  return nodes.reduce<BddNode[]>((acc, node) => {
    const selfMatches = node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q);
    const filteredChildren = node.children ? filterBddTree(node.children, q) : undefined;
    if (selfMatches || (filteredChildren && filteredChildren.length > 0)) {
      acc.push({
        ...node,
        children: selfMatches && (!filteredChildren || filteredChildren.length === 0) ? node.children : filteredChildren,
      });
    }
    return acc;
  }, []);
}

function formatSize(size?: number) {
  if (typeof size !== 'number') return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function BddTreePane({
  title,
  nodes,
  search,
  setSearch,
  selectedItem,
  setSelectedItem,
  emptyHint,
}: {
  title: string;
  nodes: BddNode[];
  search: string;
  setSearch: (value: string) => void;
  selectedItem: string | null;
  setSelectedItem: (id: string | null) => void;
  emptyHint: string;
}) {
  const filteredNodes = filterBddTree(nodes, search);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="text-xs text-muted-foreground">{nodes.length} entrée(s) racine</span>
      </div>
      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher..."
          className="w-full rounded-md border bg-background px-8 py-2 text-sm"
        />
      </div>
      <div className="space-y-1 rounded-md border p-2 min-h-[220px] max-h-[520px] overflow-auto">
        {filteredNodes.length === 0 && (
          <div className="p-4 text-sm text-muted-foreground">{emptyHint}</div>
        )}
        {filteredNodes.map((node) => (
          <TreeNode key={node.id} node={node} level={0} selectedItem={selectedItem} setSelectedItem={setSelectedItem} />
        ))}
      </div>
    </div>
  );
}

function TreeNode({ node, level, selectedItem, setSelectedItem }: { node: BddNode; level: number; selectedItem: string | null; setSelectedItem: (id: string | null) => void }) {
  const isExpanded = selectedItem === node.id;
  const hasChildren = (node.children?.length ?? 0) > 0;
  return (
    <div>
      <div
        className={cn(
          'flex items-start gap-2 rounded-sm p-2 transition-colors cursor-pointer hover:bg-accent/10',
          selectedItem === node.id ? 'bg-accent/20' : ''
        )}
        style={{ marginLeft: level * 12 }}
        onClick={() => setSelectedItem(isExpanded ? null : node.id)}
        role="button"
        tabIndex={0}
      >
        <div className="flex-shrink-0 min-w-6 pt-0.5">
          {node.type === 'folder' ? <Folder className="h-4 w-4 text-foreground/60" /> : <File className="h-4 w-4 text-foreground/60" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className={cn('font-medium truncate text-sm text-foreground', selectedItem === node.id ? 'underline' : '')}>{node.name}</span>
            {typeof node.size === 'number' && <span className="text-[10px] text-muted-foreground">{formatSize(node.size)}</span>}
          </div>
          {node.path && <span className="text-[9px] text-muted-foreground truncate block">{node.path}</span>}
        </div>
        {hasChildren && (
          <button
            onClick={(e) => { e.stopPropagation(); setSelectedItem(isExpanded ? null : node.id); }}
            className="p-1 rounded-md hover:bg-border/20 transition-colors ml-2"
            aria-label={isExpanded ? 'Réduire' : 'Développer'}
          >
            {isExpanded ? <XCircle className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          </button>
        )}
      </div>
      {isExpanded && hasChildren && (
        <div className="mt-1 space-y-1">
          {node.children!.map((child) => (
            <TreeNode key={child.id} node={child} level={level + 1} selectedItem={selectedItem} setSelectedItem={setSelectedItem} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function BDDPage() {
  const [state, setState] = useState<BddTreeState>(initialState);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);

  const loadTrees = async () => {
    setState((prev) => ({ ...prev, loadingLocal: true, loadingVector: true, error: null }));
    try {
      // Prefer real API (works in web and in Tauri dev because webview points to localhost Next server).
      try {
        const res = await fetch('/api/rag/tree', { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok || !json?.ok) throw new Error(json?.error || `HTTP ${res.status}`);
        setState((prev) => ({
          ...prev,
          local: normalizeTree(json.local || []),
          vector: normalizeTree(json.vector || []),
          loadingLocal: false,
          loadingVector: false,
          stats: json.stats || null,
          error: null,
        }));
        return;
      } catch (apiErr) {
        // Fallback for Tauri-only contexts where API is unavailable.
        const isTauriDesktop = typeof window !== 'undefined' && !!(window as any).__TAURI_INTERNALS__;
        if (!isTauriDesktop) throw apiErr;
        const [localResult, vectorResult] = await Promise.all([
          (window as any).__TAURI_INTERNALS__.invoke('read_rag_tree').catch(() => ({ tree: [] })),
          (window as any).__TAURI_INTERNALS__.invoke('read_vector_tree').catch(() => ({ tree: [] })),
        ]);
        setState((prev) => ({
          ...prev,
          local: normalizeTree(localResult?.tree || []),
          vector: normalizeTree(vectorResult?.tree || []),
          loadingLocal: false,
          loadingVector: false,
          stats: null,
          error: null,
        }));
        return;
      }
    } catch (e: any) {
      setState((prev) => ({
        ...prev,
        loadingLocal: false,
        loadingVector: false,
        error: String(e?.message || e),
      }));
    }
  };

  useEffect(() => { loadTrees(); }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Database className="h-6 w-6" />BDD</h1>
          <p className="text-sm text-muted-foreground">Vue réelle des données RAG locales (rag_data/) et des index vectoriels (vector/).</p>
        </div>
        <button onClick={loadTrees} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent/10">
          <RefreshCw className="h-4 w-4" /> Actualiser
        </button>
      </div>

      {state.error && <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">Erreur chargement BDD: {state.error}</div>}

      {state.stats && (
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border p-4">
            <div className="text-xs text-muted-foreground">Fichiers rag_data</div>
            <div className="text-2xl font-semibold">{state.stats.ragDataFiles}</div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="text-xs text-muted-foreground">Fichiers vector</div>
            <div className="text-2xl font-semibold">{state.stats.vectorFiles}</div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="text-xs text-muted-foreground">Indexes vectoriels</div>
            <div className="text-sm mt-1 space-y-1">
              {state.stats.vectorIndexes.length === 0 ? <div className="text-muted-foreground">Aucun</div> : state.stats.vectorIndexes.map((ix) => (
                <div key={ix.name} className="flex items-center gap-2"><HardDrive className="h-3.5 w-3.5" /><span className="font-medium">{ix.name}</span><span className="text-muted-foreground">{ix.count ?? '?'} entrées</span></div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border bg-card p-4">
          {state.loadingLocal ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement rag_data...</div>
          ) : (
            <BddTreePane
              title="BBB locale / RAG (rag_data/)"
              nodes={state.local}
              search={state.searchLocal}
              setSearch={(v) => setState((p) => ({ ...p, searchLocal: v }))}
              selectedItem={selectedItem}
              setSelectedItem={setSelectedItem}
              emptyHint="Aucun fichier trouvé dans rag_data/."
            />
          )}
        </section>

        <section className="rounded-lg border bg-card p-4">
          {state.loadingVector ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement vector/...</div>
          ) : (
            <BddTreePane
              title="Vectorielle (vector/)"
              nodes={state.vector}
              search={state.searchVector}
              setSearch={(v) => setState((p) => ({ ...p, searchVector: v }))}
              selectedItem={selectedItem}
              setSelectedItem={setSelectedItem}
              emptyHint="Aucun index/fichier trouvé dans vector/."
            />
          )}
        </section>
      </div>
    </div>
  );
}
