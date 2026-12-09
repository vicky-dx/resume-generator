import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
    defaultStyleConfig as uiDefaultStyle,
    normalizeStyleConfig,
    TEMPLATE_PRESETS,
} from "../src/constants/defaultStyle.js";
import {
    defaultStyleConfig as builderDefaultStyle,
    buildLatex,
} from "../src/lib/builder.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const templatesDir = path.resolve(__dirname, "../../templates");

test("UI and builder share the exact same defaultStyleConfig (Single Source of Truth)", () => {
    assert.deepEqual(uiDefaultStyle, builderDefaultStyle);
});

test("normalizeStyleConfig guards against NaN, invalid numbers, and mixed extra_protected_terms types", () => {
    const normalized = normalizeStyleConfig({
        font_size: Number.NaN,
        margin_tb: undefined,
        heading_content_gap: 0,
        extra_protected_terms: "React, AWS ,  ",
    });

    assert.equal(normalized.font_size, uiDefaultStyle.font_size);
    assert.equal(normalized.margin_tb, uiDefaultStyle.margin_tb);
    assert.equal(normalized.heading_content_gap, 1);
    assert.deepEqual(normalized.extra_protected_terms, ["React", "AWS"]);

    const fromArray = normalizeStyleConfig({
        extra_protected_terms: ["Kubernetes", " Docker ", ""],
    });
    assert.deepEqual(fromArray.extra_protected_terms, ["Kubernetes", "Docker"]);
});

test("classic.tex applies selected font to both main and sans (section headings) fonts", () => {
    const tex = buildLatex(
        {
            personal_info: { name: "Jane Doe", location: "SF", email: "jane@example.com" },
            summary: "Engineer",
        },
        templatesDir,
        "classic.tex",
        {
            ...uiDefaultStyle,
            font: "Georgia",
            font_size: 10.5,
        }
    );

    assert.match(tex, /\\setmainfont\{Georgia\}/);
    assert.match(tex, /\\setsansfont\{Georgia\}/);
    assert.match(tex, /fontsize=10\.5pt/);
});

test("normalizeStyleConfig guards typography scale sizes and templates render them", () => {
    const guarded = normalizeStyleConfig({
        name_size: Number.NaN,
        heading_size: 2,
        subheading_size: undefined,
    });
    assert.equal(guarded.name_size, uiDefaultStyle.name_size);
    assert.equal(guarded.heading_size, 6);
    assert.equal(guarded.subheading_size, uiDefaultStyle.subheading_size);

    for (const tpl of ["classic.tex", "pragmatic.tex"]) {
        const tex = buildLatex(
            {
                personal_info: { name: "Jane Doe", location: "SF", email: "jane@example.com" },
                experience: [
                    {
                        company: "Acme",
                        position: "Staff Engineer",
                        duration: "2024",
                        work_type: "Full-time",
                        achievements: ["Shipped v2"],
                    },
                ],
            },
            templatesDir,
            tpl,
            {
                ...uiDefaultStyle,
                name_size: 26,
                heading_size: 14,
                subheading_size: 12,
            }
        );
        assert.match(tex, /\\fontsize\{26pt\}\{29\.9pt\}\\selectfont\\textbf\{Jane Doe\}/);
        assert.match(tex, /\\setkomafont\{section\}\{\\fontsize\{14pt\}\{16\.8pt\}\\selectfont\\bfseries\\color\{sectionblue\}\}/);
        assert.match(tex, /\\newcommand\{\\entrytitle\}\[1\]\{\{\\fontsize\{12pt\}\{14\.4pt\}\\selectfont\\textbf\{#1\}\}\}/);
    }
});

test("TEMPLATE_PRESETS includes a valid pragmatic.tex preset matching the reference style", () => {
    const pragmatic = TEMPLATE_PRESETS["pragmatic.tex"];
    assert.ok(pragmatic);
    assert.equal(pragmatic.font, "Arial");
    assert.equal(pragmatic.font_size, 11);
    assert.equal(pragmatic.name_size, 24);
    assert.equal(pragmatic.heading_size, 13);
    assert.equal(pragmatic.subheading_size, 11.5);
    assert.deepEqual(pragmatic.section_color, [32, 68, 219]);
    assert.equal(pragmatic.use_icons, true);
});
