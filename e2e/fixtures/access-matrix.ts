export interface RouteAccess {
  path: string;
  finalPath?: string;
  dynamicId?: 'request' | 'requestClient';
  ADMIN: 'ALLOW' | 'DENY';
  USER: 'ALLOW' | 'DENY';
  VIEWER: 'ALLOW' | 'DENY';
  redirectTo?: string;
  redirectToViewer?: string;
}

/** Matrice d'accès PCB-only — les routes « pièces » ont été supprimées. */
export const accessMatrix: RouteAccess[] = [
  // ── Routes publiques ──────────────────────────────────────────────
  { path: '/', ADMIN: 'ALLOW', USER: 'ALLOW', VIEWER: 'ALLOW' },
  { path: '/contact', ADMIN: 'ALLOW', USER: 'ALLOW', VIEWER: 'ALLOW' },
  { path: '/demande', ADMIN: 'ALLOW', USER: 'ALLOW', VIEWER: 'ALLOW' },
  { path: '/demande/confirmation', ADMIN: 'ALLOW', USER: 'ALLOW', VIEWER: 'ALLOW' },
  { path: '/login', ADMIN: 'ALLOW', USER: 'ALLOW', VIEWER: 'ALLOW' },
  { path: '/register', ADMIN: 'ALLOW', USER: 'ALLOW', VIEWER: 'ALLOW' },
  { path: '/forgot-password', ADMIN: 'ALLOW', USER: 'ALLOW', VIEWER: 'ALLOW' },

  // ── Routes admin (statiques) ──────────────────────────────────────
  {
    path: '/admin/pcb',
    ADMIN: 'ALLOW',
    USER: 'DENY',
    VIEWER: 'DENY',
    redirectTo: '/client/dashboard',
    redirectToViewer: '/',
  },
  {
    path: '/admin/parametres',
    ADMIN: 'ALLOW',
    USER: 'DENY',
    VIEWER: 'DENY',
    redirectTo: '/client/dashboard',
    redirectToViewer: '/',
  },

  // ── Routes client (statiques) ─────────────────────────────────────
  {
    path: '/client/dashboard',
    ADMIN: 'ALLOW',
    USER: 'ALLOW',
    VIEWER: 'DENY',
    redirectTo: '/',
  },
  {
    path: '/client/dashboard/creer-piece/pcb',
    ADMIN: 'ALLOW',
    USER: 'ALLOW',
    VIEWER: 'DENY',
    redirectTo: '/',
  },
  {
    path: '/client/dashboard/demandes',
    ADMIN: 'ALLOW',
    USER: 'ALLOW',
    VIEWER: 'DENY',
    redirectTo: '/',
  },

  // ── Routes dynamiques [id] ────────────────────────────────────────
  {
    path: '/admin/demandes/{id}',
    dynamicId: 'request',
    ADMIN: 'ALLOW',
    USER: 'DENY',
    VIEWER: 'DENY',
    redirectTo: '/client',
    redirectToViewer: '/',
  },
  {
    path: '/client/dashboard/demandes/{id}',
    dynamicId: 'requestClient',
    ADMIN: 'ALLOW',
    USER: 'ALLOW',
    VIEWER: 'DENY',
    redirectTo: '/',
  },
];
