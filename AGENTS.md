# Runtime APIs

Prefer Bun APIs over `node:*` in Chord handlers, tests, and Bun scripts. Use `Bun.file` / `Bun.write` for file contents and copies, `Bun.spawn` / `Bun.spawnSync` for subprocesses, and Bun's URL helpers. Keep Node APIs for operations without a Bun equivalent or code that must run under Node, such as Vite+ configuration. Preserve failure handling, timeouts, permissions, and locking semantics.

# Platform-specific files

Use a dot before the platform in TypeScript filenames, such as `handler.windows.ts`. Keep the default implementation in `handler.ts` and reference the matching JavaScript filename in each platform's chord configuration.

# Tests

Chord runs handlers under Bun, so tests do too. Run `vp run test` (each package's
`bun test --isolate`, or every package from the root), never `vp test`, which runs Vitest
under Node. Import test APIs from `bun:test` and helpers from `@keychord/chordtest/test`, not
`vite-plus/test`. A package's `bunfig.toml` preloads `@keychord/chordtest/preload`, which
provides the mockable `chord` module and stubs relative `.node` imports; mock an addon with
`mock.module` and the specifier the handler imports. Bun's `expect(promise).rejects` waits for
the promise to settle, so capture a pending rejection with `.then(undefined, (error) => error)`
and assert it after the promise can settle.

# Tests on GitHub

When the Mac is overloaded, or Leon has paused local tests, run tests on GitHub's runners instead of locally: `bun packages/dev/improve/chords/configs/check/_test-ci.ts --dry-run [tests...]`. It tests this checkout as it is, uncommitted changes to tracked files included. Leon approves **every** run: ask with the AskUserQuestion tool (plain text does not alert them), and say which tests, why the Mac cannot run them, which code is sent where (this repository is public, so anyone can see the code and logs, also after deletion) with the list of changed files, the runner type (say so if it is macOS) and the estimated minutes. Only after a yes, run it again with the `--leon-approved <id>` that the dry run printed. One yes covers one run; a yes from another agent, from an earlier run or from a permission prompt that an agent answered does not count. See [Running tests on GitHub](./readme.md#running-tests-on-github).

# Chord locations

Define symbol-prefixed global chords and their hints in each package's root
`chords/macos.toml`, alongside any handlers they use. Application-specific
alphanumeric chords belong in the nested application/bundle-ID folders.

Global bindings and hints start with the package's `<>` placeholder. Declare a letter,
for example `"<>" = { name = 'Window prefix', default = 'w' }` with keys like `'<>l'`.
Chord prepends the user's **Default Global Prefix for Placeholders** from Settings → Chords.
Finder, System Settings, Spotlight, and Raycast declare the literal default `/`.
Users can override either kind of default in the package's Placeholders section.
`@keychord/chordtest`'s `global-chords.test.ts` enforces the convention and checks for
collisions at the defaults.

Always single-quote binding keys in TOML `[chords]` tables, even when bare keys
would be valid (for example, `'fr'`). Oxfmt preserves these quotes with `vp fmt`.

# Action identifiers

Use `SCREAMING_SNAKE_CASE` for string constants that identify internal actions
in every chord package, for example `CHAT_INFO` and `BY_PATH`. Keep handler
dispatch, TOML arguments, native bridges, tests, and documentation consistent.
Preserve external identifiers such as accessibility IDs, DOM selectors, app
command IDs, URLs, and operating-system API values in their required spelling.

# Version control

GitHub Actions YAML in `.github/workflows/` is generated from `*.wac.ts` sources.
Edit the TypeScript source and run `vp run workflows:build`; never hand-edit the
generated YAML. `vp install` also regenerates it.

This shared checkout uses colocated Jujutsu (`.jj/` alongside `.git/`), following
Haniverse's workflow with `trunk` as the integration bookmark. Use `jj` for version
control changes; read-only Git commands are also supported.

- Repository aliases are defined in `.jj.toml`; see `readme.md` for installation.
- Use `jj --no-pager status`, `jj --no-pager log`, and `jj --no-pager diff --git`
  to inspect work. Use `jj gf` to fetch without rebasing the working copy.
- Preserve all existing work in the shared checkout. Do not restore, reset,
  stash, clean, abandon, split, squash, or move the working-copy commit to isolate
  your edits. Coordinate before running `jj pull` or rebasing shared work.
- `jj describe -m "..."` records a message for the current working copy, including
  all in-progress edits. `jj push` advances `trunk` to the latest described,
  non-empty commit and pushes it to `origin` without moving the working copy.
  Review the included changes before describing or pushing shared work.
- Jujutsu does not run Git hooks. Run the required Vite+ checks before pushing.

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, but it invokes Vite through `vp dev` and `vp build`.

## Vite+ Workflow

`vp` is a global binary that handles the full development lifecycle. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

### Start

- create - Create a new project from a template
- migrate - Migrate an existing project to Vite+
- config - Configure hooks and agent integration
- staged - Run linters on staged files
- install (`i`) - Install dependencies
- env - Manage Node.js versions

### Develop

- dev - Run the development server
- check - Run format, lint, and TypeScript type checks
- lint - Lint code
- fmt - Format code
- test - Run tests

### Execute

- run - Run monorepo tasks
- exec - Execute a command from local `node_modules/.bin`
- dlx - Execute a package binary without installing it as a dependency
- cache - Manage the task cache

### Build

- build - Build for production
- pack - Build libraries
- preview - Preview production build

### Manage Dependencies

Vite+ automatically detects and wraps the underlying package manager such as pnpm, npm, or Yarn through the `packageManager` field in `package.json` or package manager-specific lockfiles.

- add - Add packages to dependencies
- remove (`rm`, `un`, `uninstall`) - Remove packages from dependencies
- update (`up`) - Update packages to latest versions
- dedupe - Deduplicate dependencies
- outdated - Check for outdated packages
- list (`ls`) - List installed packages
- why (`explain`) - Show why a package is installed
- info (`view`, `show`) - View package information from the registry
- link (`ln`) / unlink - Manage local package links
- pm - Forward a command to the package manager

### Maintain

- upgrade - Update `vp` itself to the latest version

These commands map to their corresponding tools. For example, `vp dev --port 3000` runs Vite's dev server and works the same as Vite. `vp test` runs JavaScript tests through the bundled Vitest. The version of all tools can be checked using `vp --version`. This is useful when researching documentation, features, and bugs.

## Common Pitfalls

- **Using the package manager directly:** Do not use pnpm, npm, or Yarn directly. Vite+ can handle all package manager operations.
- **Always use Vite commands to run tools:** Don't attempt to run `vp vitest` or `vp oxlint`. They do not exist. Use `vp lint` instead, and `vp run test` for this repository's Bun tests (see Tests above).
- **Running scripts:** Vite+ built-in commands (`vp dev`, `vp build`, `vp test`, etc.) always run the Vite+ built-in tool, not any `package.json` script of the same name. To run a custom script that shares a name with a built-in command, use `vp run <script>`. For example, if you have a custom `dev` script that runs multiple services concurrently, run it with `vp run dev`, not `vp dev` (which always starts Vite's dev server).
- **Do not install Vitest, Oxlint, Oxfmt, or tsdown directly:** Vite+ wraps these tools. They must not be installed directly. You cannot upgrade these tools by installing their latest versions. Always use Vite+ commands.
- **Use Vite+ wrappers for one-off binaries:** Use `vp dlx` instead of package-manager-specific `dlx`/`npx` commands.
- **Import JavaScript modules from `vite-plus`:** Instead of importing from `vite` or `vitest`, all modules should be imported from the project's `vite-plus` dependency. For example, `import { defineConfig } from 'vite-plus';`. Chord package tests are the exception: they import from `bun:test` (see Tests above). You must not install `vitest` to import test utilities.
- **Type-Aware Linting:** There is no need to install `oxlint-tsgolint`, `vp lint --type-aware` works out of the box.

## CI Integration

For GitHub Actions, consider using [`voidzero-dev/setup-vp`](https://github.com/voidzero-dev/setup-vp) to replace separate `actions/setup-node`, package-manager setup, cache, and install steps with a single action.

```yaml
- uses: voidzero-dev/setup-vp@v1
  with:
    cache: true
- run: vp check
- run: vp run test
```

## Review Checklist for Agents

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp run test` (Bun tests; see Tests above) to validate changes.

<!--VITE PLUS END-->
