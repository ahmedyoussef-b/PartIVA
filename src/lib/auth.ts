import { betterAuth } from 'better-auth';
import { bearer } from 'better-auth/plugins';
import { prismaAdapter } from '@better-auth/prisma-adapter';
import { prisma } from '@/lib/prisma';
import { nextCookies } from 'better-auth/next-js';
import { sendPasswordResetEmail } from '@/lib/mail';
import { dbProvider } from '@/lib/db/mode';

// Origines de production : BetterAuth refuse tout sign-in dont l'Origin n'est
// pas whitelistée (403 INVALID_ORIGIN). `BETTER_AUTH_URL` peut être resté sur
// l'ancien domaine en production, donc on ajoute aussi le domaine courant et
// l'URL publique configurée.
const configuredOrigins = [process.env.BETTER_AUTH_URL, process.env.NEXT_PUBLIC_APP_URL].filter(
  (value): value is string => Boolean(value?.startsWith('http')),
);

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: dbProvider,
  }),
  emailAndPassword: {
    enabled: true,
    resetPasswordTokenExpiresIn: 60 * 60, // 1h
    sendResetPassword: async ({ user, url }) => {
      // L'URL Better Auth pointe vers /api/auth/reset-password/:token?callbackURL=...
      // On conserve ce flux réel et on envoie le lien par email.
      await sendPasswordResetEmail({
        to: user.email,
        url,
        userName: user.name,
      });
    },
  },
  // T4.0 (V8-D-14) — auth via le sidecar Next.js (Better Auth/Postgres) : le cookie
  // de session est posé côté navigateur (requis par proxy.ts + getSession). On
  // n'utilise plus invoke('login') (Rust) car il ne pose pas de cookie navigateur.
  rateLimit:
    process.env.E2E_DISABLE_RATE_LIMIT === 'true'
      ? { customRules: { '/sign-in/email': false } }
      : {},

  baseURL: process.env.BETTER_AUTH_URL,

  // E9-R2-septies — autoriser localhost et 127.0.0.1 (ports dynamiques sidecar Tauri)
  trustedOrigins: [
    'http://127.0.0.1:*',
    'http://localhost:*',
    'tauri://localhost',
    'https://part-iva.vercel.app',
    'https://portaliv-a.vercel.app',
    ...configuredOrigins,
  ],

  // E9-R2-septies — pas de cookie __Secure- en HTTP local (sidecar 127.0.0.1)
  useSecureCookies:
    process.env.NODE_ENV === 'production' &&
    Boolean(process.env.BETTER_AUTH_URL?.startsWith('https://')),

  // E8P-S09-quater-ter — support des tokens Bearer pour le client desktop Rust
  // (sans ce plugin, getSession ne lit QUE le cookie → /api/desktop/sync/* en 401).
  plugins: [bearer(), nextCookies()],

  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'USER',
      },
    },
  },
});