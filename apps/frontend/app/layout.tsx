import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Theme } from "@/providers/theme";
import { RouteProvider } from "@/providers/router-provider";
import { Sidebar } from "@/components/layout/sidebar";
import "./globals.css";

const inter = Inter({
    subsets: ["latin"],
    variable: "--font-inter",
});

export const metadata: Metadata = {
    title: "TikTok Content Playground",
    description: "Generate TikTok slideshow videos with AI",
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" className="light-mode" suppressHydrationWarning>
            <body className={`${inter.variable} font-body antialiased bg-primary text-primary min-h-screen`}>
                <Theme>
                    <RouteProvider>
                        <div className="flex min-h-screen">
                            <Sidebar />
                            <main className="ml-60 flex-1">
                                {children}
                            </main>
                        </div>
                    </RouteProvider>
                </Theme>
            </body>
        </html>
    );
}
