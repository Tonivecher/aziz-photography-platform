import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const source = fs.readFileSync(path.resolve("public/theme-init.js"), "utf8");

function initializeTheme({ saved, systemDark, pathname = "/" }: { saved: string | null; systemDark: boolean; pathname?: string }) {
  const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> };
  const meta = {
    content: "#f0efec",
    setAttribute(name: string, value: string) {
      if (name === "content") this.content = value;
    },
  };

  vm.runInNewContext(source, {
    window: {
      location: { pathname },
      localStorage: { getItem: () => saved },
      matchMedia: () => ({ matches: systemDark }),
    },
    document: {
      documentElement: root,
      querySelector: () => meta,
    },
  });

  return { theme: root.dataset.theme, colorScheme: root.style.colorScheme, themeColor: meta.content };
}

describe("theme bootstrap", () => {
  it("uses a saved visitor choice before the system preference", () => {
    expect(initializeTheme({ saved: "light", systemDark: true })).toEqual({
      theme: "light",
      colorScheme: "light",
      themeColor: "#f0efec",
    });
  });

  it("uses the system preference when no choice is stored", () => {
    expect(initializeTheme({ saved: null, systemDark: true })).toEqual({
      theme: "dark",
      colorScheme: "dark",
      themeColor: "#101216",
    });
  });

  it("keeps the private admin surface in its existing light theme", () => {
    expect(initializeTheme({ saved: "dark", systemDark: true, pathname: "/admin" })).toEqual({
      theme: "light",
      colorScheme: "light",
      themeColor: "#f0efec",
    });
  });
});
