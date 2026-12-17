import React from 'react';
export interface PatientHeaderProps {
    /** The patient's display name. Empty or missing shows "Unknown patient". */
    name?: string | null;
    /** `YYYY-MM-DD` or `M/D/YYYY`: shown as `MM/DD/YYYY` with the age. Any other short value is shown as written, with no age. */
    dateOfBirth?: string | null;
    /** Sex or gender as the source gives it; shown in sentence case. */
    sex?: string | null;
    /** Where the patient lives, shown compactly as "City, ST zip". A string is shown as written. */
    address?: PatientAddress | string | null;
    /** More items for the detail line, after sex (e.g. "MRN 004512"). `inline` has no detail line and ignores them. */
    details?: string[];
    /** Right side: badges, source icons, an `ActionMenu`. */
    aside?: React.ReactNode;
    /**
     * `inline` above or inside an app (the side panel, an app's own header, a chart modal): one row —
     * initials, name, "N yrs · MM/DD/YYYY", the sex letter (the word on hover), then the address.
     * The name's hover and focus show the whole patient, one fact per line.
     * As the row narrows the address truncates first, then the date of birth moves behind the age's
     * hover, and only then does the name ellipsize.
     * `compact` where the full detail line must stay on screen; `default` for a page.
     */
    size?: 'default' | 'compact' | 'inline';
    /** Render the name as a heading at this level (a page's patient header); otherwise plain text. */
    headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
    /** The date `age` is counted to. Default today. */
    today?: Date;
    className?: string;
}
export interface PatientAddress {
    city?: string | null;
    state?: string | null;
    zip?: string | null;
}
/** "City, ST zip" from whichever parts are known; a string is shown as written. Empty when nothing is. */
export declare function formatPatientAddress(address: PatientAddress | string | null | undefined): string;
/** How sex reads: female, male, or unknown (shown as the source wrote it). */
export declare function patientSex(sex: unknown): 'female' | 'male' | 'unknown';
/** The patient's initials: first and last name's first letters ("Alice Marie Johnson" → "AJ"). */
export declare function patientInitials(name: string): string;
/** The "DOB · age · sex · …" items. Exported for surfaces that show the same line elsewhere. */
export declare function patientDetails({ dateOfBirth, sex, details, today, }: Pick<PatientHeaderProps, 'dateOfBirth' | 'sex' | 'details' | 'today'>): string[];
/**
 * Patient Header (DS → Patient Header): who the screen is about — the person glyph (initials
 * in `inline`), the patient's name, "DOB · age · sex" and "City, ST zip" — above an app or a
 * patient page. Compact puts the address at the end of the detail line; default gives it a line.
 * The fields are PHI: nothing here logs, tracks or stores them.
 */
export declare function PatientHeader({ name, dateOfBirth, sex, address, details, aside, size, headingLevel, today, className, }: PatientHeaderProps): React.JSX.Element;
