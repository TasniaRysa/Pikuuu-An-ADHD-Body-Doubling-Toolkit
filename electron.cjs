const { app, BrowserWindow, screen } = require("electron");

const APP_URL = process.env.PINKU_URL || "http://localhost:5173";
// Taller and wider than the bar itself: room for the mascot and the cheer message.
const BAR = { width: 864, height: 116 };

// Same pink pill as the in-app bar, floating on a see-through window.
const BAR_CSS = `
:root, html, body.floating-bar-window { background: transparent !important; min-width: 0; min-height: 0; }
body.floating-bar-window .floating-bar {
  -webkit-app-region: drag;
  width: calc(100% - 44px); height: 58px; margin: 14px 10px 0 34px; padding: 8px 14px 8px 68px;
  border: 1px solid #ffe6f3; border-radius: 18px;
  box-shadow: inset 0 1px 2px #fff, inset 0 -2px 5px #7b345a40, 0 4px 9px #4c254040;
}
body.floating-bar-window .floating-bar-mascot { left: -30px; max-height: none; }
body.floating-bar-window .floating-bar button { -webkit-app-region: no-drag; }
body.floating-bar-window .floating-bar-message { top: calc(100% + 3px); bottom: auto; left: 68px; padding: 3px 12px; }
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
        transparent: true,
        backgroundColor: "#00000000",
        hasShadow: false,
        resizable: false,
        maximizable: false,
        minimizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
      },
    };
  });

  // Tell the page whether the app window is open (not minimised or hidden).
  const reportOpen = () => {
    const open = main.isVisible() && !main.isMinimized();
    main.webContents.executeJavaScript(
      `window.pinkuAppOpen = ${open}; window.dispatchEvent(new Event("pinku-app-window"));`,
    ).catch(() => {});
  };
  for (const name of ["minimize", "restore", "show", "hide"]) main.on(name, reportOpen);
  main.webContents.on("did-finish-load", reportOpen);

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