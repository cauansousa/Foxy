import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { fileOfModuleId, indicatorGuard, isInside, isLocalOnlyHost } from "./indicatorGuard";

const root = mkdtempSync(path.join(tmpdir(), "foxy-guard-"));
const dir = path.join(root, "indicators");
mkdirSync(path.join(dir, "src"), { recursive: true });
writeFileSync(path.join(dir, "src", "web.ts"), "export {}");
mkdirSync(path.join(root, "web"));
symlinkSync(path.join(dir, "src"), path.join(root, "web", "link"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Hook = (this: unknown, ...args: unknown[]) => unknown;
function hooks(command: "build" | "serve") {
  const plugin = indicatorGuard(dir, root) as unknown as Record<string, Hook>;
  plugin.config!.call(undefined, {}, { command, mode: "test" });
  const errors: string[] = [];
  const ctx = { error: (m: string) => { errors.push(m); throw new Error(m); }, getModuleIds: () => [] as string[] };
  return { plugin, ctx, errors };
}

describe("indicator guard", () => {
  it("reads the file out of a module id", () => {
    expect(fileOfModuleId("/a/b.ts?import&v=1")).toBe("/a/b.ts");
    expect(fileOfModuleId("\0/a/b.ts")).toBe("/a/b.ts");
    expect(fileOfModuleId("/@fs/a/b.ts#x")).toBe("/a/b.ts");
  });

  it("recognises files of the folder, also behind a query or a symlink, and nothing else", () => {
    expect(isInside(dir, path.join(dir, "src", "web.ts"))).toBe(true);
    expect(isInside(dir, path.join(dir, "src", "web.ts") + "?v=123")).toBe(true);
    expect(isInside(dir, path.join(root, "web", "link", "web.ts"))).toBe(true);
    expect(isInside(dir, path.join(root, "web", "src", "overlay", "load.ts"))).toBe(false);
    expect(isInside(dir, dir + "-other/x.ts")).toBe(false);
  });

  it("a build fails when a file of the folder is loaded or transformed", () => {
    const { plugin, ctx, errors } = hooks("build");
    const file = path.join(dir, "src", "web.ts");
    expect(() => plugin.load!.call(ctx, file)).toThrow(/entered the build/);
    expect(() => plugin.transform!.call(ctx, "code", file + "?v=1")).toThrow(/entered the build/);
    expect(plugin.load!.call(ctx, path.join(root, "web", "main.ts"))).toBeNull();
    expect(errors).toHaveLength(2);
  });

  it("a build fails at the end if the folder is in the module graph anyway", () => {
    const { plugin, ctx } = hooks("build");
    ctx.getModuleIds = () => [path.join(root, "web", "main.ts"), path.join(root, "web", "link", "web.ts")];
    expect(() => plugin.buildEnd!.call(ctx)).toThrow(/entered the build/);
  });

  it("the dev server is left alone by those hooks", () => {
    const { plugin, ctx } = hooks("serve");
    expect(plugin.load!.call(ctx, path.join(dir, "src", "web.ts"))).toBeNull();
  });

  it("allows the folder in the dev server only with VITE_INDICATORS=1", () => {
    const plugin = indicatorGuard(dir, root) as unknown as Record<string, Hook>;
    const before = process.env.VITE_INDICATORS;
    try {
      delete process.env.VITE_INDICATORS;
      expect(plugin.config!.call(undefined, {}, { command: "serve", mode: "test" })).toBeUndefined();
      process.env.VITE_INDICATORS = "1";
      expect(plugin.config!.call(undefined, {}, { command: "serve", mode: "test" })).toEqual({ server: { fs: { allow: [dir] } } });
      expect(plugin.config!.call(undefined, {}, { command: "build", mode: "test" })).toBeUndefined();
      expect(plugin.config!.call(undefined, {}, { command: "serve", mode: "test", isPreview: true })).toBeUndefined();
    } finally {
      if (before === undefined) delete process.env.VITE_INDICATORS;
      else process.env.VITE_INDICATORS = before;
    }
  });

  it("refuses to serve on the network when the indicators are on", () => {
    const plugin = indicatorGuard(dir, root) as unknown as Record<string, Hook>;
    const resolved = (flag: string | undefined, host: string | boolean | undefined, command = "serve") => ({
      command,
      env: { VITE_INDICATORS: flag },
      server: { host },
      preview: { host: undefined },
    });
    for (const host of [true, "0.0.0.0", "192.168.0.10", "::"]) {
      expect(() => plugin.configResolved!.call(undefined, resolved("1", host))).toThrow(/refusing to start/);
      expect(() => plugin.configResolved!.call(undefined, resolved(undefined, host))).not.toThrow();
      expect(() => plugin.configResolved!.call(undefined, resolved("0", host))).not.toThrow();
    }
    for (const host of [undefined, false, "localhost", "127.0.0.1", "::1"]) {
      expect(() => plugin.configResolved!.call(undefined, resolved("1", host))).not.toThrow();
      expect(isLocalOnlyHost(host)).toBe(true);
    }
  });
});
