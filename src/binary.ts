import {
	Harvest,
	LatticeSize,
	PestOffset,
	PestRadius,
	PestWeight,
	RandomUpdateFraction,
	Seed,
	WaterWeight,
	type SimulationConfig,
	type SimulationState,
} from "./model.ts";
import { majority, maximum, minority, random } from "./transition.ts";

const inputMagic = [0x53, 0x55, 0x42, 0x49]; // SUBI
const outputMagic = [0x53, 0x55, 0x42, 0x4f]; // SUBO
const formatVersion = 1;
const littleEndian = true;
const maxUint32 = 0xffff_ffff;
const MAX_CYCLE_COUNT = 10_000;
const decisionRules = [maximum, majority, minority, random];

/** The exact size in bytes of a SUBI v1 input file. */
export const inputByteLength = 67;
const outputHeaderByteLength = 14;
const turnByteLength = 4;
const harvestByteLength = 8;

/** Settings and run length for a simulation started from its configured seed. */
export type SimulationInput = Readonly<{
	/** The simulation configuration, including its initial seed. */
	config: SimulationConfig;
	/** The number of transitions after initialization, from 0 through 10,000 inclusive. */
	cycleCount: number;
}>;

function requireInteger(value: number, minimum: number, maximum: number, name: string): void {
	if (!Number.isInteger(value) || value < minimum || value > maximum) {
		throw new RangeError(`${name} must be an integer between ${minimum} and ${maximum}.`);
	}
}

/**
 * Decodes a SUBI v1 file using little-endian numeric fields and validates the configuration.
 * @param bytes A byte array or subarray containing exactly one complete input file.
 * @returns The decoded configuration and the number of transitions to run.
 * @throws {TypeError} If the file identifier is not `SUBI`.
 * @throws {RangeError} If the byte length, format version, decision rule ID, or a numeric field is invalid.
 */
export function decodeSimulationInput(bytes: Uint8Array): SimulationInput {
	if (bytes.byteLength !== inputByteLength) {
		throw new RangeError(`A SUBI v1 input must contain exactly ${inputByteLength} bytes.`);
	}
	if (!inputMagic.every((byte, index) => bytes[index] === byte)) {
		throw new TypeError("Invalid input file identifier. Expected SUBI.");
	}
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	if (view.getUint16(4, littleEndian) !== formatVersion) {
		throw new RangeError("Unsupported SUBI format version.");
	}
	const decisionRule = decisionRules[view.getUint8(14)];
	if (!decisionRule) {
		throw new RangeError("Unknown decision rule ID.");
	}
	const config: SimulationConfig = Object.freeze({
		latticeSize: new LatticeSize(view.getUint32(6, littleEndian)),
		seed: new Seed(view.getUint32(10, littleEndian)),
		decisionRule,
		randomUpdateFraction: new RandomUpdateFraction(view.getFloat64(15, littleEndian)),
		baseHarvest: new Harvest(view.getFloat64(23, littleEndian)),
		pestRadius: new PestRadius(view.getFloat64(31, littleEndian)),
		pestWeight: new PestWeight(view.getFloat64(39, littleEndian)),
		waterWeight: new WaterWeight(view.getFloat64(47, littleEndian)),
		pestOffset: new PestOffset(view.getFloat64(55, littleEndian)),
	});
	const cycleCount = view.getUint32(63, littleEndian);
	requireInteger(cycleCount, 0, MAX_CYCLE_COUNT, "The cycle count");
	return { config, cycleCount };
}

/**
 * Encodes a complete SUBI v1 input file with packed, little-endian numeric fields.
 * @param input The validated configuration and the number of transitions after initialization.
 * @returns A 67-byte array beginning with the `SUBI` file identifier.
 * @throws {TypeError} If the configuration uses a decision rule other than maximum, majority, minority, or random.
 * @throws {RangeError} If the cycle count is not an integer from 0 through 10,000.
 */
export function encodeSimulationInput({ config, cycleCount }: SimulationInput): Uint8Array {
	requireInteger(cycleCount, 0, MAX_CYCLE_COUNT, "The cycle count");
	const decisionRuleId = decisionRules.indexOf(config.decisionRule);
	if (decisionRuleId === -1) {
		throw new TypeError("SUBI v1 requires a built-in decision rule.");
	}
	const bytes = new Uint8Array(inputByteLength);
	bytes.set(inputMagic);
	const view = new DataView(bytes.buffer);
	view.setUint16(4, formatVersion, littleEndian);
	view.setUint32(6, config.latticeSize.value, littleEndian);
	view.setUint32(10, config.seed.value, littleEndian);
	view.setUint8(14, decisionRuleId);
	view.setFloat64(15, config.randomUpdateFraction.value, littleEndian);
	view.setFloat64(23, config.baseHarvest.value, littleEndian);
	view.setFloat64(31, config.pestRadius.value, littleEndian);
	view.setFloat64(39, config.pestWeight.value, littleEndian);
	view.setFloat64(47, config.waterWeight.value, littleEndian);
	view.setFloat64(55, config.pestOffset.value, littleEndian);
	view.setUint32(63, cycleCount, littleEndian);
	return bytes;
}

/**
 * Computes the size of a single SUBO v1 frame, excluding the file header.
 * @param latticeSize The side length of the square lattice, as an unsigned 32-bit integer of at least 2.
 * @returns Four bytes for the turn plus nine bytes per cell.
 * @throws {RangeError} If the lattice size is invalid or the frame size exceeds the safe integer range.
 */
export function outputFrameByteLength(latticeSize: number): number {
	requireInteger(latticeSize, 2, maxUint32, "The lattice size");
	const length = turnByteLength + latticeSize ** 2 * (1 + harvestByteLength);
	if (!Number.isSafeInteger(length)) {
		throw new RangeError("The output frame exceeds the supported integer range.");
	}
	return length;
}

/**
 * Encodes the SUBO v1 file identifier, version, lattice size, and frame count.
 * @param latticeSize The side length shared by all frames, as an unsigned 32-bit integer of at least 2.
 * @param frameCount The total number of frames, including turn 0, as a positive unsigned 32-bit integer.
 * @returns A 14-byte header with packed, little-endian numeric fields.
 * @throws {RangeError} If the lattice size or frame count is invalid, or the frame size exceeds the safe integer range.
 */
export function encodeOutputHeader(latticeSize: number, frameCount: number): Uint8Array {
	outputFrameByteLength(latticeSize);
	requireInteger(frameCount, 1, maxUint32, "The frame count");
	const bytes = new Uint8Array(outputHeaderByteLength);
	bytes.set(outputMagic);
	const view = new DataView(bytes.buffer);
	view.setUint16(4, formatVersion, littleEndian);
	view.setUint32(6, latticeSize, littleEndian);
	view.setUint32(10, frameCount, littleEndian);
	return bytes;
}

/**
 * Encodes a SUBO v1 frame with the turn number, all schedules, and all harvests in that order.
 * Multibyte fields use little-endian order. Both grids start at the lower-left cell and
 * advance from left to right within each row, then from bottom to top.
 * @param state The simulation state containing the schedule and harvest lattices for this frame.
 * @param turn The zero-based turn index, from 0 through `0xfffffffe`. Turn 0 stores the initial state.
 * @returns The frame bytes with a `uint32` turn, one `uint8` per schedule, and one `float64` per harvest.
 * @throws {RangeError} If the turn, lattice size, or schedule value is invalid, the frame is too large, or a harvest is not finite.
 */
export function encodeOutputFrame(state: SimulationState, turn: number): Uint8Array {
	requireInteger(turn, 0, maxUint32 - 1, "The turn number");
	const size = state.schedules.size;
	const bytes = new Uint8Array(outputFrameByteLength(size));
	const view = new DataView(bytes.buffer);
	view.setUint32(0, turn, littleEndian);
	const harvestOffset = turnByteLength + size * size;
	for (let y = 0; y < size; y += 1) {
		for (let x = 0; x < size; x += 1) {
			const coordinate = { x, y };
			const schedule = state.schedules.getCell(coordinate).value;
			const harvest = state.harvests.getCell(coordinate).value;
			requireInteger(schedule, 0, 3, "The schedule");
			if (!Number.isFinite(harvest)) {
				throw new RangeError(`Non-finite harvest at cell (${x}, ${y}).`);
			}
			const index = y * size + x;
			bytes[turnByteLength + index] = schedule;
			view.setFloat64(harvestOffset + index * harvestByteLength, harvest, littleEndian);
		}
	}
	return bytes;
}
