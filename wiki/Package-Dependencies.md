# Package Dependencies

The library has zero runtime package dependencies. Development uses Node.js 26.13.0 LTS and npm.

| Direct development dependency | Version | Purpose |
| --- | --- | --- |
| `typescript` | 7.0.2 | Type-check the source and build JavaScript and type declarations for library consumers. |
| `eslint` | 10.16.0 | Lint JavaScript files. |
| `vitest` | 5.1.2 | Run library tests locally and in GitHub Actions. |

Use `npm ci` to install the versions recorded in `package-lock.json`, including Vitest's Vite peer dependency. The README documents coding conventions. TypeScript checks `.ts` source files, and ESLint checks `.js` files.
