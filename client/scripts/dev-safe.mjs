import { existsSync, readdirSync, rmSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";

const lockDir = join(process.cwd(), "node_modules", ".vite", "lock");
const viteBin = join(process.cwd(), "node_modules", "vite", "bin", "vite.js");

// Clear only stale Vite command lock files; ignore missing paths.
if (existsSync(lockDir)) {
  for (const file of readdirSync(lockDir)) {
    const fullPath = join(lockDir, file);
    try {
      unlinkSync(fullPath);
    } catch {
      // Ignore files that may already be gone.
    }
  }

  // Remove empty lock dir if possible; silently ignore when still in use.
  try {
    rmSync(lockDir, { recursive: false, force: true });
  } catch {
    // No action needed.
  }
}

const viteArgs = [...process.argv.slice(2)];
const child = spawn(process.execPath, [viteBin, ...viteArgs], {
  stdio: "inherit",
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 1);
});
