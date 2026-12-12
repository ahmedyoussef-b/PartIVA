import Link from 'next/link';

export const dynamic = 'force-dynamic';

/**
 * Layout PCB 1 (nouvelle page, Bloc E).
 * La page layout historique (`../page.tsx`) est gelée : elle reste fonctionnelle
 * et inchangée. Les évolutions du workflow se développent ici, par petits lots.
 */
export default async function PcbWorkflowPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  return (
    <div className="flex min-h-screen flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-foreground">Layout PCB 1 (nouveau workflow)</h1>
        <Link
          href={`/admin/pcb/${projectId}`}
          className="rounded border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
        >
          Ouvrir le layout historique
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">
        Page vide (placeholder). Le workflow organisé (Bloc E) sera ajouté lot par lot :
        barre unifiée, mode guidé/expert, validation des composants, stock, coût…
      </p>
    </div>
  );
}
