# Coding Conventions

## Formatting

- Indent each level with one tab.
- Use double quotes for string literals and end statements with a semicolon where applicable.
- Use LF line endings, remove trailing whitespace, and end each source file with a newline.

## Naming

| What | Convention | Examples |
| --- | --- | --- |
| Variables, parameters, functions, methods, and properties | `camelCase` | `gridSize`, `randomSeed`, `calculateYield` |
| Classes, interfaces, type aliases, and enums | `PascalCase` | `SubakSimulator`, `SimulationOptions`, `IrrigationSchedule` |
| Named constants for fixed values | `UPPER_SNAKE_CASE` | `DEFAULT_GRID_SIZE`, `MAX_ITERATIONS` |

Use descriptive names and start function names with a verb when they perform an action. Use `camelCase` for ordinary local bindings declared with `const`, including values computed during execution.

## TypeScript and Modules

- Write the simulator, CLI, and tests in strict TypeScript with ECMAScript modules.
- Prefer `const` for bindings that are assigned once. Use `let` when reassignment is needed.
- Prefer specific types. Use `unknown` for unvalidated external values and narrow the type before use.
- Export the public API through `src/index.ts`. Keep argument handling and output in the CLI, with simulation calculations in the library.
- Explain model assumptions and non-obvious decisions in comments.

## Checks Before Review

Run `npm run typecheck`, `npm run lint`, and `npm test` before opening a pull request. The type checker covers the TypeScript source and tests. ESLint checks the JavaScript tooling configuration. Vitest runs the tests.
