import { type VariantProps } from 'class-variance-authority';
/**
 * The two halves of one id contract. Callers pass an `idPrefix` and never
 * spell the format out, so a tab and its panel cannot drift apart.
 */
export declare const tabButtonId: (idPrefix: string, tabId: string) => string;
export declare const tabPanelId: (idPrefix: string, tabId: string) => string;
/** The Tab Bar's strip classes; `tab-nav` and its modifiers stay as unstyled hooks for product CSS. */
declare const tabBarVariants: (props?: ({
    flush?: boolean | null | undefined;
    noGap?: boolean | null | undefined;
    compact?: boolean | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
export type TabBarFlush = NonNullable<VariantProps<typeof tabBarVariants>['flush']>;
export type TabBarNoGap = NonNullable<VariantProps<typeof tabBarVariants>['noGap']>;
export type TabBarCompact = NonNullable<VariantProps<typeof tabBarVariants>['compact']>;
export { tabBarVariants };
