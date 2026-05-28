"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";

const popularSearches = ["Watches", "Leather", "Fragrances", "Avant-Garde", "Essentials"];

interface SearchModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
    const [query, setQuery] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);
    const router = useRouter();

    useEffect(() => {
        if (isOpen) {
            // Small delay to ensure animation starts before focus
            setTimeout(() => inputRef.current?.focus(), 100);
            // Save and restore the previous overflow value so we don't
            // accidentally release a body-scroll lock owned by another
            // component (e.g. the cart drawer).
            const prevOverflow = document.body.style.overflow;
            document.body.style.overflow = "hidden";
            return () => {
                document.body.style.overflow = prevOverflow;
                setQuery("");
            };
        }
        return undefined;
    }, [isOpen]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
            // Cmd/Ctrl + K to open
            if ((e.metaKey || e.ctrlKey) && e.key === "k") {
                e.preventDefault();
                if (!isOpen) onClose(); // toggle - parent handles open
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (query.trim()) {
            router.push(`/shop?search=${encodeURIComponent(query.trim())}`);
            onClose();
        }
    };

    const handleTagClick = (tag: string) => {
        router.push(`/shop?search=${encodeURIComponent(tag)}`);
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-surface/90 backdrop-blur-xl z-[200]"
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, y: -40, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -40, scale: 0.95 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className="fixed inset-0 z-[201] flex items-start justify-center pt-[15vh]"
                    >
                        <div className="w-full max-w-2xl mx-6">
                            {/* Search Input */}
                            <motion.div
                                initial={{ y: 20, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                transition={{ delay: 0.1, duration: 0.4 }}
                                className="bg-surface-50 border border-line shadow-2xl overflow-hidden"
                            >
                                <form onSubmit={handleSearch} className="flex items-center border-b border-line">
                                    <Search className="w-5 h-5 text-text-muted ml-6 shrink-0" />
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        placeholder="Search products, collections..."
                                        className="flex-1 bg-transparent px-4 py-6 text-text font-sans text-lg placeholder:text-text-muted focus:outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="px-6 py-6 text-text-muted hover:text-text transition-colors"
                                        aria-label="Close search"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </form>

                                {/* Popular Searches */}
                                <motion.div
                                    initial={{ y: 10, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: 0.2, duration: 0.4 }}
                                    className="p-6"
                                >
                                    <div className="flex items-center gap-2 mb-4">
                                        <TrendingUp className="w-4 h-4 text-text-muted" />
                                        <span className="font-sans text-xs uppercase tracking-widest text-text-muted">Popular Searches</span>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {popularSearches.map((tag, i) => (
                                            <motion.button
                                                key={tag}
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: 0.25 + i * 0.05 }}
                                                onClick={() => handleTagClick(tag)}
                                                className="px-4 py-2 bg-surface-100 border border-line text-text-secondary font-sans text-sm hover:bg-accent/10 hover:border-accent/30 hover:text-text transition-all duration-300"
                                            >
                                                {tag}
                                            </motion.button>
                                        ))}
                                    </div>
                                </motion.div>
                            </motion.div>

                            {/* Hint */}
                            <motion.p
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.4 }}
                                className="text-center font-sans text-xs text-text-muted mt-4"
                            >
                                Press ESC to close • Enter to search
                            </motion.p>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
