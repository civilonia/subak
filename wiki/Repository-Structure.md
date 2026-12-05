# Repository Structure

```text
.
├── .devcontainer/
│   └── devcontainer.json
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── publish-wiki.yml
├── src/
│   ├── cli.js
│   └── index.ts
├── tests/
│   └── package.test.js
├── wiki/
│   ├── Coding-Conventions.md
│   ├── Home.md
│   ├── Package-Dependencies.md
│   ├── Repository-Structure.md
│   └── Simulation-Rules.md
├── .gitignore
├── .node-version
├── LICENSE
├── README.md
├── eslint.config.js
├── package-lock.json
├── package.json
└── tsconfig.json
```

| Path | Purpose |
| --- | --- |
| `.devcontainer/` | Define the development container used to build and test the TypeScript project. |
| `.github/workflows/` | Run automated checks for pull requests and publish the GitHub Wiki. |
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
