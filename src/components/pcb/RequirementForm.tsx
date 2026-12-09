'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { requirementBlocks } from '@/lib/pcb/requirement-blocks';
import { detectIncoherences } from '@/lib/pcb/incoherence-detector';
import { checkConstraintViolations } from '@/lib/pcb/negative-constraints';
import { markdownToHtml } from '@/lib/pcb/markdown';
import type { CompileConflict, CompileViolation, RequirementAnswer } from '@/lib/pcb/types';
import type { SuspectLink } from '@/lib/pcb/suspect-links';
import { SimilarProjectsPanel } from '@/components/pcb/SimilarProjectsPanel';

function normalizeSelectAnswer(answer: string, options: string[]): string {
  const a = answer.trim().toLowerCase();
  if (!a) return answer;
  const exact = options.find((o) => o.toLowerCase() === a);
  if (exact) return exact;
  const contains = options.find(
    (o) => a.includes(o.toLowerCase()) || o.toLowerCase().includes(a),
  );
  return contains ?? answer;
}

function isOverridden(answer: RequirementAnswer, snapshot: RequirementAnswer[]): boolean {
  if (!Array.isArray(snapshot) || snapshot.length === 0) return false;
  const value = (answer.answer ?? '').trim();
  if (!value) return false;
  const snap = snapshot.find((s) => s.questionId === answer.questionId);
  if (!snap) return false;
  return value !== (snap.answer ?? '').trim();
}

function normalizeCompiledAnswers(
  incoming: Array<{ blockId?: string; questionId?: string; answer?: string; status?: string }>,
): RequirementAnswer[] {
  const byQuestion = new Map<string, { blockId: string; options?: string[]; type: string }>();
  for (const b of requirementBlocks) {
    for (const q of b.questions) {
      byQuestion.set(q.id, { blockId: b.id, options: q.options, type: q.type });
    }
  }
  const out: RequirementAnswer[] = [];
  for (const a of incoming) {
    const questionId = typeof a.questionId === 'string' ? a.questionId : '';
    const meta = byQuestion.get(questionId);
    if (!meta) continue;
    let answer = typeof a.answer === 'string' ? a.answer : '';
    if ((meta.type === 'select' || meta.type === 'multiselect') && meta.options) {
      if (meta.type === 'multiselect') {
        const parts = answer.split(',').map((p) => p.trim()).filter(Boolean);
        const mapped = parts.map((p) => normalizeSelectAnswer(p, meta.options!));
        answer = mapped.join(', ');
      } else {
        answer = normalizeSelectAnswer(answer, meta.options);
      }
    }
    out.push({
      blockId: meta.blockId,
      questionId,
      answer,
      status: (a.status as RequirementAnswer['status']) || 'proposed',
    });
  }
  return out;
}

export function RequirementForm({
  projectId,
  initialProjectName = '',
}: {
  projectId?: string;
  initialProjectName?: string;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<RequirementAnswer[]>([]);
  const [currentBlock, setCurrentBlock] = useState(0);
  const [incoherences, setIncoherences] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projectName, setProjectName] = useState(initialProjectName);
  const [generalIdea, setGeneralIdea] = useState('');
  const [compiledText, setCompiledText] = useState('');
  // M1.5 : snapshot des answers au dernier compile (surlignage des overrides).
  const [lastCompileSnapshot, setLastCompileSnapshot] = useState<RequirementAnswer[]>([]);
  // CDC2 : le Markdown compilé est rendu (HTML) ; le textarea sert uniquement
  // à l'édition brute avant validation.
  const [editingCompiled, setEditingCompiled] = useState(false);
  // S3 — déclenche la recherche de projets similaires dès que le CDC est compilé.
  const [similarQuery, setSimilarQuery] = useState('');
  // Première version générée par « Compiler » : conservée même si l'utilisateur
  // relance la compilation ou modifie le texte avant de valider.
  const [firstCompiledText, setFirstCompiledText] = useState('');
  const [compiling, setCompiling] = useState(false);
  const [validated, setValidated] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [constraints, setConstraints] = useState<string[]>([]);
  const [conflicts, setConflicts] = useState<CompileConflict[]>([]);
  const [questionsToAsk, setQuestionsToAsk] = useState<Array<{ blockId: string; questionId: string; question: string; reason: string }>>([]);
  const [verdict, setVerdict] = useState<'VERT' | 'ROUGE' | null>(null);
  const [blockingPoints, setBlockingPoints] = useState<string[]>([]);
  const [suspectLinks, setSuspectLinks] = useState<SuspectLink[]>([]);
  const [savedProjectId, setSavedProjectId] = useState<string | null>(projectId ?? null);

  // Reprise d'un projet existant : recharger le CDC sans perdre le travail.
  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/pcb/projects/${projectId}`);
        const data = await res.json();
        const p = data?.project;
        if (!res.ok || !p || cancelled) return;

        if (typeof p.name === 'string' && p.name.trim()) {
          setProjectName(p.name);
        }

        const initial = typeof p.initialDescription === 'string' ? p.initialDescription.trim() : '';
        const desc = typeof p.description === 'string' ? p.description.trim() : '';
        const looksCompiled = (s: string) => /(^|\n)#{1,3}\s+Bloc\s+\d+/i.test(s) || s.includes('### Bloc');

        // Restauration prudente : éviter de dupliquer / mélanger idée et CDC compilé.
        const compiled = looksCompiled(desc) ? desc : looksCompiled(initial) ? initial : '';
        const idea =
          !looksCompiled(initial) && initial
            ? initial
            : !looksCompiled(desc) && desc && desc !== compiled
              ? desc
              : '';

        if (idea) setGeneralIdea(idea);
        if (compiled) {
          setCompiledText(compiled);
          setSimilarQuery(compiled);
          setFirstCompiledText(looksCompiled(initial) ? initial : compiled);
        } else if (desc && !idea) {
          // fallback : conserver au moins le texte existant dans l'idée générale
          setGeneralIdea(desc);
        }

        // Toujours repartir sur le Bloc 1 lors d'une reprise projet.
        setCurrentBlock(0);
        setError(null);
        setVerdict(null);
        setBlockingPoints([]);

        const savedAnswers = Array.isArray((p as { requirementAnswers?: unknown[] }).requirementAnswers)
          ? ((p as { requirementAnswers: Array<{ blockId?: string; questionId?: string; answer?: string; status?: string }> }).requirementAnswers)
          : [];
        const reqs = Array.isArray(p.requirements) ? p.requirements : [];
        if (savedAnswers.length > 0 || reqs.length > 0) {
          // 1) source stable: réponses persistées (questionId ↔ BDD)
          const direct = normalizeCompiledAnswers(
            (savedAnswers.length > 0 ? savedAnswers : reqs).map((r: { category?: string; key?: string; value?: string; status?: string; blockId?: string; questionId?: string; answer?: string }) => ({
              blockId: (r as any).blockId ?? r.category,
              questionId: (r as any).questionId ?? r.key,
              answer: (r as any).answer ?? r.value,
              status: r.status || 'proposed',
            })),
          );

          // 2) mapping de secours par libellé (exigences issues du parsing CDC2)
          const byLabel = new Map<string, { blockId: string; questionId: string }>();
          for (const b of requirementBlocks) {
            for (const q of b.questions) {
              byLabel.set(`${b.id}::${q.label.trim().toLowerCase()}`, { blockId: b.id, questionId: q.id });
              byLabel.set(q.label.trim().toLowerCase(), { blockId: b.id, questionId: q.id });
            }
          }
          const fallback: RequirementAnswer[] = [];
          for (const r of reqs as Array<{ category?: string; key?: string; value?: string; status?: string }>) {
            const key = typeof r.key === 'string' ? r.key.trim().toLowerCase() : '';
            const cat = typeof r.category === 'string' ? r.category.trim().toLowerCase() : '';
            const hit = byLabel.get(`${cat}::${key}`) || byLabel.get(key);
            if (!hit) continue;
            const answer = typeof r.value === 'string' ? r.value : '';
            if (!answer.trim()) continue;
            fallback.push({ blockId: hit.blockId, questionId: hit.questionId, answer, status: (r.status as RequirementAnswer['status']) || 'proposed' });
          }

          const merged = [...direct];
          for (const a of fallback) {
            if (!merged.some((m) => m.questionId === a.questionId)) merged.push(a);
          }
          const normalized = normalizeCompiledAnswers(merged);
          if (normalized.length > 0) {
            setAnswers(normalized);
            setIncoherences(detectIncoherences(normalized));
          } else {
            setAnswers([]);
            setIncoherences([]);
          }
        } else {
          setAnswers([]);
          setIncoherences([]);
        }
      } catch {
        // silencieux : reprise manuelle possible
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // Même helper pur que le serveur, recalculé au rendu : aucune copie locale
  // ne peut rester obsolète après une édition du texte ou des réponses.
  const violations = checkConstraintViolations({ compiled: compiledText, answers, constraints });
  const needsReview = violations.length > 0 || conflicts.length > 0;

  function focusIssue(message: string, questionId?: string) {
    setError(message);
    if (!questionId) return;
    const bi = requirementBlocks.findIndex((b) => b.questions.some((q) => q.id === questionId));
    if (bi >= 0) setCurrentBlock(bi);
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-field-id="field-${questionId}"], [data-testid="field-${questionId}"]`,
      );
      el?.focus();
      el?.scrollIntoView({ block: 'center' });
    });
  }

  function unresolvedIssue(): { message: string; questionId?: string } | null {
    const pending = answers.find((a) => a.status === 'missing' || a.status === 'to_verify');
    if (pending) {
      const label = pending.status === 'missing' ? 'À préciser' : 'À vérifier';
      return {
        message: `${label} : ${pending.questionId}. Renseignez ce champ avant de valider.`,
        questionId: pending.questionId,
      };
    }
    if (violations.length > 0) {
      return {
        message: violations[0]!.message,
        questionId: violations[0]!.questionId || undefined,
      };
    }
    if (conflicts.length > 0) {
      const c = conflicts[0]!;
      return {
        message: `Conflit à arbitrer : ${c.need} — « ${c.forbidden} » est exclu.`,
        questionId: c.questionId,
      };
    }
    return null;
  }

  const block = requirementBlocks[currentBlock];
  if (!block) return null;
  const isLastBlock = currentBlock === requirementBlocks.length - 1;

  function handleAnswer(questionId: string, answer: string) {
    // Un message de champ manquant devient faux dès que l'utilisateur corrige
    // une réponse : on l'efface immédiatement (pas seulement au prochain clic).
    setError(null);
    setAnswers((prev) => {
      const next = prev.filter((a) => a.questionId !== questionId);
      next.push({ blockId: block!.id, questionId, answer, status: 'proposed' });
      setIncoherences(detectIncoherences(next));
      return next;
    });
  }

  function answerFor(questionId: string): string {
    return answers.find((a) => a.questionId === questionId)?.answer ?? '';
  }

  function toggleMulti(questionId: string, option: string, current: string) {
    const values = current
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    const next = values.includes(option) ? values.filter((v) => v !== option) : [...values, option];
    handleAnswer(questionId, next.join(', '));
  }

  async function indexProjectLocal(pid: string, name: string, desc: string, status: string) {
    const tauri = typeof window !== 'undefined' && !!(window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
    if (!tauri || !pid) return;
    try {
      await (window as unknown as { __TAURI_INTERNALS__: { invoke: (cmd: string, args?: unknown) => Promise<unknown> } }).__TAURI_INTERNALS__.invoke(
        'upsert_pcb_project_index',
        { project: { id: pid, name: name || 'Projet PCB', description: desc, initial_description: firstCompiledText || desc, status } },
      );
      console.info('[PCB][S3][INDEX] indexed', { projectId: pid });
    } catch (e) {
      console.warn('[PCB][S3][INDEX] index failed', e);
    }
  }

  // Validation du contexte compilé : focus sur le premier champ requis manquant,
  // sinon création du projet et redirection vers l'analyse automatique du CDC.
  async function submitValidated(): Promise<{ ok: boolean; projectId?: string }> {
    const contextText = compiledText.trim();
    if (!projectName.trim()) {
      setError('Le nom du projet est obligatoire.');
      return { ok: false };
    }
    if (!contextText) {
      setError('La description technique compilée est obligatoire.');
      return { ok: false };
    }
    const missing = requirementBlocks.flatMap((b, bi) =>
      b.questions.filter((q) => q.required && !answerFor(q.id).trim()).map((q) => ({ q, bi })),
    );
    if (missing.length > 0) {
      const first = missing[0]!;
      setCurrentBlock(first.bi);
      setError(`Champ requis manquant : ${first.q.label}`);
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(
          `[data-field-id="field-${first.q.id}"], [data-testid="field-${first.q.id}"]`,
        );
        el?.focus();
        el?.scrollIntoView({ block: 'center' });
      });
      return { ok: false };
    }
    const issue = unresolvedIssue();
    if (issue) {
      focusIssue(issue.message, issue.questionId);
      return { ok: false };
    }
    setSubmitting(true);
    setError(null);
    setVerdict(null);
    setBlockingPoints([]);
    try {
      // 1. Sauvegarder / créer le projet (sans redirection)
      const res = await fetch('/api/pcb/requirements/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: savedProjectId ?? projectId,
          answers,
          description: contextText,
          initialDescription: firstCompiledText || contextText,
          projectName: projectName.trim(),
          status: dirty ? 'draft' : 'requirements_validated',
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `Erreur ${res.status}`);
      if (!data.projectId) throw new Error('Projet créé mais projectId manquant');
      const pid = data.projectId as string;
      setSavedProjectId(pid);
      void indexProjectLocal(pid, projectName.trim(), contextText, dirty ? 'draft' : 'requirements_validated');

      // 2. Déclencher la validation (Passe 2 / gate CDC) — pas de redirection
      const vRes = await fetch('/api/pcb/requirements/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: pid }),
      });
      const vData = await vRes.json().catch(() => ({}));
      if (vRes.ok && vData?.ok) {
        setVerdict('VERT');
        setBlockingPoints([]);
        return { ok: true, projectId: pid };
      } else {
        const points: string[] = [];
        if (Array.isArray(vData?.blocking)) points.push(...vData.blocking.map(String));
        if (Array.isArray(vData?.missingCategories)) points.push(...vData.missingCategories.map((c: unknown) => `Catégorie manquante : ${String(c)}`));
        if (Array.isArray(vData?.errors)) points.push(...vData.errors.map(String));
        if (typeof vData?.error === 'string') points.push(vData.error);
        if (typeof vData?.message === 'string') points.push(vData.message);
        if (points.length === 0) points.push('Validation incomplète : vérifiez les champs requis et les contraintes.');
        setVerdict('ROUGE');
        setBlockingPoints(points);
        return { ok: false };
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur');
      return { ok: false };
    } finally {
      setSubmitting(false);
    }
  }

  function nextBlock() {
    const current = requirementBlocks[currentBlock];
    if (!current) return;
    const missingRequired = current.questions.filter((q) => q.required && !answerFor(q.id).trim());
    if (missingRequired.length > 0) {
      const first = missingRequired[0]!;
      setError(`Champ requis manquant : ${first.label}`);
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(
          `[data-field-id="field-${first.id}"], [data-testid="field-${first.id}"]`,
        );
        el?.focus();
        el?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    if (isLastBlock) return;
    setCurrentBlock((b) => b + 1);
  }

  function prevBlock() {
    if (currentBlock === 0) return;
    setCurrentBlock((b) => b - 1);
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <div className="mb-6">
        {!validated ? (
          <>
            <div className="mb-4 space-y-2">
              <label className="block text-sm font-medium" htmlFor="project-name">
                Nom du projet <span className="text-red-500">*</span>
              </label>
              <input
                id="project-name"
                data-testid="input-project-name"
                type="text"
                className="w-full rounded border p-2"
                placeholder="Ex : Clignotant LED 9V — banc d'essai"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
              <p className="text-xs text-gray-500">
                Contexte métier conservé avec le projet : il servira à retrouver des projets
                similaires (RAG) et à guider la compilation IA.
              </p>
            </div>
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-2 rounded-lg border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <label className="block text-sm font-medium">
                    Idée générale de la carte <span className="text-red-500">*</span>
                  </label>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Étape 1</span>
                </div>
                <textarea
                  data-testid="textarea-general-idea"
                  rows={6}
                  className="mt-1 min-h-[160px] w-full flex-1 rounded-md border p-4"
                  placeholder="Ex : Carte de commande moteur pour convoyeur industriel, alimentée en 24 V, avec communication CAN..."
                  value={generalIdea}
                  onChange={(e) => setGeneralIdea(e.target.value)}
                />
                <p className="text-xs text-gray-500">
                  Description libre du projet : fonction, contexte, contraintes majeures.
                </p>
              </div>

              <div className="flex flex-col gap-2 rounded-lg border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <label className="block text-sm font-medium">
                    Description technique compilée (IA)
                  </label>
                  {compiledText && !editingCompiled && (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Généré</span>
                  )}
                </div>
                {editingCompiled || !compiledText.trim() ? (
                  <textarea
                    data-testid="textarea-compiled"
                    rows={6}
                    className="mt-1 max-h-[400px] min-h-[160px] w-full flex-1 overflow-y-auto rounded-md border p-4"
                    placeholder="Cliquez sur « Compiler » pour générer la description technique structurée..."
                    value={compiledText}
                    onChange={(e) => setCompiledText(e.target.value)}
                  />
                ) : (
                  <div data-testid="split-view" className="mt-1 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div
                      data-testid="markdown-compiled"
                      className="mt-1 max-h-[400px] w-full flex-1 overflow-y-auto rounded-md border p-4 text-sm text-foreground [&_h1]:mt-2 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:mt-1.5 [&_h3]:text-base [&_h3]:font-bold [&_h4]:text-sm [&_h4]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                      dangerouslySetInnerHTML={{ __html: markdownToHtml(compiledText) }}
                    />
                    <div data-testid="split-answers" className="max-h-[400px] overflow-y-auto rounded-md border p-4 text-sm">
                      <p className="mb-2 text-sm font-medium">Propositions ingénieur (lecture)</p>
                      {(() => {
                        const blockAnswers = answers.filter((a) => a.blockId === block.id);
                        if (blockAnswers.length === 0) {
                          return <p className="text-xs text-gray-500">Aucune proposition pour ce bloc.</p>;
                        }
                        return (
                          <ul className="space-y-2">
                            {blockAnswers.map((a, i) => {
                              const label =
                                block.questions.find((q) => q.id === a.questionId)?.label ?? a.questionId;
                              const overridden = isOverridden(a, lastCompileSnapshot);
                              return (
                                <li
                                  key={`${a.blockId}-${a.questionId}-${i}`}
                                  className={`rounded border p-2 text-sm ${overridden ? 'border-l-2 border-amber-400 pl-2' : ''}`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-medium">{label}</span>
                                    {a.status === 'missing' && (
                                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-700">
                                        À préciser
                                      </span>
                                    )}
                                    {a.status === 'to_verify' && (
                                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                                        À vérifier
                                      </span>
                                    )}
                                    {a.status === 'confirmed' && (
                                      <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-700">
                                        Confirmé
                                      </span>
                                    )}
                                    {a.status !== 'missing' && a.status !== 'to_verify' && a.status !== 'confirmed' && (
                                      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-700">
                                        Proposition
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1 whitespace-pre-wrap text-gray-800">{a.answer}</p>
                                  {overridden && (
                                    <span className="mt-1 block text-[10px] text-amber-700">Modifié manuellement</span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        );
                      })()}
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="btn-compile"
                    disabled={compiling || !generalIdea.trim() || !projectName.trim()}
                    className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                    onClick={async () => {
                      if (compiling) return;
                      setCompiling(true);
                      setError(null);
                      try {
                        const res = await fetch('/api/pcb/requirements/compile', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            description: generalIdea.trim(),
                            projectName: projectName.trim(),
                            answers,
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok || data.error) {
                          throw new Error(data.error || `Erreur ${res.status}`);
                        }
                        const compiled =
                          typeof data.compiled === 'string' ? data.compiled.trim() : '';
                        const nextConstraints = Array.isArray(data.constraints)
                          ? (data.constraints as string[])
                          : [];
                        const nextConflicts = Array.isArray(data.conflicts)
                          ? (data.conflicts as CompileConflict[])
                          : [];
                        const serverViolations = Array.isArray(data.violations)
                          ? (data.violations as CompileViolation[])
                          : [];
                        const nextQuestions = Array.isArray(data.questions_to_ask)
                          ? (data.questions_to_ask as Array<{ blockId: string; questionId: string; question: string; reason: string }>)
                          : [];
                        const clean =
                          data.needsReview !== true &&
                          nextConflicts.length === 0 &&
                          serverViolations.length === 0;
                        setCompiledText(compiled);
                        setLastCompileSnapshot(
                          Array.isArray(data.answersSnapshot)
                            ? (data.answersSnapshot as RequirementAnswer[])
                            : [],
                        );
                        setSimilarQuery(compiled);
                        const existingPid = savedProjectId ?? projectId ?? null;
                        if (existingPid && compiled) {
                          void indexProjectLocal(existingPid, projectName.trim() || 'Projet PCB', compiled, 'draft');
                        }
                        setConstraints(nextConstraints);
                        setConflicts(nextConflicts);
                        setQuestionsToAsk(nextQuestions);
                        setSuspectLinks(Array.isArray(data.suspectLinks) ? (data.suspectLinks as SuspectLink[]) : []);
                        // Piège F1 : la première compilation sert d'initialDescription.
                        // Ne la figer que si elle est fidèle au texte client.
                        if (clean) setFirstCompiledText((prev) => prev || compiled);
                        if (Array.isArray(data.answers)) {
                          const normalized = normalizeCompiledAnswers(data.answers);
                          setAnswers((prev) => {
                            const next = [...prev];
                            for (const na of normalized) {
                              const idx = next.findIndex((a) => a.questionId === na.questionId);
                              if (idx === -1) {
                                next.push(na);
                                continue;
                              }
                              const local = next[idx]!;
                              const keepLocal =
                                (local.status === 'proposed' || local.status === 'to_verify') &&
                                local.answer.trim() !== '' &&
                                local.answer.trim() !== na.answer.trim();
                              if (!keepLocal) next[idx] = na;
                            }
                            setIncoherences(detectIncoherences(next));
                            return next;
                          });
                        }
                      } catch (e) {
                        setError(e instanceof Error ? e.message : 'Erreur de compilation');
                      } finally {
                        setCompiling(false);
                      }
                    }}
                  >
                    {compiling ? 'Compilation...' : compiledText ? 'Relancer' : 'Compiler'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCompiled((prev) => !prev)}
                    className="rounded border bg-white px-3 py-1.5 text-sm text-gray-700"
                  >
                    {editingCompiled ? 'Terminer l’édition' : 'Modifier'}
                  </button>
                  {compiledText && (
                    <button
                      type="button"
                      data-testid="btn-validate"
                      disabled={compiling || submitting}
                      className="rounded bg-green-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                      onClick={() => {
                        void submitValidated();
                      }}
                    >
                      {submitting ? 'Validation...' : 'Valider'}
                    </button>
                  )}
                </div>
                <SimilarProjectsPanel query={similarQuery} excludeProjectId={savedProjectId ?? projectId ?? null} projectId={savedProjectId ?? projectId ?? null} />

                {constraints.length > 0 && (
                  <div className="mt-2 rounded border border-blue-200 bg-blue-50 p-2 text-xs text-blue-800">
                    <p className="font-semibold">Contraintes extraites du texte client</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {constraints.map((c, i) => (
                        <span key={`${c}-${i}`} className="rounded bg-white px-1.5 py-0.5">
                          « {c} »
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {conflicts.length > 0 && (
                  <div className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
                    <p className="font-semibold">Conflits à arbitrer</p>
                    <ul className="mt-1 list-disc pl-5">
                      {conflicts.map((c, i) => (
                        <li key={`${c.questionId}-${i}`}>
                          {c.need} — « {c.forbidden} » exclu. {c.explanation}
                          <button
                            type="button"
                            className="ml-2 underline"
                            onClick={() => setConflicts((prev) => prev.filter((_, j) => j !== i))}
                          >
                            Arbitré
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {violations.length > 0 && (
                  <div className="mt-2 rounded border border-red-300 bg-red-50 p-2 text-xs text-red-700">
                    <p className="font-semibold">Interdictions réintroduites par la compilation</p>
                    <ul className="mt-1 list-disc pl-5">
                      {violations.map((v, i) => (
                        <li key={`${v.questionId}-${v.term}-${i}`}>{v.message}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {questionsToAsk.length > 0 && (
                  <div className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
                    <div className="font-semibold">Points à clarifier (M1)</div>
                    <ul className="mt-1 list-disc pl-5">
                      {questionsToAsk.map((q, i) => (
                        <li key={`${q.questionId}-${i}`}>
                          <button
                            type="button"
                            className="text-left underline decoration-amber-500 underline-offset-2"
                            onClick={() => focusIssue(q.question, q.questionId)}
                          >
                            {q.question}
                          </button>
                          {q.reason ? <span className="text-amber-800"> — {q.reason}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {needsReview && (
                  <p className="mt-2 text-xs font-medium text-amber-700">
                    Corrigez les champs signalés avant de valider.
                  </p>
                )}
                {verdict === 'VERT' && (
                  <div className="mt-3 rounded border border-green-300 bg-green-50 p-3 text-sm text-green-800">
                    <p className="font-semibold">CDC validé (verdict VERT)</p>
                    <p className="mt-1">CDC validé. Vous pouvez poursuivre la saisie des blocs (Suivant) puis finaliser lorsque tous les champs obligatoires sont renseignés.</p>
                  </div>
                )}
                {verdict === 'ROUGE' && (
                  <div className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
                    <p className="font-semibold">CDC refusé (verdict ROUGE)</p>
                    <p className="mt-1">Corrigez les points bloquants avant de passer à l'étape suivante.</p>
                    {blockingPoints.length > 0 && (
                      <ul className="mt-2 list-disc pl-5">
                        {blockingPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                <p className="text-xs text-gray-500">
                  Généré par IA à partir de l&apos;idée générale. Modifiable avant validation.
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <label className="block text-sm font-medium">
              Contexte validé <span className="text-green-600">✓</span>
            </label>
            <textarea
              data-testid="textarea-validated"
              rows={6}
              className="mt-1 w-full rounded border border-green-300 bg-green-50 p-2"
              value={compiledText}
              onChange={(e) => {
                setCompiledText(e.target.value);
                setDirty(true);
              }}
            />
            <div className="flex flex-wrap gap-2">
              {dirty && (
                <button
                  type="button"
                  data-testid="btn-revalidate"
                  className="rounded bg-green-600 px-3 py-1.5 text-sm text-white"
                  onClick={() => {
                    void submitValidated();
                  }}
                >
                  Valider les modifications
                </button>
              )}
              <button
                type="button"
                data-testid="btn-edit"
                className="rounded border px-3 py-1.5 text-sm"
                onClick={() => {
                  setValidated(false);
                  setDirty(false);
                }}
              >
                Modifier
              </button>
              {!dirty && (
                <span className="self-center text-xs text-green-700">
                  ✓ Phase pré-implantation validée
                </span>
              )}
              {dirty && (
                <span className="self-center text-xs text-amber-700">
                  Modifications non validées
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500">
              Contexte technique validé. Les réponses du formulaire ont été pré-remplies.
            </p>
          </div>
        )}
      </div>

      <div className="mb-6">
        <div className="flex gap-2">
          {requirementBlocks.map((b, i) => (
            <div
              key={b.id}
              className={`h-2 flex-1 rounded ${i <= currentBlock ? 'bg-blue-600' : 'bg-gray-200'}`}
            />
          ))}
        </div>
        <p className="mt-2 text-sm text-gray-500">
          Bloc {currentBlock + 1} / {requirementBlocks.length}
        </p>
      </div>

      <h2 className="text-2xl font-bold" data-testid="block-title">
        {block.title}
      </h2>
      <p className="mb-6 text-gray-600">{block.description}</p>

      {(() => {
        const blockSuspects = suspectLinks.filter((s) => s.blockCategory === block.id);
        if (blockSuspects.length === 0) return null;
        return (
          <div className="mb-4 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <div className="font-semibold">À revérifier (Suspect Links)</div>
            <ul className="mt-1 list-disc pl-5">
              {blockSuspects.map((s, i) => (
                <li key={`${s.blockCategory}-${s.questionId}-${i}`}>{s.reason}</li>
              ))}
            </ul>
            <button
              type="button"
              className="mt-2 rounded border border-amber-400 bg-white px-2 py-1 text-xs text-amber-800"
              onClick={() => {
                setAnswers((prev) => {
                  const next = prev.map((a) =>
                    a.blockId === block.id && a.status === 'to_verify' ? { ...a, status: 'confirmed' as const } : a,
                  );
                  setIncoherences(detectIncoherences(next));
                  return next;
                });
                setSuspectLinks((prev) => prev.filter((s) => s.blockCategory !== block.id));
              }}
            >
              Marquer revu
            </button>
          </div>
        );
      })()}

      <div className="space-y-4">
        {block.questions.map((q) => {
          const fieldStatus = answers.find((a) => a.questionId === q.id)?.status;
          return (
            <div key={q.id}>
              <label className="block text-sm font-medium">
                {q.label} {q.required && <span className="text-red-500">*</span>}
                {fieldStatus === 'missing' && (
                  <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-700">
                    À préciser
                  </span>
                )}
                {fieldStatus === 'to_verify' && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                    À vérifier
                  </span>
                )}
              </label>
              {q.type === 'select' && (
                <select
                  data-testid={`select-${q.id}`}
                  data-field-id={`field-${q.id}`}
                  className="mt-1 w-full rounded border p-2"
                  value={answerFor(q.id)}
                  onChange={(e) => handleAnswer(q.id, e.target.value)}
                >
                  <option value="">Sélectionner...</option>
                  {q.options?.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              )}
              {q.type === 'multiselect' && (
                <div data-testid={`field-${q.id}`} className="mt-1 flex flex-wrap gap-3">
                  {(q.options ?? []).map((o) => {
                    const selected = answerFor(q.id)
                      .split(',')
                      .map((v) => v.trim())
                      .filter(Boolean)
                      .includes(o);
                    return (
                      <label key={o} className="flex items-center gap-1 text-sm">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleMulti(q.id, o, answerFor(q.id))}
                        />
                        {o}
                      </label>
                    );
                  })}
                </div>
              )}
              {q.type === 'text' && (
                <input
                  data-testid={`input-${q.id}`}
                  data-field-id={`field-${q.id}`}
                  type="text"
                  className="mt-1 w-full rounded border p-2"
                  value={answerFor(q.id)}
                  onChange={(e) => handleAnswer(q.id, e.target.value)}
                />
              )}
              {q.type === 'number' && (
                <input
                  data-testid={`field-${q.id}`}
                  type="number"
                  className="mt-1 w-full rounded border p-2"
                  value={answerFor(q.id)}
                  onChange={(e) => handleAnswer(q.id, e.target.value)}
                />
              )}
              {q.type === 'checkbox' && (
                <input
                  data-testid={`field-${q.id}`}
                  type="checkbox"
                  className="mt-1"
                  checked={answerFor(q.id) === 'oui'}
                  onChange={(e) => handleAnswer(q.id, e.target.checked ? 'oui' : 'non')}
                />
              )}
            </div>
          );
        })}
      </div>

      {incoherences.length > 0 && (
        <div className="mt-6 rounded border border-amber-300 bg-amber-50 p-3">
          <p className="font-semibold text-amber-800">Incohérences détectées :</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-amber-700">
            {incoherences.map((inc, i) => (
              <li key={i}>{inc}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-8 flex justify-between">
        <button
          type="button"
          onClick={prevBlock}
          disabled={currentBlock === 0}
          className="rounded border px-4 py-2 disabled:opacity-50"
        >
          Précédent
        </button>
        {isLastBlock ? (
          <button
            type="button"
            className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
            disabled={submitting}
            onClick={async () => {
              if (submitting) return;
              const result = await submitValidated();
              if (result.ok) {
                const pid = result.projectId ?? savedProjectId ?? projectId;
                if (pid) router.push(`/admin/pcb/${pid}/cahier-des-charges`);
              }
            }}
          >
            {submitting ? 'Validation...' : 'Valider le cahier des charges'}
          </button>
        ) : (
          <button
            type="button"
            onClick={nextBlock}
            className="rounded bg-blue-600 px-4 py-2 text-white"
          >
            Suivant
          </button>
        )}
      </div>
    </div>
  );
}
