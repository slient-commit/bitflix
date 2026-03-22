const { app, BrowserWindow, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const { fork } = require("child_process");

let mainWindow = null;
let serverProcess = null;
let serverPort = null;

const isDev = !app.isPackaged;

function getUserDataPath(filename) {
  return path.join(app.getPath("userData"), filename);
}

// Get database paths — dev uses api/ directly, production copies to userData
function getDbPath(filename) {
  if (isDev) {
    return path.join(__dirname, "..", "api", filename);
  }
  return getUserDataPath(filename);
}

// Copy database files to userData on first run (production only)
async function initializeDatabases() {
  if (isDev) return; // Dev mode uses api/ databases directly

  const dbFiles = [
    { src: "db/bitflix.db", dest: "bitflix.db" },
    { src: "db/users.db", dest: "users.db" },
  ];

  const copies = [];
  for (const { src, dest } of dbFiles) {
    const destPath = getUserDataPath(dest);
    if (!fs.existsSync(destPath)) {
      const srcPath = path.join(process.resourcesPath, src);
      if (fs.existsSync(srcPath)) {
        console.log(`Copying ${src} to ${destPath}...`);
        copies.push(fs.promises.copyFile(srcPath, destPath));
      } else {
        console.error(`Source database not found: ${srcPath}`);
      }
    }
  }

  if (copies.length > 0) {
    await Promise.all(copies);
    console.log("Database initialization complete.");
  }
}

function getStaticDir() {
  if (isDev) {
    return path.join(__dirname, "..", "app", "dist", "bitflix", "browser");
  }
  return path.join(__dirname, "frontend");
}

function getServerPath() {
  if (isDev) {
    return path.join(__dirname, "..", "api", "server.js");
  }
  // asarUnpack puts api/ outside the asar at app.asar.unpacked/api/
  return path.join(__dirname, "api", "server.js");
}

// Start the Express API server as a child process
function startServer() {
  return new Promise((resolve, reject) => {
    const serverPath = getServerPath();

    const env = {
      ...process.env,
      BITFLIX_DB_PATH: getDbPath("bitflix.db"),
      BITFLIX_USERS_DB_PATH: getDbPath("users.db"),
      BITFLIX_TEMP_DIR: path.join(app.getPath("userData"), "temp"),
      BITFLIX_STATIC_DIR: getStaticDir(),
      BITFLIX_PORT: "0", // OS assigns free port
    };

    // Dev: use system node (matches api/node_modules native builds)
    // Production: use Electron's node (matches desktop/node_modules rebuilt for Electron)
    const forkOptions = {
      env,
      stdio: ["pipe", "pipe", "pipe", "ipc"],
    };

    if (isDev) {
      forkOptions.execPath = "node";
    } else {
      env.ELECTRON_RUN_AS_NODE = "1";
    }

    serverProcess = fork(serverPath, [], forkOptions);

    serverProcess.stdout.on("data", (data) => {
      console.log(`[API] ${data.toString().trim()}`);
    });

    serverProcess.stderr.on("data", (data) => {
      console.error(`[API] ${data.toString().trim()}`);
    });

    serverProcess.on("message", (msg) => {
      if (msg.type === "server-ready") {
        serverPort = msg.port;
        resolve(msg.port);
      }
    });

    serverProcess.on("error", (err) => {
      reject(new Error(`Failed to start server: ${err.message}`));
    });

    serverProcess.on("exit", (code) => {
      if (code !== 0 && code !== null) {
        console.error(`Server exited with code ${code}`);
      }
    });

    // Timeout if server doesn't start within 30 seconds
    setTimeout(() => {
      reject(new Error("Server startup timed out"));
    }, 30000);
  });
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    title: "Bitflix",
    backgroundColor: "#141414",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
    autoHideMenuBar: true,
    show: false,
  });

  mainWindow.loadURL(`http://localhost:${port}`);

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  if (isDev) {
    // mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(async () => {
  try {
    await initializeDatabases();
    const port = await startServer();
    createWindow(port);
  } catch (err) {
    dialog.showErrorBox("Startup Error", err.message);
    app.quit();
  }
});

app.on("window-all-closed", () => {
  if (serverProcess) {
    serverProcess.kill();
  }
  app.quit();
});

app.on("before-quit", () => {
  if (serverProcess) {
    serverProcess.kill();
  }
});

app.on("activate", () => {
  if (mainWindow === null && serverPort) {
    createWindow(serverPort);
  }
});
