import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

const scratch = mkdtempSync(join(tmpdir(), "lab-thumbnails-"));
try {
  const output = join(scratch, "thumbs.json");
  const result = spawnSync(process.execPath, ["tools/lab/check-hosted.mjs"], {
    stdio: "inherit",
    env: { ...process.env, LAB_MODE: "desktop", LAB_THUMBNAILS: output },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = result.status || 1;
  else {
    const old = JSON.parse(readFileSync("tools/lab/thumbs.json", "utf8"));
    const next = JSON.parse(readFileSync(output, "utf8"));
    writeFileSync("tools/lab/thumbs.json", JSON.stringify({ ...old, ...next }));
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
