/**
 * Electron main-process hardening for OTTER.
 *
 * The page's Content-Security-Policy (index.html) limits what the renderer can load.
 * This file limits what a compromised or misbehaving renderer could do.
 * Merge it into your main process (src/main.ts or similar) and review the notes below:
 * I have not seen your main.ts, so check each setting against what the app relies on.
 */
import { app, session, type WebPreferences } from "electron";

/** Use these in `new BrowserWindow({ webPreferences: SECURE_WEB_PREFERENCES })`.
 *  Notes:
 *  - contextIsolation + no nodeIntegration means the renderer must reach Node/Electron
 *    only through your preload script (contextBridge).
 *  - sandbox: true limits what the preload may require(); if the preload imports Node
 *    modules beyond Electron's allowed set, move that work into the main process via IPC.
 */
export const SECURE_WEB_PREFERENCES: WebPreferences = {
  contextIsolation: true,
  nodeIntegration: false,
  nodeIntegrationInWorker: false,
  sandbox: true,
  webSecurity: true,
  allowRunningInsecureContent: false,
  webviewTag: false,
};

/** Call once after app "ready". Only the microphone is ever granted, and only to your own page. */
export function hardenSession(isAppUrl: (url: string) => boolean): void {
  const ses = session.defaultSession;

  ses.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === "media" && isAppUrl(webContents.getURL())); // Record button needs the mic
  });
  ses.setPermissionCheckHandler((webContents, permission) =>
    permission === "media" && !!webContents && isAppUrl(webContents.getURL()),
  );
}

/** Call at startup, before creating windows. Blocks navigation, popups, and webviews. */
export function hardenWebContents(): void {
  app.on("web-contents-created", (_event, contents) => {
    contents.on("will-navigate", (event) => event.preventDefault());
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("will-attach-webview", (event) => event.preventDefault());
  });
}

/** Example wiring:
 *
 *   app.whenReady().then(() => {
 *     hardenWebContents();
 *     hardenSession((url) => url.startsWith("file://"));   // or your own app URL check
 *     const win = new BrowserWindow({ webPreferences: { ...SECURE_WEB_PREFERENCES, preload } });
 *     win.loadFile("index.html");
 *   });
 */
