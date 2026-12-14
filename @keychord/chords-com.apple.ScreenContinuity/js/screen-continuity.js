import { click, mouse } from "chord";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
// ../chords-click/src/js/utils/click-sequence.ts
/** Parse x/y pairs completely before requesting any native clicks. */
function parseClickSequence(sequence, defaultClick, radix = 10) {
	const input = sequence.trim();
	const token = radix === 36 ? /\s*(?:=(\d+(?:\.\d+)?)([lrtb])|([0-9a-z])(?:\/([0-9a-z]))?)\s*/y : /\s*(?:(\d+(?:\.\d+)?)([lrtb])|([-0-9])(?:\/([0-9]))?)\s*/y;
	const positions = [];
	let index = 0;
	let activeDrag;
	function coordinate() {
		token.lastIndex = index;
		const match = token.exec(input);
		if (!match) throw new TypeError(`Expected a click coordinate at character ${index + 1}`);
		index = token.lastIndex;
		const [, pixels, edge, digit, tenth] = match;
		const fraction = pixels === void 0;
		const tenths = digit === "-" ? 0 : digit === "0" ? 10 : Number(digit);
		const value = fraction ? radix === 36 ? (parseInt(digit, 36) + parseInt(tenth ?? "0", 36) / 36) / 35 : (tenths * 10 + Number(tenth ?? 0)) / 100 : Number(pixels);
		if (!Number.isFinite(value) || !fraction && value > Number.MAX_SAFE_INTEGER) throw new TypeError("Click offsets must be finite proportions or pixel amounts within the safe numeric range");
		return {
			edge,
			value,
			fraction
		};
	}
	while (index < input.length) {
		if (input[index] === "-" && index === input.length - 1 && positions.length) {
			const last = positions.at(-1);
			if (last.click === "DOUBLE") throw new TypeError("A double-click cannot be held");
			last.hold = true;
			if (last.click !== "MOVE" && !last.click?.endsWith("DRAG")) last.click = last.click === "RIGHT" ? "RIGHT_DRAG" : last.click === "MIDDLE" ? "MIDDLE_DRAG" : "DRAG";
			index++;
			break;
		}
		let click = activeDrag ?? defaultClick;
		if (input[index] === ",") {
			click = defaultClick === void 0 ? "LONG" : "RIGHT";
			activeDrag = void 0;
			index++;
		} else if (defaultClick !== void 0 && input[index] === ";") {
			click = "MIDDLE";
			activeDrag = void 0;
			index++;
		} else if (input[index] === ".") {
			index++;
			if (input[index] === "=") {
				click = "MOVE";
				index++;
			} else if (input[index] === "-") {
				click = "DRAG";
				index++;
			} else if (input[index] === ";" || input[index] === ",") {
				click = input[index++] === ";" ? "MIDDLE" : "RIGHT";
				if (input[index] === "-") {
					click = click === "MIDDLE" ? "MIDDLE_DRAG" : "RIGHT_DRAG";
					index++;
				}
			} else if (defaultClick !== void 0 && input[index] === ".") {
				click = "DOUBLE";
				index++;
			} else click = defaultClick === void 0 ? void 0 : "LEFT";
			if (click?.endsWith("DRAG")) activeDrag = click;
			else if (click !== "MOVE") activeDrag = void 0;
		}
		const position = click ? { click } : {};
		for (let axis = 0; axis < 2; axis++) {
			const amount = coordinate();
			const edge = amount.edge ?? (position.horizontal ? "t" : "l");
			if (edge === "l" || edge === "r") {
				if (position.horizontal) throw new TypeError("Each click needs one horizontal coordinate");
				position.horizontal = {
					...amount,
					edge
				};
			} else {
				if (position.vertical) throw new TypeError("Each click needs one vertical coordinate");
				position.vertical = {
					...amount,
					edge
				};
			}
		}
		positions.push(position);
	}
	if (!positions.length) throw new TypeError("Expected at least one click position");
	return positions;
}
/** AX and CGEvent both use global macOS screen points, including negative display origins. */
function resolveClickSequence(positions, bounds, clampEdges = true) {
	if (![
		bounds.x,
		bounds.y,
		bounds.width,
		bounds.height
	].every(Number.isFinite) || bounds.width < 1 || bounds.height < 1) throw new TypeError("The target window has invalid bounds");
	function coordinate(offset, size, fromEnd) {
		const distance = offset.fraction ? offset.value * size : offset.value;
		if (!Number.isFinite(distance) || distance < 0 || distance > size) throw new RangeError("Click offset is outside the target window");
		const result = fromEnd ? size - distance : distance;
		return clampEdges && result === size ? size - 1 : result;
	}
	return positions.map(({ horizontal, vertical, click, hold }) => ({
		x: bounds.x + coordinate(horizontal, bounds.width, horizontal.edge === "r"),
		y: bounds.y + coordinate(vertical, bounds.height, vertical.edge === "b"),
		...click ? { click } : {},
		...hold ? { hold } : {}
	}));
}
// ../chords-click/src/js/click.ts
const CLICK_SEQUENCE_DELAY_MS = 500;
/** Send resolved screen points to one window, with an optional check before each click. */
async function clickPoints(bounds, points, validate, pointerClick = false) {
	const { x, y, width, height, windowId } = bounds;
	let held;
	let keepHeld = false;
	let usedMouse = false;
	try {
		for (const [index, point] of points.entries()) {
			await validate?.(index);
			const target = windowId === void 0 ? {
				x: point.x,
				y: point.y
			} : {
				windowId,
				x: point.x - x,
				y: point.y - y,
				expectedBounds: {
					x,
					y,
					width,
					height
				}
			};
			const drag = point.click?.endsWith("DRAG");
			if (drag || point.click === "MOVE") {
				usedMouse = true;
				const button = point.click === "RIGHT_DRAG" ? "right" : point.click === "MIDDLE_DRAG" ? "middle" : "left";
				if (drag && held !== button) {
					await mouse({
						...target,
						action: "down",
						button
					});
					held = button;
				} else await mouse({
					...target,
					action: "move"
				});
			} else {
				if (usedMouse) {
					await mouse({ action: "up" });
					held = void 0;
				}
				const options = {
					...target,
					...point.click === "RIGHT" || point.click === "MIDDLE" ? { button: point.click === "RIGHT" ? "right" : "middle" } : {},
					...point.click === "DOUBLE" ? { clickCount: 2 } : {},
					...point.click === "LONG" ? { pressDurationMs: 500 } : {}
				};
				if (windowId === void 0 || pointerClick) await mouse({
					...options,
					action: "click"
				});
				else await click({
					...options,
					windowId,
					moveCursor: true
				});
			}
			keepHeld = !!point.hold;
			if (index < points.length - 1) await new Promise((resolve) => setTimeout(resolve, CLICK_SEQUENCE_DELAY_MS));
		}
	} finally {
		if (usedMouse && !keepHeld) await mouse({ action: "up" });
	}
}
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
// \0keychord-native:screenContinuity
const nativeFiles = { "darwin-arm64": new URL("native/aarch64-apple-darwin/screenContinuity/screenContinuity-c5a559ca83d3.node", import.meta.url).href };
const nativeTarget = process.platform + "-" + process.arch;
const nativeFile = nativeFiles[nativeTarget];
if (!nativeFile) throw new Error("[chord-native] screenContinuity has no add-on for " + nativeTarget);
var _keychord_native_screenContinuity_default = fileURLToPath(nativeFile);
// src/js/generated/screenContinuity.ts
let library;
/** Returns the shared library. */
function loadLibrary() {
	library ??= loadRexLibrary(_keychord_native_screenContinuity_default, { classes: { ["ScreenContinuityModule"]: {
		name: "ScreenContinuity",
		fingerprints: [[
			"getScreenBounds",
			"0",
			"417bfa9a81eb6ae4"
		], [
			"validateScreenBounds",
			"0",
			"b20cd98645fa6429"
		]]
	} } });
	return library;
}
/** The `ScreenContinuity` module. */
function loadScreenContinuity() {
	return loadLibrary().module("ScreenContinuity");
}
// src/js/utils/screen-continuity-points.ts
/** Keep tap targets just inside Mirroring's display edges. */
function clampDevicePoints(points, bounds) {
	const { x, y, width, height } = bounds;
	const inset = Math.min(2, width / 2, height / 2);
	return points.map((point) => ({
		...point,
		x: x + Math.max(inset, Math.min(width - inset, point.x - x)),
		y: y + Math.max(inset, Math.min(height - inset, point.y - y))
	}));
}
// src/js/utils/screen-continuity-native.ts
function openScreenContinuityAddon() {
	return {
		getScreenBounds: () => loadScreenContinuity().getScreenBounds(),
		async clickPoints(request) {
			const { bounds, points, hover } = JSON.parse(request);
			if (hover) await mouse({ action: "up" });
			await clickPoints({
				...bounds.windowBounds,
				windowId: bounds.windowId
			}, hover ? points.map(({ x, y }) => ({
				x,
				y,
				click: "MOVE"
			})) : clampDevicePoints(points, bounds), () => loadScreenContinuity().validateScreenBounds(JSON.stringify(bounds)));
		}
	};
}
// src/js/screen-continuity.ts
let addon;
let pending = Promise.resolve();
function buildScreenContinuityHandler(mode = "TAP") {
	return function click(sequence) {
		let positions;
		try {
			positions = mode === "HOVER" ? parseClickSequence(sequence, "MOVE", 36) : sequence.startsWith("-") ? parseClickSequence(sequence.slice(1), "DRAG", 36) : parseClickSequence(sequence, void 0, 36);
			if (mode === "HOVER" && positions.some((point) => point.click !== "MOVE" || point.hold)) throw new TypeError("Hover accepts coordinate pairs without click, drag or hold modifiers");
		} catch (error) {
			return Promise.reject(error);
		}
		const action = pending.then(async () => {
			addon ??= openScreenContinuityAddon();
			const bounds = JSON.parse(await addon.getScreenBounds());
			const points = resolveClickSequence(positions, bounds, mode !== "HOVER");
			await addon.clickPoints(JSON.stringify({
				bounds,
				points,
				...mode === "HOVER" ? { hover: true } : {}
			}));
		});
		pending = action.catch(() => {});
		return action;
	};
}
export { buildScreenContinuityHandler as default };
