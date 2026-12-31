import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { authConfig } from "@/lib/env";
import { getSession } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Launchcheck: find the security holes in your app before strangers do",
  description: "Finds exposed keys, open pages and unchecked input in your GitHub repo, and gives you the prompt to fix each one.",
};
/** The same value as --surface in globals.css, so the browser bar continues the page. */
export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  return (
    <html lang="en">
      <body>
        <SiteHeader login={session?.login} canSignIn={!!authConfig()} />
        <main>{children}</main>
      </body>
    </html>
  );
}
