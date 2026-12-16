import { cva } from 'class-variance-authority';
/**
 * The two halves of one id contract. Callers pass an `idPrefix` and never
 * spell the format out, so a tab and its panel cannot drift apart.
 */
export const tabButtonId = (idPrefix, tabId) => `${idPrefix}-tab-${tabId}`;
export const tabPanelId = (idPrefix, tabId) => `${idPrefix}-panel-${tabId}`;
/** The Tab Bar's strip classes; `tab-nav` and its modifiers stay as unstyled hooks for product CSS. */
const tabBarVariants = cva([
    'tab-nav group/tabbar flex',
    // overflow-x alone computes overflow-y to auto; the tab's 2px underline
    // plus mb-[-1px] then leaves a 1px vertical scroll gutter. pb-px keeps the
    // underline inside the clip box.
    'sticky top-0 z-[20] overflow-x-auto overflow-y-hidden pb-px',
    // border-0 first: without Tailwind's preflight (the extension side panel) the other sides default to a 3px currentColor border.
    'border-0 border-b border-solid [border-bottom-color:var(--color-border-light)]',
    'rounded-[var(--radius-md)_var(--radius-md)_0_0]',
    'mb-[24px] px-[var(--space-sm)]',
].join(' '), {
    variants: {
        // Fill lives on the flush arm so flush never carries an opaque bg class.
        flush: {
            false: 'bg-[var(--color-bg-primary)]',
            true: [
                'tab-nav--flush static mb-0 bg-transparent border-b-0 rounded-none px-0',
            ].join(' '),
        },
        noGap: {
            false: '',
            true: 'tab-nav--no-gap mb-0',
        },
        compact: {
            false: '',
            true: 'tab-nav--compact',
        },
    },
    defaultVariants: { flush: false, noGap: false, compact: false },
});
export { tabBarVariants };
