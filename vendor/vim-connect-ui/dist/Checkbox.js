'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { cn } from './cn.js';
import { assignRef } from './assignRef.js';
import { choiceControlLabelClasses, choiceControlVariants } from './choiceControlVariants.js';
export const Checkbox = React.forwardRef(({ className, children, indeterminate = false, ...props }, ref) => {
    const inner = React.useRef(null);
    React.useLayoutEffect(() => {
        if (inner.current)
            inner.current.indeterminate = indeterminate;
    }, [indeterminate]);
    const setRef = React.useCallback((el) => {
        inner.current = el;
        assignRef(ref, el);
    }, [ref]);
    const input = (_jsx("input", { ref: setRef, type: "checkbox", "data-ui": "checkbox", className: cn(choiceControlVariants({ kind: 'checkbox' }), className), ...props }));
    if (children == null || children === false)
        return input;
    return (_jsxs("label", { className: choiceControlLabelClasses, children: [input, children] }));
});
Checkbox.displayName = 'Checkbox';
