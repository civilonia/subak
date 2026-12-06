#!/usr/bin/env node
/**
 * Command-line entry point for running a simulation from a SUBI v1 file and saving a SUBO v1 recording.
 * With no arguments or with `--help`, prints usage. Failures print a message to standard error
 * and set the exit code to 1.
 *
 * @example
 * ```sh
 * subak input.bin --output output.bin
 * ```
 */
import { constants as bufferConstants } from "node:buffer";
import { constants as fileConstants, createWriteStream } from "node:fs";
import { lstat, mkdtemp, open, rename, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
	decodeSimulationInput,
	encodeOutputFrame,
	encodeOutputHeader,
	inputByteLength,
	outputFrameByteLength,
} from "./binary.ts";
import { initialize, transition } from "./transition.ts";

const usage = "Usage: subak [--help]\n       subak <input-file> --output <output-file>\n";

/**
 * Checks the input file and output destination, then reads the input bytes.
 * @param inputPath Path to the regular input file.
 * @param outputPath Destination path. An existing entry must be a regular file distinct from the input.
 * @param byteLength Expected input file size in bytes.
 * @returns The bytes read from the input file.
 * @throws {TypeError} If the input or an existing output is not a regular file.
 * @throws {RangeError} If the input file size differs from the expected length.
 * @throws {Error} If both paths refer to the same file or a filesystem operation fails.
 */
async function readInput(inputPath: string, outputPath: string, byteLength: number): Promise<Uint8Array> {
	// On POSIX, opening a FIFO without O_NONBLOCK can wait for a writer before stat runs.
	const file = await open(inputPath, fileConstants.O_RDONLY | (fileConstants.O_NONBLOCK ?? 0));
	try {
		const input = await file.stat({ bigint: true });
		if (!input.isFile()) {
			throw new TypeError("The input must be a regular file.");
		}
		if (input.size !== BigInt(byteLength)) {
			throw new RangeError(`The input must be a SUBI file of exactly ${byteLength} bytes.`);
		}
		const output = await lstat(outputPath, { bigint: true }).catch((error: unknown) => {
			if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {
				throw error;
			}
		});
		if (output) {
			if (!output.isFile()) {
				throw new TypeError("The existing output path must be a regular file.");
			}
			if (input.dev === output.dev && input.ino === output.ino) {
				throw new Error("The input and output paths must refer to different files.");
			}
		}
		return await file.readFile();
	} finally {
		await file.close();
	}
}

/**
 * Runs the configured simulation and streams its recording to a temporary file.
 * Publishes the recording at the destination after the stream finishes.
 * @param inputPath Path to the SUBI v1 input file.
 * @param outputPath Path for the completed SUBO v1 recording.
 * @returns A promise that resolves after the recording is published and temporary files are cleaned up.
 * @throws {Error} If input validation, simulation, or writing the recording fails.
 */
async function run(inputPath: string, outputPath: string): Promise<void> {
	const { config, cycleCount } = decodeSimulationInput(await readInput(inputPath, outputPath, inputByteLength));
	const latticeSize = config.latticeSize.value;
	if (outputFrameByteLength(latticeSize) > bufferConstants.MAX_LENGTH) {
		throw new RangeError("A frame for this lattice size exceeds the maximum buffer length.");
	}

	/** Yields the header, the initial frame, and one frame per configured transition. */
	function* chunks(): Generator<Uint8Array> {
		let state = initialize(config);
		yield encodeOutputHeader(latticeSize, cycleCount + 1);
		yield encodeOutputFrame(state, 0);
		for (let turn = 1; turn <= cycleCount; turn += 1) {
			state = transition(state);
			yield encodeOutputFrame(state, turn);
		}
	}

	const temporaryDirectory = await mkdtemp(join(dirname(resolve(outputPath)), ".subak-"));
	const temporaryFile = join(temporaryDirectory, "output");
	try {
		await pipeline(Readable.from(chunks(), { objectMode: false }), createWriteStream(temporaryFile));
		await rename(temporaryFile, outputPath);
	} finally {
		await rm(temporaryDirectory, { recursive: true, force: true });
	}
}

const args = process.argv.slice(2);

if (args.length === 0 || (args.length === 1 && args[0] === "--help")) {
	process.stdout.write(usage);
} else if (args.length === 3 && args[1] === "--output" && args[0] && args[2] && !args[0].startsWith("-")) {
	try {
		await run(args[0], args[2]);
	} catch (error) {
		process.stderr.write(`subak: ${error instanceof Error ? error.message : String(error)}\n`);
		process.exitCode = 1;
	}
} else {
	process.stderr.write("Unsupported arguments. Run subak --help for usage.\n");
	process.exitCode = 1;
}
