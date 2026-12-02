import './globals.css';
import type { Metadata } from 'next';
import { inter, poppins, firaCode, instrumentSerif } from '@/app/fonts/index';
import { Providers } from './providers';
import { Toaster } from '@/components/ui/sonner';
import { RegisterSW } from '@/components/pwa/register-sw';
import { CommitBadge } from '@/components/dev/CommitBadge';

export const metadata: Metadata = {
  title: 'PartIVA PCB Studio — Conception de cartes électroniques',
  description:
    'Du cahier des charges à la carte électronique fabriquée : exigences, schematic, placement, routage contrôlé, contrôles DRC et exports fabrication.',
  keywords: [
    ' conception PCB Tunisie',
    'cahier des charges électronique',
    'routage PCB',
    'JLCPCB',
    'fabrication de cartes électroniques',
    'Sfax',
    'Tunis',
  ],
  manifest: '/manifest.json',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${poppins.variable} ${firaCode.variable} ${instrumentSerif.variable} font-sans antialiased`}
      >
        <Providers>{children}</Providers>
        <Toaster richColors position="top-right" />
        <RegisterSW />
        {process.env.NEXT_PUBLIC_SHOW_COMMIT_SHA === 'true' && <CommitBadge />}
      </body>
    </html>
  );
}
