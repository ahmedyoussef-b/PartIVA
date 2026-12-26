import { listCatalog } from '@/lib/pcb/catalog';
import { CatalogTable } from '@/components/pcb/CatalogTable';

export const dynamic = 'force-dynamic';

export default async function PcbBibliothequePage() {
  const components = await listCatalog();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          PCB Studio
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-foreground">Bibliothèque de composants</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Catalogue local des composants et prix fournisseurs.
        </p>
      </div>

      <CatalogTable initial={components} />
    </div>
  );
}
