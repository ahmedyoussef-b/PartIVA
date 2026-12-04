'use client';

import { useState, useEffect, type ChangeEvent } from 'react';
import { Database, Folder, File, RefreshCw, Loader2, Search, Trash, Edit, Plus, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

// Détection du mode : Tauri desktop vs Web (Next.js/Vercel)
const isTauri = typeof window !== 'undefined' && !!(window as any).__TAURI_INTERNALS__;

// Types pour la structure BDD
interface BddNode {
  id: string;
  name: string;
  type: 'folder' | 'file';
  path: string;
  children?: BddNode[];
}

// État pour les deux arbres (BBB locale + Vectorielle)
interface BddTreeState {
  local: BddNode[];
  vector: BddNode[];
  loadingLocal: boolean;
  loadingVector: boolean;
  searchLocal: string;
  searchVector: string;
}

// Initialisation de l'état
const initialState: BddTreeState = {
  local: [],
  vector: [],
  loadingLocal: true,
  loadingVector: true,
  searchLocal: '',
  searchVector: '',
};

// Helper pour construire un arbre à partir de données plates
function buildBddTree(flat: BddNode[], basePath: string = ''): BddNode[] {
  return flat.map((node) => {
    const fullPath = node.path || basePath;
    const name = node.name || fullPath.split('/').pop() || 'Sans nom';
    const type = node.type || ((node.children?.length ?? 0) > 0 ? 'folder' : 'file');
    
    const result: BddNode = {
      id: `${fullPath}::${name}`,
      name,
      type,
      path: fullPath,
    };
    
    if (node.children && node.children.length > 0) {
      result.children = buildBddTree(node.children, fullPath);
    }
    
    return result;
  });
}

function filterBddTree(nodes: BddNode[], query: string): BddNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;

  return nodes.reduce<BddNode[]>((acc, node) => {
    const selfMatches =
      node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q);
    const filteredChildren = node.children ? filterBddTree(node.children, q) : undefined;

    if (selfMatches || (filteredChildren && filteredChildren.length > 0)) {
      acc.push({
        ...node,
        children: selfMatches && (!filteredChildren || filteredChildren.length === 0)
          ? node.children
          : filteredChildren,
      });
    }
    return acc;
  }, []);
}

// Component Tree BDD
function BddTreePane({
  nodes,
  search,
  onSelect,
  selectedItem,
  setSelectedItem,
}: {
  title: string;
  nodes: BddNode[];
  search: string;
  setSearch: (value: string) => void;
  onSelect: (id: string) => void;
  selectedItem: string | null;
  setSelectedItem: (id: string | null) => void;
}) {
  const filteredNodes = filterBddTree(nodes, search);

  return (
    <div className="space-y-2">
      {filteredNodes.length === 0 && (
        <div className="p-4 text-sm text-muted-foreground">
          <Search className="h-4 w-4 mr-2 align-middle" /> Aucun résultat
        </div>
      )}

      {filteredNodes.map((node) => {
        const isExpanded = selectedItem === node.id;
        const hasChildren = (node.children?.length ?? 0) > 0;

        return (
          <div
            key={node.id}
            className={cn(
              'flex items-start gap-2 rounded-sm p-2 transition-colors cursor-pointer',
              'data-[data-hover]=true:hover:bg-accent/10',
              isExpanded ? 'ml-4' : '',
              selectedItem === node.id ? 'bg-accent/20' : ''
            )}
            onClick={() => onSelect(node.id)}
            role="button"
            tabIndex={0}
            aria-label={`Ouvrir ${node.name}`}
          >
            <div className="flex-shrink-0 min-w-6">
              {node.type === 'folder' ? (
                <Folder className="h-4 w-4 text-foreground/60" />
              ) : (
                <File className="h-4 w-4 text-foreground/60" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <span className={cn(
                'font-medium truncate',
                'text-sm',
                'text-foreground',
                selectedItem === node.id ? 'underline' : '',
                'line-clamp-1'
              )}>
                {node.name}
              </span>
              {node.path && (
                <span className="text-[9px] text-muted-foreground truncate line-clamp-1">
                  {node.path.substring(0, 40)}{node.path.length > 40 ? '…' : ''}
                </span>
              )}
            </div>

            {hasChildren && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedItem(selectedItem === node.id ? null : node.id);
                }}
                className="p-1 rounded-md hover:bg-border/20 transition-colors ml-2"
                aria-label={selectedItem === node.id ? 'Réduire' : 'Développer'}
              >
                {selectedItem === node.id ? <XCircle className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Page principale BDD
export default function BDDPage() {
  const [state, setState] = useState<BddTreeState>(initialState);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);

  // Chargement des deux arbres en parallèle
  const loadTrees = async () => {
    setState((prev) => ({ ...prev, loadingLocal: true, loadingVector: true }));
    
    try {
      // Chargement en parallèle des deux arbres
      const [localResult, vectorResult] = await Promise.all([
        // Arbre local (Tauri ou mock)
        (isTauri 
          ? (window as any).__TAURI_INTERNALS__.invoke('read_rag_tree')
          : Promise.resolve({
              success: true,
              tree: [
                { name: 'Datasheets', type: 'folder', path: 'RAG/Datasheets', children: [
                  { name: 'Texas Instruments', type: 'folder', path: 'RAG/Datasheets/Texas Instruments', children: [
                    { name: 'LM358.md', type: 'file', path: 'RAG/Datasheets/Texas Instruments/LM358.md' },
                    { name: 'NE555.md', type: 'file', path: 'RAG/Datasheets/Texas Instruments/NE555.md' }
                  ]}
                ]},
                { name: 'Application_Notes', type: 'folder', path: 'RAG/Application_Notes', children: [
                  { name: 'TI', type: 'folder', path: 'RAG/Application_Notes/TI', children: [
                    { name: 'app-note-5V-regulator.md', type: 'file', path: 'RAG/Application_Notes/TI/app-note-5V-regulator.md' }
                  ]}
                ]},
                { name: 'CDC_References', type: 'folder', path: 'RAG/CDC_References', children: [
                  { name: 'Alimentation_5V', type: 'folder', path: 'RAG/CDC_References/Alimentation_5V', children: [
                    { name: 'project-xyz', type: 'folder', path: 'RAG/CDC_References/Alimentation_5V/project-xyz' }
                  ]}
                ]}
              ]
            })
        ),
        // Arbre vectorielle (Tauri ou mock)
        (isTauri
          ? (window as any).__TAURI_INTERNALS__.invoke('read_vector_tree')
          : Promise.resolve({
              success: true,
              tree: [
                { name: 'Indexes', type: 'folder', path: 'vector/indexes', children: [
                  { name: 'lmdb', type: 'folder', path: 'vector/indexes/lmdb', children: [
                    { name: 'composants.idx', type: 'file', path: 'vector/indexes/lmdb/composants.idx' }
                  ]}
                ]},
                { name: 'Embeddings', type: 'folder', path: 'vector/embeddings', children: [
                  { name: '2026-12', type: 'folder', path: 'vector/embeddings/2026-12', children: [
                    { name: 'umap-512-dim', type: 'file', path: 'vector/embeddings/2026-12/umap-512-dim' }
                  ]}
                ]}
              ]
            })
        )
      ]);

      // Traitement des résultats
      const processTree = (result: any) => {
        if (result?.success) {
          return buildBddTree(result.tree);
        }
        return [];
      };

      setState((prev) => ({
        ...prev,
        local: processTree(localResult),
        vector: processTree(vectorResult),
        loadingLocal: false,
        loadingVector: false,
      }));
    } catch (e) {
      console.error('Erreur chargement arbres BDD:', e);
      setState((prev) => ({
        ...prev,
        loadingLocal: false,
        loadingVector: false,
        local: [{ id: 'error-local', name: 'Erreur', type: 'folder', path: '', children: [{ id: 'error-local-msg', name: 'Impossible de charger', type: 'file', path: '' }] }],
        vector: [{ id: 'error-vector', name: 'Erreur', type: 'folder', path: '', children: [{ id: 'error-vector-msg', name: 'Impossible de charger', type: 'file', path: '' }] }],
      }));
    }
  };

  useEffect(() => {
    loadTrees();
  }, []);

  // Gestionnaire de recherche unifié pour les deux arbres
  const handleSearchAll = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setState((prev) => ({ ...prev, searchLocal: value, searchVector: value }));
  };

  // Gestionnaire de sélection
  const handleSelect = (id: string) => {
    setSelectedItem(id);
    // Fermer les panes actifs
    setState({ ...state, searchLocal: '', searchVector: '' });
  };

  return (
    <div className="p-6">
      {/* En-tête avec sélecteur de BDD */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-display font-bold text-foreground">
            <Database className="h-5 w-5 mr-2 align-middle" /> Architectures BDD
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Structure des dossiers et fichiers pour le RAG local et vectoriel
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher dans les deux BDD..."
              value={state.searchLocal}
              onChange={handleSearchAll}
              className="pl-7 rounded-full border border-bg bg-accent/5 py-2 px-3 text-sm placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              aria-label="Rechercher"
            />
          </div>
          <button
            onClick={loadTrees}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/20 transition-colors"
            aria-label="Rafraîchir les arbres BDD"
          >
            <RefreshCw className="h-4 w-4 mr-1" /> Rafraîchir
          </button>
        </div>
      </div>

      {/* Layout splitteur avec deux arbres */}
      <div className="flex h-[calc(100vh-240)] w-full">
        {/* Panneau gauche - BDD Locale */}
        <div className="w-1/2 min-w-0 bg-background border-r border-border overflow-y-auto">
          <div className="p-4 border-b border-border">
            <h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">
              <Folder className="h-3 w-3 mr-1 align-middle" /> BDD Locale
            </h3>
          </div>
          <BddTreePane
            title="BDD Locale"
            nodes={state.local}
            search={state.searchLocal}
            setSearch={(value) => setState((prev) => ({ ...prev, searchLocal: value }))}
            onSelect={handleSelect}
            selectedItem={selectedItem}
            setSelectedItem={setSelectedItem}
          />
        </div>

        {/* Panneau droit - BDD Vectorielle */}
        <div className="w-1/2 min-w-0 bg-background overflow-y-auto">
          <div className="p-4 border-b border-border">
            <h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">
              <Database className="h-3 w-3 mr-1 align-middle" /> BDD Vectorielle
            </h3>
          </div>
          <BddTreePane
            title="BDD Vectorielle"
            nodes={state.vector}
            search={state.searchVector}
            setSearch={(value) => setState((prev) => ({ ...prev, searchVector: value }))}
            onSelect={handleSelect}
            selectedItem={selectedItem}
            setSelectedItem={setSelectedItem}
          />
        </div>
      </div>

      {/* Modal de sélection */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-lg p-8 max-w-md w-full border border-border text-center">
            <p className="font-medium mb-4">Sélection : {selectedItem}</p>
            <p className="text-sm text-muted-foreground mb-6">
              Cliquez en dehors ou sur "Annuler" pour fermer
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setSelectedItem(null)}
                className="flex-1 rounded-md px-4 py-2 text-sm hover:bg-border transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}