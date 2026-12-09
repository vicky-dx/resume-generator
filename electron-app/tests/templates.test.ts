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

test("pragmatic.tex renders inline rule section headings, left-aligned header, and respects custom titles", () => {
    const input = {
        personal_info: {
            name: "Gergely Orosz",
            location: "Amsterdam, NL",
            email: "gergely@example.com",
        },
        experience: [
            {
                company: "Uber",
                position: "Senior Software Engineer",
                location: "Amsterdam, NL",
                work_type: "Full-time",
                duration: "Sep, 2018 - Current",
                achievements: ["Results, impact and your contribution."],
            },
        ],
        education: [
            {
                degree: "M.Sc. Computer Science",
                institution: "University of Munich",
                location: "Germany",
                duration: "2013 - 2014",
            },
        ],
        skills: [
            { category: "Languages", items: ["Java", "Go", "Swift", "Kotlin"] },
        ],
        section_titles: {
            skills: "Technologies and Languages",
        },
    };

    const validated = ResumeDataSchema.parse(normalizeResume(input));
    const tex = buildLatex(validated, templatesDir, "pragmatic.tex", defaultStyleConfig);

    assert.match(tex, /\\leaders\\vrule/);
    assert.match(tex, /\\section\*\{Work Experience\}/);
    assert.match(tex, /\\section\*\{Education\}/);
    assert.match(tex, /\\section\*\{Technologies and Languages\}/);
    assert.equal(tex.includes("\\section*{Projects}"), false);
    assert.equal(tex.includes("\\section*{Awards \\& Certificates}"), false);
});
