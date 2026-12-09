export interface StyleConfig {
    font: string;
    font_size: number;
    name_size: number;
    heading_size: number;
    subheading_size: number;
    margin_tb: number;
    margin_lr: number;
    item_spacing: number;
    section_spacing: number;
    heading_content_gap: number;
    entry_spacing: number;
    bullet_indent: number;
    bullet: string;
    section_color: [number, number, number];
    extra_protected_terms: string[];
    use_icons: boolean;
}

export const defaultStyleConfig: StyleConfig = {
    font: "Calibri",
    font_size: 11,
    name_size: 24,
    heading_size: 13,
    subheading_size: 11.5,
    margin_tb: 0.5,
    margin_lr: 0.5,
    item_spacing: 0.5,
    section_spacing: 6,
    heading_content_gap: 4,
    entry_spacing: 3,
    bullet_indent: 1.2,
    bullet: "$\\bullet$",
    section_color: [96, 36, 191],
    extra_protected_terms: [],
    use_icons: true,
};

export const TEMPLATE_PRESETS: Record<string, StyleConfig> = {
    "classic.tex": { ...defaultStyleConfig },
    "pragmatic.tex": {
        font: "Arial",
        font_size: 11,
        name_size: 24,
        heading_size: 13,
        subheading_size: 11.5,
        margin_tb: 0.3,
        margin_lr: 0.3,
        item_spacing: 1.5,
        section_spacing: 1,
        heading_content_gap: 6,
        entry_spacing: 6,
        bullet_indent: 0.8,
        bullet: "$\\bullet$",
        section_color: [32, 68, 219],
        extra_protected_terms: [],
        use_icons: true,
    },
};

function finiteOr(val: unknown, fallback: number, min?: number): number {
    const num = typeof val === "number" ? val : Number(val);
    if (!Number.isFinite(num)) return fallback;
    return min !== undefined ? Math.max(min, num) : num;
}

export function normalizeProtectedTerms(terms: unknown): string[] {
    if (Array.isArray(terms)) {
        return terms.map((t) => String(t).trim()).filter(Boolean);
    }
    if (typeof terms === "string") {
        return terms.split(",").map((t) => t.trim()).filter(Boolean);
    }
    return [];
}

export function normalizeStyleConfig(input?: Partial<Record<keyof StyleConfig, unknown>> | null): StyleConfig {
    const raw = input || {};
    const color = Array.isArray(raw.section_color) && raw.section_color.length === 3
        ? [
            finiteOr(raw.section_color[0], defaultStyleConfig.section_color[0], 0),
            finiteOr(raw.section_color[1], defaultStyleConfig.section_color[1], 0),
            finiteOr(raw.section_color[2], defaultStyleConfig.section_color[2], 0),
        ] as [number, number, number]
        : defaultStyleConfig.section_color;

    return {
        font: typeof raw.font === "string" && raw.font.trim() ? raw.font.trim() : defaultStyleConfig.font,
        font_size: finiteOr(raw.font_size, defaultStyleConfig.font_size, 1),
        name_size: finiteOr(raw.name_size, defaultStyleConfig.name_size, 6),
        heading_size: finiteOr(raw.heading_size, defaultStyleConfig.heading_size, 6),
        subheading_size: finiteOr(raw.subheading_size, defaultStyleConfig.subheading_size, 6),
        margin_tb: finiteOr(raw.margin_tb, defaultStyleConfig.margin_tb, 0),
        margin_lr: finiteOr(raw.margin_lr, defaultStyleConfig.margin_lr, 0),
        item_spacing: finiteOr(raw.item_spacing, defaultStyleConfig.item_spacing, 0),
        section_spacing: finiteOr(raw.section_spacing, defaultStyleConfig.section_spacing, 0),
        heading_content_gap: finiteOr(raw.heading_content_gap, defaultStyleConfig.heading_content_gap, 1),
        entry_spacing: finiteOr(raw.entry_spacing, defaultStyleConfig.entry_spacing, 0),
        bullet_indent: finiteOr(raw.bullet_indent, defaultStyleConfig.bullet_indent, 0),
        bullet: typeof raw.bullet === "string" && raw.bullet.length > 0 ? raw.bullet : defaultStyleConfig.bullet,
        section_color: color,
        extra_protected_terms: normalizeProtectedTerms(raw.extra_protected_terms),
        use_icons: typeof raw.use_icons === "boolean" ? raw.use_icons : defaultStyleConfig.use_icons,
    };
}
