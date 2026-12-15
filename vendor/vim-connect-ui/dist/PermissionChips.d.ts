import React from 'react';
export type PermissionArea = 'account' | 'users';
export type PermissionLevel = 'read' | 'write';
/** What one account may do in another, per area. An area that is absent or `null` holds nothing. */
export interface PermissionLevels {
    account?: PermissionLevel | null;
    users?: PermissionLevel | null;
}
export interface PermissionChipProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
    area: PermissionArea;
    level: PermissionLevel;
}
/** One area's level: its icon and name, an eye for Read, a pencil for Write (faded on Read, amber on Write). */
export declare const PermissionChip: React.ForwardRefExoticComponent<PermissionChipProps & React.RefAttributes<HTMLSpanElement>>;
export interface PermissionChipsProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
    levels: PermissionLevels;
}
/**
 * One chip per area that holds permissions, Account then Users, with the levels in words on hover;
 * "—" when nothing is held. A grant that holds some of an area's write actions but not all is `read`.
 */
export declare const PermissionChips: React.FC<PermissionChipsProps>;
