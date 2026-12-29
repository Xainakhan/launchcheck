import "@fontsource-variable/schibsted-grotesk";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getSession } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Launchcheck: is your AI-built app ready to go online?",
  description: "Finds exposed keys, open pages and unchecked input in your GitHub repo, and gives you the prompt to fix each one.",
};
/** The same values as --navy-deep in globals.css, so the browser bar continues the header. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1b2a4a" },
    { media: "(prefers-color-scheme: dark)", color: "#131f38" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  return (
    <html lang="en">
      <body>
        <SiteHeader login={session?.login} />
        <main>{children}</main>
      </body>
    </html>
  );
}
