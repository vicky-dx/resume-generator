import { useState, useRef, useEffect, useMemo } from "react";
import { Check, ChevronDown, Copy, FilePlus, Layers, Pencil, Search, Trash2 } from "lucide-react";
import { sortProfilesByRecent, type ResumeProfile } from "../services/ProfileStore";

interface ProfileSwitcherProps {
    profiles: ResumeProfile[];
    activeProfile: ResumeProfile;
    onSelect: (id: string) => void;
    onDuplicate: () => void;
    onCreateBlank: () => void;
    onRename: (id: string, name: string) => void;
    onDelete: (id: string) => void;
}

export function ProfileSwitcher({
    profiles,
    activeProfile,
    onSelect,
    onDuplicate,
    onCreateBlank,
    onRename,
    onDelete,
}: ProfileSwitcherProps) {
    const [open, setOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [draftName, setDraftName] = useState("");
    const containerRef = useRef<HTMLDivElement>(null);

    const visibleProfiles = useMemo(() => {
        const sorted = sortProfilesByRecent(profiles);
        const q = searchQuery.trim().toLowerCase();
        if (!q) return sorted;
        return sorted.filter((p) => p.name.toLowerCase().includes(q));
    }, [profiles, searchQuery]);

    useEffect(() => {
        if (!open) return;
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
                setEditingId(null);
            }
        };
        window.addEventListener("mousedown", handleClickOutside);
        return () => window.removeEventListener("mousedown", handleClickOutside);
    }, [open]);

    const startRename = (p: ResumeProfile, e: React.MouseEvent) => {
        e.stopPropagation();
        setEditingId(p.id);
        setDraftName(p.name);
    };

    const commitRename = (id: string) => {
        if (draftName.trim()) {
            onRename(id, draftName);
        }
        setEditingId(null);
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                onClick={() => setOpen((prev) => !prev)}
                className="flex items-center gap-1.5 border border-[#c7cad5] bg-[#e9eaef]/30 hover:bg-[#e9eaef] rounded-[8px] text-[11px] font-semibold text-[#1c1c1e] px-[10px] py-[6px] transition-colors cursor-pointer max-w-[170px]"
                title={`Active Profile: ${activeProfile.name}`}
            >
                <Layers className="w-3.5 h-3.5 text-[#5b76fe] shrink-0" />
                <span className="truncate">{activeProfile.name}</span>
                <ChevronDown className="w-3 h-3 text-[#555a6a] shrink-0" />
            </button>

            {open && (
                <div className="absolute top-full left-0 mt-1.5 w-72 bg-white border border-[#e9eaef] rounded-[12px] shadow-[0_12px_32px_rgba(28,28,30,0.12)] z-50 p-1.5 select-none">
                    <div className="px-2 py-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#a5a8b5]">
                        <span>Resume Profiles</span>
                        <span>{profiles.length}</span>
                    </div>
                    {profiles.length > 4 && (
                        <div className="px-1.5 pb-1.5">
                            <div className="flex items-center gap-1.5 bg-[#f8f9fb] border border-[#e9eaef] focus-within:border-[#5b76fe] rounded-[8px] px-2 py-1">
                                <Search className="w-3 h-3 text-[#a5a8b5] shrink-0" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search profiles..."
                                    className="w-full bg-transparent text-xs text-[#1c1c1e] placeholder:text-[#a5a8b5] outline-none"
                                />
                            </div>
                        </div>
                    )}
                    <div className="max-h-56 overflow-y-auto flex flex-col gap-0.5">
                        {visibleProfiles.length === 0 ? (
                            <div className="px-2.5 py-3 text-center text-xs text-[#a5a8b5]">
                                No matching profiles
                            </div>
                        ) : visibleProfiles.map((p) => {
                            const isActive = p.id === activeProfile.id;
                            const isEditing = editingId === p.id;
                            return (
                                <div
                                    key={p.id}
                                    onClick={() => {
                                        if (!isEditing) {
                                            onSelect(p.id);
                                            setOpen(false);
                                        }
                                    }}
                                    className={`group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] text-xs transition-colors ${
                                        isActive
                                            ? "bg-[#5b76fe]/10 text-[#5b76fe] font-semibold"
                                            : "text-[#1c1c1e] hover:bg-[#e9eaef]/60 cursor-pointer"
                                    }`}
                                >
                                    {isEditing ? (
                                        <input
                                            type="text"
                                            autoFocus
                                            value={draftName}
                                            onChange={(e) => setDraftName(e.target.value)}
                                            onBlur={() => commitRename(p.id)}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter") commitRename(p.id);
                                                if (e.key === "Escape") setEditingId(null);
                                            }}
                                            onClick={(e) => e.stopPropagation()}
                                            className="flex-1 min-w-0 bg-white border border-[#5b76fe] rounded-[6px] px-2 py-0.5 text-xs text-[#1c1c1e] outline-none"
                                        />
                                    ) : (
                                        <>
                                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                                <Check className={`w-3.5 h-3.5 shrink-0 ${isActive ? "opacity-100" : "opacity-0"}`} />
                                                <span className="truncate">{p.name}</span>
                                            </div>
                                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                                <button
                                                    onClick={(e) => startRename(p, e)}
                                                    className="p-1 rounded hover:bg-white text-[#555a6a] hover:text-[#1c1c1e] cursor-pointer"
                                                    title="Rename profile"
                                                >
                                                    <Pencil className="w-3 h-3" />
                                                </button>
                                                {profiles.length > 1 && (
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onDelete(p.id);
                                                        }}
                                                        className="p-1 rounded hover:bg-white text-[#555a6a] hover:text-red-600 cursor-pointer"
                                                        title="Delete profile"
                                                    >
                                                        <Trash2 className="w-3 h-3" />
                                                    </button>
                                                )}
                                            </div>
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className="my-1.5 border-t border-[#e9eaef]"></div>

                    <button
                        onClick={() => {
                            onDuplicate();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-xs font-medium text-[#1c1c1e] hover:bg-[#e9eaef]/60 transition-colors cursor-pointer"
                    >
                        <Copy className="w-3.5 h-3.5 text-[#5b76fe]" />
                        Duplicate & Tailor Current
                    </button>
                    <button
                        onClick={() => {
                            onCreateBlank();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-xs font-medium text-[#1c1c1e] hover:bg-[#e9eaef]/60 transition-colors cursor-pointer"
                    >
                        <FilePlus className="w-3.5 h-3.5 text-[#555a6a]" />
                        New Blank Profile
                    </button>
                </div>
            )}
        </div>
    );
}
