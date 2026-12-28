// package.json
var name = "@keychord/chords-vscode";
var displayName = "VSCode";
var version = "0.0.1";
var description = "Chords for VSCode and its forks, including Cursor.";
var repository = {
  type: "git",
  url: "https://github.com/KeyChord/chords-vscode",
};
var type = "module";
var scripts = { test: "bun test --isolate" };
var devDependencies = {
  "@keychord/chordtest": "workspace:*",
  "@keychord/config": "catalog:",
  "@keychord/tsconfig": "catalog:",
};
var chords = {
  com: {
    microsoft: {
      VSCode: {
        "linux.toml": {
          name: "VSCode",
          executables: ["code", "code-insiders"],
          import: [{ file: "vscode.desktop.toml" }],
          on: { command: { file: "vscode-command.js" } },
          chords: {
            fpr: {
              name: "File: Copy Relative Path",
              shortcut: "ctrl+shift+alt+c",
            },
            frp: {
              name: "File: Relative Path",
              shortcut: "ctrl+shift+alt+c",
            },
            fm: {
              name: "File: Format",
              shortcut: "ctrl+shift+i",
            },
            hb: {
              name: "History: Back",
              shortcut: "ctrl+alt+-",
            },
            hf: {
              name: "History: Forward",
              shortcut: "ctrl+shift+-",
            },
            po: {
              name: "Panel: Open",
              "@input:command": ["workbench.action.quickOpenView"],
            },
            pf: {
              name: "Panel: Forward",
              "@input:command": ["workbench.action.quickOpenNavigateNextInViewPicker"],
            },
            pb: {
              name: "Panel: Back",
              "@input:command": ["workbench.action.quickOpenNavigatePreviousInViewPicker"],
            },
            eq: {
              name: "Editor: Quit",
              shortcut: "ctrl+w",
            },
            cdp: {
              name: "Code: Definition Peek",
              shortcut: "ctrl+shift+f10",
            },
            ccb: {
              name: "Code: Comment Block",
              shortcut: "ctrl+shift+a",
            },
            ncf: {
              name: "Notebook Cell: Format",
              shortcut: "ctrl+shift+i",
            },
            ach: {
              name: "Accessibility: Help",
              "@input:command": ["editor.action.accessibilityHelp"],
            },
            av: {
              name: "Accessibility View",
              "@input:command": ["editor.action.accessibleView"],
            },
          },
        },
        "macos.toml": {
          name: "VSCode",
          on: { command: { file: "vscode-command.js" } },
          chords: {
            "?f": { name: "Find / File" },
            "f[": {
              name: "Find Previous",
              shortcut: "shift+cmd+g",
            },
            "f]": {
              name: "Find Next",
              shortcut: "cmd+g",
            },
            fr: {
              name: "Find and Replace",
              shortcut: "alt+cmd+f",
            },
            fg: {
              name: "Find Globally",
              shortcut: "shift+cmd+f",
            },
            frg: {
              name: "Find Replace Globally",
              shortcut: "shift+cmd+h",
            },
            fpa: {
              name: "File Path: Absolute (copy to clipboard)",
              "@input:command": ["copyFilePath"],
            },
            fpr: {
              name: "File: Path: Relative (copy to clipboard)",
              "@input:command": ["workbench.action.files.copyPathOfActiveFile"],
            },
            frp: {
              name: "File: Relative Path",
              shortcut: "shift+alt+cmd+c",
            },
            fn: {
              name: "File: New",
              shortcut: "ctrl+opt+cmd+n",
            },
            fnn: {
              name: "File: New Name",
              "@input:command": ["renameFile"],
            },
            fh: {
              name: "File: Here",
              "@input:command": ["explorer.newFile"],
            },
            fd: {
              name: "File: Directory",
              "@input:command": ["explorer.newFolder"],
            },
            fc: {
              name: "File: Close Directory",
              shortcut: "cmd+k f",
            },
            fnu: {
              name: "File: New Untitled File",
              shortcut: "cmd+n",
            },
            ft: {
              name: "File: Move to Trash",
              "@input:command": ["moveFileToTrash"],
            },
            fm: {
              name: "File: Format",
              shortcut: "shift+alt+f",
            },
            fs: {
              name: "File: Show",
              "@input:command": ["revealInExplorer"],
            },
            fra: {
              name: "search.action.replaceAllInFile",
              shortcut: "shift+cmd+enter",
            },
            fo: {
              name: "File: Open",
              shortcut: "cmd+o",
            },
            for: {
              name: "File: Open Recent",
              shortcut: "ctrl+r",
            },
            "?ff": { name: "Folding: Fold" },
            ff: {
              name: "Folding: Fold",
              shortcut: "alt+cmd+[",
            },
            ffa: {
              name: "Folding: Fold All",
              shortcut: "cmd+k cmd+0",
            },
            ffc: {
              name: "Folding: Fold Comments",
              shortcut: "cmd+k cmd+/",
            },
            ffr: {
              name: "Folding: Fold Recursively",
              shortcut: "cmd+k cmd+[",
            },
            ffe: {
              name: "Folding: Fold All Except",
              shortcut: "cmd+k cmd+-",
            },
            ffm: {
              name: "Folding: Fold All Marker Regions",
              shortcut: "cmd+k cmd+8",
            },
            "?fu": { name: "Folding: Unfold" },
            fu: {
              name: "Folding: Unfold",
              shortcut: "alt+cmd+]",
            },
            fua: {
              name: "Folding: Unfold All",
              shortcut: "cmd+k cmd+j",
            },
            fuc: {
              name: "Folding: Unfold Comments",
              "@input:command": ["editor.unfoldAllBlockComments"],
            },
            fur: {
              name: "Folding: Unfold Recursively",
              shortcut: "cmd+k cmd+]",
            },
            fue: {
              name: "Folding: Unfold All Except",
              shortcut: "cmd+k cmd+=",
            },
            fum: {
              name: "Folding: Unfold All Marker Regions",
              shortcut: "cmd+k cmd+9",
            },
            ffs: {
              name: "Folding: From Selection",
              shortcut: "cmd+k cmd+,",
            },
            frm: {
              name: "Folding: Remove Manual",
              shortcut: "cmd+k cmd+.",
            },
            ftr: {
              name: "Folding: Toggle Recursively",
              shortcut: "cmd+k shift+cmd+l",
            },
            '?f"1-7"': { name: "Folding: Level" },
            f1: {
              name: "editor.foldLevel1",
              shortcut: "cmd+k cmd+1",
            },
            f2: {
              name: "editor.foldLevel2",
              shortcut: "cmd+k cmd+2",
            },
            f3: {
              name: "editor.foldLevel3",
              shortcut: "cmd+k cmd+3",
            },
            f4: {
              name: "editor.foldLevel4",
              shortcut: "cmd+k cmd+4",
            },
            f5: {
              name: "editor.foldLevel5",
              shortcut: "cmd+k cmd+5",
            },
            f6: {
              name: "editor.foldLevel6",
              shortcut: "cmd+k cmd+6",
            },
            f7: {
              name: "editor.foldLevel7",
              shortcut: "cmd+k cmd+7",
            },
            hb: {
              name: "History: Back",
              "@input:command": ["workbench.action.navigateBack"],
            },
            hf: {
              name: "History: Forward",
              "@input:command": ["workbench.action.navigateForward"],
            },
            "?p": { name: "Panel" },
            pa: {
              name: "Panel: AI",
              shortcut: "ctrl+cmd+i",
            },
            pd: {
              name: "Panel: Debug",
              shortcut: "shift+cmd+d",
            },
            pe: {
              name: "Panel: Explorer",
              shortcut: "shift+cmd+e",
            },
            pg: {
              name: "Panel: Git",
              shortcut: "ctrl+shift+g",
            },
            pmd: {
              name: "Panel: Move Down",
              shortcut: "cmd+k down",
            },
            pml: {
              name: "Panel: Move Left",
              shortcut: "cmd+k left",
            },
            pmr: {
              name: "Panel: Move Right",
              shortcut: "cmd+k right",
            },
            pmu: {
              name: "Panel: Move Up",
              shortcut: "cmd+k up",
            },
            pp: {
              name: "Panel: Problems",
              shortcut: "shift+cmd+m",
            },
            ps: {
              name: "Panel: Search",
              shortcut: "shift+cmd+f",
            },
            psb: {
              name: "Panel: Side Bar",
              shortcut: "cmd+b",
            },
            pm: {
              name: "Panel: Marketplace",
              shortcut: "shift+cmd+x",
            },
            po: {
              name: "Panel: Open",
              shortcut: "cmd+shift+p v i e w space",
            },
            pf: {
              name: "Panel: Forward",
              shortcut: "ctrl+q",
            },
            pb: {
              name: "Panel: Back",
              shortcut: "ctrl+shift+q",
            },
            pi: {
              name: "Panel: Info",
              shortcut: "cmd+j",
            },
            px: {
              name: "Panel: Next",
              shortcut: "f6",
            },
            pv: {
              name: "Panel: Previous",
              shortcut: "shift+f6",
            },
            pgk: {
              name: "Page: Keybindings",
              shortcut: "cmd+k cmd+s",
            },
            pgs: {
              name: "Page: Settings",
              shortcut: "cmd+,",
            },
            "?e": { name: "Editor" },
            ea: {
              name: "Editor: Actions",
              shortcut: "cmd+.",
            },
            ek: {
              name: "Editor: Kwik Fix",
              shortcut: "cmd+.",
            },
            es: {
              name: "Editor: Focus",
              "@input:command": ["workbench.action.focusActiveEditorGroup"],
            },
            ep: {
              name: "Editor: Pin",
              shortcut: "cmd+k shift+enter",
            },
            eu: {
              name: "Editor: Unpin",
              shortcut: "cmd+k shift+enter",
            },
            esa: {
              name: "Editor: Show All",
              shortcut: "alt+cmd+tab",
            },
            eo: {
              name: "Editor: Open Recently Closed",
              shortcut: "shift+cmd+t",
            },
            "e[": {
              name: "Editor: Previous",
              shortcut: "cmd+k alt+cmd+left",
            },
            "e]": {
              name: "Editor: Next",
              shortcut: "shift+cmd+]",
            },
            "e]g": {
              name: "Editor: Next in Group",
              shortcut: "cmd+k alt+cmd+right",
            },
            ef: {
              name: "Editor: Forward",
              shortcut: "ctrl+shift+tab",
            },
            eb: {
              name: "Editor: Back",
              shortcut: "ctrl+tab",
            },
            "?eq": { name: "Editor: Quit" },
            eq: {
              name: "Editor: Quit",
              shortcut: "cmd+w",
            },
            eqa: {
              name: "Editor: Quit All",
              shortcut: "cmd+k cmd+w",
            },
            eqo: {
              name: "Editor: Quit Others",
              shortcut: "alt+cmd+t",
            },
            equ: {
              name: "Split: Quit Unmodified",
              shortcut: "cmd+k u",
            },
            "?eg": { name: "Editor Group" },
            egd: {
              name: "workbench.action.moveActiveEditorGroupDown",
              shortcut: "cmd+k down",
            },
            egl: {
              name: "workbench.action.moveActiveEditorGroupLeft",
              shortcut: "cmd+k left",
            },
            egr: {
              name: "workbench.action.moveActiveEditorGroupRight",
              shortcut: "cmd+k right",
            },
            egu: {
              name: "workbench.action.moveActiveEditorGroupUp",
              shortcut: "cmd+k up",
            },
            "?t": { name: "Tab / Terminal" },
            t1: {
              name: "Tab 1",
              shortcut: "ctrl+1",
            },
            t2: {
              name: "Tab 2",
              shortcut: "ctrl+2",
            },
            t3: {
              name: "Tab 3",
              shortcut: "ctrl+3",
            },
            t4: {
              name: "Tab 4",
              shortcut: "ctrl+4",
            },
            t5: {
              name: "Tab 5",
              shortcut: "ctrl+5",
            },
            t6: {
              name: "Tab 6",
              shortcut: "ctrl+6",
            },
            t7: {
              name: "Tab 7",
              shortcut: "ctrl+7",
            },
            t8: {
              name: "Tab 8",
              shortcut: "ctrl+8",
            },
            t9: {
              name: "Tab 9",
              shortcut: "ctrl+9",
            },
            ta: {
              name: "Terminal: Actions",
              shortcut: "cmd+.",
            },
            tc: {
              name: "Terminal: Clear",
              shortcut: "cmd+k",
            },
            ti: {
              name: "Terminal: Input Chat",
              shortcut: "cmd+i",
            },
            tn: {
              name: "workbench.action.terminal.new",
              "@input:command": ["workbench.action.terminal.new"],
            },
            tt: {
              name: "Terminal: Toggle",
              "@input:command": ["workbench.action.terminal.toggleTerminal"],
            },
            tl: {
              name: "Terminal: Link Open",
              shortcut: "shift+cmd+o",
            },
            ts: {
              name: "Terminal: Split",
              shortcut: "ctrl+shift+5",
            },
            ton: {
              name: "Terminal: Open Native",
              shortcut: "shift+cmd+c",
            },
            "?s": { name: "Search / Split" },
            sg: {
              name: "Search Globally",
              shortcut: "cmd+p",
            },
            sf: {
              name: "Search Files",
              shortcut: "cmd+p",
            },
            sa: {
              name: "Split: Auto",
              shortcut: "cmd+backslash",
            },
            sl: {
              name: "Split: Left",
              "@input:command": ["workbench.action.splitEditorLeft"],
            },
            sr: {
              name: "Split: Right",
              "@input:command": ["workbench.action.splitEditorRight"],
            },
            su: {
              name: "Split Up",
              "@input:command": ["workbench.action.splitEditorUp"],
            },
            sd: {
              name: "Split: Down",
              "@input:command": ["workbench.action.splitEditorDown"],
            },
            so: {
              name: "Split: Orthogonal",
              "@input:command": ["workbench.action.splitEditorOrthogonal"],
            },
            si: {
              name: "Split: Inner",
              shortcut: "cmd+k shift+cmd+backslash",
            },
            sn: {
              name: "Split: North",
              shortcut: "cmd+k cmd+up",
            },
            ss: {
              name: "Split: South",
              shortcut: "cmd+k cmd+down",
            },
            sw: {
              name: "Split: West",
              shortcut: "cmd+k cmd+left",
            },
            se: {
              name: "Split: East",
              shortcut: "cmd+k cmd+right",
            },
            s1: {
              name: "Split: 1st",
              shortcut: "cmd+1",
            },
            s2: {
              name: "Split: 2nd",
              shortcut: "cmd+2",
            },
            s3: {
              name: "Split: 3rd",
              shortcut: "cmd+3",
            },
            s4: {
              name: "Split: 4th",
              shortcut: "cmd+4",
            },
            s5: {
              name: "Split: 5th",
              shortcut: "cmd+5",
            },
            s6: {
              name: "Split: 6th",
              shortcut: "cmd+6",
            },
            s7: {
              name: "Split: 7th",
              shortcut: "cmd+7",
            },
            s8: {
              name: "Split: 8th",
              shortcut: "cmd+8",
            },
            sq: {
              name: "Split: Quit",
              shortcut: "cmd+w",
            },
            sqe: {
              name: "Split: Quit Editors",
              shortcut: "cmd+k w",
            },
            sqa: {
              name: "Split: Quit All",
              shortcut: "cmd+k shift+cmd+w",
            },
            "?g": { name: "Goto" },
            gb: {
              name: "Goto Bracket",
              shortcut: "shift+cmd+backslash",
            },
            gpx: {
              name: "Goto Problem: Next",
              shortcut: "f8",
            },
            gpv: {
              name: "Goto Problem: Previous",
              shortcut: "shift+f8",
            },
            gcx: {
              name: "Goto Change: Next",
              shortcut: "opt+f3",
            },
            gcv: {
              name: "Goto Change: Previous",
              shortcut: "shift+opt+f3",
            },
            gd: {
              name: "Goto Declaration",
              "@input:command": ["editor.action.goToDeclaration"],
            },
            gy: {
              name: "Goto Type Definition",
              "@input:command": ["editor.action.goToTypeDefinition"],
            },
            gi: {
              name: "Goto Implementation",
              shortcut: "cmd+f12",
            },
            gip: {
              name: "Goto Implementation Peek",
              shortcut: "shift+cmd+f12",
            },
            gl: {
              name: "Goto Line",
              shortcut: "ctrl+g",
            },
            gr: {
              name: "Goto References",
              shortcut: "shift+f12",
            },
            grv: {
              name: "Goto Reference: Previous",
              shortcut: "shift+f12",
            },
            grx: {
              name: "Goto Reference: Next",
              shortcut: "f12",
            },
            gs: {
              name: "Goto Symbol",
              shortcut: "shift+cmd+o",
            },
            "?w": { name: "Window" },
            woe: {
              name: "Window: Open Editor",
              shortcut: "cmd+k o",
            },
            wq: {
              name: "Window: Quit",
              shortcut: "shift+cmd+w",
            },
            wqo: {
              name: "Window: Quit Others",
              "@input:command": ["workbench.action.closeOtherWindows"],
            },
            wn: {
              name: "Window: New",
              shortcut: "shift+cmd+n",
            },
            wr: {
              name: "Window: Reload",
              shortcut: "cmd+r",
            },
            ws: {
              name: "Window: Switch",
              shortcut: "ctrl+w",
            },
            wt: {
              name: "Window: Terminal",
              "@input:command": ["workbench.action.terminal.newInNewWindow"],
            },
            "?z": { name: "Zoom / Zen" },
            zf: {
              name: "Zoom: Full Screen",
              shortcut: "ctrl+cmd+f",
            },
            zi: {
              name: "Zoom In",
              shortcut: "cmd+NumpadAdd",
            },
            zo: {
              name: "Zoom Out",
              shortcut: "cmd+NumpadSubtract",
            },
            zr: {
              name: "Zoom Reset",
              shortcut: "cmd+Numpad0",
            },
            zm: {
              name: "Zen Mode",
              shortcut: "cmd+k z",
            },
            zq: {
              name: "Zen: Quit",
              shortcut: "escape escape",
            },
            "?d": { name: "Debug" },
            da: {
              name: "Debug: All",
              shortcut: "cmd+; cmd+a",
            },
            dc: {
              name: "Debug: Cursor",
              shortcut: "cmd+; cmd+c",
            },
            df: {
              name: "Debug: File",
              shortcut: "cmd+; cmd+f",
            },
            dft: {
              name: "Debug: Failed Tests",
              shortcut: "cmd+; cmd+e",
            },
            dl: {
              name: "Debug: Last",
              shortcut: "cmd+; cmd+l",
            },
            dd: {
              name: "Debug: Debug",
              "@input:command": ["workbench.action.debug.selectandstart"],
            },
            ds: {
              name: "Debug: Start",
              shortcut: "f5",
            },
            db: {
              name: "Debug: Breakpoint",
              shortcut: "f9",
            },
            do: {
              name: "Debug: Stop",
              shortcut: "shift+f5",
            },
            du: {
              name: "Debug: Pause",
              shortcut: "f6",
            },
            dr: {
              name: "Debug: Run",
              shortcut: "ctrl+f5",
            },
            dv: {
              name: "Debug: View",
              shortcut: "cmd+f5",
            },
            dcw: {
              name: "Debug: Copy Watch Expression",
              shortcut: "alt+cmd+c",
            },
            drs: {
              name: "Debug: Restart",
              shortcut: "shift+cmd+f5",
            },
            dh: {
              name: "Debug: Hover",
              shortcut: "cmd+k cmd+i",
            },
            dit: {
              name: "Debug: Into Target",
              shortcut: "cmd+f11",
            },
            "?ds": { name: "Debug: Step" },
            dsi: {
              name: "Debug: Step Into",
              shortcut: "f11",
            },
            dso: {
              name: "Debug: Step Out",
              shortcut: "shift+f11",
            },
            dsv: {
              name: "Debug: Step Over",
              shortcut: "f10",
            },
            "?dc": { name: "Debug Console" },
            "dc]": {
              name: "workbench.action.debug.nextConsole",
              shortcut: "shift+cmd+]",
            },
            "dc[": {
              name: "workbench.action.debug.prevConsole",
              shortcut: "shift+cmd+[",
            },
            "?c": { name: "Code" },
            ci: {
              name: "Code: Imports",
              shortcut: "shift+alt+o",
            },
            cd: {
              name: "Code: Definition",
              shortcut: "f12",
            },
            "c[": {
              name: "Code: Previous",
              shortcut: "alt+[",
            },
            "c]": {
              name: "Code: Next",
              shortcut: "alt+]",
            },
            cdp: {
              name: "Code: Definition Peek",
              shortcut: "alt+f12",
            },
            ch: {
              name: "Code: Hover",
              shortcut: "cmd+k cmd+i",
            },
            cr: {
              name: "Code: Refactor",
              shortcut: "ctrl+shift+r",
            },
            crn: {
              name: "Code: Re Name",
              shortcut: "f2",
            },
            cs: {
              name: "Code: Suggest",
              shortcut: "ctrl+space",
            },
            "?cc": { name: "Code Comment" },
            cc: {
              name: "Code: Comment",
              shortcut: "cmd+/",
            },
            cca: {
              name: "Code: Comment Add",
              shortcut: "cmd+k alt+cmd+c",
            },
            ccb: {
              name: "Code: Comment Block",
              shortcut: "shift+alt+a",
            },
            ccl: {
              name: "Code: Comment Line",
              shortcut: "cmd+k cmd+c",
            },
            ccr: {
              name: "Code Comment: Remove",
              shortcut: "cmd+k cmd+u",
            },
            cch: {
              name: "Code Comment: Hide",
              shortcut: "shift+escape",
            },
            "?n": { name: "Notebook" },
            "?nb": { name: "Notebook" },
            "nb[": {
              name: "Notebook: Previous",
              shortcut: "shift+f3",
            },
            "nb]": {
              name: "Notebook: Next",
              shortcut: "f3",
            },
            nba: {
              name: "Notebook: Add",
              shortcut: "cmd+d",
            },
            "?nbl": { name: "Notebook Language" },
            nbld: {
              name: "Notebook Language: Detect",
              shortcut: "shift+alt+d",
            },
            nblc: {
              name: "Notebook Language: Change",
              shortcut: "cmd+k m",
            },
            "?nc": { name: "Notebook Cell" },
            nci: {
              name: "Notebook Cell: Input Collapse",
              shortcut: "cmd+k cmd+c",
            },
            "nc/": {
              name: "Notebook Cell: Comment",
              shortcut: "cmd+/",
            },
            nco: {
              name: "Notebook Cell: Output Collapse",
              shortcut: "cmd+k t",
            },
            nca: {
              name: "Notebook Cell: AI",
              shortcut: "cmd+k i",
            },
            ncc: {
              name: "Notebook Cell: Center",
              shortcut: "ctrl+l",
            },
            ncei: {
              name: "Notebook Cell: Expand Input",
              shortcut: "cmd+k cmd+c",
            },
            nceo: {
              name: "Notebook Cell: Expand Output",
              shortcut: "cmd+k t",
            },
            ncf: {
              name: "Notebook Cell: Format",
              shortcut: "shift+alt+f",
            },
            ncfa: {
              name: "Notebook Cell: Failure Actions",
              shortcut: "cmd+.",
            },
            ncs: {
              name: "Notebook Cell: Split",
              shortcut: "cmd+k shift+cmd+backslash",
            },
            ncja: {
              name: "Notebook Cell: Join Above",
              shortcut: "ctrl+shift+alt+j",
            },
            ncjb: {
              name: "Notebook Cell: Join Below",
              shortcut: "ctrl+alt+j",
            },
            ncp: {
              name: "Notebook Cell: Paste Above",
              shortcut: "shift+cmd+v",
            },
            nct: {
              name: "Notebook Cell: Toggle Output Scrolling",
              shortcut: "cmd+k y",
            },
            "?m": { name: "Marker" },
            "m]": {
              name: "editor.action.marker.next",
              shortcut: "alt+f8",
            },
            "m]f": {
              name: "editor.action.marker.nextInFiles",
              shortcut: "f8",
            },
            "m[": {
              name: "editor.action.marker.prev",
              shortcut: "shift+alt+f8",
            },
            "m[f": {
              name: "editor.action.marker.prevInFiles",
              shortcut: "shift+f8",
            },
            "?i": { name: "Input (Chat)" },
            ia: {
              name: "Input: Accept All",
              shortcut: "alt+cmd+y",
            },
            iy: {
              name: "Input: Yes",
              shortcut: "shift+cmd+y",
            },
            ir: {
              name: "Input: Reject",
              shortcut: "shift+cmd+n",
            },
            in: {
              name: "Input: New",
              shortcut: "ctrl+l",
            },
            iad: {
              name: "Input: Accessible Diff",
              shortcut: "f7",
            },
            id: {
              name: "Input: Diff",
              shortcut: "shift+alt+f7",
            },
            ii: {
              name: "Input: Inline",
              shortcut: "cmd+i",
            },
            is: {
              name: "Input: Start",
              shortcut: "cmd+i",
            },
            io: {
              name: "Input: Open",
              shortcut: "ctrl+cmd+i",
            },
            ic: {
              name: "Input: Context",
              shortcut: "cmd+/",
            },
            iq: {
              name: "Input: Quick",
              shortcut: "shift+alt+cmd+l",
            },
            "i]": {
              name: "Input: Next",
              shortcut: "alt+f5",
            },
            "i[": {
              name: "Input: Previous",
              shortcut: "shift+alt+f5",
            },
            "?h": { name: "Hunk" },
            ha: {
              name: "Hunk: Accept",
              shortcut: "cmd+y",
            },
            hu: {
              name: "Hunk: Undo",
              "@input:command": ["chatEditor.action.undoHunk"],
            },
            "?ac": { name: "Accessibility" },
            ach: {
              name: "Accessibility: Help",
              shortcut: "alt+f1",
            },
            ahca: {
              name: "Accessibility: Configure Assigned Keybindings",
              shortcut: "alt+a",
            },
            ahck: {
              name: "Accessibility: Configure Keybindings",
              shortcut: "alt+k",
            },
            aco: {
              name: "Accessibility: Open Help Link",
              shortcut: "alt+h",
            },
            "?av": { name: "Accessibility View" },
            av: {
              name: "Accessibility View",
              shortcut: "alt+f2",
            },
            avg: {
              name: "Accessibility View: Goto Symbol",
              shortcut: "shift+cmd+.",
            },
            ava: {
              name: "Accessibility View: Accept Inline Completion",
              shortcut: "ctrl+/",
            },
            avd: {
              name: "Accessibility View: Disable Hint",
              shortcut: "alt+f6",
            },
            "av]": {
              name: "Accessibility View: Next",
              shortcut: "alt+]",
            },
            "av[": {
              name: "Accessibility View: Previous",
              shortcut: "alt+[",
            },
            "?b": { name: "Breadcrumbs" },
            bf: {
              name: "Breadcrumbs: Focus",
              shortcut: "shift+cmd+;",
            },
            bs: {
              name: "Breadcrumbs: Select",
              shortcut: "shift+cmd+.",
            },
            bo: {
              name: "Breadcrumbs: On",
              shortcut: "shift+cmd+.",
            },
            "?q": { name: "QA (Testing)" },
            qh: {
              name: "QA: History",
              shortcut: "alt+h",
            },
            qs: {
              name: "QA: Run Tests Again",
              shortcut: "cmd+; l",
            },
            "?qc": { name: "QA Coverage" },
            qci: {
              name: "QA Coverage: Inline",
              shortcut: "cmd+; shift+cmd+i",
            },
            "qc]": {
              name: "QA Coverage: Next Missed Line",
              shortcut: "alt+f9",
            },
            "qc[": {
              name: "QA Coverage: Previous Missed Line",
              shortcut: "shift+alt+f9",
            },
            qca: {
              name: "QA Coverage: Al",
              shortcut: "cmd+; shift+cmd+a",
            },
            qcc: {
              name: "QA Coverage: Cursor",
              shortcut: "cmd+; shift+cmd+c",
            },
            qcf: {
              name: "QA Coverage: File",
              shortcut: "cmd+; shift+cmd+f",
            },
            qcl: {
              name: "QA Coverage: Last Run",
              shortcut: "cmd+; shift+cmd+l",
            },
            "?qr": { name: "QA Run / Refresh" },
            qr: {
              name: "QA Refresh",
              shortcut: "cmd+; cmd+r",
            },
            qra: {
              name: "QA Run: All",
              shortcut: "cmd+; a",
            },
            qri: {
              name: "QA Run: Input Cursor",
              shortcut: "cmd+; c",
            },
            qrc: {
              name: "QA Run: Cancel",
              shortcut: "cmd+; cmd+x",
            },
            qrf: {
              name: "QA Run File",
              shortcut: "cmd+; f",
            },
            qrr: {
              name: "QA: Re-Run",
              shortcut: "cmd+; e",
            },
            qrl: {
              name: "QA Run: Last Run",
              shortcut: "cmd+; l",
            },
            "?qo": { name: "QA Output" },
            qop: {
              name: "QA: Output Peek",
              shortcut: "cmd+; cmd+m",
            },
            qor: {
              name: "QA: Output Recent",
              shortcut: "cmd+; cmd+o",
            },
            qoi: {
              name: "QA: Output Inline",
              shortcut: "cmd+; cmd+i",
            },
          },
        },
        "windows.toml": {
          name: "VSCode",
          executables: ["Code.exe", "Code - Insiders.exe"],
          import: [{ file: "vscode.desktop.toml" }],
          chords: {
            fpr: {
              name: "File: Copy Relative Path",
              shortcut: "ctrl+k ctrl+shift+c",
            },
            frp: {
              name: "File: Relative Path",
              shortcut: "ctrl+k ctrl+shift+c",
            },
            fm: {
              name: "File: Format",
              shortcut: "shift+alt+f",
            },
            hb: {
              name: "History: Back",
              shortcut: "alt+left",
            },
            hf: {
              name: "History: Forward",
              shortcut: "alt+right",
            },
            po: {
              name: "Panel: Open",
              shortcut: "ctrl+q",
            },
            pf: {
              name: "Panel: Forward",
              shortcut: "ctrl+q",
            },
            pb: {
              name: "Panel: Back",
              shortcut: "ctrl+shift+q",
            },
            eq: {
              name: "Editor: Quit",
              shortcut: "ctrl+f4",
            },
            cdp: {
              name: "Code: Definition Peek",
              shortcut: "alt+f12",
            },
            ccb: {
              name: "Code: Comment Block",
              shortcut: "shift+alt+a",
            },
            ncf: {
              name: "Notebook Cell: Format",
              shortcut: "shift+alt+f",
            },
            ach: {
              name: "Accessibility: Help",
              shortcut: "alt+f1",
            },
            av: {
              name: "Accessibility View",
              shortcut: "alt+f2",
            },
          },
        },
      },
    },
    todesktop: {
      "230313mzl4w4u92": {
        "linux.toml": {
          name: "Cursor",
          executables: ["cursor", "Cursor"],
          import: [{ file: "com/microsoft/VSCode/linux.toml" }],
        },
        "macos.toml": {
          name: "Cursor",
          import: [{ file: "com/microsoft/VSCode/macos.toml" }],
        },
        "windows.toml": {
          name: "Cursor",
          executables: ["Cursor.exe"],
          import: [{ file: "com/microsoft/VSCode/windows.toml" }],
        },
      },
    },
  },
  "vscode.desktop.toml": {
    name: "VSCode Linux and Windows Shortcuts",
    on: { command: { file: "vscode-command.js" } },
    chords: {
      "?f": { name: "Find / File" },
      "f[": {
        name: "Find Previous",
        shortcut: "shift+f3",
      },
      "f]": {
        name: "Find Next",
        shortcut: "f3",
      },
      fr: {
        name: "Find and Replace",
        shortcut: "ctrl+h",
      },
      fg: {
        name: "Find Globally",
        shortcut: "ctrl+shift+f",
      },
      frg: {
        name: "Find Replace Globally",
        shortcut: "ctrl+shift+h",
      },
      fpa: {
        name: "File: Copy Absolute Path",
        shortcut: "ctrl+k p",
      },
      fn: {
        name: "File: New",
        "@input:command": ["workbench.action.files.newFile"],
      },
      fnn: {
        name: "File: New Name",
        "@input:command": ["renameFile"],
      },
      fh: {
        name: "File: Here",
        "@input:command": ["explorer.newFile"],
      },
      fd: {
        name: "File: Directory",
        "@input:command": ["explorer.newFolder"],
      },
      fc: {
        name: "File: Close Directory",
        shortcut: "ctrl+k f",
      },
      fnu: {
        name: "File: New Untitled File",
        shortcut: "ctrl+n",
      },
      ft: {
        name: "File: Move to Trash",
        "@input:command": ["moveFileToTrash"],
      },
      fs: {
        name: "File: Show",
        "@input:command": ["revealInExplorer"],
      },
      fra: {
        name: "search.action.replaceAllInFile",
        shortcut: "ctrl+shift+enter",
      },
      fo: {
        name: "File: Open",
        shortcut: "ctrl+o",
      },
      for: {
        name: "File: Open Recent",
        shortcut: "ctrl+r",
      },
      "?ff": { name: "Folding: Fold" },
      ff: {
        name: "Folding: Fold",
        shortcut: "ctrl+shift+[",
      },
      ffa: {
        name: "Folding: Fold All",
        shortcut: "ctrl+k ctrl+0",
      },
      ffc: {
        name: "Folding: Fold Comments",
        shortcut: "ctrl+k ctrl+/",
      },
      ffr: {
        name: "Folding: Fold Recursively",
        shortcut: "ctrl+k ctrl+[",
      },
      ffe: {
        name: "Folding: Fold All Except",
        shortcut: "ctrl+k ctrl+-",
      },
      ffm: {
        name: "Folding: Fold All Marker Regions",
        shortcut: "ctrl+k ctrl+8",
      },
      "?fu": { name: "Folding: Unfold" },
      fu: {
        name: "Folding: Unfold",
        shortcut: "ctrl+shift+]",
      },
      fua: {
        name: "Folding: Unfold All",
        shortcut: "ctrl+k ctrl+j",
      },
      fur: {
        name: "Folding: Unfold Recursively",
        shortcut: "ctrl+k ctrl+]",
      },
      fue: {
        name: "Folding: Unfold All Except",
        shortcut: "ctrl+k ctrl+=",
      },
      fum: {
        name: "Folding: Unfold All Marker Regions",
        shortcut: "ctrl+k ctrl+9",
      },
      ffs: {
        name: "Folding: From Selection",
        shortcut: "ctrl+k ctrl+,",
      },
      frm: {
        name: "Folding: Remove Manual",
        shortcut: "ctrl+k ctrl+.",
      },
      ftr: {
        name: "Folding: Toggle Recursively",
        shortcut: "ctrl+k ctrl+shift+l",
      },
      '?f"1-7"': { name: "Folding: Level" },
      f1: {
        name: "editor.foldLevel1",
        shortcut: "ctrl+k ctrl+1",
      },
      f2: {
        name: "editor.foldLevel2",
        shortcut: "ctrl+k ctrl+2",
      },
      f3: {
        name: "editor.foldLevel3",
        shortcut: "ctrl+k ctrl+3",
      },
      f4: {
        name: "editor.foldLevel4",
        shortcut: "ctrl+k ctrl+4",
      },
      f5: {
        name: "editor.foldLevel5",
        shortcut: "ctrl+k ctrl+5",
      },
      f6: {
        name: "editor.foldLevel6",
        shortcut: "ctrl+k ctrl+6",
      },
      f7: {
        name: "editor.foldLevel7",
        shortcut: "ctrl+k ctrl+7",
      },
      "?p": { name: "Panel" },
      pa: {
        name: "Panel: AI",
        shortcut: "ctrl+alt+i",
      },
      pd: {
        name: "Panel: Debug",
        shortcut: "ctrl+shift+d",
      },
      pe: {
        name: "Panel: Explorer",
        shortcut: "ctrl+shift+e",
      },
      pg: {
        name: "Panel: Git",
        shortcut: "ctrl+shift+g",
      },
      pmd: {
        name: "Panel: Move Down",
        shortcut: "ctrl+k down",
      },
      pml: {
        name: "Panel: Move Left",
        shortcut: "ctrl+k left",
      },
      pmr: {
        name: "Panel: Move Right",
        shortcut: "ctrl+k right",
      },
      pmu: {
        name: "Panel: Move Up",
        shortcut: "ctrl+k up",
      },
      pp: {
        name: "Panel: Problems",
        shortcut: "ctrl+shift+m",
      },
      ps: {
        name: "Panel: Search",
        shortcut: "ctrl+shift+f",
      },
      psb: {
        name: "Panel: Side Bar",
        shortcut: "ctrl+b",
      },
      pm: {
        name: "Panel: Marketplace",
        shortcut: "ctrl+shift+x",
      },
      pi: {
        name: "Panel: Info",
        shortcut: "ctrl+j",
      },
      px: {
        name: "Panel: Next",
        shortcut: "f6",
      },
      pv: {
        name: "Panel: Previous",
        shortcut: "shift+f6",
      },
      pgk: {
        name: "Page: Keybindings",
        shortcut: "ctrl+k ctrl+s",
      },
      pgs: {
        name: "Page: Settings",
        shortcut: "ctrl+,",
      },
      "?e": { name: "Editor" },
      ea: {
        name: "Editor: Actions",
        shortcut: "ctrl+.",
      },
      ek: {
        name: "Editor: Kwik Fix",
        shortcut: "ctrl+.",
      },
      es: {
        name: "Editor: Focus",
        "@input:command": ["workbench.action.focusActiveEditorGroup"],
      },
      ep: {
        name: "Editor: Pin",
        shortcut: "ctrl+k shift+enter",
      },
      eu: {
        name: "Editor: Unpin",
        shortcut: "ctrl+k shift+enter",
      },
      esa: {
        name: "Editor: Show All",
        shortcut: "ctrl+k ctrl+p",
      },
      eo: {
        name: "Editor: Open Recently Closed",
        shortcut: "ctrl+shift+t",
      },
      "e[": {
        name: "Editor: Previous",
        shortcut: "ctrl+k ctrl+pageup",
      },
      "e]": {
        name: "Editor: Next",
        shortcut: "ctrl+pagedown",
      },
      "e]g": {
        name: "Editor: Next in Group",
        shortcut: "ctrl+k ctrl+pagedown",
      },
      ef: {
        name: "Editor: Forward",
        shortcut: "ctrl+shift+tab",
      },
      eb: {
        name: "Editor: Back",
        shortcut: "ctrl+tab",
      },
      "?eq": { name: "Editor: Quit" },
      eqa: {
        name: "Editor: Quit All",
        shortcut: "ctrl+k ctrl+w",
      },
      eqo: {
        name: "Editor: Quit Others",
        "@input:command": ["workbench.action.closeOtherEditors"],
      },
      equ: {
        name: "Split: Quit Unmodified",
        shortcut: "ctrl+k u",
      },
      "?eg": { name: "Editor Group" },
      egd: {
        name: "workbench.action.moveActiveEditorGroupDown",
        shortcut: "ctrl+k down",
      },
      egl: {
        name: "workbench.action.moveActiveEditorGroupLeft",
        shortcut: "ctrl+k left",
      },
      egr: {
        name: "workbench.action.moveActiveEditorGroupRight",
        shortcut: "ctrl+k right",
      },
      egu: {
        name: "workbench.action.moveActiveEditorGroupUp",
        shortcut: "ctrl+k up",
      },
      "?t": { name: "Tab / Terminal" },
      t1: {
        name: "Tab 1",
        shortcut: "alt+1",
      },
      t2: {
        name: "Tab 2",
        shortcut: "alt+2",
      },
      t3: {
        name: "Tab 3",
        shortcut: "alt+3",
      },
      t4: {
        name: "Tab 4",
        shortcut: "alt+4",
      },
      t5: {
        name: "Tab 5",
        shortcut: "alt+5",
      },
      t6: {
        name: "Tab 6",
        shortcut: "alt+6",
      },
      t7: {
        name: "Tab 7",
        shortcut: "alt+7",
      },
      t8: {
        name: "Tab 8",
        shortcut: "alt+8",
      },
      t9: {
        name: "Tab 9",
        shortcut: "alt+9",
      },
      ta: {
        name: "Terminal: Actions",
        shortcut: "ctrl+.",
      },
      tc: {
        name: "Terminal: Clear",
        "@input:command": ["workbench.action.terminal.clear"],
      },
      ti: {
        name: "Terminal: Input Chat",
        shortcut: "ctrl+i",
      },
      tn: {
        name: "Terminal: New",
        shortcut: "ctrl+shift+`",
      },
      tt: {
        name: "Terminal: Toggle",
        shortcut: "ctrl+`",
      },
      tl: {
        name: "Terminal: Link Open",
        shortcut: "ctrl+shift+g",
      },
      ts: {
        name: "Terminal: Split",
        shortcut: "ctrl+shift+5",
      },
      ton: {
        name: "Terminal: Open Native",
        shortcut: "ctrl+shift+c",
      },
      "?s": { name: "Search / Split" },
      sg: {
        name: "Search Globally",
        shortcut: "ctrl+p",
      },
      sf: {
        name: "Search Files",
        shortcut: "ctrl+p",
      },
      sa: {
        name: "Split: Auto",
        shortcut: "ctrl+backslash",
      },
      sl: {
        name: "Split: Left",
        "@input:command": ["workbench.action.splitEditorLeft"],
      },
      sr: {
        name: "Split: Right",
        "@input:command": ["workbench.action.splitEditorRight"],
      },
      su: {
        name: "Split Up",
        "@input:command": ["workbench.action.splitEditorUp"],
      },
      sd: {
        name: "Split: Down",
        "@input:command": ["workbench.action.splitEditorDown"],
      },
      so: {
        name: "Split: Orthogonal",
        "@input:command": ["workbench.action.splitEditorOrthogonal"],
      },
      si: {
        name: "Split: Inner",
        shortcut: "ctrl+k ctrl+shift+backslash",
      },
      sn: {
        name: "Split: North",
        shortcut: "ctrl+k ctrl+up",
      },
      ss: {
        name: "Split: South",
        shortcut: "ctrl+k ctrl+down",
      },
      sw: {
        name: "Split: West",
        shortcut: "ctrl+k ctrl+left",
      },
      se: {
        name: "Split: East",
        shortcut: "ctrl+k ctrl+right",
      },
      s1: {
        name: "Split: 1st",
        shortcut: "ctrl+1",
      },
      s2: {
        name: "Split: 2nd",
        shortcut: "ctrl+2",
      },
      s3: {
        name: "Split: 3rd",
        shortcut: "ctrl+3",
      },
      s4: {
        name: "Split: 4th",
        shortcut: "ctrl+4",
      },
      s5: {
        name: "Split: 5th",
        shortcut: "ctrl+5",
      },
      s6: {
        name: "Split: 6th",
        shortcut: "ctrl+6",
      },
      s7: {
        name: "Split: 7th",
        shortcut: "ctrl+7",
      },
      s8: {
        name: "Split: 8th",
        shortcut: "ctrl+8",
      },
      sq: {
        name: "Split: Quit",
        shortcut: "ctrl+w",
      },
      sqe: {
        name: "Split: Quit Editors",
        shortcut: "ctrl+k w",
      },
      sqa: {
        name: "Split: Quit All",
        shortcut: "ctrl+k ctrl+shift+w",
      },
      "?g": { name: "Goto" },
      gb: {
        name: "Goto Bracket",
        shortcut: "ctrl+shift+backslash",
      },
      gpx: {
        name: "Goto Problem: Next",
        shortcut: "f8",
      },
      gpv: {
        name: "Goto Problem: Previous",
        shortcut: "shift+f8",
      },
      gcx: {
        name: "Goto Change: Next",
        shortcut: "alt+f5",
      },
      gcv: {
        name: "Goto Change: Previous",
        shortcut: "shift+alt+f5",
      },
      gd: {
        name: "Goto Declaration",
        "@input:command": ["editor.action.goToDeclaration"],
      },
      gy: {
        name: "Goto Type Definition",
        "@input:command": ["editor.action.goToTypeDefinition"],
      },
      gi: {
        name: "Goto Implementation",
        shortcut: "ctrl+f12",
      },
      gip: {
        name: "Goto Implementation Peek",
        shortcut: "ctrl+shift+f12",
      },
      gl: {
        name: "Goto Line",
        shortcut: "ctrl+g",
      },
      gr: {
        name: "Goto References",
        shortcut: "shift+f12",
      },
      grv: {
        name: "Goto Reference: Previous",
        shortcut: "shift+f12",
      },
      grx: {
        name: "Goto Reference: Next",
        shortcut: "f12",
      },
      gs: {
        name: "Goto Symbol",
        shortcut: "ctrl+shift+o",
      },
      "?w": { name: "Window" },
      woe: {
        name: "Window: Open Editor",
        shortcut: "ctrl+k o",
      },
      wq: {
        name: "Window: Quit",
        shortcut: "ctrl+shift+w",
      },
      wqo: {
        name: "Window: Quit Others",
        "@input:command": ["workbench.action.closeOtherWindows"],
      },
      wn: {
        name: "Window: New",
        shortcut: "ctrl+shift+n",
      },
      wr: {
        name: "Window: Reload",
        "@input:command": ["workbench.action.reloadWindow"],
      },
      ws: {
        name: "Window: Switch",
        "@input:command": ["workbench.action.switchWindow"],
      },
      wt: {
        name: "Window: Terminal",
        shortcut: "ctrl+shift+alt+`",
      },
      "?z": { name: "Zoom / Zen" },
      zf: {
        name: "Zoom: Full Screen",
        shortcut: "f11",
      },
      zi: {
        name: "Zoom In",
        shortcut: "ctrl+=",
      },
      zo: {
        name: "Zoom Out",
        shortcut: "ctrl+-",
      },
      zr: {
        name: "Zoom Reset",
        shortcut: "ctrl+Numpad0",
      },
      zm: {
        name: "Zen Mode",
        shortcut: "ctrl+k z",
      },
      zq: {
        name: "Zen: Quit",
        shortcut: "escape escape",
      },
      "?d": { name: "Debug" },
      da: {
        name: "Debug: All",
        shortcut: "ctrl+; ctrl+a",
      },
      dc: {
        name: "Debug: Cursor",
        shortcut: "ctrl+; ctrl+c",
      },
      df: {
        name: "Debug: File",
        shortcut: "ctrl+; ctrl+f",
      },
      dft: {
        name: "Debug: Failed Tests",
        shortcut: "ctrl+; ctrl+e",
      },
      dl: {
        name: "Debug: Last",
        shortcut: "ctrl+; ctrl+l",
      },
      dd: {
        name: "Debug: Debug",
        "@input:command": ["workbench.action.debug.selectandstart"],
      },
      ds: {
        name: "Debug: Start",
        shortcut: "f5",
      },
      db: {
        name: "Debug: Breakpoint",
        shortcut: "f9",
      },
      do: {
        name: "Debug: Stop",
        shortcut: "shift+f5",
      },
      du: {
        name: "Debug: Pause",
        shortcut: "f6",
      },
      dr: {
        name: "Debug: Run",
        shortcut: "ctrl+f5",
      },
      dv: {
        name: "Debug: View",
        "@input:command": ["debug.openView"],
      },
      dcw: {
        name: "Debug: Copy Watch Expression",
        shortcut: "ctrl+alt+c",
      },
      drs: {
        name: "Debug: Restart",
        shortcut: "ctrl+shift+f5",
      },
      dh: {
        name: "Debug: Hover",
        shortcut: "ctrl+k ctrl+i",
      },
      dit: {
        name: "Debug: Into Target",
        shortcut: "ctrl+f11",
      },
      "?ds": { name: "Debug: Step" },
      dsi: {
        name: "Debug: Step Into",
        shortcut: "f11",
      },
      dso: {
        name: "Debug: Step Out",
        shortcut: "shift+f11",
      },
      dsv: {
        name: "Debug: Step Over",
        shortcut: "f10",
      },
      "?dc": { name: "Debug Console" },
      "dc]": {
        name: "workbench.action.debug.nextConsole",
        shortcut: "ctrl+pagedown",
      },
      "dc[": {
        name: "workbench.action.debug.prevConsole",
        shortcut: "ctrl+pageup",
      },
      "?c": { name: "Code" },
      ci: {
        name: "Code: Imports",
        shortcut: "shift+alt+o",
      },
      cd: {
        name: "Code: Definition",
        shortcut: "f12",
      },
      "c[": {
        name: "Code: Previous",
        shortcut: "alt+[",
      },
      "c]": {
        name: "Code: Next",
        shortcut: "alt+]",
      },
      ch: {
        name: "Code: Hover",
        shortcut: "ctrl+k ctrl+i",
      },
      cr: {
        name: "Code: Refactor",
        shortcut: "ctrl+shift+r",
      },
      crn: {
        name: "Code: Re Name",
        shortcut: "f2",
      },
      cs: {
        name: "Code: Suggest",
        shortcut: "ctrl+space",
      },
      "?cc": { name: "Code Comment" },
      cc: {
        name: "Code: Comment",
        shortcut: "ctrl+/",
      },
      cca: {
        name: "Code: Comment Add",
        shortcut: "ctrl+k ctrl+alt+c",
      },
      ccl: {
        name: "Code: Comment Line",
        shortcut: "ctrl+k ctrl+c",
      },
      ccr: {
        name: "Code Comment: Remove",
        shortcut: "ctrl+k ctrl+u",
      },
      cch: {
        name: "Code Comment: Hide",
        shortcut: "shift+escape",
      },
      "?n": { name: "Notebook" },
      "?nb": { name: "Notebook" },
      "nb[": {
        name: "Notebook: Previous",
        shortcut: "shift+f3",
      },
      "nb]": {
        name: "Notebook: Next",
        shortcut: "f3",
      },
      nba: {
        name: "Notebook: Add",
        shortcut: "ctrl+d",
      },
      "?nbl": { name: "Notebook Language" },
      nbld: {
        name: "Notebook Language: Detect",
        shortcut: "shift+alt+d",
      },
      nblc: {
        name: "Notebook Language: Change",
        shortcut: "ctrl+k m",
      },
      "?nc": { name: "Notebook Cell" },
      nci: {
        name: "Notebook Cell: Input Collapse",
        shortcut: "ctrl+k ctrl+c",
      },
      "nc/": {
        name: "Notebook Cell: Comment",
        shortcut: "ctrl+/",
      },
      nco: {
        name: "Notebook Cell: Output Collapse",
        shortcut: "ctrl+k t",
      },
      nca: {
        name: "Notebook Cell: AI",
        shortcut: "ctrl+k i",
      },
      ncc: {
        name: "Notebook Cell: Center",
        shortcut: "ctrl+l",
      },
      ncei: {
        name: "Notebook Cell: Expand Input",
        shortcut: "ctrl+k ctrl+c",
      },
      nceo: {
        name: "Notebook Cell: Expand Output",
        shortcut: "ctrl+k t",
      },
      ncfa: {
        name: "Notebook Cell: Failure Actions",
        shortcut: "ctrl+.",
      },
      ncs: {
        name: "Notebook Cell: Split",
        shortcut: "ctrl+k ctrl+shift+backslash",
      },
      ncja: {
        name: "Notebook Cell: Join Above",
        "@input:command": ["notebook.cell.joinAbove"],
      },
      ncjb: {
        name: "Notebook Cell: Join Below",
        "@input:command": ["notebook.cell.joinBelow"],
      },
      ncp: {
        name: "Notebook Cell: Paste Above",
        shortcut: "ctrl+shift+v",
      },
      nct: {
        name: "Notebook Cell: Toggle Output Scrolling",
        shortcut: "ctrl+k y",
      },
      "?m": { name: "Marker" },
      "m]": {
        name: "editor.action.marker.next",
        shortcut: "alt+f8",
      },
      "m]f": {
        name: "editor.action.marker.nextInFiles",
        shortcut: "f8",
      },
      "m[": {
        name: "editor.action.marker.prev",
        shortcut: "shift+alt+f8",
      },
      "m[f": {
        name: "editor.action.marker.prevInFiles",
        shortcut: "shift+f8",
      },
      "?i": { name: "Input (Chat)" },
      ia: {
        name: "Input: Accept All",
        shortcut: "ctrl+alt+y",
      },
      iy: {
        name: "Input: Yes",
        shortcut: "ctrl+shift+y",
      },
      ir: {
        name: "Input: Reject",
        shortcut: "ctrl+shift+n",
      },
      in: {
        name: "Input: New",
        shortcut: "ctrl+l",
      },
      iad: {
        name: "Input: Accessible Diff",
        shortcut: "f7",
      },
      id: {
        name: "Input: Diff",
        shortcut: "shift+alt+f7",
      },
      ii: {
        name: "Input: Inline",
        shortcut: "ctrl+i",
      },
      is: {
        name: "Input: Start",
        shortcut: "ctrl+i",
      },
      io: {
        name: "Input: Open",
        shortcut: "ctrl+alt+i",
      },
      ic: {
        name: "Input: Context",
        shortcut: "ctrl+/",
      },
      iq: {
        name: "Input: Quick",
        shortcut: "ctrl+shift+alt+l",
      },
      "i]": {
        name: "Input: Next",
        shortcut: "alt+f5",
      },
      "i[": {
        name: "Input: Previous",
        shortcut: "shift+alt+f5",
      },
      "?h": { name: "Hunk" },
      ha: {
        name: "Hunk: Accept",
        shortcut: "ctrl+y",
      },
      hu: {
        name: "Hunk: Undo",
        shortcut: "ctrl+n",
      },
      "?ac": { name: "Accessibility" },
      ahca: {
        name: "Accessibility: Configure Assigned Keybindings",
        shortcut: "alt+a",
      },
      ahck: {
        name: "Accessibility: Configure Keybindings",
        shortcut: "alt+k",
      },
      aco: {
        name: "Accessibility: Open Help Link",
        shortcut: "alt+h",
      },
      "?av": { name: "Accessibility View" },
      avg: {
        name: "Accessibility View: Goto Symbol",
        shortcut: "ctrl+shift+.",
      },
      ava: {
        name: "Accessibility View: Accept Inline Completion",
        shortcut: "ctrl+/",
      },
      avd: {
        name: "Accessibility View: Disable Hint",
        shortcut: "alt+f6",
      },
      "av]": {
        name: "Accessibility View: Next",
        shortcut: "alt+]",
      },
      "av[": {
        name: "Accessibility View: Previous",
        shortcut: "alt+[",
      },
      "?b": { name: "Breadcrumbs" },
      bf: {
        name: "Breadcrumbs: Focus",
        shortcut: "ctrl+shift+;",
      },
      bs: {
        name: "Breadcrumbs: Select",
        shortcut: "ctrl+shift+.",
      },
      bo: {
        name: "Breadcrumbs: On",
        shortcut: "ctrl+shift+.",
      },
      "?q": { name: "QA (Testing)" },
      qh: {
        name: "QA: History",
        shortcut: "alt+h",
      },
      qs: {
        name: "QA: Run Tests Again",
        shortcut: "ctrl+; l",
      },
      "?qc": { name: "QA Coverage" },
      qci: {
        name: "QA Coverage: Inline",
        shortcut: "ctrl+; ctrl+shift+i",
      },
      "qc]": {
        name: "QA Coverage: Next Missed Line",
        shortcut: "alt+f9",
      },
      "qc[": {
        name: "QA Coverage: Previous Missed Line",
        shortcut: "shift+alt+f9",
      },
      qca: {
        name: "QA Coverage: All",
        shortcut: "ctrl+; ctrl+shift+a",
      },
      qcc: {
        name: "QA Coverage: Cursor",
        shortcut: "ctrl+; ctrl+shift+c",
      },
      qcf: {
        name: "QA Coverage: File",
        shortcut: "ctrl+; ctrl+shift+f",
      },
      qcl: {
        name: "QA Coverage: Last Run",
        shortcut: "ctrl+; ctrl+shift+l",
      },
      "?qr": { name: "QA Run / Refresh" },
      qr: {
        name: "QA Refresh",
        shortcut: "ctrl+; ctrl+r",
      },
      qra: {
        name: "QA Run: All",
        shortcut: "ctrl+; a",
      },
      qri: {
        name: "QA Run: Input Cursor",
        shortcut: "ctrl+; c",
      },
      qrc: {
        name: "QA Run: Cancel",
        shortcut: "ctrl+; ctrl+x",
      },
      qrf: {
        name: "QA Run File",
        shortcut: "ctrl+; f",
      },
      qrr: {
        name: "QA: Re-Run",
        shortcut: "ctrl+; e",
      },
      qrl: {
        name: "QA Run: Last Run",
        shortcut: "ctrl+; l",
      },
      "?qo": { name: "QA Output" },
      qop: {
        name: "QA: Output Peek",
        shortcut: "ctrl+; ctrl+m",
      },
      qor: {
        name: "QA: Output Recent",
        shortcut: "ctrl+; ctrl+o",
      },
      qoi: {
        name: "QA: Output Inline",
        shortcut: "ctrl+; ctrl+i",
      },
    },
  },
};
var package_default = {
  name,
  displayName,
  version,
  description,
  repository,
  type,
  scripts,
  devDependencies,
  chords,
};
export {
  chords,
  package_default as default,
  description,
  devDependencies,
  displayName,
  name,
  repository,
  scripts,
  type,
  version,
};
