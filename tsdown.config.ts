import { defineConfig } from "tsdown";

export default defineConfig({
    dts: {
        generator: "tsc",
    },
    entry: ["./src/index.ts"],
    deps: {
        neverBundle: ["vite", "postcss", "lightningcss"],
    },
    treeshake: {
        moduleSideEffects: false,
        propertyReadSideEffects: false,
    },
});
