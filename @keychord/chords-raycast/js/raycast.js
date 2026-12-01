import { n as __toESM } from "./rolldown-runtime-DXIUcv95.js";
//#region src/js/utils/native.ts
let addon;
const native = async () => (await (addon ??= import("./_keychord-native_raycast-B1d3uR0R.js").then((m) => /* @__PURE__ */ __toESM(m.default, 1)))).default;
/** Starts listening for Raycast's changes. Pair with `unwatchRaycast`. */
async function watchRaycast() {
	await (await native()).watch();
}
async function unwatchRaycast() {
	await (await native()).unwatch();
}
/**
* Resolves `true` when Raycast next changes (its window, focus or text), or `false` once
* `remainingMs` has passed. A change since the last call resolves at once, so none is missed
* between reading the state and waiting.
*/
async function nextRaycastChange(remainingMs) {
	return JSON.parse(await (await native()).nextChange(remainingMs));
}
/** Opens Raycast as `open -b` does, without starting a process. */
async function openRaycast() {
	await (await native()).open();
}
async function readRaycastState() {
	return JSON.parse(await (await native()).readState());
}
async function setRaycastSearch(query, remainingMs) {
	await (await native()).setSearch(query, remainingMs);
}
/**
* Presses Back in a view other than Root Search, unless that view is `previous`, the one
* Back was last pressed in. Resolves the view's fingerprint, or `undefined` without a view
* to leave.
*/
async function navigateRaycastBack(previous, remainingMs) {
	return await (await native()).navigateBack(previous ?? "", remainingMs) || void 0;
}
/** Sends Return to Raycast while its search field holds `query`. */
async function activateRaycastSearch(query, remainingMs) {
	await (await native()).activateSearch(query, remainingMs);
}
//#endregion
//#region src/js/raycast.ts
const bundleId = "com.raycast.macos";
function isRaycastInputFocused(state) {
	return state.bundleId === bundleId && state.focused === true && (state.role === "AXTextField" || state.role === "AXSearchField") && /^Search for apps (?:and|or) commands(?:[.\u2026]|$)/i.test(state.placeholder || state.description || "");
}
function commandDeeplink(value) {
	const url = new URL(value);
	if (url.protocol !== "raycast:" || url.hostname !== "extensions" || url.pathname.split("/").filter(Boolean).length !== 3 || url.username || url.password || url.hash) throw new TypeError("Expected a Raycast command deeplink: raycast://extensions/owner/extension/command");
	return url.href;
}
/**
* Reads Raycast's state now and after each of its changes until `ready` accepts one, and
* resolves that state. Resolves `undefined` at the deadline. Nothing here waits on a clock:
* Raycast says when it has changed.
*/
async function raycastState(deadline, ready, meanwhile) {
	for (;;) {
		const state = await readRaycastState();
		if (performance.now() >= deadline) return void 0;
		if (ready(state)) return state;
		await meanwhile?.(state);
		if (!await nextRaycastChange(deadline - performance.now())) return void 0;
	}
}
/**
* Open Raycast's first result for `query`, as typing it into Raycast and pressing Return
* does. `open: false` searches a Raycast that is already opening; native integration tests
* use it.
*/
async function searchRaycast(query, timeoutMs = 5e3, deadline = performance.now() + timeoutMs, { open = true } = {}) {
	await watchRaycast();
	try {
		if (open) await openRaycast();
		let previousNavigation;
		const initial = await raycastState(deadline, isRaycastInputFocused, async (state) => {
			if (!(state.bundleId === bundleId && state.focused === true && (state.role === "AXTextField" || state.role === "AXSearchField"))) return;
			previousNavigation = await navigateRaycastBack(previousNavigation, deadline - performance.now()) ?? previousNavigation;
		});
		if (!initial) throw new Error(`Raycast's search input did not receive focus within ${timeoutMs}ms`);
		if (!query) return;
		const searchField = (state, during) => {
			if (isRaycastInputFocused(state)) return state;
			if (state.bundleId === bundleId && !state.focused) return void 0;
			throw new Error(`Raycast's search input lost focus ${during}`);
		};
		if (initial.value === query) {
			await setRaycastSearch("", deadline - performance.now());
			if (!await raycastState(deadline, (state) => searchField(state, "while resetting selection")?.value === "")) throw new Error(`Raycast's previous selection did not reset within ${timeoutMs}ms`);
		}
		await setRaycastSearch(query, deadline - performance.now());
		if (!await raycastState(deadline, (state) => searchField(state, "before activation")?.value === query)) throw new Error(`Raycast did not take the query within ${timeoutMs}ms`);
		await activateRaycastSearch(query, deadline - performance.now());
		if (!await raycastState(deadline, (state) => state.bundleId !== bundleId || state.windowOpen === false || state.focused === true && !isRaycastInputFocused(state))) throw new Error(`Raycast did not open a result for “${query}” within ${timeoutMs}ms. It drops Return when its search takes longer than 300 ms`);
	} finally {
		await unwatchRaycast();
	}
}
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
//#endregion
export { buildRaycastHandler as default, isRaycastInputFocused, searchRaycast };
