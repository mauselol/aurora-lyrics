import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeDevices, listDevices, transferPlayback } from "../src/net.js";

const realFetch = globalThis.fetch;

function mockSpotify(handler) {
	const calls = [];
	globalThis.Spicetify = {
		Platform: {
			AuthorizationAPI: { getState: () => ({ token: { accessToken: "tok" } }) },
			PlatformData: {},
			version: "1.2.98",
		},
	};
	globalThis.fetch = async (url, opts = {}) => {
		calls.push([url, opts]);
		return handler(url, opts);
	};
	return calls;
}

function unmock() {
	delete globalThis.Spicetify;
	globalThis.fetch = realFetch;
}

test("normalizeDevices maps Web API devices and drops id-less entries", () => {
	assert.deepEqual(
		normalizeDevices([
			{ id: "a", name: "PC", type: "Computer", is_active: true, volume_percent: 60 },
			{ name: "no id" },
			null,
		]),
		[{ id: "a", name: "PC", type: "Computer", isActive: true, volume: 60 }],
	);
	assert.deepEqual(normalizeDevices(null), []);
});

test("listDevices GETs /devices with the Spotify token", async () => {
	const calls = mockSpotify(async () => ({
		ok: true,
		status: 200,
		json: async () => ({ devices: [{ id: "d1", name: "Phone", type: "Smartphone", is_active: false, volume_percent: 80 }] }),
	}));
	try {
		const devices = await listDevices();
		assert.deepEqual(devices, [{ id: "d1", name: "Phone", type: "Smartphone", isActive: false, volume: 80 }]);
		assert.equal(calls[0][0], "https://api.spotify.com/v1/me/player/devices");
		assert.equal(calls[0][1].headers.Authorization, "Bearer tok");
	} finally {
		unmock();
	}
});

test("transferPlayback PUTs device_ids with play:true", async () => {
	const calls = mockSpotify(async () => ({ ok: true, status: 204, json: async () => null }));
	try {
		assert.equal(await transferPlayback("d1"), true);
		assert.equal(calls[0][0], "https://api.spotify.com/v1/me/player");
		assert.equal(calls[0][1].method, "PUT");
		assert.deepEqual(JSON.parse(calls[0][1].body), { device_ids: ["d1"], play: true });
	} finally {
		unmock();
	}
});

test("transferPlayback returns false when the request fails", async () => {
	mockSpotify(async () => ({ ok: false, status: 404, json: async () => null }));
	try {
		assert.equal(await transferPlayback("missing"), false);
	} finally {
		unmock();
	}
});
