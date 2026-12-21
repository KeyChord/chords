import { Workflow } from "@github-actions-workflow-ts/lib";

// Exact commits, because this workflow holds a token that can write to every mirror.
const CHECKOUT_V4 = "11d5960a326750d5838078e36cf38b85af677262";
const SETUP_VP_V1 = "250f29ce396baf5e8f24498e17c0dfdebabc26eb";

export const syncWorkflow = new Workflow("sync", {
  name: "Sync",
  on: {
    // trunk is development; staging and production are each mirror's pre-releases and
    // releases, which Chord installs.
    push: { branches: ["trunk", "staging", "production"] },
    workflow_dispatch: {},
    // Repair mirror-only edits even when the source has not changed.
    schedule: [{ cron: "17 * * * *" }],
  },
  permissions: { contents: "read" },
  concurrency: {
    group: "sync-mirrors",
    "cancel-in-progress": false,
  },
  jobs: {
    "sync-to-mirrors": {
      if: "${{ github.repository == 'KeyChord/chords' }}",
      "runs-on": "ubuntu-latest",
      "timeout-minutes": 20,
      strategy: {
        // Always all three: GitHub keeps one waiting run per group and drops the others, so a
        // run for the pushed branch alone would lose a push to another branch behind it.
        matrix: { branch: ["trunk", "staging", "production"] },
        // One at a time, so two branches never both create a new mirror repository.
        "max-parallel": 1,
        "fail-fast": false,
      },
      steps: [
        {
          uses: `actions/checkout@${CHECKOUT_V4}`,
          with: {
            // Queued and manual runs always reconcile the branch's latest commit.
            ref: "${{ matrix.branch }}",
            "fetch-depth": 0,
            "persist-credentials": false,
          },
        },
        { uses: `voidzero-dev/setup-vp@${SETUP_VP_V1}`, with: { cache: true } },
        {
          name: "Verify generated workflow",
          run: "git diff --exit-code -- .github/workflows",
        },
        {
          name: "Sync read-only mirrors",
          run: "vp run mirrors:sync",
          env: {
            BUILD_BASE: "${{ github.workspace }}/@keychord",
            // checkout may have advanced beyond the revision that queued the run.
            GITHUB_SHA: "HEAD",
            // GitHub doesn't let a step override GITHUB_REF, which scheduled runs set to trunk.
            SYNC_BRANCH: "${{ matrix.branch }}",
            API_TOKEN_GITHUB: "${{ secrets.ORG_KEYCHORD_BOT_PAT }}",
          },
        },
      ],
    },
  },
});
