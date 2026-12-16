import React from 'react';
/** The inline row's facts: "N yrs" and the date of birth, and the sex letter with its word. */
export interface InlineFacts {
    age: string | null;
    born: string;
    sexShort: string;
    sexWord: string;
}
/**
 * The inline row. The date of birth shows after the age when `inlineDobFits`, otherwise it is
 * behind the age's hover. Before the first measurement (and in an environment with no layout)
 * it is behind the hover, so the row never overflows on first paint. The address shows when
 * `inlineAddressFits`; otherwise it is dropped, the name names it on hover and focus, and the row
 * carries its full width (`droppedAddressWidth`). A new address is shown once so its width can be
 * measured.
 */
export declare function InlineRow({ Name, nameClassName, nameEl, shownName, facts: f, place, metaClassName: meta, addressClassName, }: {
    Name: React.ElementType;
    nameClassName: string;
    nameEl: React.ReactNode;
    shownName: string;
    facts: InlineFacts;
    place: string;
    metaClassName: string;
    addressClassName: string;
}): React.JSX.Element;
