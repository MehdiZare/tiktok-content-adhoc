"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import Link from "next/link";
import { PlayCircle } from "@untitledui/icons/PlayCircle";
import { LayoutGrid01 } from "@untitledui/icons/LayoutGrid01";
import { Grid01 } from "@untitledui/icons/Grid01";
import { Settings01 } from "@untitledui/icons/Settings01";
import { Plus } from "@untitledui/icons/Plus";
import { Moon01 } from "@untitledui/icons/Moon01";
import { Sun } from "@untitledui/icons/Sun";
import { Button } from "@/components/ui/base/buttons/button";
import { Toggle } from "@/components/ui/base/toggle/toggle";
import { cx } from "@/utils/cx";

const navigation = [
    { name: "My Slideshows", href: "/", icon: LayoutGrid01 },
    { name: "Templates", href: "/templates", icon: Grid01 },
    { name: "Settings", href: "/settings", icon: Settings01 },
];

const recentSessions = [
    { id: "1", title: "Product Launch Slides" },
    { id: "2", title: "Tutorial: How to Cook" },
    { id: "3", title: "Travel Vlog Recap" },
];

export function Sidebar() {
    const pathname = usePathname();
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);

    useEffect(() => setMounted(true), []);

    const isDark = mounted ? theme === "dark" : false;

    return (
        <aside className="fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-secondary bg-primary">
            {/* Logo */}
            <div className="flex items-center gap-2.5 px-5 py-6">
                <PlayCircle size={28} className="text-brand-600 dark:text-brand-400" />
                <span className="text-lg font-semibold text-primary">Content Studio</span>
            </div>

            {/* New Slideshow button */}
            <div className="px-3 pb-1">
                <Button
                    color="primary"
                    size="sm"
                    iconLeading={Plus}
                    href="/new"
                    className="w-full"
                >
                    New Slideshow
                </Button>
            </div>

            {/* Navigation */}
            <nav className="mt-4 flex flex-1 flex-col gap-0.5 px-3">
                {navigation.map((item) => {
                    const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                    const Icon = item.icon;

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cx(
                                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                                isActive
                                    ? "bg-active text-primary"
                                    : "text-tertiary hover:bg-primary_hover hover:text-secondary",
                            )}
                        >
                            <Icon size={20} className={cx(isActive ? "text-primary" : "text-fg-quaternary")} />
                            {item.name}
                        </Link>
                    );
                })}

                {/* Divider */}
                <div className="my-4 border-t border-secondary" />

                {/* Recent section */}
                <div className="flex flex-col gap-0.5">
                    <span className="mb-1 px-3 text-xs font-medium uppercase tracking-wider text-quaternary">
                        Recent
                    </span>
                    {recentSessions.map((session) => (
                        <Link
                            key={session.id}
                            href={`/session/${session.id}`}
                            className="truncate rounded-lg px-3 py-1.5 text-sm text-tertiary transition-colors hover:bg-primary_hover hover:text-secondary"
                        >
                            {session.title}
                        </Link>
                    ))}
                </div>
            </nav>

            {/* Footer: dark mode toggle */}
            <div className="border-t border-secondary px-4 py-4" suppressHydrationWarning>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-secondary">
                        {isDark ? <Moon01 size={16} /> : <Sun size={16} />}
                        <span>Dark mode</span>
                    </div>
                    {mounted && (
                        <Toggle
                            size="sm"
                            isSelected={isDark}
                            onChange={() => setTheme(isDark ? "light" : "dark")}
                        />
                    )}
                </div>
            </div>
        </aside>
    );
}
