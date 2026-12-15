import React from 'react';
/** Which side started a connection between two accounts. */
export type Initiator = {
    kind: 'you';
} | {
    kind: 'them';
} | {
    kind: 'vim';
} | {
    kind: 'distributor';
    name: string;
};
export interface InitiatedByTagProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
    initiator: Initiator;
    /**
     * "Initiated by you" instead of "You", where no `INITIATED BY` column header says it:
     * an account page's header, an app card on a row connected both ways.
     */
    withPrefix?: boolean;
}
/** Grey You, blue Them or a distributor's name, purple Vim. */
export declare const InitiatedByTag: React.ForwardRefExoticComponent<InitiatedByTagProps & React.RefAttributes<HTMLSpanElement>>;
