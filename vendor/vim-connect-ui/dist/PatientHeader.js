import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { User } from 'lucide-react';
import { ageInYears, calendarDateOfBirth, formatDateOfBirth } from '@vim-connect/runtime-types/date-of-birth';
import { cn } from './cn.js';
import { Tooltip } from './Tooltip.js';
import { TruncatedText } from './TruncatedText.js';
/** Longer than any date an EHR renders: a scraping accident must not stretch the header. */
const MAX_UNREAD_DOB_LENGTH = 32;
/** Longer than any compact address: a scraping accident must not stretch the header. */
const MAX_ADDRESS_LENGTH = 80;
const text = (v) => (typeof v === 'string' ? v.trim() : '');
/** "City, ST zip" from whichever parts are known; a string is shown as written. Empty when nothing is. */
export function formatPatientAddress(address) {
    if (typeof address === 'string') {
        const a = address.trim();
        return a.length <= MAX_ADDRESS_LENGTH ? a : '';
    }
    if (address === null || typeof address !== 'object')
        return '';
    const city = text(address.city);
    const stateZip = [text(address.state), text(address.zip)].filter(Boolean).join(' ');
    const out = [city, stateZip].filter(Boolean).join(', ');
    return out.length <= MAX_ADDRESS_LENGTH ? out : '';
}
/** How sex reads: female, male, or unknown (shown as the source wrote it). */
export function patientSex(sex) {
    const v = text(sex).toLowerCase();
    if (v === 'f' || v === 'female' || v === 'woman')
        return 'female';
    if (v === 'm' || v === 'male' || v === 'man')
        return 'male';
    return 'unknown';
}
const sentenceCase = (value) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
/** Each known sex's word and letter; unknown falls back to the source's word. */
const SEX = {
    female: { label: 'Female', letter: 'F' },
    male: { label: 'Male', letter: 'M' },
};
/** The patient's initials: first and last name's first letters ("Alice Marie Johnson" → "AJ"). */
export function patientInitials(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0)
        return '';
    const first = Array.from(parts[0])[0] ?? '';
    const last = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? '') : '';
    return (first + last).toUpperCase();
}
/** The date of birth as shown ("MM/DD/YYYY", or a short unread value as written) and the age, when readable. */
function birthFacts(dateOfBirth, today) {
    // Scraped values reach this through unchecked casts: a non-string is skipped, never thrown on.
    const dob = typeof dateOfBirth === 'string' ? dateOfBirth.trim() : '';
    const birth = dob ? calendarDateOfBirth(dob) : null;
    if (!birth)
        return { born: dob.length <= MAX_UNREAD_DOB_LENGTH ? dob : '', age: null };
    const age = ageInYears(birth, today);
    return { born: formatDateOfBirth(birth), age: age === null ? null : age === 1 ? '1 yr' : `${age} yrs` };
}
/** The "DOB · age · sex · …" items. Exported for surfaces that show the same line elsewhere. */
export function patientDetails({ dateOfBirth, sex, details = [], today = new Date(), }) {
    const { born, age } = birthFacts(dateOfBirth, today);
    const out = [born, age].filter((v) => Boolean(v));
    if (typeof sex === 'string' && sex.trim())
        out.push(sentenceCase(sex.trim()));
    for (const d of Array.isArray(details) ? details : [])
        if (typeof d === 'string' && d.trim())
            out.push(d.trim());
    return out;
}
const SIZE = {
    default: {
        root: 'gap-[var(--space-md)] px-[var(--space-lg)] py-[var(--space-md)] min-h-[64px]',
        tile: 'size-[40px] [&_svg]:size-[18px]',
        name: 'text-[length:var(--text-lg)] [font-family:var(--font-title)]',
        meta: 'text-[length:var(--text-base)]',
        address: 'text-[length:var(--text-sm)]',
    },
    compact: {
        root: 'gap-[var(--space-sm)] px-[var(--space-md)] py-[var(--space-sm)] min-h-[44px]',
        tile: 'size-[28px] [&_svg]:size-[14px]',
        name: 'text-[length:var(--text-sm)]',
        meta: 'text-[length:var(--text-xs)]',
        address: 'text-[length:var(--text-xs)]',
    },
    inline: {
        root: 'gap-[var(--space-sm)] px-[var(--space-md)] py-[6px] min-h-[36px]',
        tile: 'size-[24px] [&_svg]:size-[12px]',
        name: 'text-[length:var(--text-sm)]',
        meta: 'text-[length:var(--text-xs)]',
        address: 'text-[length:var(--text-xs)]',
    },
};
/** The inline row's facts: "N yrs" with the date of birth behind it, and the sex letter with its word. */
function inlineFacts(dateOfBirth, sex, today) {
    const { born, age } = birthFacts(dateOfBirth, today);
    const known = patientSex(sex);
    const sexWord = known === 'unknown' ? (text(sex) ? sentenceCase(text(sex)) : '') : SEX[known].label;
    return {
        age,
        born,
        sexShort: known === 'unknown' ? sexWord : SEX[known].letter,
        sexWord,
    };
}
/**
 * A fact in the inline row with its full form on hover and focus. Screen readers get the full
 * form as text (the short one is hidden from them): `aria-label` on a role-less span isn't read.
 */
function Fact({ short, full, className }) {
    return (_jsx(Tooltip, { label: full, children: _jsxs("span", { tabIndex: 0, className: cn('shrink-0 rounded-[var(--radius-sm)] outline-none focus-visible:[box-shadow:var(--shadow-focus)]', className), children: [_jsx("span", { "aria-hidden": "true", children: short }), _jsx("span", { className: "sr-only", children: full })] }) }));
}
/**
 * Patient Header (DS → Patient Header): who the screen is about — the person glyph (initials
 * in `inline`), the patient's name, "DOB · age · sex" and "City, ST zip" — above an app or a
 * patient page. Compact puts the address at the end of the detail line; default gives it a line.
 * The fields are PHI: nothing here logs, tracks or stores them.
 */
export function PatientHeader({ name, dateOfBirth, sex, address, details, aside, size = 'default', headingLevel, today = new Date(), className, }) {
    const s = SIZE[size];
    const shownName = typeof name === 'string' && name.trim() ? name.trim() : 'Unknown patient';
    const place = formatPatientAddress(address);
    const Name = (headingLevel ? `h${headingLevel}` : 'div');
    const inline = size === 'inline';
    const initials = inline && typeof name === 'string' ? patientInitials(name) : '';
    const root = cn('flex shrink-0 items-center border-0 border-b border-solid [border-color:var(--color-border-light)] [background:var(--color-bg-card)]', '[font-family:var(--font-sans)] [color:var(--color-text-primary)]', s.root, className);
    const tile = (_jsx("span", { "aria-hidden": "true", className: cn('inline-flex shrink-0 items-center justify-center rounded-[var(--radius-full)] [background:var(--color-cyan-15)]', initials
            ? '[color:var(--color-cyan-text)] [font-family:var(--font-title)] [font-weight:var(--font-bold)] text-[length:var(--text-2xs)] leading-none tracking-[0.02em]'
            : '[color:var(--color-text-secondary)]', s.tile), children: initials || _jsx(User, {}) }));
    // The name ellipsizes in every size; cut off, it shows the whole name on hover and focus.
    const nameText = cn('leading-[1.2] [font-weight:var(--font-semibold)]', s.name);
    const nameEl = (_jsx(TruncatedText, { text: shownName, className: "truncate rounded-[var(--radius-sm)] outline-none focus-visible:[box-shadow:var(--shadow-focus)]" }));
    const asideSlot = aside && _jsx("div", { className: "flex shrink-0 items-center gap-[var(--space-sm)]", children: aside });
    if (inline) {
        const f = inlineFacts(dateOfBirth, sex, today);
        const meta = cn('leading-[1.4] [color:var(--color-text-secondary)]', s.meta);
        return (_jsxs("div", { "data-ui": "patient-header", "data-size": "inline", role: "group", "aria-label": "Patient", className: root, children: [tile, _jsxs("div", { className: "flex min-w-0 flex-1 items-baseline gap-[6px]", children: [_jsx(Name, { "data-ui": "patient-name", className: cn('m-0 min-w-0 shrink', nameText), children: nameEl }), f.age && _jsx(Fact, { short: f.age, full: f.born ? `${f.age}, born ${f.born}` : f.age, className: meta }), !f.age && f.born && _jsx("span", { className: cn('shrink-0', meta), children: f.born }), f.sexShort && (_jsxs(_Fragment, { children: [(f.age || f.born) && _jsx("span", { "aria-hidden": "true", className: meta, children: "\u00B7" }), f.sexShort === f.sexWord ? (_jsx("span", { className: cn('shrink-0', meta), children: f.sexWord })) : (_jsx(Fact, { short: f.sexShort, full: f.sexWord, className: meta }))] })), place && (_jsx("span", { "data-ui": "patient-address", className: "min-w-0", children: _jsx(TruncatedText, { text: place, className: cn('truncate rounded-[var(--radius-sm)] leading-[1.4] [color:var(--color-text-muted)] outline-none focus-visible:[box-shadow:var(--shadow-focus)]', s.address) }) }))] }), asideSlot] }));
    }
    const items = patientDetails({ dateOfBirth, sex, details, today });
    if (size === 'compact' && place)
        items.push(place);
    return (_jsxs("div", { "data-ui": "patient-header", role: "group", "aria-label": "Patient", className: root, children: [tile, _jsxs("div", { className: "flex min-w-0 flex-1 flex-col gap-[2px]", children: [_jsx(Name, { "data-ui": "patient-name", className: cn('m-0 min-w-0', nameText), children: nameEl }), items.length > 0 && (_jsx("div", { className: cn('truncate leading-[1.4] [color:var(--color-text-secondary)]', s.meta), children: items.join(' · ') })), size === 'default' && place && (_jsx("div", { "data-ui": "patient-address", className: cn('truncate leading-[1.4] [color:var(--color-text-muted)]', s.address), children: place }))] }), asideSlot] }));
}
