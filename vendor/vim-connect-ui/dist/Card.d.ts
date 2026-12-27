import React from 'react';
import { type VariantProps } from 'class-variance-authority';
/**
 * Design-system card — vim-ai `Design System.html` → Cards.
 *
 * Every flavour rests on `--color-border-medium`, and all but `raised` on `--shadow-sm`. Four flavours: `default`
 * (solid card surface), `gradient` (highlights), `extractor` (cyan left rule, inline data callouts) and `raised`
 * (`--shadow-lg` on white in light mode and `--color-bg-elevated` in dark, for a toolbar that floats over a list
 * of cards, such as a sticky filter bar).
 * Hover: `lift` (DS default: cyan border, card glow, 2px lift) for a card that
 * is one clickable thing; `shadow` (glow only) for a static container the
 * pointer moves over; `none` for plain containers.
 *
 * `CardHeader` is the one header recipe (DS plugin 1.0.16 / 1.0.21): an
 * optional 28px icon badge + `h3` title 8px apart, an optional 11px uppercase
 * eyebrow above the title, an optional 11px muted hint, and actions on the
 * right — always inside the card, never floating above it. At the default
 * size, when the header is narrower than 480px the actions wrap below the
 * title if the two don't fit on one line; `compact` never wraps and ignores
 * `eyebrow`.
 *
 * Classes mean the same in Tailwind v3 and v4: arbitrary values on DS tokens
 * only and no `!` important marker.
 */
declare const cardVariants: (props?: ({
    variant?: "default" | "gradient" | "extractor" | "raised" | null | undefined;
    hover?: "none" | "lift" | "shadow" | null | undefined;
    size?: "default" | "compact" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
export type CardVariant = NonNullable<VariantProps<typeof cardVariants>['variant']>;
export type CardHover = NonNullable<VariantProps<typeof cardVariants>['hover']>;
export type CardSize = NonNullable<VariantProps<typeof cardVariants>['size']>;
export interface CardProps extends React.HTMLAttributes<HTMLElement> {
    variant?: CardVariant;
    /** Default `none`; use `lift` only when the whole card is one click target. */
    hover?: CardHover;
    /** `compact` (`--space-md` padding, `--radius-lg`) for small tiles; default is the full card. */
    size?: CardSize;
    /** Element to render. Default `div`. */
    as?: 'div' | 'section' | 'article' | 'li' | 'ul';
}
/**
 * The card's look and hooks for an element `Card` can't render (a link, a form, a `pre`, a
 * menu): spread it on that element. `data-card` is what tests and page CSS select a card by,
 * so never write the attribute or `cardVariants()` by hand.
 */
export declare function cardProps({ variant, hover, size, className, }?: {
    variant?: CardVariant;
    hover?: CardHover;
    size?: CardSize;
    className?: string;
}): {
    'data-variant': CardVariant;
    'data-size': CardSize;
    'data-card': string;
    className: string;
};
export declare const Card: React.ForwardRefExoticComponent<CardProps & React.RefAttributes<HTMLElement>>;
export interface CardHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
    title: React.ReactNode;
    /** Optional icon, passed bare: shown in the 28px cyan badge at 16px. */
    icon?: React.ReactNode;
    /** One 11px muted line under the title. */
    hint?: React.ReactNode;
    /** One 11px uppercase muted label above the title: what kind of thing the title names. Default size only; `compact` ignores it. */
    eyebrow?: React.ReactNode;
    /** Right side of the row: a count, a search, a "Show all" link, buttons. */
    actions?: React.ReactNode;
    /** `compact`: for cards in a narrow side panel: a 14px title (`--text-lg`, default 16px) and the
     *  hint running the full width under the title and the actions. */
    size?: 'default' | 'compact';
}
export declare const CARD_TITLE_CLASSES = "m-0 [font-family:var(--font-sans)] [font-weight:var(--font-semibold)] leading-[1.3] [color:var(--color-text-primary)] text-[length:var(--text-xl)]";
export declare function CardHeader({ title, icon, hint, eyebrow, actions, size, className, ...rest }: CardHeaderProps): React.JSX.Element;
export { cardVariants };
