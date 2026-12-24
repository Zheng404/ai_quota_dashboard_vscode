import { describe, it, expect, vi, beforeEach } from 'vitest';
import { compactCountdown, formatDateTime, formatStatusPercent, fullCountdown } from './statusBarRenderer';

describe('formatDateTime', () => {
	it('formats local datetime as YYYY-MM-DD HH:mm:ss', () => {
		const ts = new Date(2026, 11, 27, 21, 5, 10).getTime();
		expect(formatDateTime(ts)).toBe('2026-12-27 21:05:10');
	});

	it('returns N/A for missing or invalid timestamps', () => {
		expect(formatDateTime(undefined)).toBe('N/A');
		expect(formatDateTime(Number.NaN)).toBe('N/A');
	});
});

describe('formatStatusPercent', () => {
	it('formats small positive percentages with two decimals', () => {
		expect(formatStatusPercent(0.03)).toBe('0.03%');
		expect(formatStatusPercent(0.8)).toBe('0.80%');
		expect(formatStatusPercent(1)).toBe('1.00%');
	});

	it('keeps zero, rounded and invalid percentages stable at two decimals', () => {
		expect(formatStatusPercent(0)).toBe('0.00%');
		expect(formatStatusPercent(7)).toBe('7.00%');
		expect(formatStatusPercent(Number.NaN)).toBe('0.00%');
	});
});

describe('compactCountdown', () => {
	it('returns empty string for undefined', () => {
		expect(compactCountdown(undefined)).toBe('');
	});

	it('returns 0m for past timestamp', () => {
		expect(compactCountdown(Date.now() - 60000)).toBe('0m');
	});

	it('formats minutes', () => {
		expect(compactCountdown(Date.now() + 30 * 60000)).toBe('30m');
	});

	it('formats hours with decimal', () => {
		expect(compactCountdown(Date.now() + 2.5 * 3600000)).toMatch(/2\.5h/);
	});

	it('formats days with decimal', () => {
		expect(compactCountdown(Date.now() + 2 * 86400000)).toMatch(/2\.0d/);
	});
});

describe('fullCountdown', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2025-06-01T12:00:00Z'));
	});

	it('returns N/A for undefined', () => {
		expect(fullCountdown(undefined)).toBe('N/A');
	});

	it('returns 已用完 for past timestamp', () => {
		expect(fullCountdown(Date.now() - 60000)).toBe('已用完');
	});

	it('formats minutes only', () => {
		expect(fullCountdown(Date.now() + 30 * 60000)).toBe('30分');
	});

	it('formats hours and minutes', () => {
		expect(fullCountdown(Date.now() + 2 * 3600000 + 30 * 60000)).toBe('2时30分');
	});

	it('formats days hours and minutes', () => {
		expect(fullCountdown(Date.now() + 86400000 + 2 * 3600000 + 30 * 60000)).toBe('1天2时30分');
	});
});
