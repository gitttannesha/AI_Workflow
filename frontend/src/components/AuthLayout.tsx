import { USE_MOCK } from '@/lib/api';

export function AuthLayout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="bg-ink px-8 py-10 text-white md:flex md:flex-col md:justify-between md:px-12 md:py-14">
        <p className="font-display text-2xl">LeadFlow</p>
        <div className="mt-10 max-w-sm md:mt-0">
          <h2 className="font-display text-3xl leading-tight md:text-4xl">
            Every lead gets a reply, on time.
          </h2>
          <p className="mt-4 text-[#c3cbe0]">
            AI writes the first email and each follow-up. You read it, change it if you like, and
            approve it before anything is sent.
          </p>
        </div>
        <p className="mt-10 hidden text-sm text-[#aeb8d1] md:block">
          Follow-ups stop on their own when a lead replies or unsubscribes.
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl">{title}</h1>
          {USE_MOCK && (
            <p className="mt-3 rounded-md bg-signal-bg px-3 py-2 text-sm text-signal-ink">
              Demo mode: any email works, with a password of 6 or more characters. Data stays in
              this browser.
            </p>
          )}
          <div className="mt-6">{children}</div>
        </div>
      </section>
    </div>
  );
}
