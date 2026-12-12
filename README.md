# React + TypeScript + Vite

## Deploy DevStudio on Vercel and Render

Use the repository root for both the Vercel frontend and the Render API.

| Platform | Setting | Value |
| --- | --- | --- |
| Vercel | Framework preset | Vite |
| Vercel | Build command | Uses `vercel.json` |
| Vercel | Output directory | `dist` |
| Vercel | `VITE_API_BASE_URL` | `https://devstudio-api-o7xj.onrender.com/api` |
| Vercel | `VITE_USE_MOCK_API` | `false` |
| Vercel | `VITE_WS_URL` | `wss://devstudio-websocket-u7w9.onrender.com` |
| Render API | `APP_URL` | `https://devstudio-dusky.vercel.app` |
| Render sync | `SYNC_ALLOWED_ORIGINS` | `https://devstudio-dusky.vercel.app` |

The Vercel build command in `vercel.json` sets the public `VITE_*` values above. Update that file and redeploy Vercel if the Render URLs change. Local builds continue to read their own environment.

Check that the Render service returns `{"ok":true}` at `/api/health`. Then open `/login` directly and test creating an account and refreshing the workspace.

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
