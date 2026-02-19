import type { ServerStatus } from "../main/shared/types";

// Window augmentation — provided by the preload script
declare global {
  interface Window {
    electronAPI: {
      onStatus: (cb: (status: ServerStatus) => void) => void;
      getStatus: () => Promise<ServerStatus | null>;
      openBrowser: (url: string) => void;
      openVisualization: (path: "webgl" | "webgpu" | "2d") => void;
      connectPLC: (host: string, port: number) => Promise<void>;
      disconnectPLC: () => Promise<void>;
    };
  }
}

// ─── DOM refs ──────────────────────────────────────────────────────────────────

const el = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

const plcDot       = el("plcDot");
const plcStatus    = el("plcStatus");
const plcHostLabel = el("plcHostLabel");
const wsPort       = el("wsPort");
const httpPort     = el("httpPort");
const clientCount  = el("clientCount");
const uptime       = el("uptime");
const dataStatus   = el("dataStatus");
const dataClock    = el("dataClock");
const dataPos      = el("dataPos");
const serverUrl    = el("serverUrl");
const footerUptime = el("footerUptime");

const inputHost       = el<HTMLInputElement>("inputHost");
const inputPort       = el<HTMLInputElement>("inputPort");
const btnConnect      = el<HTMLButtonElement>("btnConnect");
const btnDisconnect   = el<HTMLButtonElement>("btnDisconnect");

const btnViz2d        = el<HTMLButtonElement>("btnViz2d");
const btnVizWebGL     = el<HTMLButtonElement>("btnVizWebGL");
const btnVizWebGPU    = el<HTMLButtonElement>("btnVizWebGPU");

const btnOpenBrowser  = el<HTMLButtonElement>("btnOpenBrowser");
const btnCopyUrl      = el<HTMLButtonElement>("btnCopyUrl");

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatUptime(seconds: number): string {
  if (seconds < 60)   return `${seconds} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} m ${seconds % 60} s`;
  return `${Math.floor(seconds / 3600)} h ${Math.floor((seconds % 3600) / 60)} m`;
}

function setConnecting(connecting: boolean): void {
  btnConnect.disabled    = connecting;
  btnDisconnect.disabled = connecting;
  btnConnect.textContent = connecting ? "⏳ Connecting..." : "⚡ Connect";
}

// ─── Status rendering ─────────────────────────────────────────────────────────

function applyStatus(status: ServerStatus): void {
  const connected = status.plcConnected;

  plcDot.classList.toggle("connected", connected);
  plcDot.classList.toggle("pulse", !connected);
  plcStatus.textContent = connected ? "Connected to PLC" : "Disconnected";

  plcHostLabel.textContent = status.plcHost;
  wsPort.textContent       = String(status.wsPort);
  httpPort.textContent     = String(status.httpPort);
  clientCount.textContent  = String(status.connectedBrowserClients);

  const uptimeStr = formatUptime(status.uptime);
  uptime.textContent      = uptimeStr;
  footerUptime.textContent = `uptime: ${uptimeStr}`;

  if (status.plcData) {
    dataStatus.textContent = status.plcData.status !== undefined ? String(status.plcData.status) : "—";
    dataClock.textContent  = status.plcData.clock  !== undefined ? String(status.plcData.clock)  : "—";
    dataPos.textContent    = status.plcData.pos    !== undefined ? String(status.plcData.pos)    : "—";
  }

  serverUrl.textContent = status.serverUrl;

  // Pre-fill IP field with current host if the user hasn't typed anything
  if (!inputHost.value || inputHost.value === inputHost.defaultValue) {
    inputHost.value = status.plcHost;
  }

  // Reset connecting state once we know the server responded
  setConnecting(false);
}

// ─── PLC connect / disconnect ──────────────────────────────────────────────────

btnConnect.addEventListener("click", async () => {
  const host = inputHost.value.trim();
  const port = parseInt(inputPort.value, 10) || 102;

  if (!host) {
    inputHost.focus();
    return;
  }

  setConnecting(true);
  try {
    await window.electronAPI.connectPLC(host, port);
  } catch (err) {
    console.error("Connect error:", err);
    setConnecting(false);
  }
});

btnDisconnect.addEventListener("click", async () => {
  btnDisconnect.disabled = true;
  try {
    await window.electronAPI.disconnectPLC();
  } finally {
    btnDisconnect.disabled = false;
  }
});

// ─── Visualization buttons ────────────────────────────────────────────────────

btnViz2d.addEventListener("click",     () => window.electronAPI.openVisualization("2d"));
btnVizWebGL.addEventListener("click",  () => window.electronAPI.openVisualization("webgl"));
btnVizWebGPU.addEventListener("click", () => window.electronAPI.openVisualization("webgpu"));

// ─── LAN buttons ──────────────────────────────────────────────────────────────

btnOpenBrowser.addEventListener("click", () => {
  const url = serverUrl.textContent ?? `http://localhost:3000/public/`;
  window.electronAPI.openBrowser(url);
});

btnCopyUrl.addEventListener("click", async () => {
  const url = serverUrl.textContent ?? "";
  try {
    await navigator.clipboard.writeText(url);
    const original = btnCopyUrl.textContent!;
    btnCopyUrl.textContent = "✅ Copied!";
    setTimeout(() => { btnCopyUrl.textContent = original; }, 1500);
  } catch {
    console.warn("Clipboard not available");
  }
});

// ─── IPC bootstrap ────────────────────────────────────────────────────────────

window.electronAPI.getStatus().then((status) => {
  if (status) applyStatus(status);
});

window.electronAPI.onStatus((status) => {
  applyStatus(status);
});
