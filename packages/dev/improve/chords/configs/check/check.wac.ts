import { Workflow } from "@github-actions-workflow-ts/lib";

const CHECKOUT_V4 = "11d5960a326750d5838078e36cf38b85af677262";
const SETUP_BUN_V2 = "0c5077e51419868618aeaa5fe8019c62421857d6";

export const checkWorkflow = new Workflow("check", {
  name: "Check",
  on: {
    push: { branches: ["trunk", "staging", "production"] },
    pull_request: {},
  },
  permissions: { contents: "read" },
  concurrency: {
    group: "check-${{ github.ref }}",
    "cancel-in-progress": true,
  },
  jobs: {
    "chord-files": {
      "runs-on": "ubuntu-latest",
      "timeout-minutes": 5,
      steps: [
        { uses: `actions/checkout@${CHECKOUT_V4}`, with: { "persist-credentials": false } },
        { uses: `oven-sh/setup-bun@${SETUP_BUN_V2}` },
        {
          // These read only files of the repository, so nothing needs installing.
          name: "Check every package's chord files",
          "working-directory": "@keychord/chordtest",
          run: "bun test --isolate src/__tests__/chord-files.test.ts src/__tests__/global-chords.test.ts",
        },
      ],
    },
  },
});
