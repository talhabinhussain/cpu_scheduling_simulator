# CPU Scheduling Simulator Frontend

## Setup

Install dependencies and configure the FastAPI backend URL:

```bash
npm install
Copy-Item .env.example .env
npm run dev
```

Set `VITE_API_BASE_URL` to the backend API root, for example
`http://localhost:8000/api`. If it is omitted, the frontend automatically uses
the local FastAPI server at `http://localhost:8000`. Start the backend before
running simulations.

## Verification

```bash
npm test
npm run build
```

The simulator starts with editable demo processes. Users can add, edit, delete,
clear, or reload demo processes, select backend-supported algorithms, run a
simulation, and replay the returned Gantt and event streams.

<!--
The remainder of this file is the Vite template reference retained for project
maintenance.
-->

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
