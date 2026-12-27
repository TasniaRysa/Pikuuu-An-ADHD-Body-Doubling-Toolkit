const { app, BrowserWindow, screen } = require("electron");

const APP_URL = process.env.PINKU_URL || "http://localhost:5173";
const BAR = { width: 720, height: 56 };

// Grey slim strip, plus dragging for the frameless window.
const BAR_CSS = `
body.floating-bar-window .floating-bar {
  -webkit-app-region: drag;
  background: linear-gradient( #dda7d2 , #e8bacf, #ebd2e3);
  color: #180909; text-shadow: 0 1px 2px #0006; gap: 10px;
}
body.floating-bar-window .floating-bar-text span { color: #281a27; }
body.floating-bar-window .floating-bar button {
  -webkit-app-region: no-drag;
  background: transparent; border-color: transparent; box-shadow: none; color: #2c1d29;
}
body.floating-bar-window .floating-bar button:hover:not(:disabled) { background: #2a162640; }
`;

function createWindow() {
  const main = new BrowserWindow({
    width: 1200,
    height: 800,
    autoHideMenuBar: true,
    webPreferences: { backgroundThrottling: false }, // timer keeps ticking when minimized
  });

  main.webContents.setWindowOpenHandler(({ frameName }) => {
    if (frameName === "pinku-main") {
      if (main.isMinimized()) main.restore();
      main.show();
      main.focus();
    }
    if (frameName !== "pinku-bar") return { action: "deny" };
    const area = screen.getPrimaryDisplay().workArea;
    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        ...BAR,
        x: Math.round(area.x + (area.width - BAR.width) / 2),
        y: area.y,
        frame: false,
        resizable: false,
        maximizable: false,
        minimizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
      },
    };
  });

  main.webContents.on("did-create-window", (bar) => {
    bar.setAlwaysOnTop(true, "screen-saver");
    bar.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    bar.webContents.insertCSS(BAR_CSS);
  });

  main.loadURL(APP_URL).catch(() => {
    console.error(`Could not open ${APP_URL}. Start "npm run dev" and "npm run dev:api" first.`);
  });
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());