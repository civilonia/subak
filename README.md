# Subak

Subak is a TypeScript library and command-line tool for the Subak irrigation simulator.

## Run a Simulation

```sh
subak input.bin --output output.bin
```

The input path must resolve to a regular file in `SUBI` v1 format. The command writes a `SUBO` v1 output file with one frame for the initial state and each subsequent cycle. To create an input file, assemble a `SimulationConfig` from the configuration value objects and pass it with the cycle count to `encodeSimulationInput`. [Simulation Design](https://github.com/civilonia/subak/wiki/Simulation-Design)

## Development Setup

Open the repository in a Dev Containers compatible editor and reopen it in the container. The container uses Node.js 26 LTS and runs `npm ci` when created. For local development outside the container, use the Node.js version in `.node-version` and run `npm ci` from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run build` | Generate JavaScript and type declarations in `dist/`. |
| `npm run typecheck` | Check the TypeScript source and tests. |
| `npm run lint` | Check the JavaScript tooling configuration with ESLint. |
| `npm test` | Build the project and run the Vitest suite. |
| `node src/cli.ts --help` | Show command usage from the TypeScript source. |
| `npm pack` | Build and create the npm package archive. |

GitHub Actions runs lint, type checking, tests, and a package dry run on pull requests.

## Project Wiki

The project wiki covers the repository layout, package dependencies, and coding conventions. To update it, add or edit Markdown files in `wiki/` and open a pull request. The Publish GitHub Wiki workflow publishes the pages after the changes reach the default branch. [Subak GitHub Wiki](https://github.com/civilonia/subak/wiki)
