const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const DESKTOP = path.join(ROOT, "desktop");

console.log("Step 1: Building Angular app...");
execSync("npm run build", {
  cwd: path.join(ROOT, "app"),
  stdio: "inherit",
});

console.log("Step 2: Copying Angular build to desktop/frontend...");
const angularSrc = path.join(ROOT, "app", "dist", "bitflix", "browser");
const angularDest = path.join(DESKTOP, "frontend");
fs.rmSync(angularDest, { recursive: true, force: true });
fs.cpSync(angularSrc, angularDest, { recursive: true });

console.log("Step 3: Copying API source files to desktop/api...");
const apiSrc = path.join(ROOT, "api");
const apiDest = path.join(DESKTOP, "api");
fs.rmSync(apiDest, { recursive: true, force: true });
fs.mkdirSync(apiDest, { recursive: true });

const apiFiles = ["server.js", "db.js", "userdb.js", "auth.js", "package.json"];
for (const file of apiFiles) {
  const src = path.join(apiSrc, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(apiDest, file));
  } else {
    console.warn(`Warning: ${file} not found in api/`);
  }
}

console.log("\nBuild preparation complete!");
console.log("Run one of the following to package:");
console.log("  npm run build:win   -- for Windows");
console.log("  npm run build:mac   -- for macOS");
console.log("  npm run build:linux -- for Linux");
