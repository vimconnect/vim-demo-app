import React from 'react';
export interface WaitingItem {
    key: string;
    /** The item's icon: an app's `AppIcon` at `xs`, a bundle tile, an area icon. */
    icon?: React.ReactNode;
    name: string;
    /** Its status line, e.g. "Pending their approval". */
    status: string;
}
export interface WaitingMarkProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
    count: number;
    /** What it counts, e.g. "2 waiting for their approval": the button's name and the hover's head line. */
    label: string;
    /** One row per waiting item in the hover. Without items there is no hover. */
    items?: readonly WaitingItem[];
    /** The hover's last line, naming where a click goes. */
    footer?: string;
}
/** An amber clock and a count after a record's name: how many things about it wait for an answer. Nothing at 0. */
export declare const WaitingMark: React.ForwardRefExoticComponent<WaitingMarkProps & React.RefAttributes<HTMLButtonElement>>;
