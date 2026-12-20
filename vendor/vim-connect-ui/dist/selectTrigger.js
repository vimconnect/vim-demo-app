// The Select trigger's classes, in a module without 'use client' so selectTriggerClassName can be
// called from a server component through the barrel (a value from a client module can't be).
import { cn } from './cn.js';
export const TRIGGER = [
    'select-trigger flex items-center justify-between gap-[var(--space-sm)] w-full h-[32px] px-[13px] m-0',
    'cursor-pointer text-left outline-none rounded-[var(--radius-full)]',
    '[background:var(--color-bg-field)] border border-solid [border-color:var(--color-border-field)]',
    '[color:var(--color-text-primary)] [font-family:var(--font-sans)] text-[length:var(--text-base)]',
    '[transition:box-shadow_var(--transition-base),border-color_var(--transition-base)] motion-reduce:transition-none',
    'focus:[border-color:var(--color-cyan-40)] focus:[box-shadow:var(--shadow-focus)]',
    'disabled:opacity-[0.55] disabled:cursor-not-allowed',
].join(' ');
export const TRIGGER_SM = 'h-[24px] px-[10px] gap-[6px] text-[length:var(--text-xs)] [background:var(--color-bg-primary)] [border-color:var(--color-border-medium)]';
export const TRIGGER_OPEN = '[border-color:var(--color-cyan-40)] [box-shadow:var(--shadow-focus)]';
/** Must follow TRIGGER, TRIGGER_SM and TRIGGER_OPEN in `cn`: it replaces their stroke and ring. Full class literals, so Tailwind sees them. */
export const TRIGGER_INVALID = [
    '[border-color:var(--color-error)] focus:[border-color:var(--color-error)]',
    'focus:[box-shadow:0_0_0_3px_color-mix(in_srgb,var(--color-error)_25%,transparent)]',
].join(' ');
export const TRIGGER_INVALID_OPEN = '[box-shadow:0_0_0_3px_color-mix(in_srgb,var(--color-error)_25%,transparent)]';
/**
 * The Select trigger's look, for a picker that opens its own panel (one whose rows hold actions a
 * `Select` option can't, e.g. the side panel account switcher). Put it on a native `<button>` with
 * `aria-expanded`; `open` adds the cyan ring the trigger keeps while its panel is open.
 */
export function selectTriggerClassName({ open = false, size = 'md' } = {}) {
    return cn(TRIGGER, size === 'sm' && TRIGGER_SM, open && TRIGGER_OPEN);
}
