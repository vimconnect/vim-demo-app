/**
 * Whether the inline row has room for the date of birth after the age: the name at its full
 * width, every fixed fact, the address at its minimum width, and the gap, dot and date.
 * The address yields first (it shrinks to its minimum), so it counts at that minimum here.
 * Widths are read rounded to whole pixels, so one pixel more is asked for than they add up to.
 */
export declare function inlineDobFits({ available, gap, nameWidth, fixedWidths, addressMinWidth, dobWidth, }: {
    available: number;
    gap: number;
    nameWidth: number;
    fixedWidths: readonly number[];
    addressMinWidth: number | null;
    dobWidth: number;
}): boolean;
