// Network helpers.
//
// Why not Spicetify.CosmosAsync for third-party hosts: on Spotify 1.3.x the Spicetify
// wrapper's version check sends every CosmosAsync call to Spotify's native resolver,
// which throws "Resolver not found" for non-Spotify URLs, and custom headers are dropped
// on every path. So:
//   - CORS-enabled hosts (LRCLIB, Unison, Musixmatch desktop API) → plain fetch()
//   - hosts without CORS (NetEase, Musixmatch mobile API) → Spicetify's CORS proxy
//   - Spotify's own endpoints → fetch() with the user's access token (spclient allows the
//     client origin), CosmosAsync only as a fallback.

import { fetchWithTimeout } from "./util.js";

const DEFAULT_PROXY = "https://cors-proxy.spicetify.app/{url}";

/** Wrap a URL with the CORS proxy (honours Spicetify's own "spicetify:corsProxyTemplate"). */
export function corsProxy(url) {
	let tpl = DEFAULT_PROXY;
	try {
		const custom = globalThis.localStorage?.getItem("spicetify:corsProxyTemplate");
		if (custom && custom.includes("{url}")) tpl = custom;
	} catch {
		/* storage blocked */
	}
	return tpl.replace("{url}", url);
}

/**
 * GET a URL and parse JSON. HTTP errors don't throw: check `ok` / `status`.
 * Network failures and timeouts do throw.
 * @returns {Promise<{ status: number, ok: boolean, json: any, headers: Headers }>}
 */
export async function getJSON(url, { signal, headers, proxy = false, timeout = 9000 } = {}) {
	const res = await fetchWithTimeout(proxy ? corsProxy(url) : url, { signal, headers }, timeout);
	let json = null;
	try {
		json = await res.json();
	} catch {
		/* not JSON (e.g. an HTML error page) */
	}
	return { status: res.status, ok: res.ok, json, headers: res.headers };
}

/** GET a URL as text (for XML / TTML). Same contract as getJSON: HTTP errors don't throw, network failures do. */
export async function getText(url, { signal, headers, timeout = 9000 } = {}) {
	const res = await fetchWithTimeout(url, { signal, headers }, timeout);
	let text = "";
	try {
		text = await res.text();
	} catch {
		/* body unreadable */
	}
	return { status: res.status, ok: res.ok, text, headers: res.headers };
}

async function spotifyPlayerRequest(path, { method = "GET", body = null } = {}) {
	const url = `https://api.spotify.com/v1/me/player${path}`;
	const headers = spotifyAuthHeaders();
	let json = null;
	let fetchOk = false;
	if (headers) {
		try {
			const res = await fetchWithTimeout(
				url,
				{ method, headers: { ...headers, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined },
				9000,
			);
			if (res.ok) {
				fetchOk = true;
				json = res.status === 204 ? null : await res.json().catch(() => null);
			}
		} catch {
			/* fall through to CosmosAsync */
		}
	}
	if (!fetchOk) {
		const cosmos = globalThis.Spicetify?.CosmosAsync;
		const fn = cosmos?.[method.toLowerCase()];
		if (typeof fn !== "function") throw new Error(`no transport for ${method} ${path}`);
		try {
			json = await withTimeout(fn.call(cosmos, url, body ?? undefined), 10000, "CosmosAsync timeout");
		} catch (e) {
			throw new Error(`${method} ${path} failed: ${e?.message || e}`);
		}
	}
	// The CosmosAsync proxy resolves HTTP errors as { code: 404, ... } instead of throwing.
	if (json && typeof json.code === "number" && json.code >= 400) throw new Error(`${method} ${path} failed (${json.code})`);
	return { ok: true, json };
}

/** Normalize a Web API devices array to [{ id, name, type, isActive, volume }]. */
export function normalizeDevices(list) {
	return (Array.isArray(list) ? list : [])
		.filter((d) => d?.id)
		.map((d) => ({ id: d.id, name: d.name || "Unknown device", type: d.type || "", isActive: !!d.is_active, volume: d.volume_percent ?? null }));
}

/** Spotify Connect devices, or null when they can't be loaded. */
export async function listDevices() {
	try {
		const r = await spotifyPlayerRequest("/devices");
		return normalizeDevices(r.json?.devices);
	} catch (e) {
		console.warn("[aurora-lyrics] listDevices failed", e);
		return null;
	}
}

/** Move playback to a device (and start playing there). */
export async function transferPlayback(deviceId) {
	try {
		await spotifyPlayerRequest("", { method: "PUT", body: { device_ids: [deviceId], play: true } });
		return true;
	} catch (e) {
		console.warn("[aurora-lyrics] transferPlayback failed", e);
		return false;
	}
}

/** Headers for Spotify's own APIs, or null if no access token is available. */
export function spotifyAuthHeaders() {
	const S = globalThis.Spicetify;
	const token = S?.Platform?.AuthorizationAPI?.getState?.()?.token?.accessToken;
	if (!token) return null;
	const headers = { Authorization: `Bearer ${token}` };
	if (S.Platform?.PlatformData?.app_platform) headers["App-Platform"] = S.Platform.PlatformData.app_platform;
	if (S.Platform?.version) headers["Spotify-App-Version"] = S.Platform.version;
	return headers;
}
