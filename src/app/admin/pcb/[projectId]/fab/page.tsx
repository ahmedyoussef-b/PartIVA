'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

function isTauriDesktop() {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { __TAURI_INTERNALS__?: unknown; __TAURI__?: unknown; isTauri?: unknown };
  return !!(w.__TAURI_INTERNALS__ || w.__TAURI__ || w.isTauri);
}

export default function PcbFabPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = String(params?.projectId || '');
  const [design, setDesign] = useState<{ projectName?: string; netlist?: { components?: unknown[]; nets?: unknown[] }; placement?: { board?: unknown }; validation?: { verdict?: string } } | null>(null);
  const [gerber, setGerber] = useState<{ validation?: { verdict?: string; blockers?: string[] }; files?: unknown[]; bom?: { items?: unknown[]; csv?: string }; cpl?: { items?: unknown[]; csv?: string }; drc?: unknown; routing?: unknown; ragCitations?: unknown; [k: string]: unknown } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- SSR-safe: must stay false on first render to avoid hydration mismatch
  useEffect(() => { setIsDesktop(isTauriDesktop()); }, []);

  async function loadAll() {
    if (!projectId) return;
    setLoading(true); setError(null);
    try {
      const [dRes, gRes] = await Promise.all([
        fetch(`/api/pcb/design/${encodeURIComponent(projectId)}`, { cache: 'no-store' }),
        fetch(`/api/pcb/fab/${encodeURIComponent(projectId)}`, { cache: 'no-store' }),
      ]);
      setDesign(dRes.ok ? (await dRes.json()).design : null);
      setGerber(gRes.ok ? (await gRes.json()).gerber : null);
    } catch (e: unknown) { setError((e as { message?: string })?.message || 'Erreur chargement'); }
    finally { setLoading(false); }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- dependency data load; synchronous loading reset is intentional
  useEffect(() => { loadAll(); }, [projectId]);

  async function generate() {
    setLoading(true); setError(null); setMsg(null);
    try {
      const res = await fetch('/api/pcb/fab', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId, manufacturer: 'JLCPCB' }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Erreur génération');
      setGerber(j.gerber); setMsg('GERBER1 généré.');
    } catch (e: unknown) { setError((e as { message?: string })?.message || 'Erreur génération'); }
    finally { setLoading(false); }
  }

  async function validate() {
    setLoading(true); setError(null); setMsg(null);
    try {
      const res = await fetch(`/api/pcb/fab/${encodeURIComponent(projectId)}/validate`, { method: 'POST' });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Erreur validation');
      setMsg(`Verdict: ${j.verdict} (${(j.blockers || []).length} bloqueur(s))`);
      await loadAll();
    } catch (e: unknown) { setError((e as { message?: string })?.message || 'Erreur validation'); }
    finally { setLoading(false); }
  }

  async function syncPull() {
    setLoading(true); setError(null); setMsg(null);
    try {
      const res = await fetch(`/api/pcb/projects/${encodeURIComponent(projectId)}/sync`, { cache: 'no-store' });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Erreur sync');
      if (j.design1) setDesign(j.design1);
      if (j.gerber1) setGerber(j.gerber1);
      setMsg('Sync web récupérée.');
    } catch (e: unknown) { setError((e as { message?: string })?.message || 'Erreur sync'); }
    finally { setLoading(false); }
  }

  async function syncPush() {
    if (!gerber && !design) { setError('Aucun DESIGN1/GERBER1 à synchroniser.'); return; }
    setLoading(true); setError(null); setMsg(null);
    try {
      const res = await fetch(`/api/pcb/projects/${encodeURIComponent(projectId)}/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ design1: design, gerber1: gerber }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Erreur sync');
      setMsg('DESIGN1/GERBER1 synchronisés vers le web.');
    } catch (e: unknown) { setError((e as { message?: string })?.message || 'Erreur sync'); }
    finally { setLoading(false); }
  }

  const checklist = (gerber?.validation as { checklist?: Array<{ id?: string; ok?: boolean; level?: string; label?: string; detail?: string }> } | undefined)?.checklist || [];

  return (
    <div style={{ padding: 24, maxWidth: 1400, margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 24, fontWeight: 700 }}>Étape 4 — Pose / Routage / Fabrication (GERBER1)</h1>
      <p style={{ color: '#555' }}>Projet: <code>{projectId}</code></p>
      {!isDesktop && (
        <div style={{ background: '#fff8e1', border: '1px solid #f0c36d', padding: 12, margin: '12px 0', borderRadius: 8 }}>
          <strong>Mode desktop requis.</strong> Cette étape (routage/export KiCad/Freerouting) nécessite l’application Tauri desktop.
          Le mode web est limité aux étapes 1-2 (CDC / Compilation). Les résultats peuvent être consultés ici après synchronisation.
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, margin: '12px 0', flexWrap: 'wrap' }}>
        <button onClick={generate} disabled={loading || !isDesktop} style={{ padding: '8px 14px' }}>{loading ? '...' : 'Générer GERBER1'}</button>
        <button onClick={validate} disabled={loading || !gerber || !isDesktop} style={{ padding: '8px 14px' }}>Vérifier</button>
        <a href={`/api/pcb/fab/${encodeURIComponent(projectId)}/download`} style={{ padding: '8px 14px', border: '1px solid #ccc', borderRadius: 4, textDecoration: 'none', color: gerber ? '#111' : '#999', pointerEvents: gerber ? 'auto' : 'none' }}>Télécharger ZIP</a>
        <button onClick={loadAll} disabled={loading} style={{ padding: '8px 14px' }}>Rafraîchir</button>
        <button onClick={syncPull} disabled={loading} style={{ padding: '8px 14px' }}>Synchroniser depuis web</button>
        <button onClick={syncPush} disabled={loading || (!gerber && !design)} style={{ padding: '8px 14px' }}>Pousser vers web</button>
      </div>
      {error && <div style={{ background: '#fee', border: '1px solid #f99', padding: 10, marginBottom: 10 }}>{error}</div>}
      {msg && <div style={{ background: '#eef', border: '1px solid #99f', padding: 10, marginBottom: 10 }}>{msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <h2 style={{ fontWeight: 700 }}>DESIGN1 (entrée)</h2>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 320, overflow: 'auto' }}>{design ? JSON.stringify({ project: design.projectName, components: design.netlist?.components?.length, nets: design.netlist?.nets?.length, board: design.placement?.board, validation: design.validation?.verdict }, null, 2) : '(DESIGN1 absent)'}</pre>
        </section>
        <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <h2 style={{ fontWeight: 700 }}>Verdict GERBER1</h2>
          {!gerber?.validation ? <p>Aucune validation.</p> : (
            <div>
              <p style={{ fontSize: 18, fontWeight: 700, color: gerber.validation.verdict === 'VERT' ? '#0a7a2f' : '#b00020' }}>{gerber.validation.verdict}</p>
              <ul>{checklist.map((c, idx) => <li key={c.id || idx}><strong style={{ color: c.ok ? '#0a7a2f' : '#b00020' }}>{c.ok ? 'OK' : 'KO'}</strong> [{c.level}] {c.label} <div style={{ fontSize: 12, color: '#555' }}>{c.detail}</div></li>)}</ul>
              {(gerber.validation.blockers?.length ?? 0) > 0 && <div style={{ background: '#fff5f5', padding: 8 }}><strong>Bloqueurs:</strong><ul>{(gerber.validation.blockers || []).map((b: string, i: number) => <li key={i}>{b}</li>)}</ul></div>}
            </div>
          )}
        </section>
      </div>

      <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginTop: 16 }}>
        <h2 style={{ fontWeight: 700 }}>GERBER1 — Fichiers</h2>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 220, overflow: 'auto' }}>{JSON.stringify(gerber?.files || [], null, 2)}</pre>
      </section>
      <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginTop: 16 }}>
        <h2 style={{ fontWeight: 700 }}>BOM / CPL</h2>
        <h3 style={{ fontWeight: 600 }}>BOM ({gerber?.bom?.items?.length || 0})</h3>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 180, overflow: 'auto' }}>{gerber?.bom?.csv || ''}</pre>
        <h3 style={{ fontWeight: 600, marginTop: 8 }}>CPL ({gerber?.cpl?.items?.length || 0})</h3>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 180, overflow: 'auto' }}>{gerber?.cpl?.csv || ''}</pre>
      </section>
      <section style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginTop: 16 }}>
        <h2 style={{ fontWeight: 700 }}>DRC / Routage / RAG</h2>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 260, overflow: 'auto' }}>{JSON.stringify({ drc: gerber?.drc, routing: gerber?.routing, ragCitations: gerber?.ragCitations }, null, 2)}</pre>
      </section>
    </div>
  );
}
