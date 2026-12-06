'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/lib/auth';

const NAV = [
  { href: '/dashboard/', label: 'Dashboard' },
  { href: '/leads/', label: 'Leads' },
  { href: '/import/', label: 'Import leads' },
  { href: '/campaign/', label: 'Campaign' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, ready, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (ready && !user) router.replace('/login/');
  }, [ready, user, router]);

  if (!ready || !user) {
    return <p className="p-8 text-ink-soft">Loading…</p>;
  }

  const isActive = (href: string) =>
    pathname === href || (href === '/leads/' && pathname.startsWith('/lead'));

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[14rem_1fr]">
      <aside className="bg-ink text-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:justify-between">
        <div>
          <div className="flex items-center justify-between px-5 py-4 md:py-6">
            <Link href="/dashboard/" className="font-display text-2xl">
              LeadFlow
            </Link>
            <button
              onClick={() => {
                logout();
                router.replace('/login/');
              }}
              className="text-sm text-[#c3cbe0] underline hover:text-white md:hidden"
            >
              Sign out
            </button>
          </div>
          <nav
            aria-label="Main"
            className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0"
          >
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ${
                  isActive(item.href)
                    ? 'bg-white/15 text-white'
                    : 'text-[#c3cbe0] hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="hidden border-t border-white/15 px-5 py-4 text-sm md:block">
          <p className="truncate font-medium">{user.name}</p>
          <p className="truncate text-[#aeb8d1]">{user.email}</p>
          <button
            onClick={() => {
              logout();
              router.replace('/login/');
            }}
            className="mt-3 text-[#c3cbe0] underline hover:text-white"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-5xl px-5 py-8 md:px-10 md:py-10">{children}</main>
    </div>
  );
}
