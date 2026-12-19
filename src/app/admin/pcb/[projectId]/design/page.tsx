'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

type Design1 = {
  validation?: { verdict?: string; checkedAt?: string; checklist?: Array<{ id?: string; ok?: boolean; level?: string; label?: string; detail?: string }>; blockers?: string[]; warnings?: string[] };
  generatedAt?: string; status?: string;
  netlist?: { components?: unknown[]; nets?: unknown[] };
  placement?: unknown; drcErc?: unknown; simulations?: unknown; ragCitations?: unknown;
} | null;

function isTauriDesktop() {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { __TAURI_INTERNALS__?: unknown; __TAURI__?: unknown; isTauri?: unknown };
  return !!(w.__TAURI_INTERNALS__ || w.__TAURI__ || w.isTauri);
}

export default function PcbDesignPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = String(params?.projectId || '');
  const [design, setDesign] = useState<Design1 | null>(null);
  const [specText, setSpecText] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- SSR-safe: must stay false on first render to avoid hydration mismatch
  useEffect(() => { setIsDesktop(isTauriDesktop()); }, []);

  async function loadAll() {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const [dRes, pRes] = await Promise.all([
        fetch(`/api/pcb/design/${encodeURIComponent(projectId)}`, { cache: 'no-store' }),
        fetch(`/api/pcb/projects/${encodeURIComponent(projectId)}`, { cache: 'no-store' }),
      ]);
      if (dRes.ok) {
        const j = await dRes.json();
        setDesign(j.design || null);
      } else {
        setDesign(null);
      }
      if (pRes.ok) {
        const p = await pRes.json();
        const desc = p?.project?.description || p?.project?.initialDescription || '';
        setSpecText(desc);
      }
      // also try CDC text
      const cdcRes = await fetch(`/api/pcb/requirements/compile?projectId=${encodeURIComponent(projectId)}`, { cache: 'no-store' }).catch(() => null);
      if (cdcRes && cdcRes.ok) {
        const c = await cdcRes.json().catch(() => null);
        if (c?.compiled) setSpecText(String(c.compiled));
      }
    } catch (e: unknown) {
      setError((e as { message?: string })?.message || 'Erreur chargement');
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- dependency data load; synchronous loading reset is intentional
  useEffect(() => { loadAll(); }, [projectId]);

  async function generate() {
    setLoading(true); setError(null); setMsg(null);
    try {
      const res = await fetch('/api/pcb/design', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Erreur génération');
      setDesign(j.design);
      setMsg('DESIGN1 généré.');
    } catch (e: unknown) {
      setError((e as { message?: string })?.message || 'Erreur génération');
    } finally { setLoading(false); }
  }

  async function validate() {
    setValidating(true); setError(null); setMsg(null);
    try {
      const res = await fetch(`/api/pcb/design/${encodeURIComponent(projectId)}/validate`, { method: 'POST' });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Erreur validation');
      setMsg(`Verdict: ${j.verdict} (${(j.blockers || []).length} bloqueur(s))`);
      await loadAll();
    } catch (e: unknown) {
      setError((e as { message?: string })?.message || 'Erreur validation');
    } finally { setValidating(false); }
  }

  async function syncPull() {
    setLoading(true); setError(null); setMsg(null);
    try {
      const res = await fetch(`/api/pcb/projects/${encodeURIComponent(projectId)}/sync`, { cache: 'no-store' });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Erreur sync');
      if (j.design1) setDesign(j.design1);
      setMsg('Sync web récupérée (CDC/SPEC/DESIGN/GERBER disponibles).');
    } catch (e: unknown) { setError((e as { message?: string })?.message || 'Erreur sync'); }
    finally { setLoading(false); }
  }

  async function syncPush() {
    if (!design) { setError('Aucun DESIGN1 à synchroniser.'); return; }
    setLoading(true); setError(null); setMsg(null);
    try {
      const res = await fetch(`/api/pcb/projects/${encodeURIComponent(projectId)}/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ design1: design }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Erreur sync');
      setMsg('DESIGN1 synchronisé vers le web.');
    } catch (e: unknown) { setError((e as { message?: string })?.message || 'Erreur sync'); }
    finally { setLoading(false); }
  }

  const checklist = design?.validation?.checklist || [];

  return (
    <div style={{ padding: 24, maxWidth: 1400, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 24, fontWeight: 700 }}>Étape 3 — Conception (DESIGN1)</h1>
      <p style={{ color: '#555' }}>Projet: <code>{projectId}</code></p>
      {!isDesktop && (
        <div style={{ background: '#fff8e1', border: '1px solid #f0c36d', padding: 12, margin: '12px 0', borderRadius: 8 }}>
          <strong>Mode desktop requis.</strong> Cette étape (conception KiCad/Freerouting) nécessite l’application Tauri desktop.
          Le mode web est limité aux étapes 1-2 (CDC / Compilation). Ouvrez ce projet dans le desktop pour générer DESIGN1.
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, margin: '12px 0', flexWrap: 'wrap' }}>
        <button onClick={generate} disabled={loading || !isDesktop} style={{ padding: '8px 14px' }}>{loading ? '...' : 'Générer DESIGN1'}</button>
        <button onClick={validate} disabled={validating || !design || !isDesktop} style={{ padding: '8px 14px' }}>{validating ? '...' : 'Vérifier (VERT/ROUGE)'}</button>
        <button onClick={loadAll} disabled={loading} style={{ padding: '8px 14px' }}>Rafraîchir</button>
        <button onClick={syncPull} disabled={loading} style={{ padding: '8px 14px' }}>Synchroniser depuis web</button>
        <button onClick={syncPush} disabled={loading || !design} style={{ padding: '8px 14px' }}>Pousser DESIGN1 vers web</button>
      </div>
      {error && <div style={{ background: '#fee', border: '1px solid #f99', padding: 10, marginBottom: 10 }}>{error}</div>}
      {msg && <div style={{ background: '#eef', border: '1px solid #99f', padding: 10, marginBottom: 10 }}>{msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <h2 style={{ fontWeight: 700 }}>SPEC1 (contexte / CDC)</h2>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 320, overflow: 'auto' }}>{specText || '(Aucune description chargée)'}</pre>
        </section>

        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <h2 style={{ fontWeight: 700 }}>Verdict validation</h2>
          {!design?.validation ? <p>Aucune validation encore.</p> : (
            <div>
              <p style={{ fontSize: 18, fontWeight: 700, color: design.validation.verdict === 'VERT' ? '#0a7a2f' : '#b00020' }}>
                {design.validation.verdict}
              </p>
              <p style={{ fontSize: 12, color: '#666' }}>Vérifié le {design.validation.checkedAt}</p>
              <ul style={{ marginTop: 8 }}>
                {checklist.map((c, idx) => (
                  <li key={c.id || idx} style={{ marginBottom: 6 }}>
                    <strong style={{ color: c.ok ? '#0a7a2f' : '#b00020' }}>{c.ok ? 'OK' : 'KO'}</strong>{' '}
                    <span>[{c.level}] {c.label}</span>
                    <div style={{ fontSize: 12, color: '#555' }}>{c.detail}</div>
                  </li>
                ))}
              </ul>
              {(design?.validation?.blockers?.length ?? 0) > 0 && (
                <div style={{ marginTop: 8, background: '#fff5f5', padding: 8 }}>
                  <strong>Bloqueurs:</strong>
                  <ul>{(design?.validation?.blockers || []).map((b: string, i: number) => <li key={i}>{b}</li>)}</ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginTop: 16 }}>
        <h2 style={{ fontWeight: 700 }}>DESIGN1 — Netlist</h2>
        {!design ? <p>Aucun DESIGN1. Cliquez “Générer DESIGN1”.</p> : (
          <>
            <p style={{ fontSize: 12, color: '#666' }}>Généré le {design.generatedAt} — statut {design.status}</p>
            <h3 style={{ fontWeight: 600, marginTop: 8 }}>Composants ({design.netlist?.components?.length || 0})</h3>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 220, overflow: 'auto' }}>{JSON.stringify(design.netlist?.components || [], null, 2)}</pre>
            <h3 style={{ fontWeight: 600, marginTop: 8 }}>Nets ({design.netlist?.nets?.length || 0})</h3>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 220, overflow: 'auto' }}>{JSON.stringify(design.netlist?.nets || [], null, 2)}</pre>
          </>
        )}
      </section>

      <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginTop: 16 }}>
        <h2 style={{ fontWeight: 700 }}>Placement</h2>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 260, overflow: 'auto' }}>{JSON.stringify(design?.placement || {}, null, 2)}</pre>
      </section>

      <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginTop: 16 }}>
        <h2 style={{ fontWeight: 700 }}>DRC/ERC</h2>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 260, overflow: 'auto' }}>{JSON.stringify(design?.drcErc || {}, null, 2)}</pre>
      </section>

      <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginTop: 16 }}>
        <h2 style={{ fontWeight: 700 }}>Simulations</h2>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 260, overflow: 'auto' }}>{JSON.stringify(design?.simulations || [], null, 2)}</pre>
      </section>

      <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginTop: 16 }}>
        <h2 style={{ fontWeight: 700 }}>Citations RAG</h2>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 260, overflow: 'auto' }}>{JSON.stringify(design?.ragCitations || [], null, 2)}</pre>
      </section>
    </div>
  );
}
