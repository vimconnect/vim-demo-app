import React from 'react';
/** Checkbox — pass `children` for a label beside the control; omit for a bare input. */
export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
    /** Partly checked: the box stands for a group with some of it checked. Drawn as a dash. */
    indeterminate?: boolean;
}
export declare const Checkbox: React.ForwardRefExoticComponent<CheckboxProps & React.RefAttributes<HTMLInputElement>>;
