import { jsx as _jsx } from "react/jsx-runtime";
import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from './cn.js';
const tagVariants = cva('inline-flex items-center whitespace-nowrap px-[8px] py-[2px] rounded-[var(--radius-full)] text-[length:var(--text-xs)] [font-weight:var(--font-medium)]', {
    variants: {
        tone: {
            grey: '[background:color-mix(in_srgb,var(--color-text-secondary)_12%,transparent)] [color:var(--color-text-secondary)]',
            blue: '[background:color-mix(in_srgb,var(--color-blue)_12%,transparent)] [color:var(--color-cyan-text)]',
            purple: '[background:color-mix(in_srgb,var(--color-purple)_18%,transparent)] [color:var(--color-purple-text)]',
        },
    },
});
const TONE = { you: 'grey', them: 'blue', distributor: 'blue', vim: 'purple' };
const SHORT = { you: 'You', them: 'Them', vim: 'Vim' };
const LONG = { you: 'Initiated by you', them: 'Initiated by them', vim: 'Initiated by Vim' };
/** Grey You, blue Them or a distributor's name, purple Vim. */
export const InitiatedByTag = React.forwardRef(function InitiatedByTag({ initiator, withPrefix = false, className, ...rest }, ref) {
    const text = initiator.kind === 'distributor'
        ? withPrefix ? `Initiated by ${initiator.name}` : initiator.name
        : withPrefix ? LONG[initiator.kind] : SHORT[initiator.kind];
    return (_jsx("span", { ref: ref, "data-ui": "initiated-by-tag", "data-initiator": initiator.kind, className: cn(tagVariants({ tone: TONE[initiator.kind] }), className), ...rest, children: text }));
});
