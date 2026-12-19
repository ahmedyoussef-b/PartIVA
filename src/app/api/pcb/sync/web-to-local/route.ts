import { NextRequest, NextResponse } from 'next/server';
import path from 'node:path';
import { getWebPrisma } from '@/lib/prisma-web';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getDesktopDbPath() {
  // P2-B (décision as/B): cible alignée sur le sidecar Tauri (prisma/dev.db).
  // DESKTOP_DB_PATH reste prioritaire si défini (override explicite).
  return process.env.DESKTOP_DB_PATH || path.join(process.cwd(), 'prisma', 'dev.db');
}

function openDesktopDb() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- better-sqlite3 CJS module
  const Database = require('better-sqlite3');
  const db = new Database(getDesktopDbPath());
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

type AnyRow = Record<string, unknown>;

function cols(row: AnyRow) {
  return Object.keys(row);
}

function upsertMany(db: ReturnType<typeof openDesktopDb>, table: string, rows: AnyRow[]) {
  if (!rows.length) return 0;
  const first = rows[0];
  if (!first) return 0;
  const keys = cols(first);
  const placeholders = keys.map(() => '?').join(',');
  const updates = keys.filter((k) => k !== 'id').map((k) => `"${k}"=excluded."${k}"`).join(',');
  const sql = `INSERT INTO "${table}" (${keys.map((k) => `"${k}"`).join(',')}) VALUES (${placeholders}) ` +
    (updates ? `ON CONFLICT("id") DO UPDATE SET ${updates}` : `ON CONFLICT("id") DO NOTHING`);
  const stmt = db.prepare(sql);
  let n = 0;
  const tx = db.transaction((items: AnyRow[]) => {
    for (const row of items) {
      stmt.run(...keys.map((k) => row[k] ?? null));
      n++;
    }
  });
  tx(rows);
  return n;
}

function upsertCdcDocuments(db: ReturnType<typeof openDesktopDb>, docs: AnyRow[], selections: AnyRow[]) {
  // CDCDocument has unique projectId, id is PK.
  let n = 0;
  for (const doc of docs) {
    const keys = cols(doc);
    const placeholders = keys.map(() => '?').join(',');
    const updates = keys.filter((k) => k !== 'id').map((k) => `"${k}"=excluded."${k}"`).join(',');
    const sql = `INSERT INTO "cdc_documents" (${keys.map((k) => `"${k}"`).join(',')}) VALUES (${placeholders}) ON CONFLICT("id") DO UPDATE SET ${updates}`;
    db.prepare(sql).run(...keys.map((k) => doc[k] ?? null));
    n++;
  }
  // selections: replace by document id for simplicity
  for (const doc of docs) {
    db.prepare('DELETE FROM "cdc_selections" WHERE "cdcDocumentId" = ?').run(doc.id);
  }
  if (selections.length) upsertMany(db, 'cdc_selections', selections);
  return n;
}

function toScalar(v: unknown): unknown {
  if (v === undefined) return null;
  if (v === null) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}

function normalize(row: AnyRow): AnyRow {
  const out: AnyRow = {};
  for (const [k, v] of Object.entries(row)) out[k] = toScalar(v);
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dryRun === true;
    const limit = Number.isFinite(body?.limit) ? Math.max(1, Math.min(100, Number(body.limit))) : 100;
    const onlyValidated = body?.onlyValidated !== false; // default true (D3)

    const web = getWebPrisma();
    const where: Record<string, unknown> = {};
    if (onlyValidated) where.status = 'requirements_validated';
    // skip already synced unless explicitly asked
    if (body?.includeSynced !== true) where.syncedAt = null;

    const projects = await web.pcbProject.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      take: limit,
      include: {
        requirements: true,
        components: { include: { pins: true } },
        nets: true,
        proposals: true,
        validations: true,
        checkpoints: true,
        versions: true,
        routingAttempts: true,
      },
    });

    // collect CDC docs for these projects
    const projectIds = projects.map((p) => String((p as { id: string }).id));
    const cdcDocs = projectIds.length ? await web.cDCDocument.findMany({
      where: { projectId: { in: projectIds } },
      include: { selections: true },
    }) : [];
    // requirement forms/answers linked by projectId/formId
    const forms = projectIds.length ? await web.requirementForm.findMany({ where: { projectId: { in: projectIds } } }).catch(() => []) : [];
    const formIds = (forms as Array<{ id: string }>).map((f) => f.id);
    const answers = formIds.length ? await web.requirementAnswer.findMany({ where: { formId: { in: formIds } } }).catch(() => []) : [];
    const wizardValidations = projectIds.length ? await web.pcbWizardValidation.findMany({ where: { projectId: { in: projectIds } } }).catch(() => []) : [];

    const report = {
      ok: true,
      dryRun,
      desktopDbPath: getDesktopDbPath(),
      selectedProjectIds: projectIds,
      counts: {
        projects: projects.length,
        requirements: 0, components: 0, pins: 0, nets: 0, proposals: 0, validations: 0,
        checkpoints: 0, versions: 0, routingAttempts: 0, cdcDocuments: cdcDocs.length,
        cdcSelections: 0, requirementForms: (forms as unknown[]).length, requirementAnswers: (answers as unknown[]).length, wizardValidations: (wizardValidations as unknown[]).length,
      },
      syncedProjectIds: [] as string[],
      errors: [] as string[],
    };

    if (dryRun) {
      return NextResponse.json(report);
    }

    const db = openDesktopDb();
    try {
      const tx = db.transaction(() => {
        for (const p of projects) {
          const { requirements, components, nets, proposals, validations, checkpoints, versions, routingAttempts, ...project } = p as unknown as AnyRow & { requirements?: AnyRow[]; components?: Array<AnyRow & { pins?: AnyRow[] }>; nets?: AnyRow[]; proposals?: AnyRow[]; validations?: AnyRow[]; checkpoints?: AnyRow[]; versions?: AnyRow[]; routingAttempts?: AnyRow[] };
          upsertMany(db, 'pcb_projects', [normalize(project)]);

          const reqRows = (requirements || []).map(normalize);
          report.counts.requirements += upsertMany(db, 'pcb_requirements', reqRows);

          for (const comp of (components || [])) {
            const { pins, ...c } = comp;
            upsertMany(db, 'pcb_components', [normalize(c)]);
            report.counts.components += 1;
            const pinRows = (pins || []).map(normalize);
            report.counts.pins += upsertMany(db, 'pcb_pins', pinRows);
          }

          report.counts.nets += upsertMany(db, 'pcb_nets', (nets || []).map(normalize));
          report.counts.proposals += upsertMany(db, 'pcb_proposals', (proposals || []).map(normalize));
          report.counts.validations += upsertMany(db, 'pcb_validations', (validations || []).map(normalize));
          report.counts.checkpoints += upsertMany(db, 'pcb_checkpoints', (checkpoints || []).map(normalize));
          report.counts.versions += upsertMany(db, 'pcb_versions', (versions || []).map(normalize));
          report.counts.routingAttempts += upsertMany(db, 'pcb_routing_attempts', (routingAttempts || []).map(normalize));

          report.syncedProjectIds.push(p.id);
        }

        // CDC docs/selections
        const selRows: AnyRow[] = [];
        for (const doc of cdcDocs as unknown as Array<AnyRow & { selections?: AnyRow[] }>) {
          const { selections, ...d } = doc;
          for (const s of (selections || [])) selRows.push(normalize(s));
          upsertCdcDocuments(db, [normalize(d)], []); // insert doc first
        }
        if (selRows.length) {
          report.counts.cdcSelections += upsertMany(db, 'cdc_selections', selRows);
        }

        // forms/answers/wizard
        if (forms.length) upsertMany(db, 'pcb_requirement_forms', forms.map(normalize));
        if (answers.length) upsertMany(db, 'pcb_requirement_answers', answers.map(normalize));
        if (wizardValidations.length) upsertMany(db, 'pcb_wizard_validations', wizardValidations.map(normalize));
      });
      tx();
    } finally {
      db.close();
    }

    // Mark web projects as synced (no deletion). This is a mutation on web DB.
    const now = new Date();
    if (report.syncedProjectIds.length > 0) {
      await web.pcbProject.updateMany({ where: { id: { in: report.syncedProjectIds } }, data: { syncedAt: now } });
      // best-effort mark related rows
      for (const table of ['pcbRequirement','pcbComponent','pcbPin','pcbNet','pcbProposal','pcbValidation','pcbCheckpoint','pcbVersion','pcbRoutingAttempt','pcbWizardValidation','requirementForm','requirementAnswer']) {
        try { const delegate = (web as unknown as Record<string, { updateMany: (args: unknown) => Promise<unknown> }>)[table]; if (delegate?.updateMany) await delegate.updateMany({ where: table === 'pcbPin' || table === 'requirementAnswer' ? undefined : { projectId: { in: report.syncedProjectIds } }, data: { syncedAt: now } }); } catch {}
      }
    }

    return NextResponse.json(report);
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: String((e as { message?: unknown })?.message || e) }, { status: 500 });
  }
}
