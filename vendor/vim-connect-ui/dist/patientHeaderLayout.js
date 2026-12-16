const ROUNDING = 1;
/**
 * Whether the inline row has room for the date of birth after the age: the name at its full
 * width, every fixed fact, the address at its minimum width, and the gap, dot and date.
 * The address yields first (it shrinks to its minimum), so it counts at that minimum here.
 * Widths are read rounded to whole pixels, so one pixel more is asked for than they add up to.
 */
export function inlineDobFits({ available, gap, nameWidth, fixedWidths, addressMinWidth, dobWidth, }) {
    if (available <= 0)
        return false;
    const widths = [nameWidth, ...fixedWidths, ...(addressMinWidth === null ? [] : [addressMinWidth])];
    const used = widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
    return used + gap + dobWidth + ROUNDING <= available;
}
