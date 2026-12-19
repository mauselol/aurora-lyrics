// Thin, defensive wrapper around Spicetify.Player. Player.data's shape has shifted across
// Spotify versions, so every field is read with fallbacks.

/** spotify:image:abc → https://i.scdn.co/image/abc */
function imageUrl(src) {
	if (!src) return null;
	if (src.startsWith("spotify:image:")) return `https://i.scdn.co/image/${src.slice("spotify:image:".length)}`;
	// Local files carry "spotify:localfileimage:…", which the desktop client serves to <img> directly.
	if (/^(https?:\/\/|data:image\/|spotify:localfileimage:)/.test(src)) return src;
	return null;
}

/**
 * @returns {null | { uri, id, title, artist, album, duration, image, isLocal, isTrack }}
 */
export function getCurrentTrack() {
	const data = globalThis.Spicetify?.Player?.data;
	const item = data?.item || data?.track; // very old builds used data.track
	if (!item?.uri) return null;

	const meta = item.metadata || {};
	const uri = item.uri;
	const parts = uri.split(":");
	const isTrack = parts[1] === "track" || parts[1] === "local";
	const artists = Array.isArray(item.artists) && item.artists.length ? item.artists.map((a) => a.name).filter(Boolean) : null;

	const duration =
		Number(item.duration?.milliseconds) ||
		Number(meta.duration) ||
		Number(data.duration) ||
		Number(globalThis.Spicetify?.Player?.getDuration?.()) ||
		0;

	const images = item.album?.images || item.images || [];
	const biggest = images.length ? [...images].sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url : null;

	// Links for the artist / album names (clickable in the overlay).
	const artistLinks = Array.isArray(item.artists) && item.artists.length
		? item.artists.filter((a) => a?.name).map((a) => ({ name: a.name, uri: a.uri || null }))
		: meta.artist_name
			? [{ name: meta.artist_name, uri: meta.artist_uri || null }]
			: [];

	return {
		uri,
		artistLinks,
		albumUri: item.album?.uri || meta.album_uri || null,
		id: parts[1] === "track" ? parts[2] : null,
		title: item.name || meta.title || "",
		artist: artists ? artists.join(", ") : meta.artist_name || "",
		album: item.album?.name || meta.album_title || "",
		duration,
		image: imageUrl(meta.image_xlarge_url) || imageUrl(biggest) || imageUrl(meta.image_large_url) || imageUrl(meta.image_url),
		isLocal: parts[1] === "local" || !!item.isLocal,
		isTrack,
	};
}

/**
 * A queue entry → { uri, title, artist, image }, or null for delimiters / empty entries.
 * Accepts Spicetify.Queue.nextTracks items ({ contextTrack: { uri, metadata } }) and
 * Player.data.nextItems items ({ uri, name, artists, album: { images }, metadata }).
 */
export function describeQueueItem(raw) {
	const item = raw?.contextTrack || raw;
	const uri = item?.uri;
	if (!uri || uri.includes("delimiter") || raw?.provider === "unavailable") return null;
	const meta = item.metadata || {};
	const artists = Array.isArray(item.artists) ? item.artists.map((a) => a?.name).filter(Boolean) : [];
	const images = item.album?.images || item.images || [];
	const biggest = images.length ? [...images].sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url : null;
	const title = item.name || meta.title || "";
	if (!title) return null;
	return {
		uri,
		title,
		artist: artists.length ? artists.join(", ") : meta.artist_name || "",
		image: imageUrl(biggest) || imageUrl(meta.image_large_url) || imageUrl(meta.image_url) || imageUrl(meta.image_xlarge_url),
	};
}

/** The track that plays next (queue first, then the context), or null if unknown. */
export function getNextTrack() {
	const S = globalThis.Spicetify;
	for (const list of [S?.Queue?.nextTracks, S?.Player?.data?.nextItems]) {
		if (!Array.isArray(list)) continue;
		for (const raw of list.slice(0, 5)) {
			const t = describeQueueItem(raw);
			if (t) return t;
		}
	}
	return null;
}

/**
 * A queue entry → the { uri, uid } descriptor Spotify's queue matching
 * (Player.origin.reorderQueue) compares queue items by.
 */
export function queueDescriptor(raw) {
	const item = raw?.contextTrack || raw;
	if (!item?.uri) return null;
	return { uri: item.uri, uid: item.uid ?? null };
}

/** Play a specific up-next item in place (native skip-to keeps the queue/context). */
export async function playQueueItem(raw) {
	const S = globalThis.Spicetify;
	const item = raw?.contextTrack || raw;
	if (!item?.uri) return false;
	try {
		if (typeof S?.Player?.origin?.skipTo === "function") {
			await S.Player.origin.skipTo(item);
			return true;
		}
	} catch (e) {
		console.warn("[aurora-lyrics] skipTo failed, falling back to playUri", e);
	}
	try {
		const playUri = S?.Player?.playUri;
		if (typeof playUri !== "function") return false;
		await playUri.call(S.Player, item.uri);
		return true;
	} catch (e) {
		console.warn("[aurora-lyrics] playUri failed", e);
		return false;
	}
}

/** Move an up-next item before/after another one (native queue reorder). */
export async function moveQueueItem(movedRaw, anchorRaw, position) {
	const moved = queueDescriptor(movedRaw);
	const anchorItem = queueDescriptor(anchorRaw);
	if (!moved || !anchorItem) return false;
	if (moved.uri === anchorItem.uri && (moved.uid ?? null) === (anchorItem.uid ?? null)) return false;
	const anchor = position === "before" ? { before: anchorItem } : { after: anchorItem };
	const origin = globalThis.Spicetify?.Player?.origin;
	try {
		if (typeof origin?.reorderQueue === "function") {
			await origin.reorderQueue([moved], anchor);
			return true;
		}
		if (typeof origin?._queue?.reorderQueue === "function") {
			await origin._queue.reorderQueue([moved], anchor);
			return true;
		}
	} catch (e) {
		console.warn("[aurora-lyrics] reorderQueue failed", e);
	}
	return false;
}

/** Remove every manually-queued track (the playlist/album context stays). */
export async function clearPlayQueue() {
	const origin = globalThis.Spicetify?.Player?.origin;
	try {
		if (typeof origin?.clearQueue === "function") {
			await origin.clearQueue();
			return true;
		}
		if (typeof origin?._queue?.clearQueue === "function") {
			await origin._queue.clearQueue();
			return true;
		}
	} catch (e) {
		console.warn("[aurora-lyrics] clearQueue failed", e);
	}
	return false;
}

/** Open a Spotify page ("spotify:album:ID" / "spotify:artist:ID") in the main view. */
export function openUri(uri) {
	const m = /^spotify:(album|artist|show|playlist):([A-Za-z0-9]+)$/.exec(uri || "");
	const history = globalThis.Spicetify?.Platform?.History;
	if (!m || !history?.push) return false;
	history.push(`/${m[1]}/${m[2]}`);
	return true;
}

/** Current playback position in ms, interpolated between player state updates. */
export function getPosition() {
	const P = globalThis.Spicetify?.Player;
	const d = P?.data;
	let pos = 0;
	if (d && Number.isFinite(d.positionAsOfTimestamp) && Number.isFinite(d.timestamp)) {
		pos = d.positionAsOfTimestamp;
		if (!d.isPaused && !d.isBuffering) pos += (Date.now() - d.timestamp) * (d.speed || 1);
	} else {
		try {
			pos = P?.getProgress?.() || 0;
		} catch {
			pos = 0;
		}
	}
	const dur = Number(d?.duration) || Number(d?.item?.duration?.milliseconds) || 0;
	return dur > 0 ? Math.min(Math.max(0, pos), dur) : Math.max(0, pos);
}

export function isPlaying() {
	const P = globalThis.Spicetify?.Player;
	if (P?.data) return !P.data.isPaused;
	return !!P?.isPlaying?.();
}

export function getDuration() {
	const P = globalThis.Spicetify?.Player;
	return Number(P?.data?.duration) || Number(P?.data?.item?.duration?.milliseconds) || Number(P?.getDuration?.()) || 0;
}

/** Shuffle / repeat / like / volume, read defensively (any may be unavailable). */
export function playerState() {
	const P = globalThis.Spicetify?.Player;
	const read = (fn, fallback) => {
		try {
			const v = P?.[fn]?.();
			return v ?? fallback;
		} catch {
			return fallback;
		}
	};
	return {
		shuffle: !!read("getShuffle", false),
		repeat: Number(read("getRepeat", 0)) || 0, // 0 off, 1 all, 2 one
		heart: !!read("getHeart", false),
		volume: Number(read("getVolume", 1)),
		mute: !!read("getMute", false),
		speed: getPlaybackSpeed() ?? 1,
	};
}

export function setVolume(v) {
	try {
		globalThis.Spicetify?.Player?.setVolume?.(Math.min(1, Math.max(0, v)));
	} catch (e) {
		console.warn("[aurora-lyrics] setVolume failed", e);
	}
}

export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

/** The playback speed currently in effect, or null when the player doesn't expose it. */
export function getPlaybackSpeed() {
	const st = globalThis.Spicetify?.Player?.origin?._state;
	const origin = globalThis.Spicetify?.Player?.origin;
	const v = st?.speed ?? st?.playbackSpeed ?? st?.options?.playbackSpeed ?? origin?._playerSpeed ?? origin?._contextPlayer?._playerSpeed;
	const n = Number(v);
	return Number.isFinite(n) && n > 0 ? n : null;
}

/** Next speed in the cycle after the current one (wraps 3x -> 0.5x). */
export function nextPlaybackSpeed(current) {
	const v = current == null ? 1 : Number(current);
	if (!Number.isFinite(v)) return 1.25;
	let idx = PLAYBACK_SPEEDS.findIndex((s) => Math.abs(s - v) < 0.01);
	if (idx < 0) idx = PLAYBACK_SPEEDS.reduce((acc, s, i) => (s < v ? i : acc), 0);
	return PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
}

/** Set the player playback speed (podcasts/audiobooks; music players clamp to 1x). */
export async function setPlaybackSpeed(rate) {
	try {
		await globalThis.Spicetify?.Player?.origin?.setSpeed?.(rate);
		return true;
	} catch (e) {
		console.warn("[aurora-lyrics] setSpeed failed", e);
		return false;
	}
}

/** Next volume level after a keyboard/wheel step, clamped to 0..1 (pure, for transport keys). */
export function stepVolume(current, delta) {
	const v = Number(current) + Number(delta);
	return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
}

/** Call a Player method if it exists (next / back / togglePlay / toggleShuffle / …). */
export function playerCommand(name) {
	try {
		globalThis.Spicetify?.Player?.[name]?.();
	} catch (e) {
		console.warn(`[aurora-lyrics] Player.${name} failed`, e);
	}
}

export function seek(ms) {
	try {
		globalThis.Spicetify?.Player?.seek?.(Math.max(0, Math.round(ms)));
	} catch (e) {
		console.warn("[aurora-lyrics] seek failed", e);
	}
}
