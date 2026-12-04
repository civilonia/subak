# Subak

Subak is a TypeScript library for the Subak irrigation simulator. The development setup provides an importable library entry point and a command that displays usage. Simulation behavior will be added as the model is implemented.

## Development Setup

Open the repository in a Dev Containers compatible editor and reopen it in the container. The container uses Node.js 26 LTS and runs `npm ci` when created. For local development outside the container, use the Node.js version in `.node-version` and run `npm ci` from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run build` | Generate JavaScript and type declarations in `dist/`. |
| `npm run typecheck` | Check the library's TypeScript source. |
| `npm run lint` | Check JavaScript files with ESLint. |
| `npm test` | Build the library and run the Vitest suite. |
| `node src/cli.js --help` | Show command usage. |
| `npm pack` | Build and create the npm package archive. |

GitHub Actions runs lint, tests, and a package dry run on pull requests.

## Coding Conventions

- Write library modules in strict TypeScript and expose public APIs through `src/index.ts`.
- Use ECMAScript modules and keep argument handling and output in the command-line entry point.
- Use descriptive names, two-space indentation, and consistent formatting. Run the type checker, linter, and tests before opening a pull request.

Project reference pages cover the repository layout and tooling. [Repository Structure](wiki/Repository-Structure.md) · [Package Dependencies](wiki/Package-Dependencies.md)
