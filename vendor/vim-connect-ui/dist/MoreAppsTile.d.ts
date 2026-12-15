import React from 'react';
import type { AppIconSize } from './AppIcon.js';
export interface MoreAppsTileProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
    /** How many apps the cell holds beyond the icons it shows. */
    count: number;
    /** The size of the App Icons beside it. Default `md`. */
    size?: AppIconSize;
}
/** "+N" after the first two app or bundle icons in a cell, in the bundle tile's cyan. Nothing at 0. */
export declare const MoreAppsTile: React.ForwardRefExoticComponent<MoreAppsTileProps & React.RefAttributes<HTMLSpanElement>>;
