import { spawn } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:3121";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3121"],
  { windowsHide: true, stdio: "ignore" },
);
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error("Server startup failed");
    if (
      await fetch(origin + "/terms")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await pause(500);
  }
  for (const [path, status] of [
    ["me", 401],
    ["admin", 401],
    ["promos", 200],
    ["doctor/checks", 401],
    ["public/intelligence?hub=vijayawada", 200],
  ]) {
    const response = await fetch(origin + "/api/" + path, {
      headers: { cookie: "v2=invalid-session" },
      signal: AbortSignal.timeout(20000),
    });
    console.log(path, response.status);
    assert.equal(response.status, status);
    const data = await response.json();
    if (path === "promos") assert.ok(Array.isArray(data));
    if (path.startsWith("public/")) assert.ok(data.updated && data.current);
  }
} finally {
  server.kill();
}
