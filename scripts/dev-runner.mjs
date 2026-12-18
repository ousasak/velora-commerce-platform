import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backendDir = path.join(rootDir, "backend");
const userDir = path.join(rootDir, "user-frontend");
const adminDir = path.join(rootDir, "admin-frontend");

const API_HOST = process.env.API_HOST || "127.0.0.1";
const API_PORT = process.env.API_PORT || "8000";
const USER_PORT = process.env.USER_PORT || "3000";
const ADMIN_PORT = process.env.ADMIN_PORT || "3011";

const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

/**
 * Find a PHP >= 8.4 binary so Laravel 13 runs even when default PATH php is 8.3.
 */
function resolvePhpBin() {
  const candidates = [
    process.env.PHP_BIN,
    "php",
    "/opt/homebrew/opt/php@8.4/bin/php",
    "/opt/homebrew/opt/php@8.5/bin/php",
    "/usr/local/opt/php@8.4/bin/php",
    "/usr/local/opt/php@8.5/bin/php",
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const versionId = execFileSync(candidate, ["-r", "echo PHP_VERSION_ID;"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      if (Number(versionId) >= 80400) {
        return candidate;
      }
    } catch {
      // Try next PHP candidate.
    }
  }

  console.error(
    "Error: PHP >= 8.4 is required by backend/composer.json, but no compatible binary was found. Set PHP_BIN=/path/to/php8.4."
  );
  process.exit(1);
}

/**
 * Resolve the Composer executable path so it runs under the selected PHP >= 8.4 binary.
 */
function resolveComposerPath() {
  const candidates = [
    process.env.COMPOSER_BIN,
    "/opt/homebrew/bin/composer",
    "/usr/local/bin/composer",
  ].filter(Boolean);

  try {
    const resolved = execFileSync("which", ["composer"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (resolved) candidates.unshift(resolved);
  } catch {
    // Fall back to known paths.
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  return null;
}

function runSync(cmd, args, cwd = rootDir, onErrorHint = null) {
  try {
    execFileSync(cmd, args, { cwd, stdio: "inherit" });
  } catch (error) {
    if (error?.signal === "SIGINT" || error?.signal === "SIGTERM") {
      process.exit(0);
    }
    if (onErrorHint) {
      console.error(onErrorHint);
    }
    process.exit(typeof error?.status === "number" ? error.status : 1);
  }
}

function runComposer(args) {
  const phpBin = resolvePhpBin();
  const composerPath = resolveComposerPath();
  if (composerPath) {
    runSync(phpBin, [composerPath, ...args], backendDir);
    return;
  }
  runSync("composer", args, backendDir);
}

function runArtisan(args) {
  const phpBin = resolvePhpBin();
  runSync(phpBin, ["artisan", ...args], backendDir);
}

function ensureEnvFile(targetRel, templateRel) {
  const target = path.join(rootDir, targetRel);
  const template = path.join(rootDir, templateRel);
  if (!fs.existsSync(target) && fs.existsSync(template)) {
    fs.copyFileSync(template, target);
    console.log(`Created ${targetRel} from ${templateRel}`);
  }
}

function hasAppKey() {
  const envPath = path.join(backendDir, ".env");
  if (!fs.existsSync(envPath)) return false;
  const content = fs.readFileSync(envPath, "utf8");
  return /^APP_KEY=base64:.+/m.test(content);
}

/**
 * Spawn multiple long-running services with prefixed logs and coordinated shutdown.
 */
function runConcurrent(services) {
  const children = [];
  let shuttingDown = false;

  const stopAll = (signal = "SIGTERM") => {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) {
      if (!child.killed) {
        child.kill(signal);
      }
    }
  };

  const pipePrefixed = (stream, label, color, target) => {
    let buffer = "";
    stream.on("data", (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        target.write(`${color}[${label}]\x1b[0m ${line}\n`);
      }
    });
    stream.on("end", () => {
      if (buffer) {
        target.write(`${color}[${label}]\x1b[0m ${buffer}\n`);
      }
    });
  };

  for (const svc of services) {
    const child = spawn(svc.cmd, svc.args, {
      cwd: svc.cwd,
      env: { ...process.env, ...svc.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    children.push(child);
    pipePrefixed(child.stdout, svc.name, svc.color, process.stdout);
    pipePrefixed(child.stderr, svc.name, svc.color, process.stderr);

    child.on("exit", (code) => {
      if (!shuttingDown) {
        console.error(`[${svc.name}] exited with code ${code ?? 0}`);
        stopAll("SIGTERM");
        process.exit(code ?? 0);
      }
    });
  }

  process.on("SIGINT", () => {
    stopAll("SIGINT");
    process.exit(0);
  });
  process.on("SIGTERM", () => {
    stopAll("SIGTERM");
    process.exit(0);
  });
}

function serviceSpec(name) {
  if (name === "api") {
    const phpBin = resolvePhpBin();
    return {
      name: "api",
      color: "\x1b[36m",
      cmd: phpBin,
      args: ["artisan", "serve", `--host=${API_HOST}`, `--port=${API_PORT}`],
      cwd: backendDir,
    };
  }
  if (name === "user") {
    return {
      name: "user",
      color: "\x1b[32m",
      cmd: npmCmd,
      args: ["run", "dev", "--", "--port", USER_PORT],
      cwd: userDir,
    };
  }
  if (name === "admin") {
    return {
      name: "admin",
      color: "\x1b[35m",
      cmd: npmCmd,
      args: ["run", "dev", "--", "--port", ADMIN_PORT],
      cwd: adminDir,
    };
  }
  throw new Error(`Unknown service: ${name}`);
}

const [, , command = "help", ...rest] = process.argv;

switch (command) {
  case "api": {
    const phpBin = resolvePhpBin();
    runSync(
      phpBin,
      ["artisan", "serve", `--host=${API_HOST}`, `--port=${API_PORT}`],
      backendDir,
      `Tip: If port ${API_PORT} is already in use, run "make clean-ports" or pass API_PORT=<port>.`
    );
    break;
  }
  case "user":
  case "storefront":
    runSync(
      npmCmd,
      ["run", "dev", "--", "--port", USER_PORT],
      userDir,
      `Tip: If port ${USER_PORT} is already in use, run "make clean-ports" or pass USER_PORT=<port>.`
    );
    break;
  case "admin":
    runSync(
      npmCmd,
      ["run", "dev", "--", "--port", ADMIN_PORT],
      adminDir,
      `Tip: If port ${ADMIN_PORT} is already in use, run "make clean-ports" or pass ADMIN_PORT=<port>.`
    );
    break;
  case "dev":
    runConcurrent([serviceSpec("api"), serviceSpec("user")]);
    break;
  case "dev:all":
    runConcurrent([serviceSpec("api"), serviceSpec("user"), serviceSpec("admin")]);
    break;
  case "install":
    runComposer(["install", "--no-interaction"]);
    runSync(npmCmd, ["install"], userDir);
    runSync(npmCmd, ["install"], adminDir);
    break;
  case "setup":
    ensureEnvFile("backend/.env", "backend/.env.example");
    ensureEnvFile("user-frontend/.env.local", "user-frontend/.env.example");
    ensureEnvFile("admin-frontend/.env.local", "admin-frontend/.env.example");
    runComposer(["install", "--no-interaction"]);
    runSync(npmCmd, ["install"], userDir);
    runSync(npmCmd, ["install"], adminDir);
    if (!hasAppKey()) {
      runArtisan(["key:generate", "--ansi"]);
    }
    runArtisan(["migrate"]);
    runArtisan(["db:seed", "--class=LocalDevSeeder"]);
    break;
  case "artisan":
    runArtisan(rest);
    break;
  default:
    console.error(`Unknown dev-runner command: ${command}`);
    process.exit(1);
}
