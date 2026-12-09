import { useState, useEffect } from "react";
import { defaultStyleConfig, normalizeStyleConfig, TEMPLATE_PRESETS, type StyleConfig } from "../constants/defaultStyle";
import { ElectronService } from "../services/ElectronService";

export type UIStyleConfig = Omit<StyleConfig, "extra_protected_terms"> & {
    extra_protected_terms: string;
};

const defaultUIStyleConfig: UIStyleConfig = {
    ...defaultStyleConfig,
    extra_protected_terms: defaultStyleConfig.extra_protected_terms.join(", "),
};

export function useStyle() {
    const [templates, setTemplates] = useState<string[]>(["classic.tex", "pragmatic.tex"]);
    const [templateName, setTemplateName] = useState(() => {
        return localStorage.getItem("resume_template_name") || "classic.tex";
    });

    useEffect(() => {
        if (!window.electronAPI?.listTemplates) return;
        ElectronService.listTemplates()
            .then((list) => {
                if (Array.isArray(list) && list.length > 0) {
                    setTemplates(list);
                    setTemplateName((curr) => (list.includes(curr) ? curr : list[0]));
                }
            })
            .catch(() => {});
    }, []);

    const [styleConfig, setStyleConfig] = useState<UIStyleConfig>(() => {
        const saved = localStorage.getItem("resume_style_config");
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                const normalized = normalizeStyleConfig(parsed);
                return {
                    ...normalized,
                    extra_protected_terms: typeof parsed?.extra_protected_terms === "string"
                        ? parsed.extra_protected_terms
                        : normalized.extra_protected_terms.join(", "),
                };
            } catch {
                // Fallback on JSON parse error
            }
        }
        return defaultUIStyleConfig;
    });

    useEffect(() => {
        localStorage.setItem("resume_template_name", templateName);
    }, [templateName]);

    useEffect(() => {
        localStorage.setItem("resume_style_config", JSON.stringify(styleConfig));
    }, [styleConfig]);

    const handleStyleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement> | { target: { name: string; value: unknown; type: string } }) => {
        const target = e.target;
        const name = target.name as keyof UIStyleConfig;
        const type = target.type;

        let value: unknown = target.value;
        if (type === "checkbox") {
            value = (target as HTMLInputElement).checked;
        } else if (type === "number" || type === "range") {
            const parsed = parseFloat(String(value));
            value = Number.isFinite(parsed) ? parsed : defaultUIStyleConfig[name];
        }

        setStyleConfig((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const updateStyleField = (name: string, value: unknown) => {
        setStyleConfig((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const selectTemplate = (nextTemplate: string) => {
        setTemplateName(nextTemplate);
        const preset = TEMPLATE_PRESETS[nextTemplate];
        if (preset) {
            setStyleConfig((prev) => ({
                ...preset,
                extra_protected_terms: prev.extra_protected_terms,
            }));
        }
    };

    return {
        templates,
        templateName,
        setTemplateName: selectTemplate,
        styleConfig,
        setStyleConfig,
        handleStyleChange,
        updateStyleField,
    };
}
