import { defineConfig } from "oxfmt";

export default defineConfig({
    semi: true,
    singleQuote: false,
    printWidth: 130,
    tabWidth: 4,
    sortPackageJson: true,
    sortImports: {
        partitionByComment: true,
    },
    ignorePatterns: ["pnpm-lock.yaml", "pnpm-workspace.yaml", "LICENSE"],
    trailingComma: "es5",
});
