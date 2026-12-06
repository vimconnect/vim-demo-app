import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { User } from 'lucide-react';
import { ageInYears, calendarDateOfBirth, formatDateOfBirth } from '@vim-connect/runtime-types/date-of-birth';
import { cn } from './cn.js';
import { FemaleIcon } from './icons/FemaleIcon.js';
import { MaleIcon } from './icons/MaleIcon.js';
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
/** The avatar's figure: a woman, a man, or the plain person glyph when sex is missing or anything else. */
export function patientFigure(sex) {
    const v = text(sex).toLowerCase();
    if (v === 'f' || v === 'female' || v === 'woman')
        return 'female';
    if (v === 'm' || v === 'male' || v === 'man')
        return 'male';
    return 'unknown';
}
const sentenceCase = (value) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
/** Each known figure's word on the detail line and its glyph; unknown falls back to the source's word and the person glyph. */
const FIGURE = {
    female: { label: 'Female', Icon: FemaleIcon },
    male: { label: 'Male', Icon: MaleIcon },
};
/** The "DOB · age · sex · …" items. Exported for surfaces that show the same line elsewhere. */
export function patientDetails({ dateOfBirth, sex, details = [], today = new Date(), }) {
    const out = [];
    // Scraped values reach this through unchecked casts: a non-string is skipped, never thrown on.
    const dob = typeof dateOfBirth === 'string' ? dateOfBirth.trim() : '';
    const birth = dob ? calendarDateOfBirth(dob) : null;
    if (birth) {
        out.push(formatDateOfBirth(birth));
        const age = ageInYears(birth, today);
        if (age !== null)
            out.push(age === 1 ? '1 yr' : `${age} yrs`);
    }
    else if (dob && dob.length <= MAX_UNREAD_DOB_LENGTH) {
        out.push(dob);
    }
    if (typeof sex === 'string' && sex.trim()) {
        const figure = patientFigure(sex);
        out.push(figure === 'unknown' ? sentenceCase(sex.trim()) : FIGURE[figure].label);
    }
    for (const d of Array.isArray(details) ? details : [])
        if (typeof d === 'string' && d.trim())
            out.push(d.trim());
    return out;
}
const SIZE = {
    default: {
        root: 'gap-[var(--space-md)] px-[var(--space-lg)] py-[var(--space-md)] min-h-[64px]',
        tile: 'size-[40px] [&_svg]:size-[18px] [&_svg[data-figure]]:size-[24px]',
        name: 'text-[length:var(--text-lg)] [font-family:var(--font-title)]',
        meta: 'text-[length:var(--text-base)]',
        address: 'text-[length:var(--text-sm)]',
    },
    compact: {
        root: 'gap-[var(--space-sm)] px-[var(--space-md)] py-[var(--space-sm)] min-h-[44px]',
        tile: 'size-[28px] [&_svg]:size-[14px] [&_svg[data-figure]]:size-[18px]',
        name: 'text-[length:var(--text-sm)]',
        meta: 'text-[length:var(--text-xs)]',
        address: 'text-[length:var(--text-xs)]',
    },
};
/**
 * Patient Header (DS → Patient Header): who the screen is about — a woman, man or person
 * figure, the patient's name, "DOB · age · sex" and "City, ST zip" — above an app or a
 * patient page. Compact puts the address at the end of the detail line; default gives it a line.
 * The fields are PHI: nothing here logs, tracks or stores them.
 */
export function PatientHeader({ name, dateOfBirth, sex, address, details, aside, size = 'default', headingLevel, today, className, }) {
    const s = SIZE[size];
    const shownName = typeof name === 'string' && name.trim() ? name.trim() : 'Unknown patient';
    const place = formatPatientAddress(address);
    const items = patientDetails({ dateOfBirth, sex, details, today });
    if (size === 'compact' && place)
        items.push(place);
    const figure = patientFigure(sex);
    const FigureIcon = figure === 'unknown' ? null : FIGURE[figure].Icon;
    const Name = (headingLevel ? `h${headingLevel}` : 'div');
    return (_jsxs("div", { "data-ui": "patient-header", role: "group", "aria-label": "Patient", className: cn('flex shrink-0 items-center border-0 border-b border-solid [border-color:var(--color-border-light)] [background:var(--color-bg-card)]', '[font-family:var(--font-sans)] [color:var(--color-text-primary)]', s.root, className), children: [_jsx("span", { "aria-hidden": "true", className: cn('inline-flex shrink-0 items-center justify-center rounded-[var(--radius-full)] [background:var(--color-cyan-15)] [color:var(--color-text-secondary)]', s.tile), children: FigureIcon ? _jsx(FigureIcon, { "data-figure": figure }) : _jsx(User, {}) }), _jsxs("div", { className: "flex min-w-0 flex-1 flex-col gap-[2px]", children: [_jsx(Name, { className: cn('m-0 truncate leading-[1.2] [font-weight:var(--font-semibold)]', s.name), children: shownName }), items.length > 0 && (_jsx("div", { className: cn('truncate leading-[1.4] [color:var(--color-text-secondary)]', s.meta), children: items.join(' · ') })), size === 'default' && place && (_jsx("div", { "data-ui": "patient-address", className: cn('truncate leading-[1.4] [color:var(--color-text-muted)]', s.address), children: place }))] }), aside && _jsx("div", { className: "flex shrink-0 items-center gap-[var(--space-sm)]", children: aside })] }));
}
