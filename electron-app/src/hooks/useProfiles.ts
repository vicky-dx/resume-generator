import { useState, useEffect, useCallback } from "react";
import {
    createBlankProfile,
    deleteProfile,
    duplicateProfile,
    getActiveProfile,
    loadProfileState,
    renameProfile,
    saveProfileState,
    switchProfile,
    updateActiveProfile,
    type ProfileStoreState,
    type UIStyleConfig,
} from "../services/ProfileStore";
import { TEMPLATE_PRESETS } from "../constants/defaultStyle";
import { ElectronService } from "../services/ElectronService";

export function useProfiles() {
    const [state, setState] = useState<ProfileStoreState>(() => loadProfileState(localStorage));
    const [templates, setTemplates] = useState<string[]>(["classic.tex", "pragmatic.tex"]);

    useEffect(() => {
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

    useEffect(() => {
        saveProfileState(localStorage, state);
    }, [state]);

    const activeProfile = getActiveProfile(state);

    const setJsonText = useCallback((jsonText: string) => {
        setState((prev) => updateActiveProfile(prev, { jsonText }));
    }, []);

    const selectTemplate = useCallback((nextTemplate: string) => {
        setState((prev) => {
            const active = getActiveProfile(prev);
            const preset = TEMPLATE_PRESETS[nextTemplate];
            if (preset) {
                return updateActiveProfile(prev, {
                    templateName: nextTemplate,
                    styleConfig: {
                        ...preset,
                        extra_protected_terms: active.styleConfig.extra_protected_terms,
                    },
                });
            }
            return updateActiveProfile(prev, { templateName: nextTemplate });
        });
    }, []);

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
                return updateActiveProfile(prev, {
                    styleConfig: {
                        ...active.styleConfig,
                        [name]: value,
                    },
                });
            });
        },
        []
    );

    const selectProfile = useCallback((id: string) => {
        setState((prev) => switchProfile(prev, id));
    }, []);

    const duplicateActive = useCallback((customName?: string) => {
        let createdId = "";
        setState((prev) => {
            const next = duplicateProfile(prev, prev.activeId, customName);
            createdId = next.activeId;
            return next;
        });
        return createdId;
    }, []);

    const createBlank = useCallback((customName?: string) => {
        setState((prev) => createBlankProfile(prev, customName));
    }, []);

    const rename = useCallback((id: string, newName: string) => {
        setState((prev) => renameProfile(prev, id, newName));
    }, []);

    const remove = useCallback((id: string) => {
        setState((prev) => deleteProfile(prev, id));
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
