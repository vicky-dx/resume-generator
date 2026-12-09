import { useState, useEffect, useCallback, useRef } from "react";
import {
    createBlankProfile,
    deleteProfile,
    duplicateProfile,
    getActiveProfile,
    loadProfileState,
    normalizeProfileState,
    renameProfile,
    saveProfileState,
    switchProfile,
    updateActiveProfile,
    type ProfileStoreState,
    type ResumeProfile,
    type UIStyleConfig,
} from "../services/ProfileStore";
import { TEMPLATE_PRESETS } from "../constants/defaultStyle";
import { ElectronService } from "../services/ElectronService";

const hasDiskProfileAPI = () =>
    typeof window !== "undefined" && typeof window.electronAPI?.loadProfiles === "function";

export function useProfiles() {
    const [state, setState] = useState<ProfileStoreState>(() => loadProfileState(localStorage));
    const [templates, setTemplates] = useState<string[]>(["classic.tex", "pragmatic.tex"]);
    const diskReady = useRef(false);
    const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const persistProfileToDisk = useCallback((profile: ResumeProfile, immediate = false) => {
        if (!hasDiskProfileAPI()) return;
        if (saveTimer.current) clearTimeout(saveTimer.current);
        if (immediate) {
            ElectronService.saveProfile(profile).catch(() => {});
        } else {
            saveTimer.current = setTimeout(() => {
                ElectronService.saveProfile(profile).catch(() => {});
            }, 300);
        }
    }, []);

    useEffect(() => {
        if (hasDiskProfileAPI()) {
            ElectronService.loadProfiles()
                .then(async (diskRaw) => {
                    const diskState = normalizeProfileState(diskRaw);
                    if (diskState) {
                        setState(diskState);
                    } else {
                        // Migrate existing localStorage profiles to disk once
                        const local = loadProfileState(localStorage);
                        await Promise.all(local.profiles.map((p) => ElectronService.saveProfile(p)));
                        await ElectronService.setActiveProfile(local.activeId);
                    }
                    diskReady.current = true;
                })
                .catch(() => {
                    diskReady.current = true;
                });
        }

        if (!window.electronAPI?.listTemplates) return;
        ElectronService.listTemplates()
            .then((list) => {
                if (Array.isArray(list) && list.length > 0) {
                    setTemplates(list);
                    setState((prev) => {
                        const active = getActiveProfile(prev);
                        if (list.includes(active.templateName)) return prev;
                        return updateActiveProfile(prev, { templateName: list[0] });
                    });
                }
            })
            .catch(() => {});
    }, []);

    // Keep localStorage fallback only when running outside Electron disk storage
    useEffect(() => {
        if (!hasDiskProfileAPI()) {
            saveProfileState(localStorage, state);
        }
    }, [state]);

    const activeProfile = getActiveProfile(state);

    const setJsonText = useCallback(
        (jsonText: string) => {
            setState((prev) => {
                const next = updateActiveProfile(prev, { jsonText });
                persistProfileToDisk(getActiveProfile(next));
                return next;
            });
        },
        [persistProfileToDisk]
    );

    const selectTemplate = useCallback(
        (nextTemplate: string) => {
            setState((prev) => {
                const active = getActiveProfile(prev);
                const preset = TEMPLATE_PRESETS[nextTemplate];
                const next = preset
                    ? updateActiveProfile(prev, {
                        templateName: nextTemplate,
                        styleConfig: {
                            ...preset,
                            extra_protected_terms: active.styleConfig.extra_protected_terms,
                        },
                    })
                    : updateActiveProfile(prev, { templateName: nextTemplate });
                persistProfileToDisk(getActiveProfile(next), true);
                return next;
            });
        },
        [persistProfileToDisk]
    );

    const handleStyleChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement> | { target: { name: string; value: unknown; type: string } }) => {
            const target = e.target;
            const name = target.name as keyof UIStyleConfig;
            const type = target.type;

            setState((prev) => {
                const active = getActiveProfile(prev);
                let value: unknown = target.value;
                if (type === "checkbox") {
                    value = (target as HTMLInputElement).checked;
                } else if (type === "number" || type === "range") {
                    const parsed = parseFloat(String(value));
                    value = Number.isFinite(parsed) ? parsed : active.styleConfig[name];
                }
                const next = updateActiveProfile(prev, {
                    styleConfig: {
                        ...active.styleConfig,
                        [name]: value,
                    },
                });
                persistProfileToDisk(getActiveProfile(next));
                return next;
            });
        },
        [persistProfileToDisk]
    );

    const selectProfile = useCallback(
        (id: string) => {
            setState((prev) => {
                const next = switchProfile(prev, id);
                if (hasDiskProfileAPI()) {
                    ElectronService.setActiveProfile(next.activeId).catch(() => {});
                }
                return next;
            });
        },
        []
    );

    const duplicateActive = useCallback(
        (customName?: string) => {
            let createdId = "";
            setState((prev) => {
                const next = duplicateProfile(prev, prev.activeId, customName);
                createdId = next.activeId;
                if (hasDiskProfileAPI()) {
                    ElectronService.saveProfile(getActiveProfile(next)).catch(() => {});
                    ElectronService.setActiveProfile(next.activeId).catch(() => {});
                }
                return next;
            });
            return createdId;
        },
        []
    );

    const createBlank = useCallback((customName?: string) => {
        setState((prev) => {
            const next = createBlankProfile(prev, customName);
            if (hasDiskProfileAPI()) {
                ElectronService.saveProfile(getActiveProfile(next)).catch(() => {});
                ElectronService.setActiveProfile(next.activeId).catch(() => {});
            }
            return next;
        });
    }, []);

    const rename = useCallback(
        (id: string, newName: string) => {
            setState((prev) => {
                const next = renameProfile(prev, id, newName);
                const updated = next.profiles.find((p) => p.id === id);
                if (updated) persistProfileToDisk(updated, true);
                return next;
            });
        },
        [persistProfileToDisk]
    );

    const remove = useCallback((id: string) => {
        setState((prev) => {
            const next = deleteProfile(prev, id);
            if (hasDiskProfileAPI() && next !== prev) {
                ElectronService.deleteProfile(id).catch(() => {});
                ElectronService.setActiveProfile(next.activeId).catch(() => {});
            }
            return next;
        });
    }, []);

    return {
        profiles: state.profiles,
        activeProfile,
        templates,
        setJsonText,
        selectTemplate,
        handleStyleChange,
        selectProfile,
        duplicateActive,
        createBlank,
        rename,
        remove,
    };
}
