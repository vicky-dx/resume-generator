import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
    defaultStyleConfig as uiDefaultStyle,
    normalizeStyleConfig,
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
