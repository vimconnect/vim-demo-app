import React from 'react';
import { type VariantProps } from 'class-variance-authority';
/** Dismissible label pill for a selected value the parent owns. */
declare const removableChipVariants: (props?: ({
    variant?: "default" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare const removableChipRemoveClasses: string;
export type RemovableChipVariant = NonNullable<VariantProps<typeof removableChipVariants>['variant']>;
export interface RemovableChipProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'color' | 'children'> {
    /** The chip label (an email, a name, a selected value). */
    label: string;
    /** Called when the dismiss control is activated. */
    onRemove: () => void;
    /** Accessible name for the dismiss control. Default `Remove {label}`. */
    removeLabel?: string;
    disabled?: boolean;
    variant?: RemovableChipVariant;
}
export declare const RemovableChip: React.ForwardRefExoticComponent<RemovableChipProps & React.RefAttributes<HTMLSpanElement>>;
export { removableChipVariants, removableChipRemoveClasses };
