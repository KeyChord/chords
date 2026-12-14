import { defineConfig } from "vite-plus";

// Tests run with `bun test` in each package (`vp run -r test`), not Vitest.
export default defineConfig({
  fmt: {
    // Oxfmt preserves TOML key quotes, including optional single quotes on chord bindings.
    // Loaders that @keychord/config generates from each add-on's Rex manifest, and what
    // rex-codegen writes beside each add-on's Rust declaration.
    ignorePatterns: [".github/workflows/*.yml", "**/src/js/generated/**", "**/rex/generated/**"],
  },
  lint: {
    // TypeScript that rex-codegen writes beside each add-on's Rust declaration, for other hosts.
    ignorePatterns: ["**/rex/generated/**"],
  },
  staged: {
    "*.{js,ts,tsx,json,toml}": "vp fmt",
  },
});
