import { describe, expect, it } from 'vitest';
import { compareVersions, notesSince, type ReleaseNote } from './release-notes';

const notes: ReleaseNote[] = [
  { version: '0.10.0', date: '', items: ['c'] },
  { version: '0.2.0', date: '', items: ['b'] },
  { version: '0.1.0', date: '', items: ['a'] },
];

describe('notas de versão', () => {
  it('compara versões numericamente', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
    expect(compareVersions('0.1.0', '0.2.0')).toBeLessThan(0);
  });

  it('mostra só o que mudou desde a última versão vista', () => {
    expect(notesSince('0.1.0', '0.10.0', notes).map((n) => n.version)).toEqual(['0.10.0', '0.2.0']);
    expect(notesSince('0.2.0', '0.2.0', notes)).toEqual([]);
  });

  it('sem versão vista, mostra até a atual', () => {
    expect(notesSince('', '0.2.0', notes).map((n) => n.version)).toEqual(['0.2.0', '0.1.0']);
  });
});
