/**
 * A cell position measured from the lower-left corner of a lattice.
 * @property x Integer column index, increasing to the right.
 * @property y Integer row index, increasing upward.
 * @see {@link Lattice.getCell} validates the coordinates against the lattice bounds.
 */
export type CellCoordinate = Readonly<{ x: number; y: number }>;

export class Lattice<T> {
	readonly #cells: readonly (readonly T[])[];

	constructor(cells: readonly (readonly T[])[]) {
		const size = cells.length;
		if (size === 0) {
			throw new RangeError("A lattice must contain at least one row.");
		}

		const rows: T[][] = [];
		for (let y = 0; y < size; y += 1) {
			const row = cells[y];
			if (!Object.hasOwn(cells, y) || !Array.isArray(row)) {
				throw new TypeError(`Missing lattice row ${y}.`);
			}
			if (row.length !== size) {
				throw new RangeError("A lattice must be square.");
			}
			const copiedRow: T[] = [];
			for (let x = 0; x < size; x += 1) {
				if (!Object.hasOwn(row, x)) {
					throw new TypeError(`Missing lattice cell (${x}, ${y}).`);
				}
				copiedRow.push(row[x]);
			}
			rows.push(copiedRow);
		}
		this.#cells = rows;
		Object.freeze(this);
	}

	get size(): number {
		return this.#cells.length;
	}

	getCell({ x, y }: CellCoordinate): T {
		if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= this.size || y >= this.size) {
			throw new RangeError(`Cell (${x}, ${y}) is outside the lattice.`);
		}
		return this.#cells[y][x];
	}
}

/** An immutable identifier for one of the four irrigation schedules. */
export class Schedule {
	readonly #value: 0 | 1 | 2 | 3;

	/**
	 * @param value The schedule identifier from 0 through 3.
	 * @throws {RangeError} If the identifier is outside that range or is not an integer.
	 */
	constructor(value: number) {
		if (value !== 0 && value !== 1 && value !== 2 && value !== 3) {
			throw new RangeError("A schedule must be an integer between 0 and 3.");
		}
		this.#value = value;
		Object.freeze(this);
	}

	get value(): 0 | 1 | 2 | 3 {
		return this.#value;
	}
}

/** An immutable harvest value used for both the baseline and the calculated yield of a plot. */
export class Harvest {
	readonly #value: number;

	/**
	 * @param value The harvest amount. Zero and negative values are allowed.
	 * @throws {RangeError} If the amount is not a finite number.
	 */
	constructor(value: number) {
		if (!Number.isFinite(value)) {
			throw new RangeError("A harvest must be a finite number.");
		}
		this.#value = value;
		Object.freeze(this);
	}

	get value(): number {
		return this.#value;
	}
}

export const schedules = Object.freeze([new Schedule(0), new Schedule(1), new Schedule(2), new Schedule(3)]);
export type RandomState = number;

export type CellObservation = Readonly<{ schedule: Schedule; harvest: Harvest }>;

export type DecisionRule = (
	self: CellObservation,
	neighbors: readonly CellObservation[],
	randomValue: number,
) => Schedule;

const maxUint32 = 0xffff_ffff;
const MAX_LATTICE_SIZE = 500;

/** The number of cells along each side of a square simulation lattice. */
export class LatticeSize {
	readonly #value: number;

	/**
	 * @param value The side length in cells, from 2 through 500 inclusive.
	 * @throws {RangeError} If the side length is outside that range or is not an integer.
	 */
	constructor(value: number) {
		if (!Number.isInteger(value) || value < 2 || value > MAX_LATTICE_SIZE) {
			throw new RangeError(`The simulation lattice size must be an integer between 2 and ${MAX_LATTICE_SIZE}.`);
		}
		this.#value = value;
		Object.freeze(this);
	}

	get value(): number {
		return this.#value;
	}
}

/** The initial seed for the random generator used to reproduce an experiment. */
export class Seed {
	readonly #value: number;

	/**
	 * @param value An unsigned 32-bit integer from 0 through 0xffffffff.
	 * @throws {RangeError} If the seed is outside that range or is not an integer.
	 */
	constructor(value: number) {
		if (!Number.isInteger(value) || value < 0 || value > maxUint32) {
			throw new RangeError("The seed must be an unsigned 32-bit integer.");
		}
		this.#value = value;
		Object.freeze(this);
	}

	get value(): number {
		return this.#value;
	}
}

/** The Euclidean radius of the neighborhood used to calculate pest losses. */
export class PestRadius {
	readonly #value: number;

	/**
	 * @param value The radius in lattice units, from 0 through 5 inclusive. Fractional values are allowed.
	 * @throws {RangeError} If the radius is outside that range or is not a finite number.
	 */
	constructor(value: number) {
		if (!Number.isFinite(value) || value < 0 || value > 5) {
			throw new RangeError("The pest radius must be a finite number between 0 and 5.");
		}
		this.#value = value;
		Object.freeze(this);
	}

	get value(): number {
		return this.#value;
	}
}

/** The coefficient that scales the pest loss subtracted from the baseline harvest. */
export class PestWeight {
	readonly #value: number;

	/**
	 * @param value The pest loss coefficient (`a` in the harvest equation).
	 * @throws {RangeError} If the coefficient is not a finite number.
	 */
	constructor(value: number) {
		if (!Number.isFinite(value)) {
			throw new RangeError("The pest weight must be a finite number.");
		}
		this.#value = value;
		Object.freeze(this);
	}

	get value(): number {
		return this.#value;
	}
}

/** The coefficient that scales the water stress subtracted from the baseline harvest. */
export class WaterWeight {
	readonly #value: number;

	/**
	 * @param value The water stress coefficient (`b` in the harvest equation).
	 * @throws {RangeError} If the coefficient is not a finite number.
	 */
	constructor(value: number) {
		if (!Number.isFinite(value)) {
			throw new RangeError("The water weight must be a finite number.");
		}
		this.#value = value;
		Object.freeze(this);
	}

	get value(): number {
		return this.#value;
	}
}

/**
 * The constant added to the local schedule match fraction in the pest loss denominator.
 * The original model uses 0.1.
 */
export class PestOffset {
	readonly #value: number;

	/**
	 * @param value The positive denominator offset.
	 * @throws {RangeError} If the offset is zero, negative, or not a finite number.
	 */
	constructor(value: number) {
		if (!Number.isFinite(value) || value <= 0) {
			throw new RangeError("The pest offset must be a finite, positive number.");
		}
		this.#value = value;
		Object.freeze(this);
	}

	get value(): number {
		return this.#value;
	}
}

/** The number of random schedule assignments per cycle as a fraction of the number of cells. */
export class RandomUpdateFraction {
	readonly #value: number;

	/**
	 * @param value A fraction from 0 through 1 inclusive.
	 * @throws {RangeError} If the fraction is outside that range or is not a finite number.
	 */
	constructor(value: number) {
		if (!Number.isFinite(value) || value < 0 || value > 1) {
			throw new RangeError("The random update fraction must be between 0 and 1.");
		}
		this.#value = value;
		Object.freeze(this);
	}

	get value(): number {
		return this.#value;
	}
}

/** Read-only experiment settings used for initialization and carried through each transition. */
export type SimulationConfig = Readonly<{
	/** Side length of the square lattice in cells. */
	latticeSize: LatticeSize;
	/** Seed used to initialize the random sequence. */
	seed: Seed;
	/** Callback that selects each cell's next schedule from its observations and a supplied random value. */
	decisionRule: DecisionRule;
	/** Baseline yield before pest losses and water stress, `H0` in the harvest equation. */
	baseHarvest: Harvest;
	/** Radius of the pest neighborhood in lattice units. */
	pestRadius: PestRadius;
	/** Coefficient `a` for pest losses. */
	pestWeight: PestWeight;
	/** Coefficient `b` for water stress. */
	waterWeight: WaterWeight;
	/** Positive constant added to the local schedule match fraction in the pest loss denominator. */
	pestOffset: PestOffset;
	/** Fraction of the lattice cell count used to set the number of assignments during block updates. */
	randomUpdateFraction: RandomUpdateFraction;
}>;

/** Immutable snapshot of the schedule and harvest lattices for one cycle. */
export class SimulationState {
	/** Frozen shallow copy of the experiment configuration. */
	readonly config: SimulationConfig;
	/** Irrigation schedules at turn `t`, denoted `C(t)`. */
	readonly schedules: Lattice<Schedule>;
	/** Harvests resulting from those schedules, denoted `H(t + 1)`. */
	readonly harvests: Lattice<Harvest>;
	/** Current random generator state used to continue the sequence in the next transition. */
	readonly randomState: RandomState;

	/**
	 * Creates a snapshot from the supplied lattices and configuration.
	 * @param config The experiment settings, including the required side length of both lattices.
	 * @param schedules The irrigation schedules for this turn.
	 * @param harvests The corresponding harvests, which the caller calculates from `schedules`.
	 * @param randomState The unsigned 32-bit generator state for the next transition.
	 * @throws {RangeError} If either lattice size differs from the configured size or the random state is not an unsigned 32-bit integer.
	 * @throws {TypeError} If a schedule cell is not a `Schedule` or a harvest cell is not a `Harvest`.
	 */
	constructor(config: SimulationConfig, schedules: Lattice<Schedule>, harvests: Lattice<Harvest>, randomState: RandomState) {
		if (schedules.size !== config.latticeSize.value || harvests.size !== config.latticeSize.value) {
			throw new RangeError("Both lattices must match the configured lattice size.");
		}
		if (!Number.isInteger(randomState) || randomState < 0 || randomState > maxUint32) {
			throw new RangeError("The random state must be an unsigned 32-bit integer.");
		}
		for (let y = 0; y < schedules.size; y += 1) {
			for (let x = 0; x < schedules.size; x += 1) {
				const coordinate = { x, y };
				if (!(schedules.getCell(coordinate) instanceof Schedule)) {
					throw new TypeError(`Expected a Schedule at cell (${x}, ${y}).`);
				}
				if (!(harvests.getCell(coordinate) instanceof Harvest)) {
					throw new TypeError(`Expected a Harvest at cell (${x}, ${y}).`);
				}
			}
		}

		this.config = Object.freeze({ ...config });
		this.schedules = schedules;
		this.harvests = harvests;
		this.randomState = randomState;
		Object.freeze(this);
	}
}
