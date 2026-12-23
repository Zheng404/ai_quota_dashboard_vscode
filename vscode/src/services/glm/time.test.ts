import { describe, expect, it } from 'vitest';
import { getGlmPeakState } from './time';

describe('getGlmPeakState', () => {
	it('detects weekday peak time in Asia/Shanghai', () => {
		// 2026-12-21 是周一；15:00 +08:00 = 07:00 UTC
		const mondayPeak = Date.UTC(2026, 11, 21, 7, 0, 0);
		expect(getGlmPeakState(mondayPeak)).toStrictEqual({ isPeak: true, text: '高峰 14:00-18:00' });
	});

	it('detects weekday before peak as off-peak', () => {
		// 周一 13:59 +08:00 = 05:59 UTC
		const mondayBeforePeak = Date.UTC(2026, 11, 21, 5, 59, 0);
		expect(getGlmPeakState(mondayBeforePeak)).toStrictEqual({ isPeak: false, text: '非高峰 · 0.5x 积分' });
	});

	it('detects weekend afternoon as off-peak', () => {
		// 2026-12-26 是周六；15:00 +08:00 = 07:00 UTC
		const saturdayAfternoon = Date.UTC(2026, 11, 26, 7, 0, 0);
		expect(getGlmPeakState(saturdayAfternoon).isPeak).toBe(false);
	});
});
