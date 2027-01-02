import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, dialog, ipcMain, Menu, session, type IpcMainInvokeEvent } from "electron";
import { Channel } from "../shared/desktop-api";
import { HOME_URL, isAppUrl, registerScheme, servePages } from "./app-pages";
import { cutNetwork, lockDownContents, lockDownSession } from "./lock-down";
import { ScanJob } from "./scan-job";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

let window: BrowserWindow | null = null;
/** Kept here and never taken from the window, so the window cannot ask for a folder that nobody picked. */
let folder: string | null = null;
const job = new ScanJob();

function openWindow(): void {
  window = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 420,
    minHeight: 480,
    backgroundColor: "#ffffff",
    show: false,
    webPreferences: { preload: at("../preload/preload.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged },
  });
  window.once("ready-to-show", () => window?.show());
  window.on("closed", () => {
    window = null;
    job.cancel();
  });
  void window.loadURL(HOME_URL);
}

/** Answers only our own page. */
function answer<T>(channel: Channel, run: (event: IpcMainInvokeEvent) => T): void {
  ipcMain.handle(channel, (event) => {
    if (event.senderFrame !== window?.webContents.mainFrame || !isAppUrl(event.senderFrame?.url ?? "")) throw new Error("Not allowed");
    return run(event);
  });
}

async function chooseFolder(): Promise<string | null> {
  if (!window) return null;
  const { filePaths } = await dialog.showOpenDialog(window, { title: "Choose the folder of your app", buttonLabel: "Check this folder", properties: ["openDirectory"] });
  if (!filePaths[0]) return null;
  folder = filePaths[0];
  return basename(folder) || folder;
}

function start(): void {
  Menu.setApplicationMenu(null);
  lockDownSession(session.defaultSession);
  servePages(session.defaultSession, at("../renderer"));
  answer(Channel.Choose, chooseFolder);
  answer(Channel.Scan, (event) => (folder ? job.start(folder, (step) => event.sender.send(Channel.Step, step)) : { problem: "Choose a folder first." }));
  answer(Channel.Cancel, () => job.cancel());
  openWindow();
}

cutNetwork();
registerScheme();
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on("web-contents-created", (_event, contents) => lockDownContents(contents));
  app.on("window-all-closed", () => app.quit());
  // Not awaited: Electron gets ready only after this file has finished loading.
  void app.whenReady().then(start);
}
