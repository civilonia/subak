import { expect, test } from "vitest";
import {
	Harvest,
	Lattice,
	LatticeSize,
	PestOffset,
	PestRadius,
	PestWeight,
	RandomUpdateFraction,
	Schedule,
	Seed,
	SimulationState,
	WaterWeight,
	calculateHarvests,
	initialize,
	majority,
	maximum,
	minority,
	random,
	transition,
	type SimulationConfig,
} from "../src/index.ts";

const config: SimulationConfig = {
	latticeSize: new LatticeSize(2),
	seed: new Seed(42),
	decisionRule: maximum,
	baseHarvest: new Harvest(5),
	pestRadius: new PestRadius(2),
	pestWeight: new PestWeight(0.5),
	waterWeight: new WaterWeight(9.6),
	pestOffset: new PestOffset(0.1),
	randomUpdateFraction: new RandomUpdateFraction(0),
};

function values<T>(lattice: Lattice<T>): T[][] {
	return Array.from({ length: lattice.size }, (_, y) => (
		Array.from({ length: lattice.size }, (_, x) => lattice.getCell({ x, y }))
	));
}

function scheduleLattice(rows: readonly (readonly number[])[]): Lattice<Schedule> {
	return new Lattice(rows.map((row) => row.map((value) => new Schedule(value))));
}

function numericValues(lattice: Lattice<{ readonly value: number }>): number[][] {
	return values(lattice).map((row) => row.map((cell) => cell.value));
}

const maxUint32 = 0xffff_ffff;
const nonFiniteValues = [Number.NaN, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
const nonNumericValues = [null, undefined, "1", true, 1n, { value: 1 }];
const finiteValues = [-Number.MAX_VALUE, -2.4, 0, 3.5, Number.MAX_VALUE];

test.each([
	["Schedule", Schedule, [0, 1, 2, 3], [-1, 4, 1.5]],
	["Harvest", Harvest, finiteValues, []],
	["LatticeSize", LatticeSize, [2, 500], [1, 501, 2.5]],
	["Seed", Seed, [0, maxUint32], [-1, maxUint32 + 1, 0.5]],
	["PestRadius", PestRadius, [0, 4.5, 5], [-Number.MIN_VALUE, 5.000_000_000_000_001]],
	["PestWeight", PestWeight, finiteValues, []],
	["WaterWeight", WaterWeight, finiteValues, []],
	["PestOffset", PestOffset, [Number.MIN_VALUE, 0.1, Number.MAX_VALUE], [-Number.MIN_VALUE, 0]],
	["RandomUpdateFraction", RandomUpdateFraction, [0, 0.5, 1], [-Number.MIN_VALUE, 1 + Number.EPSILON]],
] as const)("%s accepts valid limits and rejects invalid constructor arguments", (_name, ValueObject, validValues, invalidValues) => {
	for (const valid of validValues) {
		const value = new ValueObject(valid);
		expect(value.value).toBe(valid);
		expect(Object.isFrozen(value)).toBe(true);
	}
	for (const invalid of [...invalidValues, ...nonFiniteValues]) {
		expect(() => new ValueObject(invalid), String(invalid)).toThrow(RangeError);
	}
	for (const invalid of nonNumericValues) {
		// @ts-expect-error Verify that untyped callers cannot construct a value object with a non-number.
		expect(() => new ValueObject(invalid), String(invalid)).toThrow(RangeError);
	}
});

test("a lattice accepts a single cell and copies the rows of a square grid", () => {
	const single = new Lattice([[0]]);
	expect(single.size).toBe(1);
	expect(single.getCell({ x: 0, y: 0 })).toBe(0);
	const rows = [[0, 1], [2, 3]];
	const lattice = new Lattice(rows);
	rows[0][0] = 3;
	rows.push([0, 0]);
	expect(values(lattice)).toEqual([[0, 1], [2, 3]]);
	expect(Object.isFrozen(lattice)).toBe(true);
});

test("a lattice copies cells from a row with a custom slice method", () => {
	const row = [42];
	row.slice = () => [];
	const lattice = new Lattice([row]);
	row[0] = 0;
	expect(lattice.size).toBe(1);
	expect(lattice.getCell({ x: 0, y: 0 })).toBe(42);
});

test("a lattice rejects empty or non-square grids and missing rows or cells", () => {
	expect(() => new Lattice([])).toThrow(RangeError);
	expect(() => new Lattice([[0, 1], [2]])).toThrow(RangeError);
	expect(() => new Lattice([[0, 1, 2], [3, 4, 5]])).toThrow(RangeError);
	expect(() => new Lattice(new Array<readonly number[]>(1))).toThrow(TypeError);
	expect(() => new Lattice([new Array<number>(2), [2, 3]])).toThrow(TypeError);
	// @ts-expect-error An explicitly supplied non-array row must also fail at runtime.
	expect(() => new Lattice([null])).toThrow(TypeError);
});

test("cell lookup rejects out-of-range and non-integer coordinates on either axis", () => {
	const lattice = new Lattice([[0, 1], [2, 3]]);
	for (const invalid of [-1, lattice.size, 0.5, ...nonFiniteValues]) {
		expect(() => lattice.getCell({ x: invalid, y: 0 })).toThrow(RangeError);
		expect(() => lattice.getCell({ x: 0, y: invalid })).toThrow(RangeError);
	}
});

test("the state constructor accepts both random state boundaries and copies the config", () => {
	const settings = { ...config };
	const schedules = scheduleLattice([[0, 1], [2, 3]]);
	const harvests = new Lattice([[new Harvest(-1), new Harvest(0)], [new Harvest(1), new Harvest(2)]]);
	const initial = new SimulationState(settings, schedules, harvests, 0);
	const upper = new SimulationState(settings, schedules, harvests, maxUint32);
	settings.latticeSize = new LatticeSize(3);
	expect(initial.randomState).toBe(0);
	expect(upper.randomState).toBe(maxUint32);
	expect(initial.config.latticeSize.value).toBe(2);
	expect(Object.isFrozen(initial.config)).toBe(true);
	expect(Object.isFrozen(initial)).toBe(true);
});

test("the state constructor checks each lattice against the configured size", () => {
	const schedules = scheduleLattice([[0, 1], [2, 3]]);
	const harvest = new Harvest(0);
	const harvests = new Lattice([[harvest, harvest], [harvest, harvest]]);
	const smallSchedules = scheduleLattice([[0]]);
	const smallHarvests = new Lattice([[harvest]]);
	expect(() => new SimulationState(config, smallSchedules, harvests, 0)).toThrow(RangeError);
	expect(() => new SimulationState(config, schedules, smallHarvests, 0)).toThrow(RangeError);
	expect(() => new SimulationState(config, smallSchedules, smallHarvests, 0)).toThrow(RangeError);
});

test("the state constructor rejects an invalid random state", () => {
	const schedules = scheduleLattice([[0, 1], [2, 3]]);
	const harvest = new Harvest(0);
	const harvests = new Lattice([[harvest, harvest], [harvest, harvest]]);
	for (const invalid of [-1, maxUint32 + 1, 0.5, ...nonFiniteValues]) {
		expect(() => new SimulationState(config, schedules, harvests, invalid), String(invalid)).toThrow(RangeError);
	}
	for (const invalid of nonNumericValues) {
		// @ts-expect-error Exercise the runtime check for a non-numeric random state.
		expect(() => new SimulationState(config, schedules, harvests, invalid), String(invalid)).toThrow(RangeError);
	}
});

test("the state constructor rejects raw, null, and mismatched cell values", () => {
	const schedule = new Schedule(0);
	const harvest = new Harvest(0);
	const schedules = new Lattice([[schedule, schedule], [schedule, schedule]]);
	const harvests = new Lattice([[harvest, harvest], [harvest, harvest]]);
	for (const invalid of [0, null, harvest]) {
		const invalidSchedules = new Lattice([[schedule, schedule], [schedule, invalid]]);
		// @ts-expect-error Intentionally supply an invalid cell to verify runtime validation.
		expect(() => new SimulationState(config, invalidSchedules, harvests, 0)).toThrow(TypeError);
	}
	for (const invalid of [0, null, schedule]) {
		const invalidHarvests = new Lattice([[harvest, harvest], [harvest, invalid]]);
		// @ts-expect-error Intentionally supply an invalid cell to verify runtime validation.
		expect(() => new SimulationState(config, schedules, invalidHarvests, 0)).toThrow(TypeError);
	}
});

test("harvests use Euclidean pest neighbors, clipped at the edge, and the full water count", () => {
	const lattice = scheduleLattice([
		[0, 0, 0, 1, 1],
		[1, 1, 1, 1, 1],
		[1, 1, 0, 1, 1],
		[1, 1, 1, 0, 1],
		[1, 1, 1, 1, 1],
	]);
	const harvests = calculateHarvests(lattice, { ...config, latticeSize: new LatticeSize(5) });
	const waterLoss = 9.6 * (5 / 25);
	expect(harvests.getCell({ x: 0, y: 0 }).value).toBeCloseTo(5 - 0.5 / (0.1 + 2 / 5) - waterLoss);
	expect(harvests.getCell({ x: 2, y: 2 }).value).toBeCloseTo(5 - 0.5 / (0.1 + 2 / 12) - waterLoss);
});

test("the built-in rules select only eligible schedules", () => {
	const self = { schedule: new Schedule(3), harvest: new Harvest(5) };
	const neighbors = [[0, 5], [1, 7], [1, 6], [2, 7]].map(([schedule, harvest]) => ({
		schedule: new Schedule(schedule),
		harvest: new Harvest(harvest),
	}));
	expect(maximum(self, neighbors.slice(0, 1), 0).value).toBe(3);
	expect(maximum(self, neighbors, 0.75).value).toBe(2);
	expect(majority(self, neighbors, 0).value).toBe(1);
	expect(minority(self, neighbors, 0.75).value).toBe(2);
	expect(random(self, neighbors, 0.25).value).toBe(1);
});

test("transitions read the old lattice synchronously and pair the new schedules with new harvests", () => {
	const settings: SimulationConfig = { ...config, decisionRule: (_self, neighbors) => neighbors[0].schedule };
	const schedules = scheduleLattice([[0, 1], [2, 3]]);
	const state = new SimulationState(settings, schedules, calculateHarvests(schedules, settings), 0);
	const next = transition(state);
	expect(next.config).toEqual(state.config);
	expect(numericValues(state.schedules)).toEqual([[0, 1], [2, 3]]);
	expect(numericValues(next.schedules)).toEqual([[2, 3], [0, 1]]);
	expect(numericValues(next.harvests)).toEqual(numericValues(calculateHarvests(next.schedules, settings)));
});

test.each([
	{ name: "a single schedule across a full block", randomState: 139, assignments: 4,
		rows: [[0, 0, 0, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0]] },
	{ name: "a final block truncated by the assignment limit", randomState: 139, assignments: 3,
		rows: [[0, 0, 0, 0], [0, 1, 1, 0], [0, 1, 0, 0], [0, 0, 0, 0]] },
	{ name: "a block clipped at the lattice edge", randomState: 7, assignments: 4,
		rows: [[1, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 3], [0, 0, 0, 3]] },
	{ name: "a later block overwriting an earlier assignment", randomState: 13, assignments: 5,
		rows: [[0, 0, 2, 1], [0, 0, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]] },
])("random block updates apply $name", ({ randomState, assignments, rows }) => {
	const settings: SimulationConfig = {
		...config,
		latticeSize: new LatticeSize(4),
		decisionRule: (self) => self.schedule,
		randomUpdateFraction: new RandomUpdateFraction(assignments / 16),
	};
	const initialRows = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
	const schedules = scheduleLattice(initialRows);
	const state = new SimulationState(settings, schedules, calculateHarvests(schedules, settings), randomState);
	const next = transition(state);
	expect(numericValues(state.schedules)).toEqual(initialRows);
	expect(numericValues(next.schedules)).toEqual(rows);
	expect(numericValues(next.harvests)).toEqual(numericValues(calculateHarvests(next.schedules, settings)));
});

test("identical seeds reproduce initial schedules and random updates over multiple turns", () => {
	const settings = {
		...config,
		latticeSize: new LatticeSize(4),
		seed: new Seed(0),
		decisionRule: random,
		randomUpdateFraction: new RandomUpdateFraction(0.25),
	};
	let first = initialize(settings);
	let second = initialize(settings);
	for (let turn = 0; turn < 4; turn += 1) {
		expect(first.randomState).toBe(second.randomState);
		expect(numericValues(first.schedules)).toEqual(numericValues(second.schedules));
		expect(numericValues(first.harvests)).toEqual(numericValues(second.harvests));
		const previousRandomState = first.randomState;
		first = transition(first);
		second = transition(second);
		expect(first.randomState).not.toBe(previousRandomState);
	}
});
