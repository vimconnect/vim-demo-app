'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { cn } from './cn.js';
import { inlineDobFits } from './patientHeaderLayout.js';
import { Tooltip } from './Tooltip.js';
import { TruncatedText } from './TruncatedText.js';
/**
 * A fact in the inline row with its full form on hover and focus. Screen readers get the full
 * form as text (the short one is hidden from them): `aria-label` on a role-less span isn't read.
 */
function Fact({ short, full, className }) {
    return (_jsx(Tooltip, { label: full, children: _jsxs("span", { tabIndex: 0, className: cn('shrink-0 rounded-[var(--radius-sm)] outline-none focus-visible:[box-shadow:var(--shadow-focus)]', className), children: [_jsx("span", { "aria-hidden": "true", children: short }), _jsx("span", { className: "sr-only", children: full })] }) }));
}
/**
 * The inline row. The date of birth shows after the age when `inlineDobFits`, otherwise it is
 * behind the age's hover. Before the first measurement (and in an environment with no layout)
 * it is behind the hover, so the row never overflows on first paint.
 */
export function InlineRow({ Name, nameClassName, nameEl, shownName, facts: f, place, metaClassName: meta, addressClassName, }) {
    const rowRef = useRef(null);
    const probeRef = useRef(null);
    const [dobShown, setDobShown] = useState(false);
    const canShowDob = Boolean(f.age && f.born);
    const measure = useCallback(() => {
        const row = rowRef.current;
        const probe = probeRef.current;
        if (!row || !probe)
            return;
        const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
        let nameWidth = 0;
        let addressMinWidth = null;
        const fixedWidths = [];
        for (const child of Array.from(row.children)) {
            if (child === probe || child.dataset.dob !== undefined)
                continue;
            if (child.dataset.ui === 'patient-name') {
                const text = child.firstElementChild;
                nameWidth = (text ?? child).scrollWidth;
            }
            else if (child.dataset.ui === 'patient-address') {
                addressMinWidth = Math.min(child.scrollWidth, parseFloat(getComputedStyle(child).minWidth) || 0);
            }
            else {
                fixedWidths.push(child.offsetWidth);
            }
        }
        setDobShown(inlineDobFits({ available: row.clientWidth, gap, nameWidth, fixedWidths, addressMinWidth, dobWidth: probe.offsetWidth }));
    }, []);
    useLayoutEffect(() => {
        if (!canShowDob)
            return;
        measure();
        const row = rowRef.current;
        if (!row || typeof ResizeObserver === 'undefined')
            return;
        const observer = new ResizeObserver(measure);
        observer.observe(row);
        return () => observer.disconnect();
    }, [canShowDob, measure, shownName, f.born, f.age, f.sexShort, place]);
    const showDob = canShowDob && dobShown;
    const dot = _jsx("span", { "aria-hidden": "true", className: meta, children: "\u00B7" });
    return (_jsxs("div", { ref: rowRef, className: "relative flex min-w-0 flex-1 items-baseline gap-[6px]", children: [_jsx(Name, { "data-ui": "patient-name", className: cn('m-0 min-w-0 shrink', nameClassName), children: nameEl }), f.age &&
                (showDob ? (_jsx("span", { className: cn('shrink-0', meta), children: f.age })) : (_jsx(Fact, { short: f.age, full: f.born ? `${f.age}, born ${f.born}` : f.age, className: meta }))), showDob && (_jsxs(_Fragment, { children: [_jsx("span", { "data-dob": "", "aria-hidden": "true", className: meta, children: "\u00B7" }), _jsxs("span", { "data-dob": "", className: cn('shrink-0', meta), children: [_jsx("span", { className: "sr-only", children: "born " }), f.born] })] })), !f.age && f.born && _jsx("span", { className: cn('shrink-0', meta), children: f.born }), f.sexShort && (_jsxs(_Fragment, { children: [(f.age || f.born) && dot, f.sexShort === f.sexWord ? (_jsx("span", { className: cn('shrink-0', meta), children: f.sexWord })) : (_jsx(Fact, { short: f.sexShort, full: f.sexWord, className: meta }))] })), place && (_jsx("span", { "data-ui": "patient-address", className: "min-w-[4ch] [flex-shrink:100000]", children: _jsx(TruncatedText, { text: place, className: cn('truncate rounded-[var(--radius-sm)] leading-[1.4] [color:var(--color-text-muted)] outline-none focus-visible:[box-shadow:var(--shadow-focus)]', addressClassName) }) })), canShowDob && (
            // The text is drawn from attributes, so the probe adds nothing to the row's text content.
            _jsx("span", { ref: probeRef, "aria-hidden": "true", "data-dot": "\u00B7", "data-text": f.born, className: cn('pointer-events-none invisible absolute left-0 top-0 flex gap-[6px] whitespace-nowrap', 'before:content-[attr(data-dot)] after:content-[attr(data-text)]', meta) }))] }));
}
