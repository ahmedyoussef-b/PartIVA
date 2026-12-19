import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

function read(p: string) {
  return readFileSync(path.join(process.cwd(), p), 'utf8');
}

describe('RAG-PONT-LOT1 migration (schema/migration SQL)', () => {
  const web = read('prisma/schema.web.prisma');
  const desktop = read('prisma/schema.desktop.prisma');
  const root = read('prisma/schema.prisma');
  const migration = read('prisma/migrations/20261217025218_add_pont_approvisionnement/migration.sql');

  it('schema contient les 3 modèles pont ajoutés (RuleApplication, RuleValidation, CdcReference) dans les 3 schémas', () => {
    for (const [name, s] of [['web', web], ['desktop', desktop], ['root', root]] as const) {
      expect(s, name).toContain('model RuleApplication {');
      expect(s, name).toContain('model RuleValidation {');
      expect(s, name).toContain('model CdcReference {');
    }
  });

  it('les 3 modèles préexistants du pont sont présents (Rule, RuleCategory, ComponentCatalog)', () => {
    for (const s of [web, desktop, root]) {
      expect(s).toContain('model Rule {');
      expect(s).toContain('model RuleCategory {');
      expect(s).toContain('model ComponentCatalog {');
    }
  });

  it('migration SQL crée les 3 tables manquantes + index + FK', () => {
    expect(migration).toContain('CREATE TABLE "rule_applications"');
    expect(migration).toContain('CREATE TABLE "rule_validations"');
    expect(migration).toContain('CREATE TABLE "cdc_references"');
    expect(migration).toContain('rule_applications_ruleId_fkey');
    expect(migration).toContain('rule_validations_ruleId_fkey');
    expect(migration).toContain('rule_applications_projectId_idx');
  });

  it('Rule a les relations applications/validations dans les 3 schémas', () => {
    for (const s of [web, desktop, root]) {
      expect(s).toContain('applications RuleApplication[]');
      expect(s).toContain('validations  RuleValidation[]');
    }
  });
});

describe('RAG-PONT-LOT1 DB locale (sqlite prisma/dev.db) - insertion/lecture/relations', () => {
  const require = createRequire(import.meta.url);
  const Database = require('better-sqlite3');
  const dbPath = path.join(process.cwd(), 'prisma', 'dev.db');

  it('tables pont existent en DB locale', () => {
    const db = new Database(dbPath, { readonly: true });
    const rows = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('rule_applications','rule_validations','cdc_references') ORDER BY name").all() as Array<{name:string}>;
    db.close();
    expect(rows.map(r=>r.name)).toEqual(['cdc_references','rule_applications','rule_validations']);
  });

  it('insertion/lecture CdcReference', () => {
    const db = new Database(dbPath);
    const id = 'test-cdc-ref-1';
    db.prepare("DELETE FROM cdc_references WHERE id=?").run(id);
    db.prepare("INSERT INTO cdc_references (id,function,name,context,sourceUrl,version,status,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(id,'alimentation','Test CDC','ctx','http://local.test','v1','active',Date.now(),Date.now());
    const row = db.prepare("SELECT id,name,function,status FROM cdc_references WHERE id=?").get(id) as { id: string; name: string; function: string; status: string };
    db.prepare("DELETE FROM cdc_references WHERE id=?").run(id);
    db.close();
    expect(row).toMatchObject({id, name:'Test CDC', function:'alimentation', status:'active'});
  });

  it('insertion/lecture RuleApplication + RuleValidation avec relation Rule (FK)', () => {
    const db = new Database(dbPath);
    db.pragma('foreign_keys = ON');
    const catId='test-cat-1'; const ruleId='test-rule-1'; const appId='test-app-1'; const valId='test-val-1';
    const now = Date.now();
    // cleanup
    db.prepare("DELETE FROM rule_applications WHERE id=?").run(appId);
    db.prepare("DELETE FROM rule_validations WHERE id=?").run(valId);
    db.prepare("DELETE FROM rules WHERE id=?").run(ruleId);
    db.prepare("DELETE FROM rule_categories WHERE id=?").run(catId);
    // insert chain
    db.prepare("INSERT INTO rule_categories (id,name,description,createdAt,updatedAt) VALUES (?,?,?,?,?)").run(catId,'test-cat-pont',null,now,now);
    db.prepare("INSERT INTO rules (id,name,description,formula,inputs,outputs,constraints,source,version,status,categoryId,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(ruleId,'R_TEST','desc','x+y','{"a":1}','{"b":2}',null,'test',1,'active',catId,now,now);
    db.prepare("INSERT INTO rule_applications (id,ruleId,projectId,inputs,outputs,appliedAt,appliedBy) VALUES (?,?,?,?,?,?,?)")
      .run(appId,ruleId,'proj-1','{"in":1}','{"out":2}',now,'agent');
    db.prepare("INSERT INTO rule_validations (id,ruleId,testCase,expectedOutput,actualOutput,status,testedAt) VALUES (?,?,?,?,?,?,?)")
      .run(valId,ruleId,'{"case":1}','{"ok":true}','{"ok":true}','pass',now);

    const app = db.prepare("SELECT id,ruleId,projectId,appliedBy FROM rule_applications WHERE id=?").get(appId) as { id: string; ruleId: string; projectId: string; appliedBy: string };
    const val = db.prepare("SELECT id,ruleId,status FROM rule_validations WHERE id=?").get(valId) as { id: string; ruleId: string; status: string };
    const rel = db.prepare("SELECT r.id as ruleId, COUNT(a.id) as apps, COUNT(v.id) as vals FROM rules r LEFT JOIN rule_applications a ON a.ruleId=r.id LEFT JOIN rule_validations v ON v.ruleId=r.id WHERE r.id=? GROUP BY r.id").get(ruleId) as { ruleId: string; apps: number; vals: number };

    // cleanup (children then parents)
    db.prepare("DELETE FROM rule_applications WHERE id=?").run(appId);
    db.prepare("DELETE FROM rule_validations WHERE id=?").run(valId);
    db.prepare("DELETE FROM rules WHERE id=?").run(ruleId);
    db.prepare("DELETE FROM rule_categories WHERE id=?").run(catId);
    db.close();

    expect(app).toMatchObject({id:appId, ruleId, projectId:'proj-1', appliedBy:'agent'});
    expect(val).toMatchObject({id:valId, ruleId, status:'pass'});
    expect(rel).toMatchObject({ruleId, apps:1, vals:1});
  });
});
