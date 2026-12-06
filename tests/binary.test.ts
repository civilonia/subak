import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { expect, test } from "vitest";
import { Harvest, LatticeSize, PestRadius, decodeSimulationInput, encodeSimulationInput, initialize, maximum } from "../src/index.ts";

function inputFixture(latticeSize = 2, cycleCount = 1) {
	const bytes = Buffer.alloc(67);
	bytes.write("SUBI");
	bytes.writeUInt16LE(1, 4);
	bytes.writeUInt32LE(latticeSize, 6);
	bytes.writeUInt32LE(42, 10);
	bytes.writeUInt8(0, 14);
	bytes.writeDoubleLE(0, 15);
	bytes.writeDoubleLE(5, 23);
	bytes.writeDoubleLE(2, 31);
	bytes.writeDoubleLE(0.5, 39);
	bytes.writeDoubleLE(50, 47);
	bytes.writeDoubleLE(0.1, 55);
	bytes.writeUInt32LE(cycleCount, 63);
	return bytes;
}

test("SUBI v1 round-trips a byte fixture and rejects invalid input fields", () => {
	const bytes = inputFixture();
	const withPrefix = Buffer.concat([Buffer.from([255]), bytes]);
	const decoded = decodeSimulationInput(withPrefix.subarray(1));
	expect(decoded.config.latticeSize).toBeInstanceOf(LatticeSize);
	expect(decoded.config.baseHarvest).toBeInstanceOf(Harvest);
	expect(decoded.config.pestRadius).toBeInstanceOf(PestRadius);
	expect(decoded.config.decisionRule).toBe(maximum);
	expect(Buffer.from(encodeSimulationInput(decoded))).toEqual(bytes);
	expect(() => decodeSimulationInput(bytes.subarray(0, 66))).toThrow(RangeError);
	bytes.writeUInt16LE(2, 4);
	expect(() => decodeSimulationInput(bytes)).toThrow(/version/);
	bytes.writeUInt16LE(1, 4);
	bytes.writeUInt8(4, 14);
	expect(() => decodeSimulationInput(bytes)).toThrow(/decision rule ID/);
	bytes.writeUInt8(0, 14);
	bytes.writeDoubleLE(Number.NaN, 55);
	expect(() => decodeSimulationInput(bytes)).toThrow(/finite/);
});

test("SUBI validates the maximum lattice size and cycle count independently", () => {
	const bytes = inputFixture(500, 10_000);
	const input = decodeSimulationInput(bytes);
	expect(input.config.latticeSize.value).toBe(500);
	expect(input.cycleCount).toBe(10_000);
	expect(Buffer.from(encodeSimulationInput(input))).toEqual(bytes);
	expect(() => decodeSimulationInput(inputFixture(501, 10_000))).toThrow(/lattice size/);
	expect(() => decodeSimulationInput(inputFixture(500, 10_001))).toThrow(/cycle count/);
	expect(() => encodeSimulationInput({ ...input, cycleCount: 10_001 })).toThrow(/cycle count/);
});

test("SUBI accepts a pest radius up to 5 including fractional values", () => {
	const bytes = inputFixture();
	for (const radius of [4.5, 5]) {
		bytes.writeDoubleLE(radius, 31);
		const input = decodeSimulationInput(bytes);
		expect(input.config.pestRadius.value).toBe(radius);
		expect(Buffer.from(encodeSimulationInput(input))).toEqual(bytes);
	}
	bytes.writeDoubleLE(5.01, 31);
	expect(() => decodeSimulationInput(bytes)).toThrow(/pest radius/);
});

test.each(["src/cli.ts", "dist/cli.js"])("%s replaces a regular output file with a complete SUBO recording", (cli) => {
	const directory = mkdtempSync(join(tmpdir(), "subak-test-"));
	try {
		const input = join(directory, "input.bin");
		const output = join(directory, "output.bin");
		const bytes = inputFixture();
		writeFileSync(input, bytes);
		writeFileSync(output, "previous output");
		const result = spawnSync(process.execPath, [cli, input, "--output", output], {
			encoding: "utf8",
			timeout: 10000,
		});
		expect(result.error).toBeUndefined();
		expect(result.status, result.stderr).toBe(0);
		const recording = readFileSync(output);
		expect(recording.length).toBe(94);
		expect(recording.toString("ascii", 0, 4)).toBe("SUBO");
		expect(recording.readUInt16LE(4)).toBe(1);
		expect(recording.readUInt32LE(6)).toBe(2);
		expect(recording.readUInt32LE(10)).toBe(2);

		const first = initialize(decodeSimulationInput(bytes).config);
		for (let turn = 0; turn < 2; turn += 1) {
			const offset = 14 + turn * 40;
			expect(recording.readUInt32LE(offset)).toBe(turn);
			const schedules = [...recording.subarray(offset + 4, offset + 8)];
			for (const [cell, schedule] of schedules.entries()) {
				expect(schedule).toBeLessThanOrEqual(3);
				if (turn === 0) {
					expect(schedule).toBe(first.schedules.getCell({ x: cell % 2, y: Math.floor(cell / 2) }).value);
				}
				const count = schedules.filter((other) => other === schedule).length;
				const expected = 5 - 0.5 / (0.1 + (count - 1) / 3) - 50 * count / 4;
				expect(recording.readDoubleLE(offset + 8 + 8 * cell)).toBeCloseTo(expected);
			}
		}
		expect(readFileSync(input)).toEqual(bytes);
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
});

test("the CLI writes turns 0 through 10,000 for 10,000 cycles", () => {
	const directory = mkdtempSync(join(tmpdir(), "subak-test-"));
	try {
		const input = join(directory, "input.bin");
		const output = join(directory, "output.bin");
		writeFileSync(input, inputFixture(2, 10_000));
		const result = spawnSync(process.execPath, ["dist/cli.js", input, "--output", output], {
			encoding: "utf8",
			timeout: 10000,
		});
		expect(result.error).toBeUndefined();
		expect(result.status, result.stderr).toBe(0);
		const recording = readFileSync(output);
		expect(recording.readUInt32LE(10)).toBe(10_001);
		expect(recording.length).toBe(14 + 10_001 * 40);
		expect(recording.readUInt32LE(14)).toBe(0);
		expect(recording.readUInt32LE(14 + 10_000 * 40)).toBe(10_000);
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
});

test.skipIf(process.platform === "win32")("the CLI rejects a FIFO without waiting for a writer", () => {
	const directory = mkdtempSync(join(tmpdir(), "subak-test-"));
	try {
		const input = join(directory, "input.fifo");
		const output = join(directory, "output.bin");
		const fifo = spawnSync("mkfifo", [input], { encoding: "utf8", timeout: 5000 });
		expect(fifo.error).toBeUndefined();
		expect(fifo.status, fifo.stderr).toBe(0);

		const result = spawnSync(process.execPath, ["dist/cli.js", input, "--output", output], {
			encoding: "utf8",
			timeout: 5000,
		});
		expect(result.error).toBeUndefined();
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("The input must be a regular file.");
		expect(existsSync(output)).toBe(false);
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
});

test.skipIf(process.platform === "win32")("the CLI rejects an existing output FIFO and leaves it intact", () => {
	const directory = mkdtempSync(join(tmpdir(), "subak-test-"));
	try {
		const input = join(directory, "input.bin");
		const output = join(directory, "output.fifo");
		writeFileSync(input, inputFixture());
		const fifo = spawnSync("mkfifo", [output], { encoding: "utf8", timeout: 5000 });
		expect(fifo.error).toBeUndefined();
		expect(fifo.status, fifo.stderr).toBe(0);

		const result = spawnSync(process.execPath, ["dist/cli.js", input, "--output", output], {
			encoding: "utf8",
			timeout: 5000,
		});
		expect(result.error).toBeUndefined();
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("The existing output path must be a regular file.");
		expect(lstatSync(output).isFIFO()).toBe(true);
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
});
