import { describe, expect, it } from 'vitest';
import { formatDuration, formatKg, formatKm, formatLength, formatVolume, parseCount, parseDuration, parseKg, parseKm } from '../../src/modules/training/domain/units';

describe('training units', () => {
  it('parses kilos with comma or dot into grams', () => {
    expect(parseKg('22,5')).toBe(22500);
    expect(parseKg('100')).toBe(100000);
    expect(parseKg(' 1.25 ')).toBe(1250);
    expect(parseKg('')).toBeNull();
    expect(parseKg('-5')).toBeNull();
    expect(parseKg('abc')).toBeNull();
  });

  it('formats grams as kilos without useless decimals', () => {
    expect(formatKg(22500)).toBe('22,5');
    expect(formatKg(100000)).toBe('100');
    expect(formatKg(1250)).toBe('1,25');
  });

  it('parses whole reps only', () => {
    expect(parseCount('12')).toBe(12);
    expect(parseCount('1,5')).toBeNull();
  });

  it('handles kilometres', () => {
    expect(parseKm('5,2')).toBe(5200);
    expect(formatKm(5200)).toBe('5,2');
  });

  it('parses and formats durations', () => {
    expect(parseDuration('1:30')).toBe(90);
    expect(parseDuration('45')).toBe(45);
    expect(parseDuration('1:02:03')).toBe(3723);
    expect(parseDuration('1:75')).toBeNull();
    expect(parseDuration('1,30')).toBe(90);
    expect(parseDuration('25.00')).toBe(1500);
    expect(formatDuration(90)).toBe('1:30');
    expect(formatDuration(3723)).toBe('1:02:03');
    expect(formatDuration(45)).toBe('0:45');
  });

  it('formats workout length and volume', () => {
    expect(formatLength(3900)).toBe('1 h 05 min');
    expect(formatLength(2700)).toBe('45 min');
    expect(formatVolume(12_345_678)).toBe('12.346 kg');
  });
});
