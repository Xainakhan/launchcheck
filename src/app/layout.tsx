import "@fontsource-variable/schibsted-grotesk";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getSession } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Launchcheck: is your AI-built app ready to go online?",
  description: "Finds exposed keys, open pages and unchecked input in your GitHub repo, and gives you the prompt to fix each one.",
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9edf5" },
    { media: "(prefers-color-scheme: dark)", color: "#10141f" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  return (
    <html lang="en">
      <body>
        <header className="bar">
          <Link href="/" className="brand">
            Launchcheck
          </Link>
          {session && (
            <form action="/api/auth/logout" method="post" className="who">
              <span>{session.login}</span>
              <button className="quiet">Sign out</button>
            </form>
          )}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
