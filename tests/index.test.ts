// Written by GPT
import { resolve, sep } from "node:path";

import type { ResolvedConfig } from "vite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ignoreFilesPlugin } from "../src";

const { existsSyncMock, rmMock } = vi.hoisted(() => ({
    existsSyncMock: vi.fn(),
    rmMock: vi.fn(),
}));

vi.mock("node:fs", async (importOriginal) => {
    const actual = await importOriginal<typeof import("node:fs")>();

    return {
        ...actual,
        existsSync: existsSyncMock,
    };
});

vi.mock("node:fs/promises", async (importOriginal) => {
    const actual = await importOriginal<typeof import("node:fs/promises")>();

    return {
        ...actual,
        rm: rmMock,
    };
});

const TAG = "[IgnoreFiles]";
const PROJECT_ROOT = resolve("/virtual/project");
const OUT_DIR = "dist";
const OUTPUT_ROOT = resolve(PROJECT_ROOT, OUT_DIR);

function getHandler(hook: unknown) {
    if (typeof hook === "function") {
        return hook as (...args: any[]) => any;
    }

    if (hook !== null && typeof hook === "object" && "handler" in hook && typeof hook.handler === "function") {
        return hook.handler as (...args: any[]) => any;
    }

    throw new Error("Invalid Vite plugin hook");
}

function preparePlugin(targetFiles: string[]) {
    const plugin = ignoreFilesPlugin(...targetFiles);

    const config = {
        root: PROJECT_ROOT,
        build: {
            outDir: OUT_DIR,
        },
    } as unknown as ResolvedConfig;

    getHandler(plugin.configResolved).call(plugin, config);

    return {
        plugin,
        closeBundle: getHandler(plugin.closeBundle),
    };
}

async function runPlugin(targetFiles: string[]) {
    const { plugin, closeBundle } = preparePlugin(targetFiles);

    await closeBundle.call(plugin);
}

describe("ignoreFilesPlugin", () => {
    beforeEach(() => {
        existsSyncMock.mockReset().mockReturnValue(true);
        rmMock.mockReset().mockResolvedValue(undefined);

        vi.spyOn(console, "info").mockImplementation(() => {});
        vi.spyOn(console, "warn").mockImplementation(() => {});
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // --------------------------------------------------
    // 1. 插件基本信息
    // --------------------------------------------------

    describe("plugin definition", () => {
        it("should return the correct plugin name", () => {
            const plugin = ignoreFilesPlugin();

            expect(plugin.name).toBe("vite-plugin-ignore-files");
        });

        it("should provide configResolved and closeBundle hooks", () => {
            const plugin = ignoreFilesPlugin();

            expect(plugin.configResolved).toBeDefined();
            expect(plugin.closeBundle).toBeDefined();
        });
    });

    // --------------------------------------------------
    // 2. 正常删除
    // --------------------------------------------------

    describe("successful deletion", () => {
        it("should delete a file inside the output directory", async () => {
            await runPlugin(["assets/app.js"]);

            const targetPath = resolve(OUTPUT_ROOT, "assets/app.js");

            expect(existsSyncMock).toHaveBeenCalledWith(targetPath);

            expect(rmMock).toHaveBeenCalledWith(targetPath, {
                recursive: true,
            });

            expect(console.info).toHaveBeenCalledWith(`${TAG} Ignore assets/app.js successfully.`);
        });

        it("should recursively delete a directory", async () => {
            await runPlugin(["assets"]);

            const targetPath = resolve(OUTPUT_ROOT, "assets");

            expect(rmMock).toHaveBeenCalledWith(targetPath, {
                recursive: true,
            });

            expect(console.info).toHaveBeenCalledWith(`${TAG} Ignore assets successfully.`);
        });

        it("should support nested file paths", async () => {
            await runPlugin(["assets/js/chunk/app.js"]);

            expect(rmMock).toHaveBeenCalledWith(resolve(OUTPUT_ROOT, "assets/js/chunk/app.js"), { recursive: true });
        });

        it("should normalize paths containing . and .. inside output directory", async () => {
            await runPlugin([`assets${sep}..${sep}app.js`]);

            expect(rmMock).toHaveBeenCalledWith(resolve(OUTPUT_ROOT, "app.js"), { recursive: true });
        });

        it("should allow an absolute path that is still inside output directory", async () => {
            const absolutePath = resolve(OUTPUT_ROOT, "assets/app.js");

            await runPlugin([absolutePath]);

            expect(rmMock).toHaveBeenCalledWith(absolutePath, {
                recursive: true,
            });
        });

        it("should delete multiple files", async () => {
            await runPlugin(["index.html", "assets/app.js", "assets/style.css"]);

            expect(rmMock).toHaveBeenCalledTimes(3);

            expect(rmMock).toHaveBeenCalledWith(resolve(OUTPUT_ROOT, "index.html"), { recursive: true });

            expect(rmMock).toHaveBeenCalledWith(resolve(OUTPUT_ROOT, "assets/app.js"), { recursive: true });

            expect(rmMock).toHaveBeenCalledWith(resolve(OUTPUT_ROOT, "assets/style.css"), { recursive: true });
        });

        it("should process duplicate target files independently", async () => {
            await runPlugin(["index.html", "index.html"]);

            expect(rmMock).toHaveBeenCalledTimes(2);
        });

        it("should not do anything when targetFiles is empty", async () => {
            await runPlugin([]);

            expect(existsSyncMock).not.toHaveBeenCalled();
            expect(rmMock).not.toHaveBeenCalled();
            expect(console.info).not.toHaveBeenCalled();
            expect(console.warn).not.toHaveBeenCalled();
            expect(console.error).not.toHaveBeenCalled();
        });
    });

    // --------------------------------------------------
    // 3. 文件不存在
    // --------------------------------------------------

    describe("missing files", () => {
        it("should warn when the target file does not exist", async () => {
            existsSyncMock.mockReturnValue(false);

            await runPlugin(["missing.js"]);

            expect(console.warn).toHaveBeenCalledWith(`${TAG} File missing.js does not exist, skipping...`);

            expect(rmMock).not.toHaveBeenCalled();
            expect(console.info).not.toHaveBeenCalled();
        });

        it("should skip missing files but continue deleting existing files", async () => {
            existsSyncMock.mockImplementation((filePath: string) => {
                return filePath === resolve(OUTPUT_ROOT, "exists.js");
            });

            await runPlugin(["missing.js", "exists.js"]);

            expect(rmMock).toHaveBeenCalledTimes(1);

            expect(rmMock).toHaveBeenCalledWith(resolve(OUTPUT_ROOT, "exists.js"), { recursive: true });

            expect(console.warn).toHaveBeenCalledWith(`${TAG} File missing.js does not exist, skipping...`);

            expect(console.info).toHaveBeenCalledWith(`${TAG} Ignore exists.js successfully.`);
        });
    });

    // --------------------------------------------------
    // 4. 路径安全校验
    // --------------------------------------------------

    describe("path validation", () => {
        it.each(["", ".", "..", `..${sep}`])("should reject paths that point to the output root: %s", async (filePath) => {
            await runPlugin([filePath]);

            const targetPath = resolve(OUTPUT_ROOT, filePath);

            expect(console.error).toHaveBeenCalledWith(
                `${TAG} Illegal path (${targetPath}), file must in the output folder (${OUT_DIR}).`
            );

            // 路径校验应发生在 existsSync 之前
            expect(existsSyncMock).not.toHaveBeenCalled();
            expect(rmMock).not.toHaveBeenCalled();
        });

        it.each([
            `..${sep}secret.txt`,
            `nested${sep}..${sep}..${sep}secret.txt`,
            resolve(OUTPUT_ROOT, "..", "sibling", "secret.txt"),
        ])("should reject paths escaping the output directory: %s", async (filePath) => {
            await runPlugin([filePath]);

            const targetPath = resolve(OUTPUT_ROOT, filePath);

            expect(console.error).toHaveBeenCalledWith(
                `${TAG} Illegal path (${targetPath}), file must in the output folder (${OUT_DIR}).`
            );

            expect(existsSyncMock).not.toHaveBeenCalled();
            expect(rmMock).not.toHaveBeenCalled();
        });
    });

    // --------------------------------------------------
    // 5. rm 删除异常
    // --------------------------------------------------

    describe("rm errors", () => {
        it("should catch rm rejection and log the error", async () => {
            const error = new Error("EPERM: operation not permitted");

            rmMock.mockRejectedValueOnce(error);

            await runPlugin(["locked.js"]);

            expect(console.error).toHaveBeenNthCalledWith(1, `${TAG} Error occurs while ignoring locked.js.`);

            expect(console.error).toHaveBeenNthCalledWith(2, error);

            expect(console.info).not.toHaveBeenCalled();
        });

        it("should continue deleting other files when one deletion fails", async () => {
            const error = new Error("EBUSY: resource busy");

            rmMock.mockRejectedValueOnce(error).mockResolvedValueOnce(undefined);

            await runPlugin(["locked.js", "normal.js"]);

            expect(rmMock).toHaveBeenCalledTimes(2);

            expect(console.error).toHaveBeenCalledWith(`${TAG} Error occurs while ignoring locked.js.`);

            expect(console.error).toHaveBeenCalledWith(error);

            expect(console.info).toHaveBeenCalledWith(`${TAG} Ignore normal.js successfully.`);
        });

        it("should catch synchronous exceptions thrown by rm", async () => {
            const error = new Error("Unexpected synchronous error");

            rmMock.mockImplementationOnce(() => {
                throw error;
            });

            await runPlugin(["error.js"]);

            expect(console.error).toHaveBeenCalledWith(`${TAG} Error occurs while ignoring error.js.`);

            expect(console.error).toHaveBeenCalledWith(error);
        });

        it("should log non-Error rejection values", async () => {
            const error = {
                code: "UNKNOWN",
                message: "Something strange happened",
            };

            rmMock.mockRejectedValueOnce(error);

            await runPlugin(["strange.js"]);

            expect(console.error).toHaveBeenCalledWith(error);
        });
    });

    // --------------------------------------------------
    // 6. Promise.all 外层异常
    // --------------------------------------------------

    describe("unexpected errors", () => {
        it("should catch exceptions thrown by existsSync", async () => {
            const error = new Error("Unexpected fs error");

            existsSyncMock.mockImplementation(() => {
                throw error;
            });

            await runPlugin(["unknown.js"]);

            expect(console.error).toHaveBeenNthCalledWith(1, `${TAG} Unknown error occurs.`);

            expect(console.error).toHaveBeenNthCalledWith(2, error);

            // 异常发生在 existsSync 阶段，不应该执行删除
            expect(rmMock).not.toHaveBeenCalled();
        });

        it("should handle closeBundle being called before configResolved", async () => {
            const plugin = ignoreFilesPlugin("app.js");

            await getHandler(plugin.closeBundle).call(plugin);

            expect(console.error).toHaveBeenCalledWith(`${TAG} Unknown error occurs.`);

            expect(existsSyncMock).not.toHaveBeenCalled();
            expect(rmMock).not.toHaveBeenCalled();
        });

        it("should continue other async tasks after Promise.all rejects", async () => {
            const error = new Error("existsSync failed");

            existsSyncMock.mockImplementation((filePath: string) => {
                if (filePath.endsWith("broken.js")) {
                    throw error;
                }

                return true;
            });

            await runPlugin(["broken.js", "normal.js"]);

            expect(console.error).toHaveBeenCalledWith(`${TAG} Unknown error occurs.`);

            // Promise.all 提前 reject 不会取消已经启动的任务
            expect(rmMock).toHaveBeenCalledWith(resolve(OUTPUT_ROOT, "normal.js"), { recursive: true });
        });
    });

    // --------------------------------------------------
    // 7. 并发行为
    // --------------------------------------------------

    describe("concurrency", () => {
        it("should start deleting all target files concurrently", async () => {
            let release!: () => void;

            const pending = new Promise<void>((resolve) => {
                release = resolve;
            });

            rmMock.mockImplementation(() => pending);

            const { plugin, closeBundle } = preparePlugin(["a.js", "b.js", "c.js"]);

            const closing = closeBundle.call(plugin);

            // rm 尚未完成，但三个删除任务都已经启动
            expect(rmMock).toHaveBeenCalledTimes(3);

            release();

            await closing;

            expect(console.info).toHaveBeenCalledTimes(3);
        });
    });
});
