'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

// Static export has no server redirect, so send people to the dashboard from the browser.
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/dashboard/');
  }, [router]);
  return <p className="p-8 text-ink-soft">Loading…</p>;
}
