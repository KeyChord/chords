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
// \0keychord-native:monitor
const nativeFiles = { "darwin-arm64": new URL("native/aarch64-apple-darwin/monitor/monitor-36f02b49f327.node", import.meta.url).href };
const nativeTarget = process.platform + "-" + process.arch;
const nativeFile = nativeFiles[nativeTarget];
if (!nativeFile) throw new Error("[chord-native] monitor has no add-on for " + nativeTarget);
var _keychord_native_monitor_default = fileURLToPath(nativeFile);
// src/js/generated/monitor.ts
let library;
/** Returns the shared library. */
function loadLibrary() {
	library ??= loadRexLibrary(_keychord_native_monitor_default, { classes: { ["MonitorModule"]: {
		name: "Monitor",
		fingerprints: [[
			"focusMonitor",
			"0",
			"b20cd98645fa6429"
		], [
			"setMonitorResolution",
			"0",
			"818e606d8a5ac44c"
		]]
	} } });
	return library;
}
/** The `Monitor` module. */
function loadMonitor() {
	return loadLibrary().module("Monitor");
}
// src/js/monitor.ts
/** Resolution changes require a complete pair of absolute integer dimensions. */
function parseMonitorResolution(expression) {
	const match = typeof expression === "string" && /^([1-9]\d*)x([1-9]\d*)$/.exec(expression.trim());
	if (!match) throw new TypeError("Expected an absolute monitor resolution such as 1920x1080");
	const width = Number(match[1]);
	const height = Number(match[2]);
	if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)) throw new TypeError("Monitor resolution exceeds the safe integer range");
	return {
		width,
		height
	};
}
function buildMonitorHandler() {
	let pending = Promise.resolve();
	return function monitor(target, action = "FOCUS") {
		let operation;
		try {
			if (action === "SIZE") {
				const { width, height } = parseMonitorResolution(target);
				operation = () => loadMonitor().setMonitorResolution(width, height);
			} else if (action === "FOCUS") {
				if (typeof target !== "string" || !/^(?:[1-9]\d*|PREVIOUS|NEXT|LEFT|RIGHT|UP|DOWN)$/.test(target) || /^\d/.test(target) && !Number.isSafeInteger(Number(target))) throw new TypeError("Expected a positive monitor number or direction");
				operation = () => loadMonitor().focusMonitor(target);
			} else throw new TypeError("Unknown monitor action");
		} catch (error) {
			return Promise.reject(error);
		}
		const result = pending.then(operation);
		pending = result.catch(() => {});
		return result;
	};
}
export { buildMonitorHandler as default, parseMonitorResolution };
