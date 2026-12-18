'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';

type ActionResult = { ok: boolean; deleted?: number; error?: string };

export function PurgeProjectsButton({
  label,
  confirmMessage,
  action,
  variant = 'default',
}: {
  label: string;
  confirmMessage: string;
  action: () => Promise<ActionResult>;
  variant?: 'default' | 'danger';
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      className={
        variant === 'danger'
          ? 'rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50'
          : 'rounded border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50'
      }
      onClick={() => {
        if (pending) return;
        if (!confirm(confirmMessage)) return;
        startTransition(async () => {
          const res = await action();
          if (!res?.ok) {
            alert(res?.error || 'Erreur lors de la purge');
            return;
          }
          router.refresh();
        });
      }}
    >
      {pending ? 'Purge...' : label}
    </button>
  );
}
