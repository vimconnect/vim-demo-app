export declare const TRIGGER: string;
export declare const TRIGGER_SM = "h-[24px] px-[10px] gap-[6px] text-[length:var(--text-xs)] [background:var(--color-bg-primary)] [border-color:var(--color-border-medium)]";
export declare const TRIGGER_OPEN = "[border-color:var(--color-cyan-40)] [box-shadow:var(--shadow-focus)]";
/** Must follow TRIGGER, TRIGGER_SM and TRIGGER_OPEN in `cn`: it replaces their stroke and ring. Full class literals, so Tailwind sees them. */
export declare const TRIGGER_INVALID: string;
export declare const TRIGGER_INVALID_OPEN = "[box-shadow:0_0_0_3px_color-mix(in_srgb,var(--color-error)_25%,transparent)]";
/**
 * The Select trigger's look, for a picker that opens its own panel (one whose rows hold actions a
 * `Select` option can't, e.g. the side panel account switcher). Put it on a native `<button>` with
 * `aria-expanded`; `open` adds the cyan ring the trigger keeps while its panel is open.
 */
export declare function selectTriggerClassName({ open, size }?: {
    open?: boolean;
    size?: 'sm' | 'md';
}): string;
