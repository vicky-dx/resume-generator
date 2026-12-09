import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

import { ResumeDataSchema } from "../src/models/resume.js";
import { normalizeResume } from "../src/services/ResumeNormalizer.js";
import { LatexEscaper } from "../src/lib/escaper.js";
import { buildLatex, defaultStyleConfig } from "../src/lib/builder.js";
import { parseLatexError } from "../src/lib/latexErrorParser.js";
import { runLatexmk } from "../src/lib/latexRunner.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const templatesDir = path.resolve(__dirname, "../../templates");
const electronAppDir = path.resolve(__dirname, "..");

test("Bug 1: ResumeDataSchema should preserve 'languages' and 'section_order'", () => {
    const input = {
        personal_info: { name: "Jane Doe", location: "Berlin", email: "jane@example.com" },
        summary: "Engineer",
        languages: [{ name: "German", level: "Fluent" }],
        section_order: ["languages", "summary"],
    };

    const normalized = normalizeResume(input);
    const parsed = ResumeDataSchema.safeParse(normalized);
    assert.equal(parsed.success, true);

    // Expected: languages and section_order are retained for classic.tex
    assert.deepEqual((parsed.data as Record<string, unknown>).languages, [
        { name: "German", level: "Fluent" },
    ]);
    assert.deepEqual((parsed.data as Record<string, unknown>).section_order, [
        "languages",
        "summary",
    ]);
});

test("Bug 2: LatexEscaper should escape backslashes so raw LaTeX commands are not injected", () => {
    const escaper = new LatexEscaper();
    const escaped = escaper.escape("Path: C:\\Users\\jane");

    // Expected: literal backslash is escaped (e.g. \textbackslash{}), not left as \Users
    assert.equal(
        escaped.includes("\\Users"),
        false,
        `Backslash was not escaped: "${escaped}"`
    );
});

test("Bug 3: buildLatex should not corrupt personal_info.github / linkedin URLs inside \\href", () => {
    const data = {
        personal_info: {
            name: "Jane Doe",
            location: "SF",
            email: "jane@example.com",
            phone: "+1 555 123 4567",
            github: "https://github.com/jane_doe",
            linkedin: "https://linkedin.com/in/jane_doe",
        },
        summary: "Test",
    };

    const tex = buildLatex(data, templatesDir, "classic.tex", defaultStyleConfig);

    // Expected: URL in \href{...} must remain a valid URL without \mbox{...} or \_ escaping breaking the link
    assert.match(tex, /\\href\{https:\/\/github\.com\/jane_doe\}/);
    assert.match(tex, /\\href\{https:\/\/linkedin\.com\/in\/jane_doe\}/);
});

test("Bug 4: classic.tex should not emit an empty itemize environment when experience.achievements is empty", () => {
    const data = {
        personal_info: { name: "Jane Doe", location: "SF", email: "jane@example.com" },
        experience: [
            {
                company: "Acme Corp",
                position: "Developer",
                work_type: "Full-time",
                location: "Remote",
                duration: "2022 - Present",
                achievements: [],
            },
        ],
    };

    const tex = buildLatex(data, templatesDir, "classic.tex", defaultStyleConfig);

    // An empty \begin{itemize}...\end{itemize} with no \item causes LaTeX error:
    // "! LaTeX Error: Something's wrong--perhaps a missing \item."
    const hasEmptyItemize = /\\begin\{itemize\}[\s\S]*?\\raggedright\s*\\end\{itemize\}/.test(tex);
    assert.equal(hasEmptyItemize, false, "Generated LaTeX contains an empty itemize block");
});

test("Bug 5: classic.tex should render award.issuer and personal_info.tagline", () => {
    const data = {
        personal_info: {
            name: "Jane Doe",
            location: "SF",
            email: "jane@example.com",
            tagline: "Distributed Systems Engineer",
        },
        awards: [
            {
                title: "Best Paper Award",
                issuer: "IEEE",
                description: "2024",
            },
        ],
    };

    const tex = buildLatex(data, templatesDir, "classic.tex", defaultStyleConfig);
    assert.match(tex, /Distributed Systems Engineer/);
    assert.match(tex, /IEEE/);
});

test("Bug 6: parseLatexError should not discard Zod validation or missing-binary errors", () => {
    const validationErr = 'Validation failed:\n- Path: "personal_info.email" -> Invalid email format';
    const parsed = parseLatexError(validationErr);

    // useCompiler.ts passes result.error directly into parseLatexError(error)
    assert.equal(
        parsed.includes("Invalid email format"),
        true,
        `Expected validation details to be preserved, got: "${parsed}"`
    );
});

test("Bug 7: MCP server validate_resume should return validation details instead of crashing on Zod v4 error.errors", async () => {
    const mcpProc = spawn("npx", ["tsx", "src/mcp-server.ts"], {
        cwd: electronAppDir,
        shell: true,
        stdio: ["pipe", "pipe", "pipe"],
    });

    const responses: string[] = [];
    mcpProc.stdout.on("data", (chunk) => responses.push(chunk.toString()));

    const send = (msg: object) => {
        mcpProc.stdin.write(JSON.stringify(msg) + "\n");
    };

    send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
            protocolVersion: "2024-11-05",
            capabilities: {},
            clientInfo: { name: "test", version: "1.0.0" },
        },
    });

    send({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
            name: "validate_resume",
            arguments: {
                resumeData: {
                    personal_info: {
                        name: "",
                        location: "SF",
                        email: "not-an-email",
                    },
                },
            },
        },
    });

    // Wait briefly for JSON-RPC response id:2
    const raw = await new Promise<string>((resolve) => {
        const timer = setTimeout(() => resolve(responses.join("")), 4000);
        const check = setInterval(() => {
            const joined = responses.join("");
            if (joined.includes('"id":2')) {
                clearTimeout(timer);
                clearInterval(check);
                resolve(joined);
            }
        }, 50);
    });

    mcpProc.kill();

    const line = raw.split("\n").find((l) => l.includes('"id":2'));
    assert.ok(line, `Did not receive MCP response for id:2. Output: ${raw}`);
    const parsed = JSON.parse(line);
    const text: string = parsed?.result?.content?.[0]?.text || "";

    assert.equal(
        text.includes("Validation failed with the following errors"),
        true,
        `Expected formatted Zod validation errors, got: "${text}"`
    );
});

test("Bug 8: runLatexmk should immediately reject if AbortSignal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    await assert.rejects(
        () => runLatexmk(electronAppDir, "nonexistent.tex", controller.signal),
        (err: Error) => err.name === "AbortError"
    );
});

test("Bug 9: classic.tex should not emit empty sections when ResumeDataSchema defaults arrays to []", () => {
    const input = {
        personal_info: { name: "Jane Doe", location: "San Francisco, CA", email: "jane@example.com" },
        summary: "Passionate Software Engineer.",
        experience: [
            {
                company: "Tech Corp",
                position: "Senior Developer",
                duration: "2021 - Present",
                work_type: "Full-time",
                achievements: ["Led a team of 5"],
            },
        ],
        languages: [{ name: "English", level: "Fluent" }],
    };

    const validated = ResumeDataSchema.parse(normalizeResume(input));
    const tex = buildLatex(validated, templatesDir, "classic.tex", defaultStyleConfig);

    assert.equal(tex.includes("\\section*{Skills}"), false);
    assert.equal(tex.includes("\\section*{Projects}"), false);
    assert.equal(tex.includes("\\section*{Education}"), false);
    assert.equal(tex.includes("\\section*{Awards \\& Certificates}"), false);
});

test("Bug 10: classic.tex should not render orphan phone/email icons when phone/email are empty", () => {
    const data = {
        personal_info: {
            name: "Jane Doe",
            location: "San Francisco, CA",
            email: "",
            phone: "",
        },
    };

    const tex = buildLatex(data, templatesDir, "classic.tex", {
        ...defaultStyleConfig,
        use_icons: true,
    });

    assert.equal(tex.includes("\\faIcon{phone}"), false);
    assert.equal(tex.includes("\\faIcon{envelope}"), false);
});
