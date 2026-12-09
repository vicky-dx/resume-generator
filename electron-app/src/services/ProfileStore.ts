import { defaultJSON } from "../constants/defaultResume.js";
import { defaultStyleConfig, normalizeStyleConfig, type StyleConfig } from "../constants/defaultStyle.js";

export type UIStyleConfig = Omit<StyleConfig, "extra_protected_terms"> & {
    extra_protected_terms: string;
};

export interface ResumeProfile {
    id: string;
    name: string;
    jsonText: string;
    templateName: string;
    styleConfig: UIStyleConfig;
    updatedAt: number;
}

export interface ProfileStoreState {
    activeId: string;
    profiles: ResumeProfile[];
}

const STORAGE_KEY = "resume_profiles_v1";

export const defaultUIStyleConfig: UIStyleConfig = {
    ...defaultStyleConfig,
    extra_protected_terms: defaultStyleConfig.extra_protected_terms.join(", "),
};

function generateId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID().slice(0, 8);
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function normalizeUIStyle(raw: unknown): UIStyleConfig {
    const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const normalized = normalizeStyleConfig(obj);
    return {
        ...normalized,
        extra_protected_terms: typeof obj.extra_protected_terms === "string"
            ? obj.extra_protected_terms
            : normalized.extra_protected_terms.join(", "),
    };
}

export function createDefaultProfileState(
    initialJson: string = defaultJSON,
    initialTemplate: string = "classic.tex",
    initialStyle: UIStyleConfig = defaultUIStyleConfig
): ProfileStoreState {
    return {
        activeId: "default",
        profiles: [
            {
                id: "default",
                name: "Master Resume",
                jsonText: initialJson,
                templateName: initialTemplate,
                styleConfig: { ...initialStyle },
                updatedAt: Date.now(),
            },
        ],
    };
}

export function getActiveProfile(state: ProfileStoreState): ResumeProfile {
    return state.profiles.find((p) => p.id === state.activeId) || state.profiles[0];
}

export function switchProfile(state: ProfileStoreState, id: string): ProfileStoreState {
    if (!state.profiles.some((p) => p.id === id)) return state;
    return { ...state, activeId: id };
}

export function duplicateProfile(
    state: ProfileStoreState,
    sourceId: string,
    customName?: string
): ProfileStoreState {
    const source = state.profiles.find((p) => p.id === sourceId) || getActiveProfile(state);
    const baseName = (customName || "").trim() || `${source.name} (Copy)`;
    const newId = generateId();
    const cloned: ResumeProfile = {
        id: newId,
        name: baseName,
        jsonText: source.jsonText,
        templateName: source.templateName,
        styleConfig: {
            ...source.styleConfig,
            section_color: [...source.styleConfig.section_color] as [number, number, number],
        },
        updatedAt: Date.now(),
    };
    return {
        activeId: newId,
        profiles: [...state.profiles, cloned],
    };
}

export function createBlankProfile(state: ProfileStoreState, customName?: string): ProfileStoreState {
    const name = (customName || "").trim() || `Resume ${state.profiles.length + 1}`;
    const newId = generateId();
    const blank: ResumeProfile = {
        id: newId,
        name,
        jsonText: defaultJSON,
        templateName: "classic.tex",
        styleConfig: { ...defaultUIStyleConfig },
        updatedAt: Date.now(),
    };
    return {
        activeId: newId,
        profiles: [...state.profiles, blank],
    };
}

export function renameProfile(state: ProfileStoreState, id: string, newName: string): ProfileStoreState {
    const trimmed = newName.trim();
    if (!trimmed) return state;
    return {
        ...state,
        profiles: state.profiles.map((p) =>
            p.id === id ? { ...p, name: trimmed, updatedAt: Date.now() } : p
        ),
    };
}

export function deleteProfile(state: ProfileStoreState, id: string): ProfileStoreState {
    if (state.profiles.length <= 1) return state;
    const idx = state.profiles.findIndex((p) => p.id === id);
    if (idx === -1) return state;
    const remaining = state.profiles.filter((p) => p.id !== id);
    const nextActiveId =
        state.activeId === id
            ? remaining[Math.min(idx, remaining.length - 1)].id
            : state.activeId;
    return {
        activeId: nextActiveId,
        profiles: remaining,
    };
}

export function updateActiveProfile(
    state: ProfileStoreState,
    patch: Partial<Pick<ResumeProfile, "jsonText" | "templateName" | "styleConfig">>
): ProfileStoreState {
    return {
        ...state,
        profiles: state.profiles.map((p) =>
            p.id === state.activeId
                ? { ...p, ...patch, updatedAt: Date.now() }
                : p
        ),
    };
}

export function normalizeProfileState(raw: unknown): ProfileStoreState | null {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as { activeId?: unknown; profiles?: unknown };
    if (!Array.isArray(obj.profiles) || obj.profiles.length === 0) return null;

    const profiles: ResumeProfile[] = obj.profiles.map((p: any) => ({
        id: String(p.id || generateId()),
        name: typeof p.name === "string" && p.name.trim() ? p.name.trim() : "Untitled Resume",
        jsonText: typeof p.jsonText === "string" ? p.jsonText : defaultJSON,
        templateName: typeof p.templateName === "string" ? p.templateName : "classic.tex",
        styleConfig: normalizeUIStyle(p.styleConfig),
        updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : Date.now(),
    }));
    const activeId = profiles.some((p) => p.id === obj.activeId)
        ? String(obj.activeId)
        : profiles[0].id;
    return { activeId, profiles };
}

export function sortProfilesByRecent(profiles: ResumeProfile[]): ResumeProfile[] {
    return [...profiles].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadProfileState(storage: Pick<Storage, "getItem">): ProfileStoreState {
    try {
        const raw = storage.getItem(STORAGE_KEY);
        if (raw) {
            const normalized = normalizeProfileState(JSON.parse(raw));
            if (normalized) return normalized;
        }
    } catch {
        // Fallback to migrating legacy settings or defaults
    }

    // Migrate legacy single-resume style settings if present
    let legacyTemplate = "classic.tex";
    let legacyStyle = defaultUIStyleConfig;
    try {
        const savedTpl = storage.getItem("resume_template_name");
        if (savedTpl) legacyTemplate = savedTpl;
        const savedStyle = storage.getItem("resume_style_config");
        if (savedStyle) legacyStyle = normalizeUIStyle(JSON.parse(savedStyle));
    } catch {
        // Ignore parse errors
    }
    return createDefaultProfileState(defaultJSON, legacyTemplate, legacyStyle);
}

export function saveProfileState(storage: Pick<Storage, "setItem">, state: ProfileStoreState): void {
    try {
        storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
        // Ignore storage quota errors
    }
}
