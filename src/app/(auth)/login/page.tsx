'use client';

import * as React from 'react';
import Link from 'next/link';

import { login } from '@/lib/data-client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { CoordTag, FrameCorners } from '@/components/layout/decor';
import { Loader2, Mail, Lock, Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // T4.0 (V8-D-14) — auth réelle via le sidecar Next.js (cookie navigateur).
      await login(email, password);
      // Navigation native (compatible Tauri + export)
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = '/admin/dashboard';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de la connexion');
      setLoading(false);
    }
  };

  return (
    <div className="relative">
      <CoordTag tone="forest">Connexion client</CoordTag>
      <h1 className="mt-4 font-display text-4xl leading-[1.05] tracking-tight sm:text-[2.75rem]">
        Bon retour
        <br />
        <span className="text-forest italic dark:text-emerald-400">à l’atelier.</span>
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Accédez à vos cahiers des charges, à l’avancement de vos cartes et à vos exports de
        fabrication.
      </p>

      <div className="shadow-frame relative mt-8 overflow-hidden rounded-2xl border border-border/70 bg-card p-6 sm:p-7">
        <FrameCorners tone="forest" size="sm" />

        {error && (
          <div className="mb-5 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="vous@exemple.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 pl-9"
                required
                autoComplete="email"
                disabled={loading}
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="password" className="block text-sm font-medium">
                Mot de passe
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-muted-foreground underline-offset-4 hover:text-forest hover:underline dark:hover:text-emerald-400"
              >
                Mot de passe oublié ?
              </Link>
            </div>
            <div className="relative">
              <Lock className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 pr-9 pl-9"
                required
                autoComplete="current-password"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? 'Masquer' : 'Afficher'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full rounded-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Connexion…
              </>
            ) : (
              <>
                Se connecter
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-forest dark:text-emerald-400" />
          Mode desktop : le token est stocké dans le keyring Windows.
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Pas encore de compte ?{' '}
        <Link
          href="/register"
          className="font-semibold text-forest hover:underline dark:text-emerald-400"
        >
          Devenir client permanent
        </Link>
      </p>
    </div>
  );
}
