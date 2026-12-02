import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { Card } from './Card.js';
import { IconTile } from './IconTile.js';
import { cn } from './cn.js';
const TITLE_BASE = 'm-0 mb-[var(--space-xs)] [font-family:var(--font-sans)] [font-weight:var(--font-semibold)] leading-[1.4] [color:var(--color-text-primary)]';
const BODY_BASE = 'mx-auto my-0 max-w-[28rem] [font-family:var(--font-sans)] leading-[1.5] [color:var(--color-text-muted)]';
const SIZES = {
    default: { title: 'text-[length:var(--text-2xl)]', body: 'text-[length:var(--text-lg)]' },
    compact: { title: 'text-[length:var(--text-lg)]', body: 'text-[length:var(--text-sm)]' },
};
export function EmptyTab({ icon: Icon, illustration, title, body, bare, size = 'default', className, 'data-testid': testId }) {
    const sizes = SIZES[size];
    const content = (_jsxs(_Fragment, { children: [illustration ? (_jsx("div", { className: "mx-auto mb-[var(--space-lg)] inline-block", children: illustration })) : Icon ? (_jsx(IconTile, { size: "md", className: "mx-auto mb-[var(--space-lg)]", "aria-hidden": "true", children: _jsx(Icon, { style: { width: 24, height: 24 } }) })) : null, _jsx("h3", { className: cn(TITLE_BASE, sizes.title), children: title }), body != null && body !== '' && _jsx("p", { className: cn(BODY_BASE, sizes.body), children: body })] }));
    if (bare) {
        return (_jsx("div", { "data-ui": "empty-tab", "data-testid": testId, className: cn('px-[var(--space-lg)] py-[var(--space-2xl)] text-center', className), children: content }));
    }
    return (_jsx(Card, { "data-ui": "empty-tab", "data-testid": testId, className: cn('py-[calc(var(--space-2xl)*2)] text-center', className), children: content }));
}
