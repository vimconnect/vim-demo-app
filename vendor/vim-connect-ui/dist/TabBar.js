'use client';
import { jsx as _jsx } from "react/jsx-runtime";
import React, { useEffect, useRef } from 'react';
import { ExpandingIconButton } from './ExpandingIconButton.js';
import { TabButton } from './TabButton.js';
import { cn } from './cn.js';
import { tabBarVariants, tabButtonId, tabPanelId } from './tabBarShared.js';
/**
 * Sticky underline-tab strip — vim-ai `Design System.html` → Tab Bar.
 * Renders a `role="tablist"` of `TabButton`s (or expanding tab buttons when
 * `expanding`) from a declarative `tabs` array and wires matching `id` /
 * `aria-controls` pairs via `tabButtonId` / `tabPanelId`. `tab-nav` and its
 * modifiers stay as unstyled hooks for product CSS; the look is Tailwind on
 * DS tokens. When the tabs overflow, the strip scrolls sideways and keeps the
 * selected tab in view.
 *
 * Classes mean the same in Tailwind v3 and v4: arbitrary values on DS tokens
 * only and no `!` important marker.
 */
export function TabBar({ tabs, activeTab, onSelect, ariaLabel, idPrefix, id, compact = false, flush = false, noGap = false, expanding = false, expanded = false, className, }) {
    const stripRef = useRef(null);
    // Scrolls the strip alone, never the page, to bring the selected tab into view.
    useEffect(() => {
        const strip = stripRef.current;
        const tab = strip?.querySelector('[role="tab"][aria-selected="true"]');
        if (!strip || !tab || strip.scrollWidth <= strip.clientWidth)
            return;
        const left = tab.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft;
        const right = left + tab.offsetWidth;
        if (left < strip.scrollLeft)
            strip.scrollLeft = left;
        else if (right > strip.scrollLeft + strip.clientWidth)
            strip.scrollLeft = right - strip.clientWidth;
    }, [activeTab]);
    return (_jsx("div", { ref: stripRef, id: id, role: "tablist", "aria-label": ariaLabel, "data-ui": "tab-bar", "data-compact": compact ? '' : undefined, "data-flush": flush ? '' : undefined, "data-no-gap": noGap ? '' : undefined, "data-expanding": expanding ? '' : undefined, className: cn(tabBarVariants({ compact, flush, noGap }), 'space-x-2', className), children: tabs.map(({ id: tabId, label, count, showZero, icon: Icon, adornment, wrap, testId, buttonProps }) => {
            const selected = activeTab === tabId;
            const shared = {
                id: tabButtonId(idPrefix, tabId),
                // Active tab only: aria-controls must reference an element that
                // exists, and a page rendering one panel at a time would otherwise
                // leave every inactive tab dangling.
                'aria-controls': selected ? tabPanelId(idPrefix, tabId) : undefined,
                'data-testid': testId ?? tabButtonId(idPrefix, tabId),
            };
            const button = expanding ? (_jsx(ExpandingIconButton, { ...buttonProps, label: label, icon: Icon ? _jsx(Icon, { "aria-hidden": "true" }) : null, variant: "tab", role: "tab", selected: selected, expanded: expanded, onClick: () => onSelect(tabId), ...shared })) : (_jsx(TabButton, { ...buttonProps, label: label, icon: Icon, count: count ?? 0, showZero: showZero ?? count !== undefined, active: selected, onClick: () => onSelect(tabId), adornment: adornment, ...shared }));
            return (_jsx(React.Fragment, { children: wrap ? wrap(button) : button }, tabId));
        }) }));
}
/** TabBar's companion: a `role="tabpanel"` wired to its tab both ways. */
export const TabPanel = ({ idPrefix, tabId, hidden, children, className, }) => (_jsx("div", { role: "tabpanel", id: tabPanelId(idPrefix, tabId), "aria-labelledby": tabButtonId(idPrefix, tabId), hidden: hidden, "data-ui": "tab-panel", className: className, children: children }));
