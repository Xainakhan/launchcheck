import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type { ScanStep } from "@/lib/scan-events";
import { Channel, type DesktopApi } from "../shared/desktop-api";

const api: DesktopApi = {
  chooseFolder: () => ipcRenderer.invoke(Channel.Choose),
  scan: () => ipcRenderer.invoke(Channel.Scan),
  cancel: () => ipcRenderer.invoke(Channel.Cancel),
  onStep(listener) {
    const forward = (_event: IpcRendererEvent, step: ScanStep) => listener(step);
    ipcRenderer.on(Channel.Step, forward);
    return () => ipcRenderer.off(Channel.Step, forward);
  },
};

contextBridge.exposeInMainWorld("launchcheck", api);
