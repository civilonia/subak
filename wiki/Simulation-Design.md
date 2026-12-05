# Simulation Design

## Simulator

### Domain Model

#### Cell Values

Each cell in the lattice represents one farmer's plot. Two lattices with the same coordinate system store the irrigation schedule and harvest for each plot.

| Value | Type | Description |
| --- | --- | --- |
| Irrigation schedule | `Schedule` (`0 \| 1 \| 2 \| 3`) | A label identifying one of the four schedules. It corresponds to $C_i(t)$ in the original paper. |
| Harvest | `Harvest` (`number`) | The harvest calculated for the schedule used at that plot. It corresponds to $H_i(t+1)$ in the original paper. `null` is invalid. |

#### Cell Coordinate

`CellCoordinate` is a value object that represents a position in the lattice. The origin `(0, 0)` is at the lower left.

| Property | Type | Description |
| --- | --- | --- |
| `x` | `number` (integer) | Column position, increasing to the right. |
| `y` | `number` (integer) | Row position, increasing upward. |

Both `x` and `y` are read-only. Two coordinates represent the same position when both values match. In an $L \times L$ lattice, each coordinate ranges from `0` through `L - 1`. The lattice checks these bounds when looking up a cell.

#### Lattice Class

`Lattice<T>` holds values of type `T` in a square lattice. The simulator uses `Lattice<Schedule>` and `Lattice<Harvest>`.

| Property | Type | Description |
| --- | --- | --- |
| `#cells` | `readonly (readonly T[])[]` | A private two-dimensional array. The outer array holds rows, and each row holds columns. The value at `(x, y)` is stored at `#cells[y][x]`. Rows run from bottom to top and columns from left to right. |
| `size` | `number` (positive integer) | The side length of the lattice. Exposes `#cells.length` as a read-only property. |

| Operation | Signature | Description |
| --- | --- | --- |
| Constructor | `new (cells: readonly (readonly T[])[]): Lattice<T>` | Throws `RangeError` if the array is empty or a row length differs from the row count. Throws `TypeError` if an element is missing. Copies the outer array and each row into private storage. |
| Cell lookup | `getCell(coordinate: CellCoordinate): T` | Returns the value at the given coordinate. Throws `RangeError` if either coordinate is non-integer or outside the inclusive range from `0` to `size - 1`. |

#### Cell Observation

`CellObservation` groups the schedule and harvest values at a single coordinate. Both properties are read-only.

| Property | Type | Description |
| --- | --- | --- |
| `schedule` | `Schedule` | The irrigation schedule currently in use at the cell. |
| `harvest` | `Harvest` | The harvest that the cell obtained using `schedule`. |

#### Simulation State

`SimulationState` holds the configuration, the schedule and harvest lattices for the same cycle, and the random generator state for the next transition. All properties are read-only.

| Property | Type | Description |
| --- | --- | --- |
| `config` | `SimulationConfig` | The experiment configuration carried forward from initialization. |
| `schedules` | `Lattice<Schedule>` | The schedule configuration $C(t)$ for all plots. |
| `harvests` | `Lattice<Harvest>` | The harvests $H(t+1)$ calculated from `schedules`. |
| `randomState` | `RandomState` | The random generator state to use for the next transition. |

| Operation | Signature | Description |
| --- | --- | --- |
| Constructor | `new (config: SimulationConfig, schedules: Lattice<Schedule>, harvests: Lattice<Harvest>, randomState: RandomState): SimulationState` | Checks that both lattices have side length `config.latticeSize`. Throws `RangeError` if either size differs. Stores the arguments after validation. |

Initialization and transitions calculate the harvest lattice from the schedule lattice passed to the constructor. Rendering pairs the schedule and harvest from the same coordinate in both lattices.

### Configuration

`SimulationConfig` groups the settings that remain fixed throughout an experiment.

| Property | Type | Description |
| --- | --- | --- |
| `latticeSize` | `number` (integer of at least 2) | The side length $L$ of the square lattice. |
| `seed` | `Seed` | The seed passed to the random generator during initialization. |
| `decisionRule` | `DecisionRule` | A callback that selects the next schedule. The maximum, majority, minority, and random rules all use this signature. |
| `baseHarvest` | `number` | Harvest before losses, $H_0$. |
| `pestRadius` | `number` | The radius $r$ of the neighborhood used to calculate pest damage. |
| `pestWeight` | `number` | The pest damage weight $a$. |
| `waterWeight` | `number` | The water stress weight $b$. |
| `pestOffset` | `number` | The positive constant $m$ added to the denominator of the pest damage term. |
| `randomUpdateFraction` | `number` (`0`–`1`) | The fraction $f$ of cells whose schedules are updated randomly after the synchronous update. |

Initialization stores the configuration as a read-only value and uses it throughout subsequent transitions. It retains `seed` so the experiment can be reproduced from the beginning. Each turn draws from `SimulationState.randomState` to continue the random sequence.

### Transition Functions

#### Schedule Decision Rule

| Function | Signature | Description |
| --- | --- | --- |
| Schedule selection | `DecisionRule(self: CellObservation, neighbors: readonly CellObservation[], randomValue: number): Schedule` | Returns the next schedule from the focal cell `self` and two to four neighbors. When the rule needs a random choice, it uses the `randomValue` that `decideSchedules` generates from the random state. |

`neighbors` contains the cells directly above, below, to the left, and to the right of the focal cell that lie within the lattice. Corners have two neighbors, other edge cells have three, and interior cells have four. The callback receives the focal cell as `self`.

#### Pest Neighborhood

For a focal cell $(x_i, y_i)$, the pest neighborhood consists of the other cells $(x, y)$ within the lattice whose Euclidean distance from the focal cell is at most $r$. The condition is $(x-x_i)^2+(y-y_i)^2 \leq r^2$.

To calculate pest damage, divide the number of neighbors that use the focal cell's schedule by the total number of neighbors. Both counts cover only the other cells within the lattice and within the radius. At radius 2, the denominator is 12 when the entire neighborhood fits within the lattice. It is 5 at a corner of a lattice with a side length of at least 3.

#### Initialization and State Transitions

| Function | Signature | Description |
| --- | --- | --- |
| Initialization | `initialize(config: SimulationConfig): SimulationState` | Checks that `latticeSize` is an integer of at least 2 and initializes the random generator with `config.seed`. Assigns each cell one of four schedules with equal probability to form $C(0)$, then calls `calculateHarvests` to compute $H(1)$. Passes the configuration, both lattices, and the random state after assignment to the constructor. |
| State transition | `transition(state: SimulationState): SimulationState` | Calls `decideSchedules` and then `calculateHarvests`. Passes the current configuration, the two new lattices, and the updated random state to the constructor and returns a new `SimulationState`. |
| Schedule update | `decideSchedules(state: SimulationState): { schedules: Lattice<Schedule>, randomState: RandomState }` | Reads `self` and `neighbors` for each cell from the current lattices and calls the decision rule to determine the next schedules synchronously. Then applies the configured random update fraction and returns the resulting $C(t+1)$ and the updated random state. |
| Harvest calculation | `calculateHarvests(schedules: Lattice<Schedule>, config: SimulationConfig): Lattice<Harvest>` | Uses the harvest parameters in the configuration to calculate the harvest lattice $H(t+1)$ from the schedule lattice $C(t)$. |

`initialize` returns the same initial state for the same configuration and seed. `transition` leaves its input state intact and produces the same result for the same input, including the configuration and random state.

## Command

```sh
subak <input-file> --output <output-file>
```

| Argument | Form | Description |
| --- | --- | --- |
| `<input-file>` | Required positional argument | Path to the `SUBI` input file. |
| `--output <output-file>` | Required option | Path where the command writes the `SUBO` output file. |

The command reads the specified input file, initializes the simulator, and runs `cycleCount` state transitions. It writes the initial state and the state after each transition to the specified output file, one frame at a time.

## Input and Output Files

### Binary Format v1

Byte offsets are zero-based. Multi-byte numbers use little-endian byte order, and fields are packed without padding. `uint8`, `uint16`, and `uint32` are unsigned integers occupying 1, 2, and 4 bytes, respectively. `float64` uses IEEE 754 double precision. The format rejects infinities and `NaN`.

### Simulation Input

The binary input file stores the settings needed to start an experiment from a seed and the number of cycles to execute.

| Offset | Field | Type | Bytes | Content |
| ---: | --- | --- | ---: | --- |
| 0 | `magic` | ASCII | 4 | `SUBI`, which identifies a simulation input file. |
| 4 | `formatVersion` | `uint16` | 2 | `1`. |
| 6 | `latticeSize` | `uint32` | 4 | Side length $L$ of the square lattice. At least 2. |
| 10 | `seed` | `uint32` | 4 | Initial seed for the random generator. |
| 14 | `decisionRuleId` | `uint8` | 1 | Decision rule ID from the table below. |
| 15 | `randomUpdateFraction` | `float64` | 8 | Fraction $f$ of cells whose schedules are updated randomly after the synchronous update. Range `0`–`1`. |
| 23 | `baseHarvest` | `float64` | 8 | Harvest before losses, $H_0$. |
| 31 | `pestRadius` | `float64` | 8 | Radius $r$ of the neighborhood used to calculate pest damage. |
| 39 | `pestWeight` | `float64` | 8 | Pest damage weight $a$. |
| 47 | `waterWeight` | `float64` | 8 | Water stress weight $b$. |
| 55 | `pestOffset` | `float64` | 8 | Positive constant $m$ added to the denominator of the pest damage term. |
| 63 | `cycleCount` | `uint32` | 4 | Number of calls to `transition` after initialization. Range `0`–`4,294,967,294`. |

The input file is 67 bytes long. The upper bound on `cycleCount` keeps the output frame count within `uint32` after including the initial state.

| `decisionRuleId` | Built-in decision rule |
| ---: | --- |
| 0 | Maximum |
| 1 | Majority |
| 2 | Minority |
| 3 | Random |

The reader maps `decisionRuleId` to the corresponding built-in `DecisionRule` callback. For a new run, `initialize` generates the initial schedule lattice, harvest lattice, and `RandomState` from the input settings.

### Simulation Output

The binary output file starts with a header followed by one frame per turn. It records the initial state as turn `0` and appends a frame after each call to `transition`. A complete run produces `cycleCount + 1` frames.

#### Header

| Offset | Field | Type | Bytes | Content |
| ---: | --- | --- | ---: | --- |
| 0 | `magic` | ASCII | 4 | `SUBO`, which identifies a simulation output file. |
| 4 | `formatVersion` | `uint16` | 2 | `1`. |
| 6 | `latticeSize` | `uint32` | 4 | Side length $L$ of the square lattice. At least 2. |
| 10 | `frameCount` | `uint32` | 4 | Number of frames, including the initial state. At least 1. |

#### Frame

Let $N=L^2$ be the number of cells per frame. These offsets are relative to the start of the frame.

| Offset | Field | Type | Bytes | Content |
| ---: | --- | --- | ---: | --- |
| 0 | `turn` | `uint32` | 4 | Turn number. Frames are stored consecutively from `0` through `frameCount - 1`. |
| 4 | `schedules` | `uint8` × $N$ | $N$ | Schedules $C(t)$ for turn $t$. Each value is in the range `0`–`3`. |
| $4+N$ | `harvests` | `float64` × $N$ | $8N$ | Harvests $H(t+1)$ calculated from the schedules in the same frame. Values can be negative. |

Both lattices are stored from the lower-left corner `(0, 0)`, with cells ordered from left to right within each row and rows ordered from bottom to top. Elements at the same index represent the same plot, so a renderer can display one frame at a time using the output file alone. The mean harvest can be calculated from each frame's `harvests`.

The header occupies 14 bytes, and each frame occupies $4+9N$ bytes. The frame for turn $t$ starts at byte offset $14+t(4+9N)$ from the start of the file. For example, a run with $L=2$ and one cycle produces two 40-byte frames and a 94-byte file.
