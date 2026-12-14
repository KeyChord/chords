// package.json
var name = "@keychord/chords-com.apple.Spotlight";
var displayName = "Spotlight Chords";
var version = "0.0.2";
var description = "Chord's built-in launcher: `/<query>` opens Spotlight's top result for the query.";
var categories = ["macOS"];
var repository = {
	"type": "git",
	"url": "https://github.com/KeyChord/chords-com.apple.Spotlight"
};
var type = "module";
var imports = { "#/*": "./src/js/*" };
var scripts = { "test": "bun test --isolate" };
var dependencies = { "@improvelabs/rex": "catalog:" };
var devDependencies = {
	"@keychord/chordtest": "workspace:*",
	"@keychord/config": "catalog:",
	"@keychord/tsconfig": "catalog:",
	"@types/bun": "latest"
};
var packageManager = "pnpm@12.11.2";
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
	categories,
	repository,
	type,
	imports,
	scripts,
	dependencies,
	devDependencies,
	packageManager,
	chords
};
export { categories, chords, package_default as default, dependencies, description, devDependencies, displayName, imports, name, packageManager, repository, scripts, type, version };
