import React from 'react';
/** Every mark: `tip` is the slab stack (the default); the others are the dashboard tour's steps. */
export declare const TIP_MARK_KINDS: readonly ["tip", "extension", "link-ehr", "sandbox-ehr", "first-app", "team", "request", "build", "users", "apps", "tasks"];
export type TipMarkKind = (typeof TIP_MARK_KINDS)[number];
export interface TipMarkProps {
    className?: string;
    /** Which mark. Default `tip`, the slab stack; a dashboard tour step passes its own. */
    kind?: TipMarkKind;
}
/**
 * Tip Mark (DS → Tip): an 80px CSS 3D mark on one tilted stage. The default `tip` is a stack of nine thin
 * square slabs that cycles grey → swings one way then the other while turning cyan / blue / purple (front slab
 * cyan, back slab purple) → holds → runs back to grey with the opposite swing, forever. The other kinds are the
 * dashboard tour's steps (install the extension, link the EHR, invite the team, the tabs…): flat plates on
 * the same stage and the same 10s grey → colour → grey loop, each with one gesture. Under
 * `prefers-reduced-motion` a mark shows its settled colours and never moves. Decorative, so `aria-hidden`.
 */
export declare function TipMark({ className, kind }: TipMarkProps): React.JSX.Element;
