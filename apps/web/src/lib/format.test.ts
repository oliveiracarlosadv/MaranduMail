import { describe, expect, it } from 'vitest';
import { formatRelative } from './format';

describe('formatRelative', () => {
  const now = 1_700_000_000_000;
  it('formata em português', () => {
    expect(formatRelative(now - 10_000, now)).toBe('agora');
    expect(formatRelative(now - 3 * 60_000, now)).toBe('há 3 minutos');
    expect(formatRelative(now - 2 * 3_600_000, now)).toBe('há 2 horas');
  });
});
