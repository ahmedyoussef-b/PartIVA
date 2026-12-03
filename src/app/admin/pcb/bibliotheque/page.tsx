import { listCatalog } from '@/lib/pcb/catalog';
import { CatalogTable } from '@/components/pcb/CatalogTable';
import { PageHeader } from '@/components/layout/page-shell';

export const dynamic = 'force-dynamic';

export default async function BibliothequePage() {
  const components = await listCatalog();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        index="03"
        eyebrow="Catalogue"
        title="Bibliothèque de composants"
        description="Références, empreintes et prix unitaires disponibles pour le sourcing."
      />
      <CatalogTable initial={components} />
    </div>
  );
}
