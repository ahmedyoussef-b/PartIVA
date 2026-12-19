import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';

const CATEGORY_CODE_TO_NAME: Record<'C1' | 'C2' | 'C3' | 'C4', string> = {
  C1: 'Calcul',
  C2: 'Compatibilité',
  C3: 'Dimensionnement',
  C4: 'Bonnes Pratiques',
};

// POST /api/rules - Ajouter une nouvelle règle dynamiquement
// Corps JSON requis :
// {
//   "name": "Nom de la règle",
//   "category": "C1|C2|C3|C4",
//   "formula": "formule mathématique (optionnel)",
//   "inputs": { ... } (optionnel),
//   "outputs": { ... } (optionnel),
//   "constraints": "contraintes (optionnel)",
//   "source": "source de la règle (optionnel)",
//   "version": 1 (optionnel, défaut 1),
//   "status": "active" (optionnel, défaut "active")
// }
export async function POST(req: Request) {
  try {
    await requireAdmin();

    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      category?: 'C1' | 'C2' | 'C3' | 'C4';
      description?: string;
      formula?: string;
      inputs?: unknown;
      outputs?: unknown;
      constraints?: string;
      source?: string;
      version?: number;
      status?: 'active' | 'deprecated' | 'testing';
    };

    // Validation basique
    if (!body.name || !body.category) {
      return NextResponse.json(
        { error: 'name et category sont requis' },
        { status: 400 }
      );
    }

    // Valider la catégorie
    const validCategories = ['C1', 'C2', 'C3', 'C4'];
    if (!validCategories.includes(body.category)) {
      return NextResponse.json(
        { error: `Catégorie invalide. Doit être l'une de : ${validCategories.join(', ')}` },
        { status: 400 }
      );
    }

    // Version par défaut à 1 si non fournie
    const version = body.version ?? 1;
    // Statut par défaut à 'active' si non fourni
    const status = body.status ?? 'active';

    const categoryName = CATEGORY_CODE_TO_NAME[body.category];

    // Créer la règle dans la BDD
    const newRule = await prisma.rule.create({
      data: {
        name: body.name,
        category: {
          connectOrCreate: {
            where: { name: categoryName },
            create: { name: categoryName },
          },
        },
        description: body.description,
        formula: body.formula,
        inputs: body.inputs as never,
        outputs: body.outputs as never,
        constraints: body.constraints,
        source: body.source,
        version,
        status,
      },
      include: { category: true },
    });

    return NextResponse.json({
      ok: true,
      rule: newRule,
      message: `Règle "${newRule.name}" ajoutée avec succès (catégorie ${newRule.category.name}, v${newRule.version})`,
    });
  } catch (error) {
    console.error('[API:Rules] Erreur ajout règle:', error);
    const message = error instanceof Error ? error.message : 'Erreur interne';
    if (message === 'Forbidden') {
      return NextResponse.json({ error: 'Non autorisé - droits admin requis' }, { status: 403 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// GET /api/rules - Lister toutes les règles (optionnel, pour découverte)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category'); // Filtrer par C1|C2|C3|C4
    const status = searchParams.get('status'); // Filtrer par active/deprecated/testing

    const where: { category?: { name: string }; status?: string } = {};
    if (category) {
      where.category = {
        name:
          CATEGORY_CODE_TO_NAME[category as keyof typeof CATEGORY_CODE_TO_NAME] ?? category,
      };
    }
    if (status) {
      where.status = status;
    }

    const rules = await prisma.rule.findMany({
      where,
      include: { category: true },
      orderBy: [{ category: { name: 'asc' } }, { version: 'desc' }],
    });

    // Regrouper par catégorie pour une meilleure présentation
    const grouped = rules.reduce<Record<string, typeof rules>>((acc, rule) => {
      const catName = rule.category?.name || 'Sans catégorie';
      const list = acc[catName] ?? [];
      list.push(rule);
      acc[catName] = list;
      return acc;
    }, {});

    return NextResponse.json({
      ok: true,
      rules,
      grouped,
      total: rules.length,
    });
  } catch (error) {
    console.error('[API:Rules] Erreur récupération règles:', error);
    return NextResponse.json({ error: 'Erreur interne' }, { status: 500 });
  }
}