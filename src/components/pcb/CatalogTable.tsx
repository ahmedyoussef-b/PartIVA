'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import type { CatalogComponent } from '@/lib/pcb/catalog';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function CatalogTable({ initial }: { initial: CatalogComponent[] }) {
  const [rows, setRows] = useState(initial);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');

  const filtered = rows.filter(
    (r) =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.category.toLowerCase().includes(search.toLowerCase()),
  );

  async function savePrice(id: string) {
    const price = parseFloat(editPrice);
    if (isNaN(price)) return;
    await fetch('/api/pcb/catalog/price', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ catalogId: id, price }),
    });
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, price } : r)));
    setEditingId(null);
    setEditPrice('');
  }

  return (
    <div className="space-y-4">
      <div className="relative w-full sm:w-80">
        <Search className="absolute top-3 left-3 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Rechercher un composant…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 text-xs"
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            {filtered.length} composant(s)
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0 sm:px-6 sm:pb-6">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground sm:px-0">
              Aucun composant ne correspond à la recherche.
            </p>
          ) : (
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Prix</TableHead>
                  <TableHead>Fournisseur</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-foreground">{r.name}</TableCell>
                    <TableCell className="text-muted-foreground">{r.category}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {editingId === r.id ? (
                        <Input
                          type="number"
                          step="0.01"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className="h-8 w-24 text-xs"
                        />
                      ) : (
                        `${r.price ?? '—'} ${r.currency ?? ''}`.trim()
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{r.supplier ?? '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {r.stockStatus ?? '—'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {editingId === r.id ? (
                        <button
                          type="button"
                          onClick={() => savePrice(r.id)}
                          className="rounded-lg bg-tech-primary px-2.5 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90"
                        >
                          Enregistrer
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(r.id);
                            setEditPrice(String(r.price ?? ''));
                          }}
                          className="rounded-lg border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        >
                          Éditer prix
                        </button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
