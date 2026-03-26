import type { ReactNode } from "react";
import { cx } from "@/utils/cx";

interface PageHeaderProps {
    title: string;
    description?: string;
    action?: ReactNode;
    className?: string;
}

export function PageHeader({ title, description, action, className }: PageHeaderProps) {
    return (
        <div className={cx("flex items-start justify-between border-b border-secondary px-6 py-5", className)}>
            <div className="flex flex-col gap-1">
                <h1 className="text-display-xs font-semibold text-primary">{title}</h1>
                {description && <p className="text-sm text-tertiary">{description}</p>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    );
}
