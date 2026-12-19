# vite-plugin-ignore-file

<p>
  <a href="https://www.npmjs.com/package/vite-plugin-ignore-file"><img src="https://img.shields.io/npm/v/vite-plugin-ignore-file" alt="NPM package version"></a>
  <a href="https://github.com/vitejs/vite/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Super12138/vite-plugin-ignore-file/release.yml
  " alt="Release build status"></a>
</p>

A Vite plugin for ignoring specified files or folders during builds.

## Requirement

It requires Vite **`7.0.0` or above** to work properly.

## Installation

You can install the plugin using npm, pnpm and yarn.

```bash
# npm
npm i -D vite-plugin-ignore-file

# yarn
yarn add --dev vite-plugin-ignore-file

# pnpm
pnpm add -D vite-plugin-ignore-file
```

## Usage

Add the plugin to `vite.config.js` / `vite.config.ts` and configure it:

```ts
import { defineConfig } from "vite";
import { ignoreFilePlugin } from "vite-plugin-ignore-file";

export default defineConfig({
    plugins: [ignoreFilePlugin()],
});
```

### Arguments

| Argument      | Type                  | Default | Description                                                                                                                      |
| ------------- | --------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `targetFiles` | `string[]`(rest args) | `[]`    | File(s)/folder(s) path(s) to be ignore. The root dictionary is the output folder (folowing your vite config, `dist` by default). |

### Example

```ts
import { defineConfig } from "vite";
import { ignoreFilePlugin } from "vite-plugin-ignore-file";

export default defineConfig({
    // Ignore a single file
    plugins: [ignoreFilePlugin("./icon.png")],
});
```

```ts
import { defineConfig } from "vite";
import { ignoreFilePlugin } from "vite-plugin-ignore-file";

export default defineConfig({
    // Ignore a folder is also supported
    plugins: [ignoreFilePlugin("./assets")],
});
```

```ts
import { defineConfig } from "vite";
import { ignoreFilePlugin } from "vite-plugin-ignore-file";

export default defineConfig({
    // Or ignore multiple files and folders at the same time
    plugins: [ignoreFilePlugin("./icon.png", "./assets", "./icon-512.png")],
});
```

## License

Apache License 2.0
