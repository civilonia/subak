import { spawnSync } from "node:child_process";
import process from "node:process";
import { expect, test } from "vitest";

test("the library entry point can be imported by package name", () => {
  const result = spawnSync(
    process.execPath,
    ["--input-type=module", "--eval", 'await import("@civilonia/subak")'],
    { encoding: "utf8" },
  );

  expect(result.status, result.error?.message ?? result.stderr).toBe(0);
});

test("the command prints usage when asked for help", () => {
  const result = spawnSync(process.execPath, ["dist/cli.js", "--help"], {
    encoding: "utf8",
  });

  expect(result.status, result.error?.message ?? result.stderr).toBe(0);
  expect(result.stdout).toContain("Usage: subak [--help]");
});

test("the command rejects unsupported arguments", () => {
  const result = spawnSync(process.execPath, ["dist/cli.js", "--unknown"], {
    encoding: "utf8",
  });

  expect(result.status, result.error?.message ?? result.stderr).toBe(1);
  expect(result.stderr).toContain("Unsupported arguments.");
});
