"use client";

import { useState, useRef, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface RippleButtonProps {
    children: ReactNode;
    className?: string;
    onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
    disabled?: boolean;
    type?: "button" | "submit" | "reset";
}

interface Ripple {
    x: number;
    y: number;
    id: number;
}

export default function RippleButton({
    children,
    className,
    onClick,
    disabled = false,
    type = "button",
}: RippleButtonProps) {
    const [ripples, setRipples] = useState<Ripple[]>([]);
    const nextId = useRef(0);

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
        const button = e.currentTarget;
        const rect = button.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const id = nextId.current++;

        setRipples((prev) => [...prev, { x, y, id }]);

        // Remove ripple after animation
        setTimeout(() => {
            setRipples((prev) => prev.filter((r) => r.id !== id));
        }, 600);

        onClick?.(e);
    };

    return (
        <button
            type={type}
            className={cn("relative overflow-hidden", className)}
            onClick={handleClick}
            disabled={disabled}
        >
            {children}
            {ripples.map((ripple) => (
                <span
                    key={ripple.id}
                    className="absolute rounded-full bg-surface-300 pointer-events-none animate-ripple"
                    style={{
                        left: ripple.x - 50,
                        top: ripple.y - 50,
                        width: 100,
                        height: 100,
                    }}
                />
            ))}
        </button>
    );
}
