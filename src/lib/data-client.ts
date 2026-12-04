'use client';

import type { RequestWithRelations } from '@/lib/utils/request-mappers';
export const isTauri = () => {
  if (typeof window === 'undefined') return false;
  return '__TAURI_INTERNALS__' in window;
};

export interface DashboardData {
  requests: RequestWithRelations[];
}

export async function getDashboard(): Promise<DashboardData> {
  // Mode web & sidecar Tauri — interroger le serveur Next.js en priorité
  // (les commandes Rust `get_dashboard` sont des stubs vides).
  try {
    const res = await fetch('/api/dashboard');
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      return res.json();
    }
    console.warn('[data-client] /api/dashboard returned', res.status);
  } catch (error) {
    console.warn('[data-client] /api/dashboard fetch failed:', error);
  }

  if (isTauri()) {
    return window.__TAURI_INTERNALS__!.invoke<DashboardData>('get_dashboard');
  }
  return { requests: [] };
}

type AuditEntityType = 'request' | 'pcb' | 'sync';

type AuditSeverity = 'info' | 'success' | 'warning';

type AuditAction =
  | 'sync_pull'
  | 'request_received'
  | 'search_launched'
  | 'candidate_selected'
  | 'reverse_started'
  | 'machining_started'
  | 'completed';

interface AuditEntry {
  id: string;
  ts: string;
  action: AuditAction;
  actor: string;
  entityId: string;
  entityType: AuditEntityType;
  description: string;
  severity: AuditSeverity;
}

export async function getAuditLogs(): Promise<AuditEntry[]> {
  // Mode web & sidecar Tauri — interroger le serveur Next.js en priorité
  // (les commandes Rust `get_audit_logs` sont des stubs vides).
  try {
    const res = await fetch('/api/audit');
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      return (await res.json()) as AuditEntry[];
    }
    console.warn('[data-client] /api/audit returned', res.status);
  } catch (error) {
    console.warn('[data-client] /api/audit fetch failed:', error);
  }

  if (isTauri()) return window.__TAURI_INTERNALS__!.invoke<AuditEntry[]>('get_audit_logs');
  return [];
}

export async function getDemandesFile(): Promise<RequestWithRelations[]> {
  if (isTauri())
    return window.__TAURI_INTERNALS__!.invoke<RequestWithRelations[]>('get_demandes_file');
  return fetch('/api/requests').then((r) => r.json() as Promise<RequestWithRelations[]>);
}

// ─── Authentification ─────────────────────────────────────────
// Commandes Rust : login, save_token, load_token, logout (lib.rs)
// Le token est stocké dans le keyring Windows (géré par auth.rs)

export async function login(email: string, password: string): Promise<void> {
  // T4.0 (V8-D-14) — auth via le sidecar Next.js (Better Auth/Postgres) : le cookie
  // de session est posé côté navigateur (requis par proxy.ts + getSession). On
  // n'utilise plus invoke('login') (Rust) car il ne pose pas de cookie navigateur.
  const res = await fetch('/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).catch(() => {
    // T4.0 (V8-D-14) — message clair si le backend (sidecar/Vercel) est injoignable.
    throw new Error('Connexion impossible : vérifiez votre connexion internet.');
  });
  if (!res.ok) throw new Error('Login failed');
  // Pont keyring (admin/layout.tsx en mode Tauri) : on stocke le token de session
  // RÉEL dans le keyring Windows. Best-effort (ne bloque pas le login navigateur).
  if (isTauri()) {
    try {
      const data = (await res.json()) as { token?: string };
      if (data?.token) {
        await window.__TAURI_INTERNALS__!.invoke('save_token', { token: data.token });
      }
    } catch {
      /* best-effort */
    }
  }
}

export async function saveToken(token: string): Promise<void> {
  if (isTauri()) {
    return window.__TAURI_INTERNALS__!.invoke('save_token', { token });
  }
  // Web : le token est géré par les cookies BetterAuth
  localStorage.setItem('partiva_token', token);
}

export async function loadToken(): Promise<string | null> {
  if (isTauri()) {
    return window.__TAURI_INTERNALS__!.invoke<string | null>('load_token');
  }
  // Web : le token est géré par les cookies BetterAuth
  return localStorage.getItem('partiva_token');
}

export async function logout(): Promise<void> {
  if (isTauri()) {
    return window.__TAURI_INTERNALS__!.invoke('logout');
  }
  // Web : BetterAuth gère le logout via /api/auth/sign-out
  await fetch('/api/auth/sign-out', { method: 'POST' });
  localStorage.removeItem('partiva_token');
}
