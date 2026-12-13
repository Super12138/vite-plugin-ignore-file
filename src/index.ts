import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

import { type Plugin, type ResolvedConfig } from "vite";

/**
 * Ignore file(s)/folder(s) in the build output.
 *
 * @param targetFiles File(s)/folder(s) path(s) to be ignore.
 * The root dictionary is the output folder (folowing your vite config, `dist` by default).
 * Pass the file(s)/folder(s) name you want to ignore to this argument, e.g. `icon.png`.
 * Multiple files is supported, e.g. `"assets/icon.png", "assets/icon-512.png"`.
 *
 * @example Here are examples:
 * ```ts
 * // File
 * export default defineConfig({
 *   plugins: [ignoreFilesPlugin("./icon.png")]
 * })
 *
 * // Folder
 * export default defineConfig({
 *   plugins: [ignoreFilesPlugin("./assets")]
 * })
 *
 * // Mixure
 * export default defineConfig({
 *   plugins: [ignoreFilesPlugin("./assets", "./icon-512.png")]
 * })
 * ```
 *
 * Inspired from: https://github.com/guangzan/vite-plugin-ignore-public/blob/main/src/index.ts
 *
 * License: https://github.com/guangzan/vite-plugin-ignore-public/blob/main/LICENSE
 *
 * @author guangzan
 * @author Super12138
 */
export function ignoreFilesPlugin(...targetFiles: string[]): Plugin {
    const TAG = "[IgnoreFiles]";

    let config: ResolvedConfig;
    let outDir: string;
    let rootPath: string;

    return {
        name: "vite-plugin-ignore-files",
        configResolved(_config) {
            config = _config;
            outDir = config.build.outDir;
            rootPath = resolve(config.root, config.build.outDir);
        },
        // 不能使用buildEnd，因为buildEnd触发时还没有把构建产物写入到dist文件夹
        // @see: https://rolldown.rs/apis/plugin-api#output-generation-hooks
        async closeBundle() {
            await Promise.all(
                targetFiles.map(async (filePath) => {
                    const targetPath = resolve(rootPath, filePath);
                    const relativePath = relative(rootPath, targetPath);

                    // 路径穿越校验
                    if (
                        relativePath === "" ||
                        relativePath === ".." ||
                        relativePath.startsWith(`..${sep}`) ||
                        isAbsolute(relativePath)
                    ) {
                        console.error(`${TAG} Illegal path (${targetPath}), file must in the output folder (${outDir}).`);
                        return;
                    }

                    // 如果文件不存在
                    if (!existsSync(targetPath)) {
                        console.warn(`${TAG} File ${filePath} does not exist, skipping...`);
                        return;
                    }

                    // 删除文件
                    try {
                        await rm(targetPath, { recursive: true });
                        console.info(`${TAG} Ignore ${filePath} successfully.`);
                    } catch (err) {
                        console.error(`${TAG} Error occurs while ignoring ${filePath}.`);
                        console.error(err);
                    }
                })
            ).catch((err) => {
                console.error(`${TAG} Unknown error occurs.`);
                console.error(err);
            });
        },
    };
}
