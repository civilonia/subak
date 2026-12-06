import {
	Harvest,
	Lattice,
	Schedule,
	SimulationState,
	schedules,
	type CellCoordinate,
	type CellObservation,
	type DecisionRule,
	type RandomState,
	type SimulationConfig,
} from "./model.ts";

/**
 * Keeps the focal cell's schedule unless a neighbor has a strictly higher harvest.
 * @param self The focal cell's current schedule and harvest.
 * @param neighbors The orthogonal neighbors within the lattice.
 * @param randomValue A value in `[0, 1)` used to choose among neighbors tied for the highest harvest.
 * @returns The focal schedule or the selected neighbor's schedule.
 */
export const maximum: DecisionRule = (self, neighbors, randomValue) => {
	const cells = [self, ...neighbors];
	const bestCell = cells.reduce((best, cell) => cell.harvest.value > best.harvest.value ? cell : best);
	if (bestCell === self) {
		return self.schedule;
	}
	const bestNeighbors = neighbors.filter((neighbor) => neighbor.harvest.value === bestCell.harvest.value);
	const index = Math.floor(randomValue * bestNeighbors.length);
	return bestNeighbors[index].schedule;
};

/**
 * Selects the most frequent schedule among the neighbors.
 * @param _self The focal cell, which is excluded from the count.
 * @param neighbors The orthogonal neighbors within the lattice.
 * @param randomValue A value in `[0, 1)` used to choose among schedules tied for the highest count.
 * @returns The selected schedule.
 */
export const majority: DecisionRule = (_self, neighbors, randomValue) => {
	const scheduleCounts = schedules.map((schedule) => ({
		schedule,
		count: neighbors.filter((neighbor) => neighbor.schedule.value === schedule.value).length,
	}));
	const highestCount = Math.max(...scheduleCounts.map(({ count }) => count));
	const candidates = scheduleCounts.filter(({ count }) => count === highestCount);
	return candidates[Math.floor(randomValue * candidates.length)].schedule;
};

/**
 * Selects the least frequent schedule that appears among the neighbors.
 * @param _self The focal cell, which is excluded from the count.
 * @param neighbors The orthogonal neighbors within the lattice.
 * @param randomValue A value in `[0, 1)` used to choose among schedules tied for the lowest positive count.
 * @returns The selected schedule.
 */
export const minority: DecisionRule = (_self, neighbors, randomValue) => {
	const scheduleCounts = schedules.map((schedule) => ({
		schedule,
		count: neighbors.filter((neighbor) => neighbor.schedule.value === schedule.value).length,
	}));
	const observedSchedules = scheduleCounts.filter(({ count }) => count > 0);
	const lowestCount = Math.min(...observedSchedules.map(({ count }) => count));
	const candidates = observedSchedules.filter(({ count }) => count === lowestCount);
	return candidates[Math.floor(randomValue * candidates.length)].schedule;
};

/**
 * Copies the schedule of a randomly selected neighbor.
 * @param _self The focal cell, which is excluded from the selection.
 * @param neighbors The orthogonal neighbors within the lattice.
 * @param randomValue A value in `[0, 1)` used to select a neighbor by index.
 * @returns The selected neighbor's schedule.
 */
export const random: DecisionRule = (_self, neighbors, randomValue) => {
	const index = Math.floor(randomValue * neighbors.length);
	return neighbors[index].schedule;
};

/** Starts or resumes a local Mulberry32 generator whose draws are in `[0, 1)`. */
function createRandom(initialState: RandomState) {
	let state = initialState;
	return {
		get state() {
			return state;
		},
		next() {
			// Mulberry32 accepts all unsigned 32-bit seed values, including zero.
			state = (state + 0x6d2b_79f5) >>> 0;
			let mixed = Math.imul(state ^ (state >>> 15), state | 1);
			mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
			return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x1_0000_0000;
		},
	};
}

/** Builds rows from bottom to top and fills each row from left to right. */
function makeRows<T>(size: number, cell: (x: number, y: number) => T): T[][] {
	return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => cell(x, y)));
}

/**
 * Counts schedule matches among other cells within the Euclidean radius and lattice bounds.
 * @returns The matching fraction of those cells, or zero if the neighborhood is empty.
 */
function pestMatchFraction(lattice: Lattice<Schedule>, x: number, y: number, radius: number): number {
	const reach = Math.floor(radius);
	const radiusSquared = radius ** 2;
	const schedule = lattice.getCell({ x, y }).value;
	let neighbors = 0;
	let matches = 0;
	for (let otherY = Math.max(0, y - reach); otherY <= Math.min(lattice.size - 1, y + reach); otherY += 1) {
		for (let otherX = Math.max(0, x - reach); otherX <= Math.min(lattice.size - 1, x + reach); otherX += 1) {
			const distanceSquared = (otherX - x) ** 2 + (otherY - y) ** 2;
			if (distanceSquared === 0 || distanceSquared > radiusSquared) {
				continue;
			}
			neighbors += 1;
			if (lattice.getCell({ x: otherX, y: otherY }).value === schedule) {
				matches += 1;
			}
		}
	}
	return neighbors === 0 ? 0 : matches / neighbors;
}

/**
 * Calculates harvests by subtracting local pest losses and lattice-wide water stress from the baseline.
 * The local match fraction excludes the focal cell. The lattice-wide fraction includes it.
 * @param lattice The irrigation schedules `C(t)` used for the harvest calculation.
 * @param config The experiment configuration containing the harvest parameters.
 * @returns The harvest lattice `H(t + 1)` with the same coordinates as the schedule lattice.
 * @throws {TypeError} If a cell in the input lattice is not a `Schedule`.
 * @throws {RangeError} If a calculated harvest is not finite.
 */
export function calculateHarvests(lattice: Lattice<Schedule>, config: SimulationConfig): Lattice<Harvest> {
	const size = lattice.size;
	const { baseHarvest, pestRadius, pestWeight, waterWeight, pestOffset } = config;
	const counts = [0, 0, 0, 0];
	for (let y = 0; y < size; y += 1) {
		for (let x = 0; x < size; x += 1) {
			const schedule = lattice.getCell({ x, y });
			if (!(schedule instanceof Schedule)) {
				throw new TypeError(`Expected a Schedule at cell (${x}, ${y}).`);
			}
			counts[schedule.value] += 1;
		}
	}

	return new Lattice(makeRows(size, (x, y) => {
		const waterFraction = counts[lattice.getCell({ x, y }).value] / (size * size);
		const pestFraction = pestMatchFraction(lattice, x, y, pestRadius.value);
		const harvest = baseHarvest.value - pestWeight.value / (pestOffset.value + pestFraction)
			- waterWeight.value * waterFraction;
		return new Harvest(harvest);
	}));
}

/**
 * Creates the initial state by assigning one of four schedules at random to every cell.
 * Assignments follow coordinate order from the lower-left corner and use the configured seed.
 * @param config The experiment configuration, including the seed and lattice size.
 * @returns The initial schedules `C(0)`, their harvests `H(1)`, and the generator state after the assignments.
 * @throws {RangeError} If a calculated harvest is not finite.
 */
export function initialize(config: SimulationConfig): SimulationState {
	const generator = createRandom(config.seed.value);
	const lattice = new Lattice(makeRows(config.latticeSize.value, () => {
		const scheduleIndex = Math.floor(generator.next() * schedules.length);
		return schedules[scheduleIndex];
	}));
	return new SimulationState(config, lattice, calculateHarvests(lattice, config), generator.state);
}

const nearestOffsets = [[0, 1], [0, -1], [-1, 0], [1, 0]] as const;
const MAX_RANDOM_BLOCK_SIZE = 4;

function observe(state: SimulationState, coordinate: CellCoordinate): CellObservation {
	return {
		schedule: state.schedules.getCell(coordinate),
		harvest: state.harvests.getCell(coordinate),
	};
}

/** Reads the in-bounds neighbors above, below, to the left, and to the right, in that order. */
function nearestNeighbors(state: SimulationState, x: number, y: number): CellObservation[] {
	const neighbors: CellObservation[] = [];
	for (const [dx, dy] of nearestOffsets) {
		const otherX = x + dx;
		const otherY = y + dy;
		if (otherX >= 0 && otherY >= 0 && otherX < state.schedules.size && otherY < state.schedules.size) {
			neighbors.push(observe(state, { x: otherX, y: otherY }));
		}
	}
	return neighbors;
}

/** Performs one Fisher–Yates step by moving a randomly selected index to the current offset. */
function selectIndex(indices: number[], offset: number, randomValue: number): number {
	const selected = offset + Math.floor(randomValue * (indices.length - offset));
	[indices[offset], indices[selected]] = [indices[selected], indices[offset]];
	return indices[offset];
}

/**
 * Applies the decision rule in a seeded random order. Every cell reads the same current state.
 * After the synchronous update, assigns one random schedule per block of 1 to 4 cells per side.
 * Clips blocks at the lattice edges and stops after the configured number of assignments.
 * @param state The current schedules, harvests, configuration, and random generator state.
 * @returns The next schedule lattice `C(t + 1)` and the generator state after both updates.
 * @throws {TypeError} If the decision rule returns a value that is not a `Schedule`.
 */
export function decideSchedules(state: SimulationState): { schedules: Lattice<Schedule>; randomState: RandomState } {
	const size = state.schedules.size;
	const generator = createRandom(state.randomState);
	const rows = Array.from({ length: size }, () => new Array<Schedule>(size));
	const indices = Array.from({ length: size * size }, (_, index) => index);
	const { decisionRule, randomUpdateFraction } = state.config;

	for (let offset = 0; offset < indices.length; offset += 1) {
		const index = selectIndex(indices, offset, generator.next());
		const x = index % size;
		const y = Math.floor(index / size);
		const schedule = decisionRule(observe(state, { x, y }), nearestNeighbors(state, x, y), generator.next());
		if (!(schedule instanceof Schedule)) {
			throw new TypeError(`The decision rule must return a Schedule at (${x}, ${y}).`);
		}
		rows[y][x] = schedule;
	}

	let remainingUpdates = Math.floor(indices.length * randomUpdateFraction.value);
	while (remainingUpdates > 0) {
		const blockSize = 1 + Math.floor(generator.next() * MAX_RANDOM_BLOCK_SIZE);
		const x = Math.floor(generator.next() * size);
		const y = Math.floor(generator.next() * size);
		const schedule = schedules[Math.floor(generator.next() * schedules.length)];
		const endX = Math.min(x + blockSize, size);
		const endY = Math.min(y + blockSize, size);

		for (let row = y; row < endY && remainingUpdates > 0; row += 1) {
			for (let column = x; column < endX && remainingUpdates > 0; column += 1) {
				rows[row][column] = schedule;
				remainingUpdates -= 1;
			}
		}
	}
	return { schedules: new Lattice(rows), randomState: generator.state };
}

/**
 * Advances the simulation by one cycle using {@link decideSchedules} and {@link calculateHarvests}.
 * @param state The current schedules `C(t)`, their harvests `H(t + 1)`, and the current random state.
 * @returns A new state with schedules `C(t + 1)`, their harvests `H(t + 2)`, and the advanced random state.
 * @throws {TypeError} If the decision rule returns a value that is not a `Schedule`.
 * @throws {RangeError} If a calculated harvest is not finite.
 */
export function transition(state: SimulationState): SimulationState {
	const { schedules, randomState } = decideSchedules(state);
	const harvests = calculateHarvests(schedules, state.config);
	return new SimulationState(state.config, schedules, harvests, randomState);
}
