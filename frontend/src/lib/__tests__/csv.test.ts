import { describe, expect, it } from 'vitest';
import { SAMPLE_CSV, leadsFromCsv, parseCsv } from '../csv';

describe('parseCsv', () => {
  it('handles quoted commas and escaped quotes', () => {
    const rows = parseCsv('a,b\n"Smith, Jo","say ""hi"""');
    expect(rows[1]).toEqual(['Smith, Jo', 'say "hi"']);
  });

  it('handles Windows line endings and ignores blank lines', () => {
    expect(parseCsv('a,b\r\n1,2\r\n\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});

describe('leadsFromCsv', () => {
  it('reads the sample data without errors', () => {
    const { rows, errors } = leadsFromCsv(SAMPLE_CSV);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual({
      name: 'Ishaan Verma',
      email: 'ishaan@copperline.example',
      company: 'Copperline Supplies',
    });
  });

  it('requires name and email columns', () => {
    const { rows, errors } = leadsFromCsv('company,phone\nAcme,123');
    expect(rows).toEqual([]);
    expect(errors[0].message).toMatch(/name.*email/i);
  });

  it('flags missing names, bad emails and duplicates with line numbers', () => {
    const csv = ['name,email', ',a@x.com', 'Bo,not-an-email', 'Cy,c@x.com', 'Cy,C@X.com'].join(
      '\n',
    );
    const { rows, errors } = leadsFromCsv(csv);
    expect(rows).toHaveLength(1);
    expect(errors.map((e) => e.line)).toEqual([2, 3, 5]);
  });

  it('accepts a missing company column', () => {
    const { rows } = leadsFromCsv('Email,Name\nz@x.com,Zed');
    expect(rows[0]).toEqual({ name: 'Zed', email: 'z@x.com', company: '' });
  });
});
