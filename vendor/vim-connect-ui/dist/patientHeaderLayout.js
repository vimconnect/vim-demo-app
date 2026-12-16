const ROUNDING = 1;
/** The truncating name text, in the inline row and in every other size. */
export const NAME_TEXT_CLASS = 'truncate rounded-[var(--radius-sm)] outline-none focus-visible:[box-shadow:var(--shadow-focus)]';
/** On the inline row while its address is dropped: the address's full width in px. */
export const DROPPED_ADDRESS_WIDTH_ATTRIBUTE = 'data-address-width';
/**
 * The full width in px of the address an inline Patient Header has dropped, or 0 while it shows
 * (or there is none). Pass any element inside the header, such as one in its `aside`.
 */
export function droppedAddressWidth(inside) {
    const row = inside.closest('[data-ui="patient-header"]')?.querySelector('[data-ui="patient-name"]')?.parentElement;
    return Number(row?.getAttribute(DROPPED_ADDRESS_WIDTH_ATTRIBUTE)) || 0;
}
/** Widths are read rounded to whole pixels, so one pixel more is asked for than they add up to. */
function rowFits(available, gap, widths) {
    if (available <= 0)
        return false;
    const used = widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
    return used + ROUNDING <= available;
}
/**
 * Whether the inline row has room for the date of birth after the age: the name at its full
 * width, every fixed fact, and the gap, dot and date. The address is not counted: it yields
 * before the date (it is dropped first, see `inlineAddressFits`).
 */
export function inlineDobFits({ available, gap, nameWidth, fixedWidths, dobWidth, }) {
    return rowFits(available, gap, [nameWidth, ...fixedWidths, dobWidth]);
}
/**
 * Whether the inline row has room for the address beside the full name, every fixed fact and
 * the date of birth when it shows (`dobWidth`, or null when it is behind the age's hover).
 * The address needs its own full width or its minimum, whichever is smaller; with less room it
 * is dropped rather than cut to a stub.
 */
export function inlineAddressFits({ available, gap, nameWidth, fixedWidths, dobWidth, addressWidth, addressMinWidth, }) {
    const dob = dobWidth === null ? [] : [dobWidth];
    return rowFits(available, gap, [nameWidth, ...fixedWidths, ...dob, Math.min(addressWidth, addressMinWidth)]);
}
