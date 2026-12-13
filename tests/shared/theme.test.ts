import { describe, expect, it } from 'vitest';
import { parseThemePref, resolveTheme } from '../../src/shared/theme';

describe('theme', () => {
  it('reads the stored preference, anything unknown is auto', () => {
    expect(parseThemePref('dark')).toBe('dark');
    expect(parseThemePref('light')).toBe('light');
    expect(parseThemePref(null)).toBe('auto');
    expect(parseThemePref('blue')).toBe('auto');
  });

  it('auto follows the system, an explicit choice wins', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});
