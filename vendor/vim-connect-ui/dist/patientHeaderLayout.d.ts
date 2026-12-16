/** The truncating name text, in the inline row and in every other size. */
export declare const NAME_TEXT_CLASS = "truncate rounded-[var(--radius-sm)] outline-none focus-visible:[box-shadow:var(--shadow-focus)]";
/** On the inline row while its address is dropped: the address's full width in px. */
export declare const DROPPED_ADDRESS_WIDTH_ATTRIBUTE = "data-address-width";
/**
 * The full width in px of the address an inline Patient Header has dropped, or 0 while it shows
 * (or there is none). Pass any element inside the header, such as one in its `aside`.
 */
export declare function droppedAddressWidth(inside: Element): number;
/**
 * Whether the inline row has room for the date of birth after the age: the name at its full
 * width, every fixed fact, and the gap, dot and date. The address is not counted: it yields
 * before the date (it is dropped first, see `inlineAddressFits`).
 */
export declare function inlineDobFits({ available, gap, nameWidth, fixedWidths, dobWidth, }: {
    available: number;
    gap: number;
    nameWidth: number;
    fixedWidths: readonly number[];
    dobWidth: number;
}): boolean;
/**
 * Whether the inline row has room for the address beside the full name, every fixed fact and
 * the date of birth when it shows (`dobWidth`, or null when it is behind the age's hover).
 * The address needs its own full width or its minimum, whichever is smaller; with less room it
 * is dropped rather than cut to a stub.
 */
export declare function inlineAddressFits({ available, gap, nameWidth, fixedWidths, dobWidth, addressWidth, addressMinWidth, }: {
    available: number;
    gap: number;
    nameWidth: number;
    fixedWidths: readonly number[];
    dobWidth: number | null;
    addressWidth: number;
    addressMinWidth: number;
}): boolean;
