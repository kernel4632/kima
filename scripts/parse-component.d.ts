export interface ComponentEntry {
    name: string;
    filename: string;
    relative: string;
    path: URL;
    group: string;
}
export interface Attribute {
    name: string;
    type: string;
    default: string;
}
export interface Variant {
    name: string;
    props: Record<string, unknown>;
    slots: Record<string, string>;
}
export interface ParsedComponent {
    attributes: Attribute[];
    events: string[];
    slots: string[];
    description: string;
    examples: string;
    variants: Variant[];
}
/** 递归收集 .ce.vue。 */
export declare function collectComponents(folder: URL, prefix?: string): Promise<ComponentEntry[]>;
export declare function parseComponentSource(source: string, filename: string): ParsedComponent;
