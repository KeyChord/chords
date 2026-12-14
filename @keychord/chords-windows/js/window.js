import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
// ../../node_modules/.pnpm/@improvelabs+rex@0.5.3/node_modules/@improvelabs/rex/src/manifest.js
function readManifest(document) {
	const manifest = document;
	if (!manifest || typeof manifest.generated !== "string" || typeof manifest.package !== "string" || !Array.isArray(manifest.modules) || !Array.isArray(manifest.types)) throw new Error("Expected a Rex manifest from rex-codegen (generated/rex.json)");
	return manifest;
}
function nodeModules(manifest) {
	return manifest.modules.filter((module) => module.swift !== null && !module.rs && !module.js);
}
function appleMembers(module) {
	return module.members.filter((member) => member.platforms.includes("apple"));
}
function moduleContract(module) {
	const fingerprints = [];
	for (const member of appleMembers(module)) {
		const kind = {
			function: "0",
			property: "1",
			event: "3"
		}[member.kind];
		fingerprints.push([
			member.javascriptName,
			kind,
			member.fingerprint
		]);
		if (member.setter) fingerprints.push([
			`set:${member.javascriptName}`,
			"2",
			member.setter.fingerprint
		]);
	}
	return {
		name: module.javascriptName,
		fingerprints
	};
}
// ../../node_modules/.pnpm/@improvelabs+rex@0.5.3/node_modules/@improvelabs/rex/src/index.js
function toPath(location) {
	return location instanceof URL || location.startsWith("file:") ? fileURLToPath(location) : location;
}
/** Every library with a Node half opened so far. */
const hosts = /* @__PURE__ */ new Set();
const onAbort = (signal, cancel) => {
	const listener = () => cancel(signal.reason);
	signal.addEventListener("abort", listener, { once: true });
	return () => signal.removeEventListener("abort", listener);
};
const states = /* @__PURE__ */ new WeakMap();
/** Called by the add-on on the JavaScript thread for each event Swift sent. */
function dispatch(target, eventName, ...payload) {
	const entries = states.get(target)?.listeners.get(eventName);
	if (entries) deliver(entries, payload);
}
function deliver(entries, payload) {
	for (const entry of entries) {
		if (!entry.active) continue;
		try {
			entry.listener(...payload);
		} catch (error) {
			queueMicrotask(() => {
				throw error;
			});
		}
	}
}
function addListener(state, object, eventName, listener) {
	if (typeof listener !== "function") throw new TypeError("rex-node: a listener must be a function");
	const entry = {
		listener,
		active: true
	};
	const current = state.listeners.get(eventName) ?? [];
	state.listeners.set(eventName, [...current, entry]);
	if (current.length === 0) {
		const id = state.descriptor.subscribe(eventName, object);
		if (id >= 0) state.subscriptions.set(eventName, id);
	}
	return { remove: () => removeEntry(state, eventName, entry) };
}
function removeEntry(state, eventName, entry) {
	if (!entry.active) return;
	entry.active = false;
	const remaining = (state.listeners.get(eventName) ?? []).filter((e) => e !== entry);
	if (remaining.length > 0) {
		state.listeners.set(eventName, remaining);
		return;
	}
	state.listeners.delete(eventName);
	const id = state.subscriptions.get(eventName);
	if (id !== void 0) {
		state.subscriptions.delete(eventName);
		state.native.unsubscribe(id);
	}
}
function decorate(descriptor, native) {
	const object = descriptor.object;
	const state = {
		descriptor,
		native,
		listeners: /* @__PURE__ */ new Map(),
		subscriptions: /* @__PURE__ */ new Map()
	};
	states.set(object, state);
	const methods = {
		addListener: (eventName, listener) => addListener(state, object, eventName, listener),
		removeListener: (eventName, listener) => {
			const entry = state.listeners.get(eventName)?.find((e) => e.listener === listener && e.active);
			if (entry) removeEntry(state, eventName, entry);
		},
		removeAllListeners: (eventName) => {
			for (const entry of state.listeners.get(eventName) ?? []) removeEntry(state, eventName, entry);
		},
		listenerCount: (eventName) => state.listeners.get(eventName)?.length ?? 0,
		emit: (eventName, ...args) => {
			const entries = state.listeners.get(eventName);
			if (entries) deliver(entries, args);
		}
	};
	for (const [name, value] of Object.entries(methods)) {
		if (Object.hasOwn(object, name)) throw Object.assign(/* @__PURE__ */ new TypeError(`Rex module '${descriptor.name}': its member '${name}' has the name of an EventEmitter method; rename it in the Rust declaration`), { code: "ERR_REX_RESERVED_NAME" });
		Object.defineProperty(object, name, {
			value,
			enumerable: false,
			writable: false,
			configurable: false
		});
	}
	Object.defineProperty(object, Symbol.toStringTag, { value: `RexModule ${descriptor.name}` });
	return object;
}
const libraries = /* @__PURE__ */ new Map();
function manifestOf(library, manifest) {
	if (manifest !== void 0 && typeof manifest === "object" && !(manifest instanceof URL)) return manifest;
	const path = manifest === void 0 ? join(dirname(library), "rex.json") : toPath(manifest);
	let source;
	try {
		source = readFileSync(path, "utf8");
	} catch (error) {
		throw Object.assign(/* @__PURE__ */ new Error(`rex-node: can't read the Rex manifest ${path}: ${error.message}`), { code: "ERR_REX_NO_MANIFEST" });
	}
	return JSON.parse(source);
}
/**
* Loads a Rex module library and returns its modules. The manifest is checked against the library
* (Rex's drift check names the member that changed). Loading the same file again returns the same
* modules. Libraries are never unloaded.
*/
function loadRexLibrary(library, options = {}) {
	let path = toPath(library);
	try {
		path = realpathSync(path);
	} catch {}
	const cached = libraries.get(path);
	if (cached) return cached;
	const modules = Object.create(null);
	const native = openNodeHalf(path);
	const classes = options.classes ?? Object.fromEntries(nodeModules(readManifest(manifestOf(path, options.manifest))).map((module) => [module.swift, moduleContract(module)]));
	const descriptors = Object.entries(classes).map(([className, contract]) => {
		const descriptor = native.module(className);
		checkContract(contract, descriptor);
		return descriptor;
	});
	for (const descriptor of descriptors) modules[descriptor.name] = decorate(descriptor, native);
	const loaded = {
		path,
		modules: Object.freeze(modules),
		module(name) {
			const found = modules[name];
			if (!found) throw Object.assign(/* @__PURE__ */ new Error(`rex-node: ${path} has no module ${name}`), { code: "ERR_REX_NO_MODULE" });
			return found;
		}
	};
	libraries.set(path, loaded);
	return loaded;
}
function checkContract(expected, actual) {
	const drift = (message) => Object.assign(/* @__PURE__ */ new Error(`Rex module '${expected.name}': ${message}; regenerate the manifest and rebuild the library`), { code: "ERR_REX_DRIFT" });
	if (expected.name !== actual.name) throw drift(`the library exports it as '${actual.name}'`);
	const members = new Map(actual.fingerprints.map(([name, kind, fingerprint]) => [name, {
		kind,
		fingerprint
	}]));
	for (const [name, kind, fingerprint] of expected.fingerprints) {
		const member = members.get(name);
		if (!member) throw drift(`the Swift module has no member '${name}'`);
		if (member.kind !== kind || member.fingerprint !== fingerprint) throw drift(`the Swift member '${name}' differs from the manifest`);
		members.delete(name);
	}
	const extra = members.keys().next();
	if (!extra.done) throw drift(`the Swift module has a member '${extra.value}' that the manifest lacks`);
}
/** Opens a library with a Node half as the add-on it is (any file name: `process.dlopen`, not `require`). */
function openNodeHalf(path) {
	if (!existsSync(path)) throw Object.assign(/* @__PURE__ */ new Error(`rex-node: no library at ${path}`), { code: "ERR_REX_LIBRARY_NOT_FOUND" });
	const holder = { exports: {} };
	process.dlopen(holder, path);
	const native = holder.exports;
	if (typeof native.module !== "function") throw Object.assign(/* @__PURE__ */ new Error(`rex-node: ${path} has no Node half (build it with RexNodeAPI and import RexNodeAPI in its module files)`), { code: "ERR_REX_NO_NODE_HALF" });
	if (!hosts.has(native)) {
		native.init(dispatch, onAbort);
		hosts.add(native);
	}
	return native;
}
// \0keychord-native:window
const nativeFiles = { "darwin-arm64": new URL("native/aarch64-apple-darwin/window/window-5627d7e23b4a.node", import.meta.url).href };
const nativeTarget = process.platform + "-" + process.arch;
const nativeFile = nativeFiles[nativeTarget];
if (!nativeFile) throw new Error("[chord-native] window has no add-on for " + nativeTarget);
var _keychord_native_window_default = fileURLToPath(nativeFile);
// src/js/generated/window.ts
let library;
/** Returns the shared library. */
function loadLibrary() {
	library ??= loadRexLibrary(_keychord_native_window_default, { classes: { ["WindowModule"]: {
		name: "Window",
		fingerprints: [
			[
				"moveWindowToSpace",
				"0",
				"f7f10843110b627b"
			],
			[
				"cycleWindows",
				"0",
				"f730ec4aad473e73"
			],
			[
				"runWindowAction",
				"0",
				"a3b92cce3a31a010"
			]
		]
	} } });
	return library;
}
/** The `Window` module. */
function loadWindow() {
	return loadLibrary().module("Window");
}
// src/js/utils/window-dimensions.ts
/** Absolute shorthand uses display extents; relative actions scale current dimensions. */
function parseWindowDimensions(action, expression) {
	if (action === "DIMENSIONS_INCREASE" || action === "DIMENSIONS_DECREASE") {
		if (typeof expression !== "string") throw new TypeError("Expected relative window dimensions");
		const match = /^(h)?([0-9]?)$/.exec(expression.trim());
		if (!match) throw new TypeError("Expected one dimension adjustment digit: 1–9 for 10–90%, 0 for 100%");
		const amount = match[2] === "" ? 1 : match[2] === "0" ? 10 : Number(match[2]);
		const value = (action === "DIMENSIONS_INCREASE" ? 10 + amount : 10 - amount) / 10;
		if (value <= 0) throw new TypeError("A 100% decrease would produce a zero window dimension");
		const scale = {
			value,
			unit: "fraction"
		};
		return match[1] ? { height: scale } : {
			width: scale,
			height: scale
		};
	}
	if (action === "PRESET") {
		if (![
			"LEFT",
			"RIGHT",
			"TOP",
			"BOTTOM",
			"TOP_LEFT",
			"TOP_RIGHT",
			"BOTTOM_LEFT",
			"BOTTOM_RIGHT",
			"HORIZONTAL",
			"VERTICAL",
			"CENTER",
			"FILL"
		].includes(expression)) throw new TypeError("Unknown window preset");
		return { preset: expression };
	}
	if (action !== "DIMENSIONS" && action !== "POSITION" && action !== "FRAME") throw new TypeError("Unknown window action");
	if (typeof expression !== "string") throw new TypeError("Expected window dimensions");
	let input = expression.trim();
	const right = action === "POSITION" && input.startsWith("r");
	if (right) input = input.slice(1);
	const heightOnly = action !== "FRAME" && input.startsWith("h");
	if (heightOnly) input = input.slice(1);
	if (right && heightOnly) throw new TypeError("Right-edge positioning needs a horizontal offset");
	const dimensions = [];
	function dimension(token, unit) {
		const kind = action === "FRAME" ? dimensions.length < 2 ? "DIMENSIONS" : "POSITION" : action;
		const value = Number(token);
		if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER || kind === "DIMENSIONS" && (action === "FRAME" ? value < 0 : value <= 0) || unit === "divisor" && (!value || !Number.isFinite(1 / value))) throw new TypeError("Window dimensions must be finite; width and height must be positive");
		return {
			value,
			unit
		};
	}
	if (input.includes("x")) {
		if (action === "FRAME") throw new TypeError("Combined window bounds use four shorthand dimensions");
		const absolute = /^(-?(?:\d+(?:\.\d+)?|\.\d+))x(?:(-?(?:\d+(?:\.\d+)?|\.\d+))x?)?$/.exec(input);
		if (!absolute) throw new TypeError("Expected pixel dimensions such as 200x or 200x200");
		dimensions.push(dimension(absolute[1], "pixels"));
		if (absolute[2] !== void 0) dimensions.push(dimension(absolute[2], "pixels"));
	} else {
		const token = /\s*(-?[0-9])\s*/y;
		let index = 0;
		while (index < input.length) {
			token.lastIndex = index;
			const match = token.exec(input);
			if (!match || dimensions.length === (action === "FRAME" ? 4 : 2)) throw new TypeError("Unexpected window dimension count or syntax");
			index = token.lastIndex;
			const amount = Number(match[1]);
			const kind = action === "FRAME" ? dimensions.length < 2 ? "DIMENSIONS" : "POSITION" : action;
			if (Object.is(amount, -0)) throw new TypeError("Negative zero is not a window dimension");
			const unit = action === "FRAME" && amount === 0 || kind === "DIMENSIONS" && amount < 0 || kind === "POSITION" && amount === 0 ? "fraction" : "divisor";
			dimensions.push(dimension(String(kind === "DIMENSIONS" && amount < 0 ? 1 - amount : amount), unit));
		}
	}
	if (action === "FRAME") {
		if (dimensions.length !== 4) throw new TypeError("Expected width, height, left, and top");
		return {
			...dimensions[0].value === 0 ? {} : { width: dimensions[0] },
			...dimensions[1].value === 0 ? {} : { height: dimensions[1] },
			left: dimensions[2],
			top: dimensions[3]
		};
	}
	if (!dimensions.length || heightOnly && dimensions.length !== 1) throw new TypeError("Expected a dimension; h accepts only a height");
	return {
		...heightOnly ? { height: dimensions[0] } : {
			width: dimensions[0],
			...dimensions[1] ? { height: dimensions[1] } : {}
		},
		...right ? { right: true } : {}
	};
}
// src/js/window.ts
function buildWindowHandler() {
	let pending = Promise.resolve();
	return function window(action, expression, axis) {
		let request;
		const windowId = this?.focusedWindowId ?? null;
		try {
			if (windowId !== null && (!Number.isSafeInteger(windowId) || windowId < 0)) throw new TypeError("Expected a window number");
			if (action === "SPACE") {
				if (expression !== "NEXT" && expression !== "PREVIOUS" && (!/^[1-9]\d*$/.test(expression) || !Number.isSafeInteger(Number(expression)))) throw new TypeError("Expected a positive Space number, NEXT, or PREVIOUS");
				const appId = this?.focusedAppId;
				const result = pending.then(() => loadWindow().moveWindowToSpace(appId, windowId, expression));
				pending = result.catch(() => {});
				return result;
			}
			if (action === "CYCLE") {
				if (expression !== "NEXT" && expression !== "PREVIOUS") throw new TypeError("Unknown window cycle direction");
				const appId = this?.focusedAppId;
				const result = pending.then(() => loadWindow().cycleWindows(appId, expression));
				pending = result.catch(() => {});
				return result;
			}
			if (axis !== void 0) {
				if (!(action === "POSITION" ? axis === "X" || axis === "Y" : (action === "DIMENSIONS" || action === "DIMENSIONS_INCREASE" || action === "DIMENSIONS_DECREASE") && (axis === "WIDTH" || axis === "HEIGHT"))) throw new TypeError(`Unknown ${action} axis ${JSON.stringify(axis)}`);
				const { height: value } = parseWindowDimensions(action, `h${expression}`);
				request = JSON.stringify(axis === "WIDTH" || axis === "X" ? { width: value } : { height: value });
			} else request = JSON.stringify(parseWindowDimensions(action, expression));
		} catch (error) {
			if (error instanceof TypeError) error.message += ` (received ${JSON.stringify(this?.input ?? expression)})`;
			return Promise.reject(error);
		}
		const appId = this?.focusedAppId;
		const result = pending.then(() => loadWindow().runWindowAction(appId, windowId, action, request));
		pending = result.catch(() => {});
		return result;
	};
}
export { buildWindowHandler as default };
