import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { cn } from './cn.js';
const SLABS = 9;
/** Brand hues from the illustration tokens; falls back to the accent tokens where a product does not define them. */
const CYAN = 'var(--color-brand-cyan, var(--color-cyan))';
const BLUE = 'var(--color-brand-blue, var(--color-blue))';
const PURPLE = 'var(--color-brand-purple, var(--color-purple))';
/** Front slab (0) cyan → blue at the middle → purple at the back. */
function slabColor(i) {
    const t = i / (SLABS - 1);
    if (t <= 0.5)
        return `color-mix(in srgb, ${BLUE} ${Math.round(t * 200)}%, ${CYAN})`;
    return `color-mix(in srgb, ${PURPLE} ${Math.round((t - 0.5) * 200)}%, ${BLUE})`;
}
/**
 * Keyframes for the slab swing and the step marks (ship with the component, like the Skeleton's). Every mark
 * runs the same 10s loop: grey at rest → its gesture while it colours in → hold → back to grey.
 */
const TIP_MARK_CSS = `
@property --vc-slab-r { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
@keyframes vc-slab-twist {
  0%, 4% { --vc-slab-r: 0deg; }
  14% { --vc-slab-r: var(--k); }
  28% { --vc-slab-r: calc(var(--k) * -1); }
  40%, 54% { --vc-slab-r: 0deg; }
  64% { --vc-slab-r: calc(var(--k) * -1); }
  78% { --vc-slab-r: var(--k); }
  90%, 100% { --vc-slab-r: 0deg; }
}
@keyframes vc-slab-tint {
  0%, 4% { background: var(--vc-slab-gray); }
  34%, 54% { background: var(--c); }
  90%, 100% { background: var(--vc-slab-gray); }
}
.vc-slab { --vc-slab-gray: color-mix(in srgb, var(--color-text-primary) 28%, var(--color-bg-primary)); transform: translateZ(calc(var(--i) * -5.5px)) rotate(var(--vc-slab-r)); }
@media (prefers-reduced-motion: no-preference) {
  .vc-slab {
    background: var(--vc-slab-gray);
    animation: vc-slab-twist 10s cubic-bezier(0.45, 0, 0.25, 1) 0.3s infinite both, vc-slab-tint 10s ease-in-out 0.3s infinite both;
  }
}

.vc-tm-p { --vc-slab-gray: color-mix(in srgb, var(--color-text-primary) 28%, var(--color-bg-primary)); --vc-tm-dl: calc(0.3s + var(--d, 0s)); transform: translateZ(var(--z, 0px)); }
.vc-tm-p svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: #fff; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.vc-tm-fanL { transform-origin: 50% 100%; transform: translate3d(-11px, 0, -4px) rotate(-16deg); }
.vc-tm-fanR { transform-origin: 50% 100%; transform: translate3d(11px, 0, -10px) rotate(15deg); }
.vc-tm-pop { transform: translateZ(12px); }
.vc-tm-lift { transform: translateZ(18px) scale(1.3); }
.vc-tm-span { transform-origin: left center; transform: translateZ(4px); }
@keyframes vc-tm-drop { 0%, 4% { transform: translate3d(10px, -26px, 34px); opacity: 0; } 26% { transform: translate3d(0, 2px, var(--z, 0px)); opacity: 1; } 34% { transform: translate3d(0, -1px, var(--z, 0px)); } 40%, 80% { transform: translate3d(0, 0, var(--z, 0px)); opacity: 1; } 92%, 100% { transform: translate3d(10px, -26px, 34px); opacity: 0; } }
@keyframes vc-tm-inL { 0%, 4% { transform: translate3d(-9px, 0, 0); } 28%, 84% { transform: translate3d(0, 0, 0); } 96%, 100% { transform: translate3d(-9px, 0, 0); } }
@keyframes vc-tm-inR { 0%, 4% { transform: translate3d(9px, 0, 0); } 28%, 84% { transform: translate3d(0, 0, 0); } 96%, 100% { transform: translate3d(9px, 0, 0); } }
@keyframes vc-tm-span { 0%, 28% { transform: translateZ(4px) scaleX(0); } 40%, 80% { transform: translateZ(4px) scaleX(1); } 90%, 100% { transform: translateZ(4px) scaleX(0); } }
@keyframes vc-tm-rise { 0%, 4% { transform: translate3d(0, 14px, var(--z, 0px)); opacity: 0; } 24% { transform: translate3d(0, -2px, var(--z, 0px)); opacity: 1; } 30%, 84% { transform: translate3d(0, 0, var(--z, 0px)); opacity: 1; } 96%, 100% { transform: translate3d(0, 14px, var(--z, 0px)); opacity: 0; } }
@keyframes vc-tm-hop { 0%, 4% { transform: translate3d(0, 14px, 0); opacity: 0; } 24% { transform: translate3d(0, -2px, 0); opacity: 1; } 30% { transform: translate3d(0, 0, 0); } 38% { transform: translate3d(0, -8px, 6px); } 46%, 84% { transform: translate3d(0, 0, 0); opacity: 1; } 96%, 100% { transform: translate3d(0, 14px, 0); opacity: 0; } }
@keyframes vc-tm-plug { 0%, 4% { transform: translate3d(20px, 0, 8px); opacity: 0; } 26%, 84% { transform: translate3d(0, 0, 8px); opacity: 1; } 96%, 100% { transform: translate3d(20px, 0, 8px); opacity: 0; } }
@keyframes vc-tm-draw { 0%, 20% { stroke-dashoffset: 60; } 40%, 84% { stroke-dashoffset: 0; } 94%, 100% { stroke-dashoffset: 60; } }
@keyframes vc-tm-asm { 0%, 4% { transform: translate3d(var(--sx), var(--sy), var(--sz)); opacity: 0; } 30% { transform: translate3d(0, 0, 0); opacity: 1; } 36% { transform: translate3d(0, -2px, 3px); } 42%, 82% { transform: translate3d(0, 0, 0); opacity: 1; } 94%, 100% { transform: translate3d(var(--sx), var(--sy), var(--sz)); opacity: 0; } }
@keyframes vc-tm-slide { 0%, 4% { transform: translate3d(0, -30px, 2px); opacity: 0; } 24% { transform: translate3d(0, 2px, 2px); opacity: 1; } 30%, 86% { transform: translate3d(0, 0, 2px); opacity: 1; } 96%, 100% { transform: translate3d(0, -30px, 2px); opacity: 0; } }
@keyframes vc-tm-pop { 0%, 30% { transform: translateZ(12px) scale(0); } 38% { transform: translateZ(12px) scale(1.18); } 44%, 84% { transform: translateZ(12px) scale(1); } 90%, 100% { transform: translateZ(12px) scale(0); } }
@keyframes vc-tm-fanL { 0%, 8% { transform: translateZ(-4px) rotate(0); } 30%, 82% { transform: translate3d(-11px, 0, -4px) rotate(-16deg); } 94%, 100% { transform: translateZ(-4px) rotate(0); } }
@keyframes vc-tm-fanR { 0%, 8% { transform: translateZ(-10px) rotate(0); } 30%, 82% { transform: translate3d(11px, 0, -10px) rotate(15deg); } 94%, 100% { transform: translateZ(-10px) rotate(0); } }
@keyframes vc-tm-lift { 0%, 14% { transform: translateZ(0) scale(1); } 30%, 80% { transform: translateZ(18px) scale(1.3); } 92%, 100% { transform: translateZ(0) scale(1); } }
@keyframes vc-tm-tick { 0%, 22% { stroke-dashoffset: 12; } 32%, 84% { stroke-dashoffset: 0; } 92%, 100% { stroke-dashoffset: 12; } }
@media (prefers-reduced-motion: no-preference) {
  .vc-tm-p { background: var(--vc-slab-gray); animation: vc-slab-tint 10s ease-in-out var(--vc-tm-dl) infinite both; }
  .vc-tm-p[data-move] { animation: vc-slab-tint 10s ease-in-out var(--vc-tm-dl) infinite both, var(--vc-tm-move) 10s cubic-bezier(0.45, 0, 0.25, 1) var(--vc-tm-dl) infinite both; }
  .vc-tm-draw path { stroke-dasharray: 60; animation: vc-tm-draw 10s ease-in-out 0.3s infinite both; }
  .vc-tm-tick path { stroke-dasharray: 12; animation: vc-tm-tick 10s ease-in-out var(--vc-tm-dl) infinite both; }
}
`;
/** Every mark: `tip` is the slab stack (the default); the others are the dashboard tour's steps. */
export const TIP_MARK_KINDS = [
    'tip',
    'extension',
    'link-ehr',
    'sandbox-ehr',
    'first-app',
    'team',
    'request',
    'build',
    'users',
    'apps',
    'tasks',
];
const TONE = {
    cy: CYAN,
    cb: `color-mix(in srgb, ${BLUE} 50%, ${CYAN})`,
    bl: BLUE,
    bp: `color-mix(in srgb, ${PURPLE} 50%, ${BLUE})`,
    pu: PURPLE,
};
/** Moves whose resting (reduced-motion) pose is not the plate's plain place, so the class carries it. */
const POSE_CLASS = { fanL: 'vc-tm-fanL', fanR: 'vc-tm-fanR', pop: 'vc-tm-pop', lift: 'vc-tm-lift', span: 'vc-tm-span' };
function Plate({ x, y, w, h, tone, move, z, d, round, vars, className, children }) {
    return (_jsx("span", { "data-move": move ? '' : undefined, className: cn('vc-tm-p absolute block border border-solid border-[rgba(255,255,255,0.75)] [backface-visibility:hidden] [background:var(--c)]', round ? 'rounded-full' : 'rounded-[3px]', move && POSE_CLASS[move], className), style: {
            left: x,
            top: y,
            width: w,
            height: h,
            '--c': TONE[tone],
            ...(z !== undefined && { '--z': `${z}px` }),
            ...(d !== undefined && { '--d': `${d}s` }),
            ...(move && { '--vc-tm-move': `vc-tm-${move}` }),
            ...vars,
        }, children: children }));
}
const Glyph = ({ d, viewBox = '0 0 24 24', className }) => (_jsx("svg", { viewBox: viewBox, preserveAspectRatio: "xMidYMid meet", className: className, children: _jsx("path", { d: d }) }));
const PERSON = 'M12 5.4a3.6 3.6 0 1 1 0 7.2a3.6 3.6 0 1 1 0-7.2zM5.5 21c0-4 2.9-6.6 6.5-6.6s6.5 2.6 6.5 6.6';
const CHECK = 'M7 12.5l3.2 3L17 9';
const RULE = 'absolute left-0 right-0 h-px bg-[rgba(255,255,255,0.8)]';
function plates(kind) {
    switch (kind) {
        case 'extension':
            return (_jsxs(_Fragment, { children: [_jsx(Plate, { x: 16, y: 20, w: 46, h: 38, tone: "pu", z: -10, children: _jsx("span", { className: cn(RULE, 'top-[7px]') }) }), _jsx(Plate, { x: 30, y: 34, w: 18, h: 18, tone: "cy", z: 6, move: "drop", children: _jsx("span", { className: "absolute left-[4px] top-[-5px] size-[8px] rounded-full border border-b-0 border-solid border-[rgba(255,255,255,0.75)] [background:inherit]" }) })] }));
        case 'link-ehr':
            return (_jsxs(_Fragment, { children: [_jsx(Plate, { x: 10, y: 24, w: 20, h: 30, tone: "pu", move: "inL", children: _jsx(Glyph, { d: "M7 9h10M7 13h10M7 17h6" }) }), _jsx(Plate, { x: 50, y: 24, w: 20, h: 30, tone: "cy", move: "inR", children: _jsx(Glyph, { d: "M12 18s-5-3.2-5-6.6A2.6 2.6 0 0 1 12 10a2.6 2.6 0 0 1 5 1.4C17 14.8 12 18 12 18z" }) }), _jsx(Plate, { x: 30, y: 37, w: 20, h: 4, tone: "bl", move: "span" })] }));
        case 'sandbox-ehr':
            return (_jsxs(_Fragment, { children: [_jsx(Plate, { x: 16, y: 16, w: 42, h: 48, tone: "pu", z: -4, children: _jsx(Glyph, { d: "M4 27H13L17 17L22 36L26 23H38", viewBox: "0 0 42 48", className: "vc-tm-draw" }) }), _jsx(Plate, { x: 50, y: 46, w: 16, h: 10, tone: "cy", z: 8, move: "plug", children: _jsx(Glyph, { d: "M-2 4H4M-2 10H4", viewBox: "0 0 16 14" }) })] }));
        case 'first-app':
            return (_jsx(_Fragment, { children: [
                    [19, 19, 'cy', -18, -15, 20],
                    [41, 19, 'cb', 18, -20, -14],
                    [19, 41, 'bl', -20, 18, -10],
                    [41, 41, 'pu', 15, 20, 24],
                ].map(([x, y, tone, sx, sy, sz]) => (_jsx(Plate, { x: x, y: y, w: 20, h: 20, tone: tone, move: "asm", vars: { '--sx': `${sx}px`, '--sy': `${sy}px`, '--sz': `${sz}px` } }, `${x}-${y}`))) }));
        case 'team':
            return (_jsx(_Fragment, { children: [
                    [6, 26, 'pu', 0],
                    [29, 18, 'cy', 0.35],
                    [52, 26, 'bl', 0.7],
                ].map(([x, y, tone, d]) => (_jsx(Plate, { x: x, y: y, w: 22, h: 32, tone: tone, move: "rise", d: d, children: _jsx(Glyph, { d: PERSON }) }, x))) }));
        case 'request':
            return (_jsxs(_Fragment, { children: [_jsx(Plate, { x: 14, y: 34, w: 52, h: 28, tone: "pu", z: -8, children: _jsx("span", { className: cn(RULE, 'bottom-[7px]') }) }), _jsx(Plate, { x: 22, y: 22, w: 36, h: 24, tone: "bl", z: 2, move: "slide", children: _jsx(Glyph, { d: "M5 7l13 9 13-9", viewBox: "0 0 36 24" }) }), _jsx(Plate, { x: 50, y: 44, w: 16, h: 16, tone: "cy", move: "pop", round: true, children: _jsx(Glyph, { d: CHECK }) })] }));
        case 'build':
            return (_jsxs(_Fragment, { children: [_jsx(Plate, { x: 6, y: 44, w: 22, h: 22, tone: "cy", move: "rise", children: _jsx(Glyph, { d: "M9 8l-4 4 4 4M15 8l4 4-4 4" }) }), _jsx(Plate, { x: 29, y: 33, w: 22, h: 22, tone: "bl", move: "rise", d: 0.3, children: _jsx(Glyph, { d: CHECK }) }), _jsx(Plate, { x: 52, y: 22, w: 22, h: 22, tone: "pu", move: "hop", d: 0.6, children: _jsx(Glyph, { d: "M12 17V7M8 11l4-4 4 4" }) })] }));
        case 'users':
            return (_jsxs(_Fragment, { children: [_jsx(Plate, { x: 27, y: 20, w: 26, h: 36, tone: "pu", move: "fanR", children: _jsx(Glyph, { d: "M12 5l6 2.4v4.4c0 3.6-2.6 6-6 7.2-3.4-1.2-6-3.6-6-7.2V7.4z", viewBox: "0 0 24 34" }) }), _jsx(Plate, { x: 27, y: 20, w: 26, h: 36, tone: "bl", move: "fanL", children: _jsx(Glyph, { d: "M9 7a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM11.2 12.2L18 19M15 16l2-2", viewBox: "0 0 24 34" }) }), _jsx(Plate, { x: 27, y: 20, w: 26, h: 36, tone: "cy", z: 6, children: _jsx(Glyph, { d: "M12 7.8a4.2 4.2 0 1 1 0 8.4a4.2 4.2 0 1 1 0-8.4zM4.5 27c0-5 3.4-8 7.5-8s7.5 3 7.5 8", viewBox: "0 0 24 34" }) })] }));
        case 'apps': {
            const tones = ['cy', 'cb', 'bl', 'cb', 'bl', 'bp', 'bl', 'bp', 'pu'];
            return (_jsx(_Fragment, { children: tones.map((tone, i) => {
                    const r = Math.floor(i / 3);
                    const c = i % 3;
                    const middle = i === 4;
                    return (_jsx(Plate, { x: 21 + c * 14, y: 21 + r * 14, w: 11, h: 11, tone: tone, d: (r + c) * 0.12, move: middle ? 'lift' : undefined, z: middle ? 2 : undefined }, i));
                }) }));
        }
        case 'tasks':
            return (_jsx(_Fragment, { children: ['cy', 'bl', 'pu'].map((tone, i) => (_jsxs(Plate, { x: 16, y: 20 + i * 15, w: 48, h: 11, tone: tone, d: i * 0.35, children: [_jsx("span", { className: "absolute left-[3px] top-[2px] size-[7px] rounded-[2px] border border-solid border-white" }), _jsx("span", { className: "absolute left-[14px] right-[5px] top-[5px] h-px bg-[rgba(255,255,255,0.8)]" }), _jsx("span", { className: "vc-tm-tick absolute left-[3px] top-[1px] size-[9px]", children: _jsx(Glyph, { d: "M5 12.5l4 4L19 7" }) })] }, tone))) }));
        default: {
            const unhandled = kind;
            return unhandled;
        }
    }
}
/**
 * Tip Mark (DS → Tip): an 80px CSS 3D mark on one tilted stage. The default `tip` is a stack of nine thin
 * square slabs that cycles grey → swings one way then the other while turning cyan / blue / purple (front slab
 * cyan, back slab purple) → holds → runs back to grey with the opposite swing, forever. The other kinds are the
 * dashboard tour's steps (install the extension, link the EHR, invite the team, the tabs…): flat plates on
 * the same stage and the same 10s grey → colour → grey loop, each with one gesture. Under
 * `prefers-reduced-motion` a mark shows its settled colours and never moves. Decorative, so `aria-hidden`.
 */
export function TipMark({ className, kind = 'tip' }) {
    return (_jsxs(_Fragment, { children: [_jsx("span", { "aria-hidden": "true", "data-ui": "tip-mark", "data-kind": kind, className: cn('block size-[80px] shrink-0 [perspective:320px]', className), children: _jsx("span", { className: cn('relative block size-full [transform-style:preserve-3d]', 
                    // Slab stack and step plates use different stage offsets so each rests on the card padding.
                    kind === 'tip'
                        ? '[transform:translate(0,5px)_rotateX(-22deg)_rotateY(36deg)]'
                        : '[transform:translateX(-4px)_rotateX(-22deg)_rotateY(36deg)]'), children: kind === 'tip'
                        ? Array.from({ length: SLABS }, (_, i) => (_jsx("span", { className: "vc-slab absolute left-[20px] top-[20px] size-[40px] rounded-[3px] border border-solid border-[rgba(255,255,255,0.75)] [backface-visibility:hidden] [background:var(--c)]", style: {
                                '--i': i,
                                '--c': slabColor(i),
                                // Every slab swings, the front one included; deeper slabs swing further, which reads as a twist.
                                '--k': `${40 + i * 8}deg`,
                            } }, i)))
                        : plates(kind) }) }), _jsx("style", { href: "vc-tip-mark-keyframes", precedence: "default", children: TIP_MARK_CSS })] }));
}
