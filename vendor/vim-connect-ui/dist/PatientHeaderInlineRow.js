'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { cn } from './cn.js';
import { DROPPED_ADDRESS_WIDTH_ATTRIBUTE, inlineAddressFits, inlineDobFits, NAME_TEXT_CLASS } from './patientHeaderLayout.js';
import { Tooltip } from './Tooltip.js';
import { TruncatedText } from './TruncatedText.js';
/**
 * A fact in the inline row with its full form on hover and focus. Screen readers get the full
 * form as text (the short one is hidden from them): `aria-label` on a role-less span isn't read.
 */
function Fact({ short, full, className }) {
    return (_jsx(Tooltip, { label: full, children: _jsxs("span", { tabIndex: 0, className: cn('shrink-0 rounded-[var(--radius-sm)] outline-none focus-visible:[box-shadow:var(--shadow-focus)]', className), children: [_jsx("span", { "aria-hidden": "true", children: short }), _jsx("span", { className: "sr-only", children: full })] }) }));
}
const ageAndBorn = (age, born) => (born ? `${age}, born ${born}` : age);
/** The name's tooltip, one fact per line: name, age and date of birth, sex, address. */
function patientLines({ shownName, facts: f, place }) {
    return [shownName, f.age ? ageAndBorn(f.age, f.born) : f.born ? `born ${f.born}` : '', f.sexWord, place].filter(Boolean);
}
/**
 * The inline row. The date of birth shows after the age when `inlineDobFits`, otherwise it is
 * behind the age's hover. Before the first measurement (and in an environment with no layout)
 * it is behind the hover, so the row never overflows on first paint. The address shows when
 * `inlineAddressFits`; otherwise it is dropped, screen readers get it after the name, and the row
 * carries its full width (`droppedAddressWidth`). A new address is shown once so its width can be
 * measured. The name always shows the whole patient on hover and focus.
 */
export function InlineRow({ Name, nameClassName, shownName, facts: f, place, metaClassName: meta, addressClassName, }) {
    const rowRef = useRef(null);
    const probeRef = useRef(null);
    const [dobShown, setDobShown] = useState(false);
    const [addressFit, setAddressFit] = useState({ place, shown: true, width: 0 });
    const addressWidths = useRef(null);
    const placeRef = useRef(place);
    const canShowDob = Boolean(f.age && f.born);
    const addressShown = Boolean(place) && (addressFit.place !== place || addressFit.shown);
    const addressDropped = Boolean(place) && !addressShown;
    const measure = useCallback(() => {
        const row = rowRef.current;
        const probe = probeRef.current;
        if (!row)
            return;
        const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
        const available = row.clientWidth;
        let nameWidth = 0;
        const fixedWidths = [];
        for (const child of Array.from(row.children)) {
            if (child === probe || child.dataset.dob !== undefined)
                continue;
            if (child.dataset.ui === 'patient-name') {
                const text = child.firstElementChild;
                nameWidth = (text ?? child).scrollWidth;
            }
            else if (child.dataset.ui === 'patient-address') {
                const text = child.firstElementChild;
                addressWidths.current = {
                    place: placeRef.current,
                    full: (text ?? child).scrollWidth,
                    min: parseFloat(getComputedStyle(child).minWidth) || 0,
                };
            }
            else {
                fixedWidths.push(child.offsetWidth);
            }
        }
        const dobWidth = probe ? probe.offsetWidth : null;
        const dob = dobWidth !== null && inlineDobFits({ available, gap, nameWidth, fixedWidths, dobWidth });
        setDobShown(dob);
        const shownPlace = placeRef.current;
        const widths = addressWidths.current;
        // With no layout (before the first paint, or in tests) the address stays.
        if (!shownPlace || available <= 0 || widths?.place !== shownPlace)
            return;
        const shown = inlineAddressFits({
            available,
            gap,
            nameWidth,
            fixedWidths,
            dobWidth: dob ? dobWidth : null,
            addressWidth: widths.full,
            addressMinWidth: widths.min,
        });
        const width = Math.ceil(widths.full);
        setAddressFit((prev) => prev.place === shownPlace && prev.shown === shown && prev.width === width ? prev : { place: shownPlace, shown, width });
    }, []);
    useLayoutEffect(() => {
        placeRef.current = place;
        if (!canShowDob && !place)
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
    const name = (_jsx(Tooltip, { wrap: true, label: patientLines({ shownName, facts: f, place }), children: _jsxs("span", { tabIndex: 0, className: cn('block min-w-0', NAME_TEXT_CLASS), children: [shownName, addressDropped && _jsxs("span", { className: "sr-only", children: [", ", place] })] }) }));
    const dot = _jsx("span", { "aria-hidden": "true", className: meta, children: "\u00B7" });
    return (_jsxs("div", { ref: rowRef, ...(addressDropped ? { [DROPPED_ADDRESS_WIDTH_ATTRIBUTE]: addressFit.width } : {}), className: "relative flex min-w-0 flex-1 items-baseline gap-[6px]", children: [_jsx(Name, { "data-ui": "patient-name", className: cn('m-0 min-w-0 shrink', nameClassName), children: name }), f.age &&
                (showDob ? (_jsx("span", { className: cn('shrink-0', meta), children: f.age })) : (_jsx(Fact, { short: f.age, full: ageAndBorn(f.age, f.born), className: meta }))), showDob && (_jsxs(_Fragment, { children: [_jsx("span", { "data-dob": "", "aria-hidden": "true", className: meta, children: "\u00B7" }), _jsxs("span", { "data-dob": "", className: cn('shrink-0', meta), children: [_jsx("span", { className: "sr-only", children: "born " }), f.born] })] })), !f.age && f.born && _jsx("span", { className: cn('shrink-0', meta), children: f.born }), f.sexShort && (_jsxs(_Fragment, { children: [(f.age || f.born) && dot, f.sexShort === f.sexWord ? (_jsx("span", { className: cn('shrink-0', meta), children: f.sexWord })) : (_jsx(Fact, { short: f.sexShort, full: f.sexWord, className: meta }))] })), addressShown && (
            // The 8ch minimum stays on the element that carries the address's text size.
            _jsx("span", { "data-ui": "patient-address", className: cn('min-w-[8ch] [flex-shrink:100000]', addressClassName), children: _jsx(TruncatedText, { text: place, className: "truncate rounded-[var(--radius-sm)] leading-[1.4] [color:var(--color-text-muted)] outline-none focus-visible:[box-shadow:var(--shadow-focus)]" }) })), canShowDob && (
            // The text is drawn from attributes, so the probe adds nothing to the row's text content.
            _jsx("span", { ref: probeRef, "aria-hidden": "true", "data-dot": "\u00B7", "data-text": f.born, className: cn('pointer-events-none invisible absolute left-0 top-0 flex gap-[6px] whitespace-nowrap', 'before:content-[attr(data-dot)] after:content-[attr(data-text)]', meta) }))] }));
}
