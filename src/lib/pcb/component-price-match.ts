// Appariement composant -> entree catalogue pour resoudre un prix.
// Pur (aucun import) : utilise par la route BOM et testable isolement.

export interface CatalogEntry {
  id: string;
  name: string;
}

export interface ComponentKey {
  reference: string;
  name: string;
  catalogId: string | null;
}

export function normalizeCatalogName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Resout l'identifiant catalogue d'une composante :
 * 1. `catalogId` explicite s'il existe ;
 * 2. sinon appariement par nom normalise exact ;
 * 3. sinon appariement souple par inclusion, uniquement si un seul candidat.
 * Retourne null en cas d'ambiguite (aucun prix plutot qu'un prix faux).
 */
export function resolveCatalogId(component: ComponentKey, entries: CatalogEntry[]): string | null {
  if (component.catalogId) return component.catalogId;
  const key = normalizeCatalogName(component.name);
  if (!key) return null;

  const exact = entries.filter((e) => normalizeCatalogName(e.name) === key);
  if (exact.length === 1) return exact[0]?.id ?? null;
  if (exact.length > 1) return null;

  const candidates = entries.filter((e) => {
    const k = normalizeCatalogName(e.name);
    return k.length > 0 && (k.includes(key) || key.includes(k));
  });
  return candidates.length === 1 ? (candidates[0]?.id ?? null) : null;
}
