import test from "node:test";
import assert from "node:assert/strict";

import {
    createBlankProfile,
    createDefaultProfileState,
    deleteProfile,
    duplicateProfile,
    getActiveProfile,
    loadProfileState,
    normalizeProfileState,
    renameProfile,
    saveProfileState,
    sortProfilesByRecent,
    switchProfile,
    updateActiveProfile,
} from "../src/services/ProfileStore.js";

test("ProfileStore creates default Master Resume and isolates duplicated profile edits", () => {
    let state = createDefaultProfileState('{"summary":"Master"}', "classic.tex");
    assert.equal(state.profiles.length, 1);
    assert.equal(getActiveProfile(state).name, "Master Resume");

    state = duplicateProfile(state, "default", "Backend Engineer");
    assert.equal(state.profiles.length, 2);
    assert.equal(getActiveProfile(state).name, "Backend Engineer");
    assert.equal(getActiveProfile(state).jsonText, '{"summary":"Master"}');

    // Editing duplicated profile does not mutate Master Resume
    state = updateActiveProfile(state, {
        jsonText: '{"summary":"Backend"}',
        templateName: "pragmatic.tex",
    });
    assert.equal(getActiveProfile(state).jsonText, '{"summary":"Backend"}');
    assert.equal(getActiveProfile(state).templateName, "pragmatic.tex");
    assert.equal(state.profiles[0].jsonText, '{"summary":"Master"}');
    assert.equal(state.profiles[0].templateName, "classic.tex");
});

test("ProfileStore supports createBlank, rename, switch, and prevents deleting last profile", () => {
    let state = createDefaultProfileState();
    state = createBlankProfile(state, "Data Engineer");
    assert.equal(state.profiles.length, 2);

    const dataId = state.activeId;
    state = renameProfile(state, dataId, "Senior Data Engineer");
    assert.equal(getActiveProfile(state).name, "Senior Data Engineer");

    state = switchProfile(state, "default");
    assert.equal(state.activeId, "default");

    state = deleteProfile(state, dataId);
    assert.equal(state.profiles.length, 1);

    // Cannot delete the last remaining profile
    state = deleteProfile(state, "default");
    assert.equal(state.profiles.length, 1);
});

test("ProfileStore migrates legacy localStorage settings and persists state", () => {
    const map = new Map<string, string>();
    map.set("resume_template_name", "pragmatic.tex");
    map.set("resume_style_config", JSON.stringify({ font: "Arial", font_size: 10 }));
    const mockStorage = {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => {
            map.set(k, v);
        },
    };

    const migrated = loadProfileState(mockStorage);
    assert.equal(migrated.profiles.length, 1);
    assert.equal(migrated.profiles[0].templateName, "pragmatic.tex");
    assert.equal(migrated.profiles[0].styleConfig.font, "Arial");

    const updated = duplicateProfile(migrated, migrated.activeId, "Tailored");
    saveProfileState(mockStorage, updated);

    const reloaded = loadProfileState(mockStorage);
    assert.equal(reloaded.profiles.length, 2);
    assert.equal(getActiveProfile(reloaded).name, "Tailored");
});

test("ProfileStore handles 150+ tailored profiles and sorts by most recently updated", () => {
    let state = createDefaultProfileState();
    for (let i = 1; i <= 150; i++) {
        state = duplicateProfile(state, "default", `Job Application #${i}`);
    }
    assert.equal(state.profiles.length, 151);

    // Update profile #10 so its timestamp is newest
    const targetId = state.profiles[10].id;
    state = switchProfile(state, targetId);
    state = updateActiveProfile(state, { jsonText: '{"summary":"Updated"}' });
    // Ensure deterministic newest timestamp for assertion
    state = {
        ...state,
        profiles: state.profiles.map((p, idx) => ({
            ...p,
            updatedAt: p.id === targetId ? 9999999999999 : idx,
        })),
    };

    const sorted = sortProfilesByRecent(state.profiles);
    assert.equal(sorted[0].id, targetId);

    const normalized = normalizeProfileState(state);
    assert.ok(normalized);
    assert.equal(normalized.profiles.length, 151);
});
