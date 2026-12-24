interface MarkdownNode {
    type: string;
    value?: string;
    children?: MarkdownNode[];
}
/** A link target agent-written markdown may open, or null to render the link as plain text. */
export declare function safeLinkUrl(url: string): string | null;
declare function escapeHtmlNodes(parent: MarkdownNode): void;
/** remark plugin: raw HTML in agent-written markdown shows as the text it wrote, never as markup. */
export declare function remarkHtmlAsText(): typeof escapeHtmlNodes;
export {};
