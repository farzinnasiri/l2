import { describe, expect, it } from 'vitest';
import { FEATURES } from '@l2/constants/features';
import { isImmersivePath, tabForPath } from './route-policy';

describe('route policy', () => {
  it('keeps pushed screens under the tab they were opened from', () => {
    expect(tabForPath('/home')).toBe('home');
    expect(tabForPath('/chat')).toBe('home');
    expect(tabForPath('/settings')).toBe(null);
    expect(tabForPath('/explore')).toBe('explore');
    expect(tabForPath('/practice')).toBe('explore');
    expect(tabForPath('/plan')).toBe('plan');
    expect(tabForPath('/catch-up')).toBe('plan');
    expect(tabForPath('/library')).toBe('library');
    expect(tabForPath('/term/abcdefghijklmnopqrstu')).toBe('library');
    expect(tabForPath('/reading/abcdefghijklmnopqrstu')).toBe(FEATURES.DAILY_DELIVERY_ENABLED ? 'feed' : 'library');
  });

  it('gives immersive screens the whole window', () => {
    expect(isImmersivePath('/reading/abcdefghijklmnopqrstu')).toBe(true);
    expect(isImmersivePath('/assessment')).toBe(true);
    expect(isImmersivePath('/library')).toBe(false);
    expect(isImmersivePath('/chat')).toBe(false);
  });
});
