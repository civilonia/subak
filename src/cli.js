#!/usr/bin/env node
import process from "node:process";

const args = process.argv.slice(2);

if (args.length === 0 || (args.length === 1 && args[0] === "--help")) {
  process.stdout.write("Usage: subak [--help]\n");
} else {
  process.stderr.write("Unsupported arguments. Run subak --help for usage.\n");
  process.exitCode = 1;
}
