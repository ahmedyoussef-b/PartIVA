import { NextResponse } from 'next/server';
import { pcbLog } from '@/lib/pcb/log';
import { prisma } from '@/lib/prisma';
import type { RequirementAnswer } from '@/lib/pcb/types';
import { requireAdmin } from '@/lib/auth-admin';
import { COMPILED_BLOC_CATEGORY, parseCompiledBlocks } from '@/lib/pcb/markdown';

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    const status = message === 'Forbidden' ? 403 : 401;
    return NextResponse.json({ message }, { status });
  }
  const t0 = Date.now();
  try {
    const body = await req.json();
    const { projectId, answers, description, status, projectName, initialDescription } = body as {
      projectId?: string;
      answers: RequirementAnswer[];
      description?: string;
      status?: string;
      projectName?: string;
      initialDescription?: string;
    };

    if (!answers || !Array.isArray(answers)) {
      return NextResponse.json({ error: 'answers requis' }, { status: 400 });
    }
    const hasDescription = typeof description === 'string' && description.trim().length > 0;
    if (answers.length === 0 && !hasDescription) {
      return NextResponse.json(
        { error: 'Aucune réponse et aucune description : projet vide refusé' },
        { status: 400 },
      );
    }

    // Créer le projet si absent
    let project = projectId
      ? await prisma.pcbProject.findUnique({ where: { id: projectId } })
      : null;

    const desc = typeof description === 'string' ? description.trim() : undefined;
    // Première compilation IA : posée une seule fois, jamais écrasée par les
    // validations suivantes (qui ne mettent à jour que `description`).
    const firstDescription =
      typeof initialDescription === 'string' && initialDescription.trim()
        ? initialDescription.trim()
        : undefined;
    const name =
      typeof projectName === 'string' && projectName.trim() ? projectName.trim() : undefined;
    const allowedStatuses = new Set([
      'draft',
      // 'requirements_validated' retiré: seul /api/pcb/requirements/validate (gate M2) peut valider
      'design_validated',
      'manufacturing_ready',
    ]);
    const nextStatus =
      typeof status === 'string' && allowedStatuses.has(status) ? status : undefined;

    if (!project) {
      project = await prisma.pcbProject.create({
        data: {
          name: name ?? 'Nouveau projet PCB',
          status: nextStatus ?? 'draft',
          description: desc,
          initialDescription: firstDescription ?? desc,
        },
      });
    } else {
      const data: {
        description?: string;
        status?: string;
        name?: string;
        initialDescription?: string;
      } = {};
      if (name) data.name = name;
      if (desc) data.description = desc;
      if (nextStatus) data.status = nextStatus;
      if (!project.initialDescription && (firstDescription || desc)) {
        data.initialDescription = firstDescription || desc;
      }
      if (Object.keys(data).length > 0) {
        project = await prisma.pcbProject.update({
          where: { id: project.id },
          data,
        });
      }
    }

    // Sauvegarder le formulaire
    const form = await prisma.requirementForm.create({
      data: {
        projectId: project.id,
        blocks: JSON.stringify(answers),
      },
    });

    // Sauvegarder les réponses
    for (const a of answers) {
      await prisma.requirementAnswer.create({
        data: {
          formId: form.id,
          blockId: a.blockId,
          questionId: a.questionId,
          answer: a.answer,
          status: a.status,
        },
      });
    }

    // Sous-étape 4.2 — Projection du CDC2 (Markdown des 7 blocs) vers les
    // champs structurés PcbRequirement : le compilateur (CDC1 → CDC2) doit
    // alimenter le formulaire intelligent, sans modification du prompt LLM.
    const compiledSource = desc ?? initialDescription ?? '';
    const compiledBlocks = parseCompiledBlocks(compiledSource);
    const structuredRequirements: Array<{
      category: string;
      key: string;
      value: string;
      status: string;
      source: string;
    }> = [];
    for (const block of compiledBlocks) {
      const category = COMPILED_BLOC_CATEGORY[block.bloc];
      if (!category) continue;
      for (const item of block.items) {
        const value = item.value.trim();
        if (!value) continue;
        structuredRequirements.push({
          category,
          key: item.label.trim() || block.title,
          value,
          status: 'proposed',
          source: 'compiled',
        });
      }
    }
    if (structuredRequirements.length > 0) {
      await prisma.pcbRequirement.deleteMany({ where: { projectId: project.id } });
      await prisma.pcbRequirement.createMany({
        data: structuredRequirements.map((r) => ({
          projectId: project.id,
          category: r.category,
          key: r.key,
          value: r.value,
          status: r.status,
          source: r.source,
        })),
      });
    }

    // Aucun appel LLM ici : l'enrichissement n'était ni persisté ni renvoyé.
    // L'analyse du CDC reste concentrée dans /api/pcb/analyze (cache + garde).
    pcbLog('M2','PARSE',{event:'parse.done',projectId: project.id,status:'ok',durationMs: Date.now()-t0,details:{count: structuredRequirements.length}});
    return NextResponse.json({
      projectId: project.id,
      formId: form.id,
      answerCount: answers.length,
      requirements: structuredRequirements,
    });
  } catch (e) {
    console.error('[PCB:REQUIREMENTS] Erreur parse', e);
    pcbLog('M2','PARSE',{event:'parse.error',projectId:'-',status:'error',durationMs: Date.now()-t0,error:e});
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erreur' }, { status: 500 });
  }
}
