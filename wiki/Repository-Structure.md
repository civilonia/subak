# Repository Structure

```text
.
├── .devcontainer/
│   └── devcontainer.json
├── .github/
│   └── workflows/
│       ├── ci.yml
│       ├── publish-wiki.yml
│       └── release.yml
├── src/
│   ├── binary.ts
│   ├── cli.ts
│   ├── index.ts
│   ├── model.ts
│   └── transition.ts
├── tests/
│   ├── binary.test.ts
│   ├── package.test.ts
│   └── simulation.test.ts
├── wiki/
│   ├── Coding-Conventions.md
│   ├── Home.md
│   ├── Package-Dependencies.md
│   ├── Repository-Structure.md
│   ├── Simulation-Design.md
│   └── Simulation-Rules.md
├── .gitignore
├── .node-version
├── LICENSE
├── README.md
├── eslint.config.js
├── package-lock.json
├── package.json
├── tsconfig.json
└── tsconfig.test.json
```

| Path | Purpose |
| --- | --- |
| `.devcontainer/` | Define the development container used to build and test the TypeScript project. |
| `.github/workflows/` | Run pull request checks, publish the GitHub Wiki, and distribute tagged releases. |
| `src/` | Contain the simulator core and the command-line entry point. The core calculates model results. The command reads settings and exports those results. |
| `tests/` | Verify the simulator’s calculations and the command’s behavior with small, repeatable cases. |
| `wiki/` | English Markdown documentation for the project’s GitHub Wiki. |
| `.node-version` | Node.js version used by GitHub Actions and local development outside the Dev Container. |
| `LICENSE` | MIT license for the repository. |
| `README.md` | Project entry point for setup and usage instructions. |
| `eslint.config.js` | Define lint rules for JavaScript files. |
| `package.json` | Declare package dependencies and scripts. |
| `package-lock.json` | Record the dependency versions resolved by npm. |
| `tsconfig.json` | Configure TypeScript checks, JavaScript output, and type declarations. |
| `tsconfig.test.json` | Type-check the source and tests without generating output. |
