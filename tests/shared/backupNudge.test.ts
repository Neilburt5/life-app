import { describe, expect, it } from 'vitest';
import { backupNudge } from '../../src/shared/backupNudge';

describe('backupNudge', () => {
  it('stays quiet while there is little data', () => {
    expect(backupNudge(null, 9, '2026-12-12')).toBeNull();
  });

  it('asks for a first backup once there is data', () => {
    expect(backupNudge(null, 10, '2026-12-12')).toBe('never');
  });

  it('asks again after more than 30 days', () => {
    expect(backupNudge(new Date(2026, 10, 12, 12).toISOString(), 50, '2026-12-12')).toBeNull();
    expect(backupNudge(new Date(2026, 10, 11, 12).toISOString(), 50, '2026-12-12')).toBe('old');
  });
});
