import { describe, expect, it } from 'vitest';
import { brandForeground, brandThemeVars } from '@/lib/brand-theme';

describe('brandThemeVars', () => {
  it('sets the main color, its tints and the button gradients from one hex', () => {
    const vars = brandThemeVars('#6366f1');
    expect(vars['--color-cyan']).toBe('#6366f1');
    expect(vars['--gradient-cta']).toBe('#6366f1');
    expect(vars['--color-cyan-10']).toBe('rgba(99, 102, 241, 0.1)');
    expect(vars['--color-cyan-60']).toBe('rgba(99, 102, 241, 0.6)');
  });
});

describe('brandForeground', () => {
  it('is white on a dark color and near-black on a light one', () => {
    expect(brandForeground('#111827')).toBe('#ffffff');
    expect(brandForeground('#f59e0b')).toBe('#0f172a');
  });
});
