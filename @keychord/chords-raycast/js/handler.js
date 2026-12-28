import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
var __esmSync = (body, result, error, done) => (deferred) => {
	if (done) return result;
	if (error) throw error[0];
	if (body) {
		var run = body;
		body = 0;
		try {
			result = run();
		} catch (e) {
			error = [e];
			throw e;
		} finally {
			body = void 0;
		}
		done = 1;
	} else if (deferred && body === 0) throw new TypeError("A deferred module is evaluating");
	return result;
};
// src/js/utils/deeplink.ts
function commandDeeplink(value) {
	const url = new URL(value);
	if (url.protocol !== "raycast:" || url.hostname !== "extensions" || url.pathname.split("/").filter(Boolean).length !== 3 || url.username || url.password || url.hash) throw new TypeError("Expected a Raycast command deeplink: raycast://extensions/owner/extension/command");
	return url.href;
}
// ../../node_modules/.bun/@improvelabs+rex@0.5.3/node_modules/@improvelabs/rex/src/manifest.js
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
// ../../node_modules/.bun/@improvelabs+rex@0.5.3/node_modules/@improvelabs/rex/src/index.js
function toPath(location) {
	return location instanceof URL || location.startsWith("file:") ? fileURLToPath(location) : location;
}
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
var hosts, onAbort, states, libraries;
// \0keychord-native:raycast
var nativeFiles, nativeTarget, nativeFile, _keychord_native_raycast_default;
// src/js/generated/raycast.ts
/** Returns the shared library. */
function loadLibrary() {
	library ??= loadRexLibrary(_keychord_native_raycast_default, { classes: { ["RaycastModule"]: {
		name: "Raycast",
		fingerprints: [
			[
				"watch",
				"0",
				"abf2f7f049d9720e"
			],
			[
				"unwatch",
				"0",
				"abf2f7f049d9720e"
			],
			[
				"nextChange",
				"0",
				"37c67de77b3dbb0f"
			],
			[
				"open",
				"0",
				"abf2f7f049d9720e"
			],
			[
				"readState",
				"0",
				"b7a9e4082983af81"
			],
			[
				"setSearch",
				"0",
				"549a1cde28b292a5"
			],
			[
				"navigateBack",
				"0",
				"1d25f4abf88644f1"
			],
			[
				"activateSearch",
				"0",
				"549a1cde28b292a5"
			]
		]
	} } });
	return library;
}
/** The `Raycast` module. */
function loadRaycast() {
	return loadLibrary().module("Raycast");
}
var library;
// src/js/raycast.ts
/** Starts listening for Raycast's changes. Pair with `unwatchRaycast`. */
async function watchRaycast() {
	await native.watch();
}
async function unwatchRaycast() {
	await native.unwatch();
}
/**
* Resolves `true` when Raycast next changes (its window, focus or text), or `false` once
* `remainingMs` has passed. A change since the last call resolves at once, so none is missed
* between reading the state and waiting.
*/
async function nextRaycastChange(remainingMs) {
	return native.nextChange(remainingMs);
}
/** Opens Raycast as `open -b` does, without starting a process. */
async function openRaycast() {
	await native.open();
}
async function readRaycastState() {
	const state = await native.readState();
	return Object.fromEntries(Object.entries(state).filter(([, value]) => value !== null));
}
async function setRaycastSearch(query, remainingMs) {
	await native.setSearch(query, remainingMs);
}
/**
* Presses Back in a view other than Root Search, unless that view is `previous`, the one
* Back was last pressed in. Resolves the view's fingerprint, or `undefined` without a view
* to leave.
*/
async function navigateRaycastBack(previous, remainingMs) {
	return await native.navigateBack(previous ?? null, remainingMs) ?? void 0;
}
/** Sends Return to Raycast while its search field holds `query`. */
async function activateRaycastSearch(query, remainingMs) {
	await native.activateSearch(query, remainingMs);
}
var native;
function init_raycast() {
	return (init_raycast = __esmSync((() => {
		// ../../node_modules/.bun/@improvelabs+rex@0.5.3/node_modules/@improvelabs/rex/src/index.js
		hosts = /* @__PURE__ */ new Set();
		onAbort = (signal, cancel) => {
			const listener = () => cancel(signal.reason);
			signal.addEventListener("abort", listener, { once: true });
			return () => signal.removeEventListener("abort", listener);
		};
		states = /* @__PURE__ */ new WeakMap();
		libraries = /* @__PURE__ */ new Map();
		// \0keychord-native:raycast
		nativeFiles = { "darwin-arm64": new URL("native/aarch64-apple-darwin/raycast/raycast-4b38c32d4e43.node", import.meta.url).href };
		nativeTarget = process.platform + "-" + process.arch;
		nativeFile = nativeFiles[nativeTarget];
		if (!nativeFile) throw new Error("[chord-native] raycast has no add-on for " + nativeTarget);
		_keychord_native_raycast_default = fileURLToPath(nativeFile);
		// src/js/raycast.ts
		native = loadRaycast();
	})))();
}
// src/js/utils/search.ts
const bundleId = "com.raycast.macos";
function isRaycastInputFocused(state) {
	return state.bundleId === bundleId && state.focused === true && (state.role === "AXTextField" || state.role === "AXSearchField") && /^Search for apps (?:and|or) commands(?:[.\u2026]|$)/i.test(state.placeholder || state.description || "");
}
/**
* Reads Raycast's state now and after each of its changes until `ready` accepts one, and
* resolves that state. Resolves `undefined` at the deadline. Nothing here waits on a clock:
* Raycast says when it has changed.
*/
async function raycastState(deadline, ready, meanwhile) {
	for (;;) {
		const state = await (init_raycast(true), readRaycastState)();
		if (performance.now() >= deadline) return void 0;
		if (ready(state)) return state;
		await meanwhile?.(state);
		if (!await (init_raycast(true), nextRaycastChange)(deadline - performance.now())) return void 0;
	}
}
/**
* Open Raycast's first result for `query`, as typing it into Raycast and pressing Return
* does. `open: false` searches a Raycast that is already opening; native integration tests
* use it.
*/
async function searchRaycast(query, timeoutMs = 5e3, deadline = performance.now() + timeoutMs, { open = true } = {}) {
	await (init_raycast(true), watchRaycast)();
	try {
		if (open) await (init_raycast(true), openRaycast)();
		let previousNavigation;
		const initial = await raycastState(deadline, isRaycastInputFocused, async (state) => {
			if (!(state.bundleId === bundleId && state.focused === true && (state.role === "AXTextField" || state.role === "AXSearchField"))) return;
			previousNavigation = await (init_raycast(true), navigateRaycastBack)(previousNavigation, deadline - performance.now()) ?? previousNavigation;
		});
		if (!initial) throw new Error(`Raycast's search input did not receive focus within ${timeoutMs}ms`);
		if (!query) return;
		const searchField = (state, during) => {
			if (isRaycastInputFocused(state)) return state;
			if (state.bundleId === bundleId && !state.focused) return void 0;
			throw new Error(`Raycast's search input lost focus ${during}`);
		};
		if (initial.value === query) {
			await (init_raycast(true), setRaycastSearch)("", deadline - performance.now());
			if (!await raycastState(deadline, (state) => searchField(state, "while resetting selection")?.value === "")) throw new Error(`Raycast's previous selection did not reset within ${timeoutMs}ms`);
		}
		await (init_raycast(true), setRaycastSearch)(query, deadline - performance.now());
		if (!await raycastState(deadline, (state) => searchField(state, "before activation")?.value === query)) throw new Error(`Raycast did not take the query within ${timeoutMs}ms`);
		await (init_raycast(true), activateRaycastSearch)(query, deadline - performance.now());
		if (!await raycastState(deadline, (state) => state.bundleId !== bundleId || state.windowOpen === false || state.focused === true && !isRaycastInputFocused(state))) throw new Error(`Raycast did not open a result for “${query}” within ${timeoutMs}ms. It drops Return when its search takes longer than 300 ms`);
	} finally {
		await (init_raycast(true), unwatchRaycast)();
	}
}
// src/js/handler.ts
/** Prefer official command deeplinks; use Accessibility only for arbitrary root-search queries. */
function buildRaycastHandler(timeoutMs = 5e3, commands = {}) {
	if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) throw new TypeError("Raycast's timeout must be a positive integer in milliseconds");
	const directCommands = new Map(Object.entries(commands).map(([query, url]) => [query, commandDeeplink(url)]));
	let pending;
	async function open(args) {
		const child = Bun.spawn(["/usr/bin/open", ...args], {
			stdout: "ignore",
			stderr: "pipe",
			timeout: timeoutMs
		});
		const [exitCode, stderr] = await Promise.all([child.exited, new Response(child.stderr).text()]);
		if (exitCode !== 0) throw new Error(`Unable to open Raycast (exit ${exitCode}): ${stderr.trim()}`);
	}
	async function run(query) {
		const direct = directCommands.get(query) ?? (/^raycast:/i.test(query) ? commandDeeplink(query) : void 0);
		if (direct) {
			await open([direct]);
			return;
		}
		await searchRaycast(query, timeoutMs);
	}
	return function raycast(query = "") {
		if (typeof query !== "string") return Promise.reject(/* @__PURE__ */ new TypeError("Raycast's query must be a string"));
		if (pending?.query === query) return pending.action;
		const previous = pending?.action;
		const action = (previous ? previous.catch(() => {}).then(() => run(query)) : run(query)).finally(() => {
			if (pending?.action === action) pending = void 0;
		});
		pending = {
			query,
			action
		};
		return action;
	};
}
export { buildRaycastHandler as default, searchRaycast };
