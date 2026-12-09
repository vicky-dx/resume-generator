import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlertCircle, Check, ChevronDown, ChevronRight, GripVertical, Pencil, RotateCcw, Trash2 } from "lucide-react";
import React, { useState } from "react";

interface ThemeProps {
    bg: string;
    text: string;
    border: string;
}

export function SortableSectionItem({
    id,
    title,
    pdfTitle,
    defaultPdfTitle,
    onRenameTitle,
    children,
    theme,
    onDelete,
    hasError
}: {
    id: string;
    title: string;
    pdfTitle?: string;
    defaultPdfTitle?: string;
    onRenameTitle?: (newTitle: string) => void;
    children: React.ReactNode;
    theme?: ThemeProps;
    onDelete?: () => void;
    hasError?: boolean;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
    const [open, setOpen] = useState(false);
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [draftTitle, setDraftTitle] = useState("");

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
        zIndex: isDragging ? 10 : 1,
        position: 'relative' as any,
    };

    // Default to a soft gray if no theme provided
    const safeTheme = theme || { bg: 'bg-white', text: 'text-[#1c1c1e]', border: 'border-[#c7cad5]' };

    const displayTitle = pdfTitle || title;

    const startEditing = (e: React.MouseEvent) => {
        e.stopPropagation();
        setDraftTitle(displayTitle);
        setIsEditingTitle(true);
    };

    const commitTitle = () => {
        setIsEditingTitle(false);
        if (onRenameTitle) {
            onRenameTitle(draftTitle);
        }
    };

    const resetTitle = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsEditingTitle(false);
        if (onRenameTitle) {
            onRenameTitle("");
        }
    };

    return (
        <div ref={setNodeRef} {...{ style }} className={`mb-6 bg-white ring-shadow-border rounded-[20px] transition-shadow ${isDragging ? 'ring-[2px] ring-[rgb(224,226,232)] cursor-grabbing' : ''}`}>
            <div
                onClick={() => {
                    if (!isEditingTitle) setOpen((prev) => !prev);
                }}
                className={`group/header w-full flex items-center justify-between p-4 ${safeTheme.bg} transition-colors border-b ${open ? safeTheme.border : 'border-transparent'} rounded-t-[20px] ${!open ? 'rounded-b-[20px]' : ''} ${!isEditingTitle ? 'cursor-pointer' : ''}`}
            >
                <div className="flex items-center gap-3 w-full min-w-0">
                    {/* DRAG HANDLE */}
                    <div
                        {...attributes}
                        {...listeners}
                        onClick={(e) => e.stopPropagation()}
                        className={`bg-white hover:bg-white p-1.5 rounded-[8px] ${safeTheme.text} ring-[1px] ring-[rgb(224,226,232)] border border-[#c7cad5] cursor-grab active:cursor-grabbing transition-colors touch-none shrink-0`}
                    >
                        <GripVertical className="w-4 h-4" />
                    </div>
                    {isEditingTitle ? (
                        <div className="flex items-center gap-1.5 flex-1 min-w-0 pr-2" onClick={(e) => e.stopPropagation()}>
                            <input
                                type="text"
                                autoFocus
                                value={draftTitle}
                                onChange={(e) => setDraftTitle(e.target.value)}
                                onBlur={commitTitle}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") commitTitle();
                                    if (e.key === "Escape") setIsEditingTitle(false);
                                }}
                                placeholder={title}
                                className={`flex-1 min-w-0 bg-white/90 border border-current/25 rounded-[8px] px-2.5 py-0.5 font-display text-[20px] tracking-[-0.5px] ${safeTheme.text} outline-none focus:ring-2 focus:ring-[#5b76fe]/40`}
                            />
                            <button
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={commitTitle}
                                className="p-1.5 rounded-full bg-white text-[#187574] hover:bg-[#e2fdf9] cursor-pointer shadow-xs"
                                title="Save heading"
                            >
                                <Check className="w-4 h-4" />
                            </button>
                            {pdfTitle && (
                                <button
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={resetTitle}
                                    className="p-1.5 rounded-full bg-white text-[#555a6a] hover:text-[#1c1c1e] cursor-pointer shadow-xs"
                                    title="Reset to default heading"
                                >
                                    <RotateCcw className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className={`font-display text-[22px] ${safeTheme.text} tracking-[-0.72px] select-none truncate`}>
                                {displayTitle}
                            </span>
                            {hasError && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-500 bg-red-50 border border-red-200/50 px-2 py-0.5 rounded-full select-none uppercase tracking-wider animate-pulse shrink-0">
                                    <AlertCircle className="w-3 h-3 text-red-500" />
                                    Issues
                                </span>
                            )}
                            {onRenameTitle && (
                                <button
                                    onClick={startEditing}
                                    className={`p-1 rounded-full hover:bg-white/80 transition-all ${safeTheme.text} opacity-0 group-hover/header:opacity-70 hover:!opacity-100 cursor-pointer shrink-0`}
                                    title={`Rename section (PDF default: ${defaultPdfTitle || title})`}
                                >
                                    <Pencil className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                    {onDelete && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete();
                            }}
                            className="p-1.5 rounded-full hover:bg-white transition-colors text-red-500 hover:text-red-700 cursor-pointer"
                            title={`Delete ${displayTitle} section`}
                        >
                            <Trash2 className="w-5 h-5" />
                        </button>
                    )}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            if (!isEditingTitle) setOpen((prev) => !prev);
                        }}
                        className={`p-1.5 rounded-full hover:bg-white transition-colors ${safeTheme.text} cursor-pointer`}
                        title={open ? "Collapse section" : "Expand section"}
                    >
                        {open ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                    </button>
                </div>
            </div>
            {open && (
                <div className="p-6 cursor-default border-t border-[#e9eaef]/50 bg-white rounded-b-[20px]">
                    {children}
                </div>
            )}
        </div>
    );
}
