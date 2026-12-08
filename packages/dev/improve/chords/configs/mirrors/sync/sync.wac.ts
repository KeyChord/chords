import { Workflow } from "@github-actions-workflow-ts/lib";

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
        // A push syncs its branch; scheduled and manual runs reconcile all three.
        matrix: {
          branch:
            '${{ fromJSON(github.event_name == \'push\' && format(\'["{0}"]\', github.ref_name) || \'["trunk","staging","production"]\') }}',
        },
        // One at a time, so two branches never both create a new mirror repository.
        "max-parallel": 1,
        "fail-fast": false,
      },
      steps: [
        {
          uses: "actions/checkout@v4",
          with: {
            // Queued and manual runs always reconcile the branch's latest commit.
            ref: "${{ matrix.branch }}",
            "fetch-depth": 0,
            "persist-credentials": false,
          },
        },
        { uses: "voidzero-dev/setup-vp@v1", with: { cache: true } },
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
