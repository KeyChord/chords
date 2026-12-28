// package.json
var name = "@keychord/chords-com.apple.Spotlight";
var displayName = "Spotlight";
var version = "0.0.2";
var description = "Chord's built-in launcher: `/<query>` opens Spotlight's top result for the query.";
var repository = {
	"type": "git",
	"url": "https://github.com/KeyChord/chords-com.apple.Spotlight"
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
var chords = { "macos.toml": {
	"name": "Spotlight",
	"meta": { "chord": ">=0.3.0" },
	"on": { "spotlight": { "file": "spotlight.js" } },
	"placeholders": { "<>": {
		"name": "Spotlight prefix",
		"default": "/"
	} },
	"chords": {
		"?<>": { "name": "Launch" },
		"<>(.*)": {
			"name": "Spotlight: Search $1",
			"fallback": true,
			"@input:spotlight": ["$1"]
		}
	}
} };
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
