import { beforeEach, describe, expect, it } from 'vitest';
import { mockApi, resetMockData } from '../mock-api';

beforeEach(() => resetMockData());

describe('mockApi', () => {
  it('rejects short passwords on login', async () => {
    await expect(mockApi.login('a@b.com', '123')).rejects.toThrow();
  });

  it('lists seeded leads and filters by status and search', async () => {
    const all = await mockApi.listLeads({});
    expect(all.length).toBeGreaterThanOrEqual(10);

    const waiting = await mockApi.listLeads({ status: 'awaiting_approval' });
    expect(waiting.every((l) => l.status === 'awaiting_approval')).toBe(true);

    const found = await mockApi.listLeads({ q: 'priya' });
    expect(found.map((l) => l.name)).toEqual(['Priya Sharma']);
  });

  it('approving a draft sends it and marks the lead contacted', async () => {
    const stats = await mockApi.getStats();
    const item = stats.awaiting.find((a) => a.lead.status === 'awaiting_approval')!;

    const updated = await mockApi.approveDraft(item.followUp.id);
    expect(updated.status).toBe('contacted');
    expect(updated.followUps.find((f) => f.id === item.followUp.id)?.status).toBe('sent');
    expect(updated.history.at(-1)?.toStatus).toBe('contacted');

    const after = await mockApi.getStats();
    expect(after.awaiting.length).toBe(stats.awaiting.length - 1);
  });

  it('does not allow editing or approving a sent email', async () => {
    const stats = await mockApi.getStats();
    const id = stats.awaiting[0].followUp.id;
    await mockApi.approveDraft(id);
    await expect(mockApi.saveDraft(id, { subject: 's', body: 'b' })).rejects.toThrow(
      /already sent/,
    );
    await expect(mockApi.approveDraft(id)).rejects.toThrow(/already sent/);
  });

  it('regenerating changes the draft text', async () => {
    const stats = await mockApi.getStats();
    const { followUp } = stats.awaiting[0];
    const next = await mockApi.regenerateDraft(followUp.id);
    expect(next.subject).not.toBe(followUp.subject);
  });

  it('imports new leads and skips existing emails', async () => {
    const res = await mockApi.importLeads([
      { name: 'New Person', email: 'new@x.com', company: 'X' },
      { name: 'Dup', email: 'priya@brightpath.example', company: '' },
    ]);
    expect(res).toEqual({ added: 1, skipped: 1 });
    const found = await mockApi.listLeads({ q: 'new@x.com' });
    expect(found[0].status).toBe('new');
  });

  it('computes reply rate from contacted leads', async () => {
    const s = await mockApi.getStats();
    expect(s.replyRate).toBeCloseTo(s.repliedTotal / s.contactedTotal);
    expect(s.total).toBe(Object.values(s.byStatus).reduce((a, b) => a + b, 0));
  });
});
