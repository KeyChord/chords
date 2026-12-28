// package.json
var name = "@keychord/chords-raycast";
var displayName = "Raycast";
var version = "0.0.1";
var description = "Chords for Raycast: open a query's first result and move through results, pages and sections.";
var repository = {
	"type": "git",
	"url": "https://github.com/KeyChord/chords-raycast"
};
var type = "module";
var scripts = { "test": "bun test --isolate" };
var dependencies = { "@improvelabs/rex": "catalog:" };
var devDependencies = {
	"@keychord/chordtest": "workspace:*",
	"@keychord/config": "catalog:",
	"@keychord/tsconfig": "catalog:",
	"@types/bun": "latest"
};
var chords = {
	"com": { "raycast": {
		"macos": { "macos.toml": {
			"name": "Raycast",
			"meta": { "url": "https://manual.raycast.com/keyboard-shortcuts" },
			"chords": {
				"nn": {
					"name": "Navigate: North",
					"shortcut": "up"
				},
				"ne": {
					"name": "Navigate: East",
					"shortcut": "right"
				},
				"ns": {
					"name": "Navigate: South",
					"shortcut": "down"
				},
				"nw": {
					"name": "Navigate: West",
					"shortcut": "left"
				},
				"p[": {
					"name": "Page: Previous",
					"shortcut": "alt+up"
				},
				"p]": {
					"name": "Page: Next",
					"shortcut": "alt+down"
				},
				"s[": {
					"name": "Section: Previous",
					"shortcut": "cmd+up"
				},
				"s]": {
					"name": "Section: Next",
					"shortcut": "cmd+down"
				}
			}
		} },
		"windows": { "windows.toml": {
			"name": "Raycast",
			"executables": ["Raycast.exe"],
			"meta": {
				"chord": ">=0.3.4",
				"url": "https://manual.raycast.com/keyboard-shortcuts"
			},
			"chords": {
				"nn": {
					"name": "Navigate: North",
					"shortcut": "up"
				},
				"ne": {
					"name": "Navigate: East",
					"shortcut": "right"
				},
				"ns": {
					"name": "Navigate: South",
					"shortcut": "down"
				},
				"nw": {
					"name": "Navigate: West",
					"shortcut": "left"
				},
				"p[": {
					"name": "Page: Previous",
					"shortcut": "alt+up"
				},
				"p]": {
					"name": "Page: Next",
					"shortcut": "alt+down"
				},
				"s[": {
					"name": "Section: Previous",
					"shortcut": "ctrl+up"
				},
				"s]": {
					"name": "Section: Next",
					"shortcut": "ctrl+down"
				}
			}
		} }
	} },
	"macos.toml": {
		"name": "Raycast",
		"meta": { "chord": ">=0.3.0" },
		"on": { "raycast": { "file": "handler.js" } },
		"placeholders": { "<>": {
			"name": "Raycast prefix",
			"default": "/"
		} },
		"chords": {
			"?<>": { "name": "Launch" },
			"<>(.*)": {
				"name": "Raycast: Search $1",
				"fallback": true,
				"@input:raycast": ["$1"]
			}
		}
	},
	"windows.toml": {
		"name": "Raycast",
		"meta": { "chord": ">=0.3.4" },
		"on": { "raycast": { "file": "handler.windows.js" } },
		"placeholders": { "<>": {
			"name": "Raycast prefix",
			"default": "/"
		} },
		"chords": {
			"?<>": { "name": "Launch" },
			"<>": {
				"name": "Raycast: Open",
				"fallback": true,
				"@input:raycast": []
			},
			"<>(raycast://extensions/.*)": {
				"name": "Raycast: Open Command",
				"fallback": true,
				"@input:raycast": ["$1"]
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
	dependencies,
	devDependencies,
	chords
};
export { chords, package_default as default, dependencies, description, devDependencies, displayName, name, repository, scripts, type, version };
