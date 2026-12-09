import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ResumeDataSchema } from "../src/models/resume.js";
import { normalizeResume } from "../src/services/ResumeNormalizer.js";
import { buildLatex, defaultStyleConfig } from "../src/lib/builder.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const templatesDir = path.resolve(__dirname, "../../templates");

test("ResumeDataSchema preserves custom section_titles", () => {
    const input = {
        personal_info: { name: "Jane Doe", location: "Berlin", email: "jane@example.com" },
        summary: "Engineer",
        section_titles: {
            summary: "BERUFLICHES PROFIL",
            projects: "PROJEKTE & AWARDS",
        },
    };

    const parsed = ResumeDataSchema.safeParse(normalizeResume(input));
    assert.equal(parsed.success, true);
    assert.deepEqual(parsed.data?.section_titles, {
        summary: "BERUFLICHES PROFIL",
        projects: "PROJEKTE & AWARDS",
    });
});

test("classic.tex renders custom section_titles with LaTeX escaping and falls back to defaults", () => {
    const input = {
        personal_info: { name: "Jane Doe", location: "Berlin", email: "jane@example.com" },
        summary: "Engineer",
        projects: [
            {
                name: "Resume App",
                technologies: "TypeScript",
                year: "2026",
                description: ["Built a desktop PDF compiler"],
            },
        ],
        languages: [{ name: "German", level: "Fluent" }],
        section_titles: {
            summary: "PROFILE & GOALS",
            projects: "",
        },
    };

    const validated = ResumeDataSchema.parse(normalizeResume(input));
    const tex = buildLatex(validated, templatesDir, "classic.tex", defaultStyleConfig);

    assert.match(tex, /\\section\*\{PROFILE \\& GOALS\}/);
    // Empty string falls back to default heading
    assert.match(tex, /\\section\*\{Projects\}/);
    // Unspecified key falls back to default heading
    assert.match(tex, /\\section\*\{Languages \\& Proficiency\}/);
});
