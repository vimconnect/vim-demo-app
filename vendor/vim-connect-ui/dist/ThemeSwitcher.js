'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, } from 'react';
import { Moon, Sun } from 'lucide-react';
import { ActionMenu } from './ActionMenu.js';
import { cn } from './cn.js';
import { IconButton } from './IconButton.js';
import { MonitorMoonIcon } from './icons/MonitorMoonIcon.js';
import { MonitorSunIcon } from './icons/MonitorSunIcon.js';
import { THEME_SYSTEM_FALLBACK, applyBodyLightMode, getSystemTheme, systemMedia, } from './themeShared.js';
/**
 * Theme switcher — vim-ai `Design System.html` → Segmented Control → "Theme
 * switcher" (plugin 1.0.19): the one control for choosing a theme in every
 * product. `variant="menu"` (plugin 1.0.130) is the compact form for a header of round icon
 * buttons: one button showing the current choice, opening the same three as a checked menu.
 * The default segmented control: System (monitor), Light (sun), Dark (moon). System follows
 * the OS, live; its screen-reader name says what it's following
 * ("Follow system theme, currently dark"). The glyph of the option just picked
 * animates once (pop / spin / swing), never under reduced motion.
 *
 * At rest only the current preference's icon shows on the right (no track). Hover
 * or focus opens the other two to its left with the Expanding Icon Button motion
 * (width slot + `scaleX` from the right), overlaying content so layout width stays
 * one icon. Open, the track matches the DS segmented control, and one floating
 * label under the control names the current preference — or the option under the
 * pointer / keyboard focus.
 *
 * `useThemePreference` is the state behind it: the stored choice, the OS
 * theme followed live, and the theme applied to the page. It replaces each
 * product's own copy of that logic. The storage key and how a theme is applied
 * are the product's: by default it toggles `light-mode` on `<body>`, the DS
 * convention.
 *
 * It is safe to server-render (Next.js): the first render never touches
 * `localStorage` or `matchMedia`, so the server and the client's first render
 * agree. Both are read right after mount, before paint.
 */
/** A layout effect in the browser (runs before paint), a no-op effect on the server. */
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
// Elevated (opaque) — `--color-bg-subtle` is translucent in dark and lets overlaid row text show through.
const TRACK_OPEN = [
    'segmented-control inline-flex items-center gap-[2px] p-[2px]',
    '[background:var(--color-bg-elevated)] border border-solid [border-color:var(--color-border-medium)] rounded-[var(--radius-md)]',
].join(' ');
const TRACK_CLOSED = 'segmented-control inline-flex items-center gap-0 p-0 border-0 [background:transparent]';
const OPTION = [
    'segmented-control__option segmented-control__option--icon inline-flex items-center m-0 border-0 cursor-pointer whitespace-nowrap',
    'rounded-[var(--radius-sm)] px-[var(--space-sm)] py-[4px] [&_svg]:block [&_svg]:size-[14px]',
    '[font-family:var(--font-sans)] text-[length:var(--text-xs)] [font-weight:var(--font-semibold)]',
    'bg-transparent [color:var(--color-text-secondary)] hover:[color:var(--color-text-primary)]',
    '[transition:background-color_var(--transition-fast),color_var(--transition-fast)]',
    'focus-visible:outline-none focus-visible:[box-shadow:var(--shadow-focus)]',
].join(' ');
const OPTION_SELECTED = 'segmented-control__option--selected [background:var(--color-cyan-15)] [color:var(--color-cyan-text)] hover:[color:var(--color-cyan-text)]';
const OPTION_SELECTED_REST = 'segmented-control__option--selected [background:transparent] [color:var(--color-text-secondary)]';
/** One shared name under the open control, full track width. */
const FLOATING_LABEL = [
    'absolute top-full left-0 right-0 z-[var(--z-tooltip)] mt-[5px] w-full',
    'pointer-events-none text-center origin-top',
    'p-2 rounded-[var(--radius-md)]',
    '[background:var(--color-bg-primary)] [color:var(--color-text-primary)] [box-shadow:var(--shadow-sm)]',
    'border border-solid [border-color:var(--color-border-medium)]',
    '[font-family:var(--font-sans)] text-[10px] leading-[1.4]',
    'motion-safe:[animation:vc-theme-label-in_var(--transition-base)_both]',
].join(' ');
/** Delay before the floating label appears on open (ms). */
const LABEL_SHOW_DELAY_MS = 300;
const MOTION = {
    pop: 'motion-safe:[&_svg]:[animation:vc-segmented-pop_300ms_var(--easing-spring)]',
    spin: 'motion-safe:[&_svg]:[animation:vc-segmented-spin_300ms_var(--easing-spring)]',
    swing: 'motion-safe:[&_svg]:[animation:vc-segmented-swing_300ms_var(--easing-spring)]',
};
const KEYFRAMES = `
@keyframes vc-segmented-pop { from { transform: scale(0.6); opacity: 0.4; } to { transform: none; opacity: 1; } }
@keyframes vc-segmented-spin { from { transform: rotate(-90deg) scale(0.6); } to { transform: none; } }
@keyframes vc-segmented-swing { from { transform: rotate(-30deg); } to { transform: none; } }
@keyframes vc-theme-label-in { from { transform: scaleY(0); opacity: 0; } to { transform: scaleY(1); opacity: 1; } }
`;
function systemPreferenceIcon(systemTheme) {
    return systemTheme === 'light' ? MonitorSunIcon : MonitorMoonIcon;
}
function preferenceIcon(value, systemTheme) {
    if (value === 'system')
        return systemPreferenceIcon(systemTheme);
    return value === 'light' ? Sun : Moon;
}
function themeOptions(systemTheme) {
    return [
        {
            value: 'system',
            label: `System (${systemTheme})`,
            ariaLabel: `Follow system theme, currently ${systemTheme}`,
            icon: systemPreferenceIcon(systemTheme),
            iconMotion: 'pop',
        },
        { value: 'light', label: 'Light', ariaLabel: 'Light mode', icon: Sun, iconMotion: 'spin' },
        { value: 'dark', label: 'Dark', ariaLabel: 'Dark mode', icon: Moon, iconMotion: 'swing' },
    ];
}
function SegmentedThemeSwitcher({ value, onChange, systemTheme, ariaLabel, expanded = false, className, }) {
    const [open, setOpen] = useState(false);
    const [hovered, setHovered] = useState(false);
    const [labelVisible, setLabelVisible] = useState(false);
    const [picked, setPicked] = useState(null);
    const [hoveredValue, setHoveredValue] = useState(null);
    const [extrasWidth, setExtrasWidth] = useState(0);
    const extrasMeasureRef = useRef(null);
    const groupRef = useRef(null);
    const options = themeOptions(systemTheme);
    const selected = options.find((o) => o.value === value) ?? options[0];
    const extras = options.filter((o) => o.value !== value);
    const labelOption = options.find((o) => o.value === (hoveredValue ?? value)) ?? selected;
    const isOpen = expanded || open;
    const labelTrigger = expanded ? hovered : open;
    useClientLayoutEffect(() => {
        if (expanded)
            return;
        const node = extrasMeasureRef.current;
        if (!node)
            return;
        const measure = () => setExtrasWidth(node.scrollWidth);
        measure();
        if (typeof ResizeObserver === 'undefined')
            return;
        const ro = new ResizeObserver(measure);
        ro.observe(node);
        return () => ro.disconnect();
    }, [expanded, value, systemTheme]);
    useEffect(() => {
        if (!labelTrigger) {
            setLabelVisible(false);
            return;
        }
        const timer = window.setTimeout(() => setLabelVisible(true), LABEL_SHOW_DELAY_MS);
        return () => window.clearTimeout(timer);
    }, [labelTrigger]);
    const pendingFocusRef = useRef(null);
    const focusValue = (next) => {
        groupRef.current?.querySelector(`[data-value="${next}"]`)?.focus();
    };
    useClientLayoutEffect(() => {
        const pending = pendingFocusRef.current;
        if (pending && pending === value) {
            pendingFocusRef.current = null;
            focusValue(pending);
        }
    }, [value]);
    const pick = (next) => {
        onChange(next);
        setPicked(next);
    };
    const onKeyDown = (e) => {
        // A modified arrow is the browser's (Alt+Left is Back), not a theme pick.
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
            return;
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step)
            return;
        e.preventDefault();
        const current = options.findIndex((o) => o.value === value);
        const next = options[(Math.max(current, 0) + step + options.length) % options.length];
        pendingFocusRef.current = next.value;
        pick(next.value);
    };
    const renderOption = (option, selectedPaint) => {
        const Icon = option.icon;
        const isSelected = option.value === value;
        const isPicked = picked === option.value;
        return (_jsx("button", { "data-ui": "segmented-control-button", type: "button", role: "radio", "aria-checked": isSelected, "aria-label": option.ariaLabel, "data-value": option.value, tabIndex: isSelected ? 0 : -1, onClick: () => pick(option.value), onAnimationEnd: () => setPicked(null), 
            // Keep the last hovered option across the track's gaps; clear only when the
            // pointer leaves the radiogroup (group onMouseLeave).
            onMouseEnter: () => setHoveredValue(option.value), onFocus: () => setHoveredValue(option.value), className: cn(OPTION, `segmented-control__option--motion-${option.iconMotion}`, isSelected && (selectedPaint ? OPTION_SELECTED : OPTION_SELECTED_REST), isPicked && cn('segmented-control__option--picked', MOTION[option.iconMotion])), children: _jsx(Icon, { "aria-hidden": "true" }) }, option.value));
    };
    if (expanded) {
        return (_jsxs("div", { ref: groupRef, "data-theme-switcher": "segmented", "data-expanded": "", "data-open": "", role: "radiogroup", "aria-label": ariaLabel, className: cn('relative shrink-0', TRACK_OPEN, className), onMouseEnter: () => setHovered(true), onMouseLeave: () => {
                setHovered(false);
                setHoveredValue(null);
            }, onKeyDown: onKeyDown, children: [_jsx("style", { href: "vc-theme-switcher-keyframes", precedence: "default", children: KEYFRAMES }), options.map((option) => renderOption(option, true)), labelVisible ? (_jsx("div", { "data-ui": "theme-switcher-label", className: FLOATING_LABEL, "aria-hidden": "true", children: labelOption.label })) : null] }));
    }
    return (
    // Layout width is one icon; the open control is right-aligned and grows left over neighbours.
    _jsx("div", { className: cn('relative inline-flex shrink-0 w-[calc(var(--space-sm)*2+14px)] h-[calc(8px+14px)]', className), children: _jsxs("div", { ref: groupRef, "data-theme-switcher": "segmented", "data-open": isOpen ? '' : undefined, role: "radiogroup", "aria-label": ariaLabel, className: cn('absolute right-0 top-1/2 z-10 -translate-y-1/2', isOpen ? TRACK_OPEN : TRACK_CLOSED, 'motion-safe:[transition:background-color_var(--transition-base),border-color_var(--transition-base),padding_var(--transition-base),gap_var(--transition-base)]'), onMouseEnter: () => setOpen(true), onMouseLeave: () => {
                setOpen(false);
                setHoveredValue(null);
            }, onFocusCapture: () => setOpen(true), onBlurCapture: (e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                    setOpen(false);
                    setHoveredValue(null);
                }
            }, onKeyDown: onKeyDown, children: [_jsx("style", { href: "vc-theme-switcher-keyframes", precedence: "default", children: KEYFRAMES }), _jsx("div", { className: "relative inline-flex items-center shrink-0 overflow-hidden origin-right motion-safe:[transition:width_var(--transition-base)]", style: { width: isOpen ? extrasWidth : 0 }, "aria-hidden": isOpen ? undefined : true, children: _jsx("div", { ref: extrasMeasureRef, className: "inline-flex items-center gap-[2px] origin-right motion-safe:[transition:transform_var(--transition-base)]", style: {
                            transform: isOpen ? 'scaleX(1)' : 'scaleX(0)',
                            transformOrigin: 'right center',
                        }, children: extras.map((option) => renderOption(option, isOpen)) }) }), renderOption(selected, isOpen), labelVisible ? (_jsx("div", { "data-ui": "theme-switcher-label", className: FLOATING_LABEL, "aria-hidden": "true", children: labelOption.label })) : null] }) }));
}
export function ThemeSwitcher({ value, onChange, systemTheme, ariaLabel = 'Theme', variant = 'segmented', expanded = false, size, triggerVariant, className, }) {
    if (variant === 'menu') {
        const Current = preferenceIcon(value, systemTheme);
        const SystemIcon = systemPreferenceIcon(systemTheme);
        const current = value === 'system' ? `System (${systemTheme})` : value === 'light' ? 'Light' : 'Dark';
        return (_jsx(ActionMenu, { label: ariaLabel, width: 180, trigger: _jsx(IconButton, { className: className, size: size, variant: triggerVariant, label: `${ariaLabel}: ${current}`, icon: _jsx(Current, {}), "data-theme-switcher": "menu" }), items: [
                {
                    label: `System (${systemTheme})`,
                    icon: SystemIcon,
                    checked: value === 'system',
                    onSelect: () => onChange('system'),
                },
                { label: 'Light', icon: Sun, checked: value === 'light', onSelect: () => onChange('light') },
                { label: 'Dark', icon: Moon, checked: value === 'dark', onSelect: () => onChange('dark') },
            ] }));
    }
    return (_jsx(SegmentedThemeSwitcher, { value: value, onChange: onChange, systemTheme: systemTheme, ariaLabel: ariaLabel, expanded: expanded, className: className }));
}
function readStored(key) {
    try {
        const v = window.localStorage.getItem(key);
        return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
    }
    catch {
        return 'system';
    }
}
function readCustom(read) {
    try {
        const v = read();
        return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
    }
    catch {
        return 'system';
    }
}
/**
 * The theme choice for a product. Mount it once, somewhere always on screen (the
 * app shell, not a menu that unmounts), so the page keeps following the OS while
 * the switcher is closed. A product's pre-paint script should read the same key,
 * so the first paint is already right.
 */
export function useThemePreference({ storageKey, apply = applyBodyLightMode, readPreference, forcedTheme = null, }) {
    // The server and the client's first render both start here, so hydration matches.
    const [preference, setPreferenceState] = useState('system');
    const [systemTheme, setSystemTheme] = useState(THEME_SYSTEM_FALLBACK);
    // Nothing is applied until storage and the OS have been read: until then the
    // pre-paint script's theme (or the page's default) stays on screen.
    const [ready, setReady] = useState(false);
    useClientLayoutEffect(() => {
        // Browser-only state, read once after mount; the re-render lands before paint.
        setPreferenceState(readPreference ? readCustom(readPreference) : readStored(storageKey));
        setSystemTheme(getSystemTheme());
        setReady(true);
    }, [storageKey, readPreference]);
    useEffect(() => {
        const media = systemMedia();
        if (!media)
            return;
        // Ask again rather than read `media.matches`: not every MediaQueryList is live.
        const onChange = () => setSystemTheme(getSystemTheme());
        media.addEventListener?.('change', onChange);
        return () => media.removeEventListener?.('change', onChange);
    }, []);
    const theme = forcedTheme ?? (preference === 'system' ? systemTheme : preference);
    useClientLayoutEffect(() => {
        if (ready)
            apply?.(theme);
    }, [apply, ready, theme]);
    const setPreference = useCallback((next) => {
        setPreferenceState(next);
        try {
            window.localStorage.setItem(storageKey, next);
        }
        catch {
            // Storage blocked (private mode, sandboxed frame): the choice holds for this page.
        }
    }, [storageKey]);
    return { preference, theme, systemTheme, setPreference };
}
