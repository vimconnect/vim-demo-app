/** Opaque white or near-black text, whichever reads on `hex`. */
export function brandForeground(hex: string): string {
  const [r, g, b] = rgbOf(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.6 ? '#ffffff' : '#0f172a';
}

function rgbOf(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

const ALPHAS = [3, 5, 8, 10, 15, 20, 25, 30, 35, 40, 50, 60];

/** The design-system tokens that carry the demo app's main color, set from one brand color. */
export function brandThemeVars(hex: string): Record<string, string> {
  const [r, g, b] = rgbOf(hex);
  const vars: Record<string, string> = {
    '--color-cyan': hex,
    '--color-cyan-text': hex,
    '--color-blue': hex,
    '--color-purple-15': `rgba(${r}, ${g}, ${b}, 0.15)`,
    '--gradient-cta': hex,
    '--gradient-accent-button': hex,
    '--color-text-on-gradient': brandForeground(hex),
  };
  for (const alpha of ALPHAS) {
    vars[`--color-cyan-${String(alpha).padStart(2, '0')}`] = `rgba(${r}, ${g}, ${b}, ${alpha / 100})`;
  }
  return vars;
}
