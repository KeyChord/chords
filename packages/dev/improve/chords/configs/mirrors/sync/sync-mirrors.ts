import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { execaSync } from "@chord/com.npmjs.execa";
import { listMirrors } from "@chord/dev.improve.chords.configs.mirrors.list";

export const MIRRORED_BRANCHES = ["trunk", "staging", "production"];

// Node also runs this CLI in GitHub Actions, so keep the Node filesystem APIs.
export async function syncMirrors(
  env: NodeJS.ProcessEnv = process.env,
  request: typeof fetch = fetch,
): Promise<void> {
  if (!env.BUILD_BASE) throw new Error("BUILD_BASE must be set");
  const base = resolve(env.BUILD_BASE);
  if (!statSync(base).isDirectory()) throw new Error(`${base} is not a directory`);
  // trunk is development; staging and production are pre-releases and releases, which Chord
  // installs from the same branch of each mirror. SOURCE_DIR must be checked out at it.
  const ref = env.SYNC_BRANCH ? `refs/heads/${env.SYNC_BRANCH}` : env.GITHUB_REF;
  const branch = ref?.replace(/^refs\/heads\//, "");
  if (!branch || !MIRRORED_BRANCHES.includes(branch) || ref !== `refs/heads/${branch}`) {
    throw new Error("Mirrors can only be synced from refs/heads/trunk, staging or production");
  }
  if (env.CI && !env.API_TOKEN_GITHUB) throw new Error("API_TOKEN_GITHUB must be set in CI");

  const source = resolve(env.SOURCE_DIR || process.cwd());
  const prefix = relative(source, base).split("\\").join("/");
  if (!prefix || prefix === ".." || prefix.startsWith("../") || isAbsolute(prefix)) {
    throw new Error("BUILD_BASE must be inside SOURCE_DIR");
  }
  // Validate every destination before making any remote changes.
  const mirrors = listMirrors(base);
  const sourceGit = execaSync({ cwd: source, env });
  const sha = sourceGit("git", [
    "rev-parse",
    "--verify",
    `${env.GITHUB_SHA || "HEAD"}^{commit}`,
  ]).stdout;
  const message = sourceGit("git", ["show", "-s", "--format=%B", sha]).stdout;
  const author = sourceGit("git", ["show", "-s", "--format=%an <%ae>", sha]).stdout;
  const authorDate = sourceGit("git", ["show", "-s", "--format=%aI", sha]).stdout;
  const commitDate = sourceGit("git", ["show", "-s", "--format=%cI", sha]).stdout;
  // Release tags come from trunk only, so syncing another branch never moves one.
  const tags =
    branch === "trunk"
      ? sourceGit("git", ["tag", "--points-at", sha]).stdout.split("\n").filter(Boolean)
      : [];
  // Exclude run IDs and wall-clock time so replaying the same source is idempotent.
  const commitMessage = `${message}\n\nSource: https://github.com/KeyChord/chords/commit/${sha}`;
  const gitEnv: NodeJS.ProcessEnv = {
    ...env,
    GIT_AUTHOR_DATE: authorDate,
    GIT_COMMITTER_DATE: commitDate,
    GIT_COMMITTER_NAME: "improvebot",
    GIT_COMMITTER_EMAIL: "improvebot@users.noreply.github.com",
  };
  if (env.API_TOKEN_GITHUB) {
    // Keep credentials out of arguments, errors and on-disk Git configuration.
    const index = Number(env.GIT_CONFIG_COUNT || process.env.GIT_CONFIG_COUNT || "0");
    const header = Buffer.from(`x-access-token:${env.API_TOKEN_GITHUB}`).toString("base64");
    gitEnv.GIT_CONFIG_COUNT = String(index + 1);
    gitEnv[`GIT_CONFIG_KEY_${index}`] = "http.https://github.com/.extraheader";
    gitEnv[`GIT_CONFIG_VALUE_${index}`] = `AUTHORIZATION: basic ${header}`;
  }

  const failures: string[] = [];
  for (const { name, url } of mirrors) {
    console.log(`Mirror: ${name}${env.CI ? "" : " (dry run)"}`);
    const scratch = mkdtempSync(join(tmpdir(), "chords-mirror-"));
    try {
      // Export committed files only, preserving modes and symlinks. Neither a local
      // build nor mirror-only commits can leak into the authoritative snapshot.
      const archive = sourceGit("git", ["archive", "--format=tar", `${sha}:${prefix}/${name}`], {
        encoding: "buffer",
      }).stdout;
      const git = execaSync({ cwd: scratch, env: gitEnv });
      // The commit the mirror ends up on, when the sync keeps its existing one.
      let mirrorCommit: string | undefined;
      git("tar", ["-xf", "-"], { input: archive });
      git("git", ["init", "-b", "trunk", "."]);
      git("git", ["add", "--force", "--all"]);
      git("git", ["commit", "--allow-empty", `--author=${author}`, "-m", commitMessage]);
      const tagRefs = tags
        .filter((tag) => tag.startsWith(`${name}-js-v`))
        .map((tag) => {
          const version = tag.slice(`${name}-js-`.length);
          git("git", ["tag", version, "-m", commitMessage]);
          return `refs/tags/${version}:refs/tags/${version}`;
        });
      if (env.CI) {
        const api = async (path: string, method = "GET", body?: unknown) => {
          const response = await request(`https://api.github.com${path}`, {
            method,
            headers: {
              Accept: "application/vnd.github+json",
              "Content-Type": "application/json",
              Authorization: `Bearer ${env.API_TOKEN_GITHUB}`,
              "X-GitHub-Api-Version": "2022-11-28",
            },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(30_000),
          });
          if (!response.ok && !(method === "GET" && response.status === 404)) {
            throw new Error(`GitHub ${method} ${path} failed (${response.status})`);
          }
          return response;
        };
        const repo = `/repos/KeyChord/${name}`;
        const settings = {
          description: `Read-only mirror of KeyChord/chords/@keychord/${name}. Direct commits are overwritten; contribute to KeyChord/chords.`,
          homepage: `https://github.com/KeyChord/chords/tree/trunk/@keychord/${name}`,
          has_issues: false,
          has_projects: false,
          has_wiki: false,
          has_discussions: false,
        };
        if ((await api(repo)).status === 404) {
          await api("/orgs/KeyChord/repos", "POST", { name, private: false, ...settings });
        }
        // A package this source commit didn't change keeps its mirror commit. Chord installs a
        // package's release whenever its mirror's branch moves, so a new commit must always
        // mean new contents. A branch that would get the same contents as the mirror's trunk
        // takes trunk's commit, so promoting a package doesn't make Chord reinstall it. A
        // release tag still needs a commit to point at.
        let reused: string | undefined;
        if (tagRefs.length === 0) {
          for (const candidate of new Set([branch, "trunk"])) {
            const fetched = git("git", ["fetch", "--depth=1", url, `refs/heads/${candidate}`], {
              reject: false,
            });
            if (
              fetched.exitCode === 0 &&
              git("git", ["rev-parse", "FETCH_HEAD^{tree}"]).stdout ===
                git("git", ["rev-parse", "HEAD^{tree}"]).stdout
            ) {
              reused = candidate;
              mirrorCommit = git("git", ["rev-parse", "FETCH_HEAD"]).stdout;
              break;
            }
          }
        }
        if (reused === branch) {
          console.log(`Unchanged ${name}; keeping its mirror commit`);
        } else if (mirrorCommit) {
          console.log(`Unchanged ${name}; moving ${branch} to its trunk commit`);
          git("git", ["push", "--force", url, `${mirrorCommit}:refs/heads/${branch}`]);
        } else {
          // The mirror is never a parent. Force replaces divergent or unrelated history.
          git("git", ["push", "--force", url, `refs/heads/trunk:refs/heads/${branch}`, ...tagRefs]);
        }
        // An empty repository cannot select trunk as its default until after the push, and a
        // mirror first synced from another branch has no trunk yet.
        await api(
          repo,
          "PATCH",
          branch === "trunk" ? { ...settings, default_branch: "trunk" } : settings,
        );
        // Chord's Browse page links to a GitHub search for this topic. Like the settings
        // above, the mirror's topics are managed here and replaced on every sync.
        if (name.startsWith("chords-")) {
          await api(`${repo}/topics`, "PUT", { names: ["chordpack"] });
        }
      }
      console.log(`Completed ${name}: ${mirrorCommit ?? git("git", ["rev-parse", "HEAD"]).stdout}`);
    } catch (error) {
      console.error(`::error::Mirror ${name} failed`, error);
      failures.push(name);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
  if (failures.length) throw new Error(`Failed to sync mirrors: ${failures.join(", ")}`);
}
