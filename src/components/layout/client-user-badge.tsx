'use client';

import { useSession } from '@/lib/auth-client';

function computeInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || 'CL').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function ClientUserBadge() {
  const { data: session } = useSession();
  const displayName = session?.user?.name || session?.user?.email || 'Espace Client';
  const initials = computeInitials(session?.user?.name, session?.user?.email);

  return (
    <div className="flex items-center gap-2.5 sm:border-l sm:border-border sm:pl-4">
      <div className="flex h-8 w-8 items-center justify-center rounded-full border border-tech-primary/30 bg-tech-primary/10 text-xs font-bold text-tech-primary">
        {initials}
      </div>
      <span className="hidden text-xs font-medium text-muted-foreground lg:inline">
        {displayName}
      </span>
    </div>
  );
}
