const SAFE_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);
/** A link target agent-written markdown may open, or null to render the link as plain text. */
export function safeLinkUrl(url) {
    try {
        return SAFE_LINK_PROTOCOLS.has(new URL(url).protocol) ? url : null;
    }
    catch {
        return null;
    }
}
const BLOCK_CONTAINERS = new Set(['root', 'blockquote', 'listItem', 'footnoteDefinition']);
function escapeHtmlNodes(parent) {
    parent.children = parent.children?.map((child) => {
        if (child.type !== 'html') {
            escapeHtmlNodes(child);
            return child;
        }
        const text = { type: 'text', value: child.value ?? '' };
        return BLOCK_CONTAINERS.has(parent.type) ? { type: 'paragraph', children: [text] } : text;
    });
}
/** remark plugin: raw HTML in agent-written markdown shows as the text it wrote, never as markup. */
export function remarkHtmlAsText() {
    return escapeHtmlNodes;
}
