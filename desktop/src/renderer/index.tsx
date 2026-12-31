import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { createRoot } from "react-dom/client";
import type { DesktopApi } from "../shared/desktop-api";
import "@/app/globals.css";
import { App } from "./App";

declare global {
  interface Window {
    launchcheck: DesktopApi;
  }
}

createRoot(document.getElementById("root")!).render(<App />);
