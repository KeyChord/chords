import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") {
		for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
			desc = __getOwnPropDesc(from, key);
			__defProp(to, key, {
				get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
				enumerable: !desc || desc.enumerable
			});
		}
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
var __esmSync = (body, result, error) => (deferred) => {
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
	} else if (deferred && body === 0) throw new TypeError("A deferred module is evaluating");
	return result;
};
// src/js/utils/deeplink.ts
function commandDeeplink(value) {
	const url = new URL(value);
	if (url.protocol !== "raycast:" || url.hostname !== "extensions" || url.pathname.split("/").filter(Boolean).length !== 3 || url.username || url.password || url.hash) throw new TypeError("Expected a Raycast command deeplink: raycast://extensions/owner/extension/command");
	return url.href;
}
// src/js/raycast.ts
/** Starts listening for Raycast's changes. Pair with `unwatchRaycast`. */
async function watchRaycast() {
	await import__keychord_native_raycast.default.watch();
}
async function unwatchRaycast() {
	await import__keychord_native_raycast.default.unwatch();
}
/**
* Resolves `true` when Raycast next changes (its window, focus or text), or `false` once
* `remainingMs` has passed. A change since the last call resolves at once, so none is missed
* between reading the state and waiting.
*/
async function nextRaycastChange(remainingMs) {
	return JSON.parse(await import__keychord_native_raycast.default.nextChange(remainingMs));
}
/** Opens Raycast as `open -b` does, without starting a process. */
async function openRaycast() {
	await import__keychord_native_raycast.default.open();
}
async function readRaycastState() {
	return JSON.parse(await import__keychord_native_raycast.default.readState());
}
async function setRaycastSearch(query, remainingMs) {
	await import__keychord_native_raycast.default.setSearch(query, remainingMs);
}
/**
* Presses Back in a view other than Root Search, unless that view is `previous`, the one
* Back was last pressed in. Resolves the view's fingerprint, or `undefined` without a view
* to leave.
*/
async function navigateRaycastBack(previous, remainingMs) {
	return await import__keychord_native_raycast.default.navigateBack(previous ?? "", remainingMs) || void 0;
}
/** Sends Return to Raycast while its search field holds `query`. */
async function activateRaycastSearch(query, remainingMs) {
	await import__keychord_native_raycast.default.activateSearch(query, remainingMs);
}
var import__keychord_native_raycast;
function init_raycast() {
	return (init_raycast = __esmSync((() => {
		// src/js/raycast.ts
		import__keychord_native_raycast = /* @__PURE__ */ __toESM((/* @__PURE__ */ __commonJSMin(((exports, module) => {
			const nativeRequire = createRequire(import.meta.url);
			const nativeFiles = { "darwin-arm64": new URL("native/aarch64-apple-darwin/raycast/raycast-1dc357bf8d24.node", import.meta.url).href };
			const nativeTarget = process.platform + "-" + process.arch;
			const nativeFile = nativeFiles[nativeTarget];
			if (!nativeFile) throw new Error("[chord-native] raycast has no addon for " + nativeTarget);
			module.exports = nativeRequire(fileURLToPath(nativeFile));
		})))(), 1);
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
