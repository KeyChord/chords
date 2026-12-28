// package.json
var name = "@keychord/chords-web";
var displayName = "Web";
var version = "0.0.1";
var description = "Global chords that scroll the active tab in Chrome, Brave or Edge on Linux and Windows.";
var repository = {
	"type": "git",
	"url": "https://github.com/KeyChord/chords-web"
};
var type = "module";
var scripts = { "test": "bun test --isolate" };
var devDependencies = {
	"@chord/dev.improve.chords.devtools": "workspace:*",
	"@keychord/chordtest": "workspace:*",
	"@keychord/config": "catalog:",
	"@keychord/tsconfig": "catalog:",
	"@types/bun": "latest"
};
var chords = {
	"linux.toml": {
		"name": "Web chords",
		"meta": { "chord": ">=0.3.4" },
		"on": { "scroll": { "file": "web-desktop.js" } },
		"placeholders": { "<>": {
			"name": "Web scrolling prefix",
			"default": "b"
		} },
		"chords": {
			"?<>": { "name": "Web scrolling" },
			"<>n": {
				"name": "Scroll up",
				"@input:scroll": ["NORTH"]
			},
			"<>s": {
				"name": "Scroll down",
				"@input:scroll": ["SOUTH"]
			},
			"<>e": {
				"name": "Scroll right",
				"@input:scroll": ["EAST"]
			},
			"<>w": {
				"name": "Scroll left",
				"@input:scroll": ["WEST"]
			}
		}
	},
	"windows.toml": {
		"name": "Web chords",
		"meta": { "chord": ">=0.3.4" },
		"on": { "scroll": { "file": "web-desktop.js" } },
		"placeholders": { "<>": {
			"name": "Web scrolling prefix",
			"default": "b"
		} },
		"chords": {
			"?<>": { "name": "Web scrolling" },
			"<>n": {
				"name": "Scroll up",
				"@input:scroll": ["NORTH"]
			},
			"<>s": {
				"name": "Scroll down",
				"@input:scroll": ["SOUTH"]
			},
			"<>e": {
				"name": "Scroll right",
				"@input:scroll": ["EAST"]
			},
			"<>w": {
				"name": "Scroll left",
				"@input:scroll": ["WEST"]
			}
		}
	}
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
	chords
};
export { chords, package_default as default, description, devDependencies, displayName, name, repository, scripts, type, version };
