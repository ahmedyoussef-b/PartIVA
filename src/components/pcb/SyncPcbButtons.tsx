'use client';

import { useState } from 'react';

export function SyncPcbButtons() {
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function syncWebToLocal() {
    setBusy('sync');
    setMsg(null);
    try {
      const res = await fetch('/api/pcb/sync/web-to-local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ onlyValidated: true, includeSynced: false }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setMsg(`Sync KO: ${json?.error || res.status}`);
      } else {
        const n = (json.selectedProjectIds || []).length;
        setMsg(`Sync OK: ${n} projet(s) requirements_validated tiré(s) dans desktop.db (marqués synced côté web).`);
      }
    } catch (e: unknown) {
      setMsg(`Sync KO: ${String((e as { message?: unknown })?.message || e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function purgeWebDryRun() {
    setBusy('purge-dry');
    setMsg(null);
    try {
      const res = await fetch('/api/pcb/sync/purge-web', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun: true }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setMsg(`Purge (dry-run) KO: ${json?.error || res.status}`);
      } else {
        setMsg(`Purge dry-run: ${json.candidateCount} projet(s) web marqués synced (aucune suppression).`);
      }
    } catch (e: unknown) {
      setMsg(`Purge dry-run KO: ${String((e as { message?: unknown })?.message || e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function purgeWebConfirmed() {
    const ok = window.confirm('Confirmer la purge web ? Cette action supprime les projets web marqués synced. Continuer ?');
    if (!ok) return;
    const confirmText = window.prompt('Tapez exactement PURGE_WEB_SYNCED pour confirmer la suppression :');
    if (confirmText !== 'PURGE_WEB_SYNCED') {
      setMsg('Purge annulée (confirmation invalide).');
      return;
    }
    setBusy('purge');
    setMsg(null);
    try {
      const res = await fetch('/api/pcb/sync/purge-web', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun: false, confirm: 'PURGE_WEB_SYNCED' }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setMsg(`Purge KO: ${json?.error || res.status}`);
      } else {
        setMsg(`Purge OK: ${(json.deletedProjectIds || []).length} projet(s) supprimé(s) du web.`);
      }
    } catch (e: unknown) {
      setMsg(`Purge KO: ${String((e as { message?: unknown })?.message || e)}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={syncWebToLocal}
          disabled={busy !== null}
          className="rounded-lg bg-tech-primary px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
        >
          {busy === 'sync' ? 'Synchronisation...' : 'Synchroniser depuis web'}
        </button>
        <button
          type="button"
          onClick={purgeWebDryRun}
          disabled={busy !== null}
          className="rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-50"
        >
          {busy === 'purge-dry' ? 'Vérification...' : 'Purger le web (dry-run)'}
        </button>
        <button
          type="button"
          onClick={purgeWebConfirmed}
          disabled={busy !== null}
          className="rounded-lg border border-red-300 px-3 py-2 text-xs font-medium text-red-700 disabled:opacity-50"
        >
          {busy === 'purge' ? 'Purge...' : 'Purger le web (confirmé)'}
        </button>
      </div>
      {msg && <p className="text-xs text-muted-foreground whitespace-pre-wrap">{msg}</p>}
      <p className="text-[11px] text-muted-foreground">
        Sync: web → desktop.db (projets CDC requirements_validated, non supprimés). Purge: supprime uniquement les projets web déjà marqués synced, après confirmation explicite.
      </p>
    </div>
  );
}
