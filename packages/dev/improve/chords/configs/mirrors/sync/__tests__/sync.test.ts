import { existsSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execaSync } from "@chord/com.npmjs.execa";
import { expect, test, onTestFinished, mock, spyOn } from "bun:test";
import { syncMirrors } from "#sync-mirrors";

function fixture(name = "new-package") {
  const root = mkdtempSync(join(tmpdir(), "chords-sync-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const source = join(root, "source");
  const base = join(source, "@keychord");
  const addon = join(base, name);
  const remotes = join(root, "remotes");
  const remote = join(remotes, name);
  mkdirSync(addon, { recursive: true });
  mkdirSync(remotes);
  const env = {
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
    GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z",
    GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: `url.file://${remotes}/.insteadOf`,
    GIT_CONFIG_VALUE_0: "https://github.com/KeyChord/",
    API_TOKEN_GITHUB: "test-token",
    GITHUB_SHA: "HEAD",
    GITHUB_REF: "refs/heads/trunk",
    BUILD_BASE: base,
    SOURCE_DIR: source,
    CI: "1",
  };
  const git = execaSync({ cwd: source, env });
  git("git", ["init", "-b", "trunk"]);
  // No repository.url: adding the directory must be sufficient.
  writeFileSync(join(addon, "package.json"), JSON.stringify({ name: `@keychord/${name}` }));
  writeFileSync(join(addon, "feature.txt"), "committed content");
  writeFileSync(join(addon, "run.sh"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  symlinkSync("feature.txt", join(addon, "linked.txt"));
  git("git", ["add", "."]);
  git("git", ["commit", "-m", "Source change"]);
  git("git", ["tag", `${name}-js-v1.2.3`]);
  git("git", ["tag", "other-package-js-v9.9.9"]);
  const request = mock<typeof fetch>(async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (init?.method === "GET") {
      return new Response("{}", { status: existsSync(remote) ? 200 : 404 });
    }
    if (init?.method === "POST") {
      expect(path).toBe("/orgs/KeyChord/repos");
      git("git", ["init", "--bare", "-b", "trunk", remote]);
    }
    return new Response("{}", { status: 200 });
  });
  return { root, source, addon, remote, git, env, request };
}

test.each([false, true])("automatically provisions mirrors only in CI (%s)", async (ci) => {
  const { addon, remote, git, env, request } = fixture();
  await syncMirrors({ ...env, CI: ci ? "1" : "" }, request);
  expect(existsSync(join(addon, ".git"))).toBe(false);
  if (!ci) {
    expect(request).not.toHaveBeenCalled();
    expect(existsSync(remote)).toBe(false);
    return;
  }
  const show = (...args: string[]) => git("git", ["--git-dir", remote, ...args]).stdout;
  expect(show("show", "trunk:feature.txt")).toBe("committed content");
  expect(show("show", "-s", "--format=%an <%ae>|%cn <%ce>", "trunk")).toBe(
    "Test <test@example.com>|improvebot <improvebot@users.noreply.github.com>",
  );
  expect(show("tag")).toBe("v1.2.3");
  expect(show("rev-parse", "v1.2.3^{}")).toBe(show("rev-parse", "trunk"));
  expect(show("ls-tree", "trunk", "run.sh")).toMatch(/^100755/);
  expect(show("ls-tree", "trunk", "linked.txt")).toMatch(/^120000/);
  expect(show("show", "trunk:linked.txt")).toBe("feature.txt");
  const creation = request.mock.calls.find(([, init]) => init?.method === "POST");
  expect(JSON.parse(String(creation?.[1]?.body))).toMatchObject({
    name: "new-package",
    private: false,
    has_issues: false,
    has_wiki: false,
  });
  const update = request.mock.calls.find(([, init]) => init?.method === "PATCH");
  expect(JSON.parse(String(update?.[1]?.body))).toMatchObject({ default_branch: "trunk" });
});

test("only chord package mirrors are tagged with the chordpack topic", async () => {
  const { env, request } = fixture("chords-example");
  await syncMirrors(env, request);
  const topics = request.mock.calls.find(([, init]) => init?.method === "PUT");
  expect(new URL(String(topics?.[0])).pathname).toBe("/repos/KeyChord/chords-example/topics");
  expect(JSON.parse(String(topics?.[1]?.body))).toEqual({ names: ["chordpack"] });
});

test("reruns discard mirror commits and moved tags without incorporating dirty source files", async () => {
  const { root, addon, remote, git, env, request } = fixture();
  await syncMirrors(env, request);
  const original = git("git", ["--git-dir", remote, "rev-parse", "trunk"]).stdout;
  const tag = git("git", ["--git-dir", remote, "rev-parse", "v1.2.3"]).stdout;
  const clone = join(root, "mirror-clone");
  git("git", ["clone", remote, clone]);
  writeFileSync(join(clone, "feature.txt"), "mirror-only edit");
  writeFileSync(join(clone, "extra.txt"), "mirror-only file");
  git("git", ["-C", clone, "add", "."]);
  git("git", ["-C", clone, "commit", "-m", "Must be overwritten"]);
  git("git", ["-C", clone, "tag", "--force", "v1.2.3"]);
  git("git", ["-C", clone, "push", "--force", "origin", "trunk", "--tags"]);
  writeFileSync(join(addon, "feature.txt"), "uncommitted source edit");
  writeFileSync(join(addon, "untracked.txt"), "untracked file");
  request.mockClear();
  await syncMirrors(env, request);
  const show = (...args: string[]) => git("git", ["--git-dir", remote, ...args]).stdout;
  expect(show("rev-parse", "trunk")).toBe(original);
  expect(show("rev-parse", "v1.2.3")).toBe(tag);
  expect(show("rev-list", "--count", "trunk")).toBe("1");
  expect(show("ls-tree", "--name-only", "trunk")).not.toMatch(/extra|untracked/);
  expect(show("show", "trunk:feature.txt")).toBe("committed content");
  expect(request.mock.calls.map(([, init]) => init?.method)).toEqual(["GET", "PATCH"]);

  // Source deletions and additions also replace the entire previous mirror tree.
  git("git", [
    "rm",
    "--force",
    "@keychord/new-package/feature.txt",
    "@keychord/new-package/linked.txt",
  ]);
  writeFileSync(join(addon, "replacement.txt"), "new source content");
  git("git", ["add", "@keychord/new-package/replacement.txt"]);
  git("git", ["commit", "-m", "Replace feature"]);
  await syncMirrors(env, request);
  expect(show("ls-tree", "--name-only", "trunk")).not.toMatch(/feature|linked|extra|untracked/);
  expect(show("show", "trunk:replacement.txt")).toBe("new source content");
});

test("a source commit that leaves a package unchanged keeps its mirror commit", async () => {
  const { root, addon, remote, git, env, request } = fixture();
  await syncMirrors(env, request);
  const show = (...args: string[]) => git("git", ["--git-dir", remote, ...args]).stdout;
  const first = show("rev-parse", "trunk");

  // A change elsewhere in the monorepo: Chord must not see this mirror as updated.
  writeFileSync(join(root, "source", "readme.md"), "elsewhere");
  git("git", ["add", "."]);
  git("git", ["commit", "-m", "Change something else"]);
  const log = spyOn(console, "log");
  onTestFinished(() => log.mockRestore());
  await syncMirrors(env, request);
  expect(show("rev-parse", "trunk")).toBe(first);
  expect(log.mock.calls.flat()).toContain("Unchanged new-package; keeping its mirror commit");
  expect(log.mock.calls.flat()).toContain(`Completed new-package: ${first}`);

  writeFileSync(join(addon, "feature.txt"), "changed content");
  git("git", ["commit", "-am", "Change the package"]);
  await syncMirrors(env, request);
  expect(show("rev-parse", "trunk")).not.toBe(first);
  expect(show("show", "trunk:feature.txt")).toBe("changed content");
});

test("release branches reuse trunk's mirror commit and never move tags", async () => {
  const { addon, remote, git, env, request } = fixture();
  await syncMirrors(env, request);
  const show = (...args: string[]) => git("git", ["--git-dir", remote, ...args]).stdout;
  const trunk = show("rev-parse", "trunk");
  const tag = show("rev-parse", "v1.2.3");

  // Promoting trunk unchanged: Chord must see the same commit it installed from trunk.
  request.mockClear();
  await syncMirrors({ ...env, SYNC_BRANCH: "production" }, request);
  expect(show("rev-parse", "production")).toBe(trunk);
  const patch = request.mock.calls.find(([, init]) => init?.method === "PATCH");
  expect(JSON.parse(String(patch?.[1]?.body))).not.toHaveProperty("default_branch");

  // staging gets new contents of its own; trunk and production stay where they are.
  writeFileSync(join(addon, "feature.txt"), "pre-release");
  git("git", ["commit", "-am", "Pre-release", "--quiet"]);
  git("git", ["tag", "new-package-js-v2.0.0"]);
  await syncMirrors({ ...env, SYNC_BRANCH: "staging" }, request);
  expect(show("show", "staging:feature.txt")).toBe("pre-release");
  expect(show("rev-parse", "trunk")).toBe(trunk);
  expect(show("rev-parse", "production")).toBe(trunk);
  expect(show("tag")).toBe("v1.2.3");
  expect(show("rev-parse", "v1.2.3")).toBe(tag);

  // Syncing staging again keeps its commit.
  const staging = show("rev-parse", "staging");
  await syncMirrors({ ...env, SYNC_BRANCH: "staging" }, request);
  expect(show("rev-parse", "staging")).toBe(staging);
});

test("missing credentials or a non-trunk ref fail before any remote access", async () => {
  const { env, request } = fixture();
  await expect(syncMirrors({ ...env, API_TOKEN_GITHUB: "" }, request)).rejects.toThrow(
    "API_TOKEN_GITHUB must be set in CI",
  );
  await expect(syncMirrors({ ...env, GITHUB_REF: "refs/heads/feature" }, request)).rejects.toThrow(
    "Mirrors can only be synced from refs/heads/trunk, staging or production",
  );
  await expect(syncMirrors({ ...env, SYNC_BRANCH: "feature" }, request)).rejects.toThrow(
    "Mirrors can only be synced from refs/heads/trunk, staging or production",
  );
  expect(request).not.toHaveBeenCalled();
});

test.each([401, 403, 500])(
  "API errors fail without attempting repository creation (%s)",
  async (status) => {
    const { remote, env } = fixture();
    const request = mock<typeof fetch>(async () => new Response("{}", { status }));
    const log = spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => log.mockRestore());
    await expect(syncMirrors(env, request)).rejects.toThrow("Failed to sync mirrors: new-package");
    expect(request).toHaveBeenCalledTimes(1);
    expect(existsSync(remote)).toBe(false);
  },
);
