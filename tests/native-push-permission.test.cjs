"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const SOURCE = fs.readFileSync(
    path.join(__dirname, "../www/lsp-native-push.js"),
    "utf8"
);

function setup(options = {}) {

    let checks = 0;
    let requests = 0;
    let registrations = 0;

    const plugin = {

        async checkPermissions() {

            checks++;

            if (options.checkError) {
                throw new Error("CHECK_FAILED");
            }

            return {
                receive: options.permission ?? "granted"
            };
        },

        async requestPermissions() {

            requests++;

            if (options.requestError) {
                throw new Error("REQUEST_FAILED");
            }

            return {
                receive: options.requestResult ?? "granted"
            };
        },

        async register() {
            registrations++;
        }
    };

    const context = vm.createContext({

        location: {
            origin: options.origin ??
                "https://app.livestreampro.tv"
        },

        Capacitor: {

            isNativePlatform: () =>
                options.native ?? true,

            getPlatform: () =>
                options.platform ?? "android",

            Plugins: options.missingPlugin
                ? {}
                : {
                    PushNotifications: plugin
                }
        }
    });

    vm.runInContext(SOURCE, context);

    return {

        context,

        api: context.LSPPush,

        stats() {
            return {
                checks,
                requests,
                registrations
            };
        }
    };
}

/* CONTEXT SECURITY */

test("Android native context accepted", () => {

    const { api } = setup();

    assert.equal(api.version, "1.0B.6.6C.2");
    assert.equal(api.mode, "NATIVE_PENDING");
});

test("Foreign origin denied", () => {

    assert.equal(
        setup({
            origin: "https://evil.example"
        }).api,
        undefined
    );
});

test("Production web origin denied", () => {

    assert.equal(
        setup({
            origin: "https://livestreampro.tv"
        }).api,
        undefined
    );
});

test("HTTP origin denied", () => {

    assert.equal(
        setup({
            origin: "http://app.livestreampro.tv"
        }).api,
        undefined
    );
});

test("Browser context denied", () => {

    assert.equal(
        setup({ native: false }).api,
        undefined
    );
});

test("iOS context denied", () => {

    assert.equal(
        setup({ platform: "ios" }).api,
        undefined
    );
});

test("Duplicate engine rejected", () => {

    const { context } = setup();

    assert.throws(
        () => vm.runInContext(SOURCE, context),
        /PUSH_ENGINE_CONFLICT/
    );
});

test("Immutable public API", () => {

    const { api, context } = setup();

    assert.equal(Object.isFrozen(api), true);

    const descriptor =
        Object.getOwnPropertyDescriptor(
            context,
            "LSPPush"
        );

    assert.equal(descriptor.writable, false);
    assert.equal(descriptor.configurable, false);
});

/* PERMISSION SECURITY */

test("Granted permission accepted", async () => {

    const { api } = setup();

    const r = await api.checkPermission();

    assert.equal(r.ok, true);
    assert.equal(r.code, "PERMISSION_GRANTED");
    assert.equal(Object.isFrozen(r), true);
});

test("Denied permission rejected", async () => {

    const { api } = setup({
        permission: "denied"
    });

    const r = await api.checkPermission();

    assert.equal(r.ok, false);
    assert.equal(r.code, "PERMISSION_DENIED");
});

for (const permission of [
    "prompt",
    "prompt-with-rationale"
]) {

    test("Permission required: " + permission, async () => {

        const { api } = setup({ permission });

        const r = await api.checkPermission();

        assert.equal(r.ok, false);
        assert.equal(r.code, "PERMISSION_REQUIRED");
    });
}

test("Unknown permission rejected", async () => {

    const { api } = setup({
        permission: "unexpected"
    });

    assert.equal(
        (await api.checkPermission()).code,
        "PERMISSION_UNKNOWN"
    );
});

test("Missing plugin fails safely", async () => {

    const { api } = setup({
        missingPlugin: true
    });

    assert.equal(
        (await api.checkPermission()).code,
        "PUSH_PLUGIN_UNAVAILABLE"
    );

    assert.equal(
        (await api.requestPermission()).code,
        "PUSH_PLUGIN_UNAVAILABLE"
    );
});

test("Permission check failure handled", async () => {

    const { api } = setup({
        checkError: true
    });

    assert.equal(
        (await api.checkPermission()).code,
        "PERMISSION_CHECK_FAILED"
    );
});

/* PERMISSION REQUEST LIFECYCLE */

test("Granted permission never prompts again", async () => {

    const { api, stats } = setup();

    assert.equal(
        (await api.requestPermission()).ok,
        true
    );

    assert.equal(stats().requests, 0);
});

test("Denied permission never prompts automatically", async () => {

    const { api, stats } = setup({
        permission: "denied"
    });

    assert.equal(
        (await api.requestPermission()).code,
        "PERMISSION_DENIED"
    );

    assert.equal(stats().requests, 0);
});

test("Explicit permission request succeeds", async () => {

    const { api, stats } = setup({
        permission: "prompt"
    });

    assert.equal(
        (await api.requestPermission()).ok,
        true
    );

    assert.equal(stats().requests, 1);
});

test("Permission refusal handled", async () => {

    const { api } = setup({
        permission: "prompt",
        requestResult: "denied"
    });

    assert.equal(
        (await api.requestPermission()).code,
        "PERMISSION_NOT_GRANTED"
    );
});

test("Permission request failure handled", async () => {

    const { api } = setup({
        permission: "prompt",
        requestError: true
    });

    assert.equal(
        (await api.requestPermission()).code,
        "PERMISSION_REQUEST_FAILED"
    );
});

test("Concurrent requests share one task", async () => {

    const { api, stats } = setup({
        permission: "prompt"
    });

    const a = api.requestPermission();
    const b = api.requestPermission();
    const c = api.requestPermission();

    assert.equal(a, b);
    assert.equal(b, c);

    await Promise.all([a, b, c]);

    assert.equal(stats().requests, 1);
});

test("Failed task releases request lock", async () => {

    const { api, stats } = setup({
        permission: "prompt",
        requestError: true
    });

    await api.requestPermission();
    await api.requestPermission();

    assert.equal(stats().requests, 2);
});

/* PUSH FOUNDATION COMPATIBILITY */

test("Initialization never requests permission", () => {

    const { stats } = setup({
        permission: "prompt"
    });

    assert.equal(stats().checks, 0);
    assert.equal(stats().requests, 0);
    assert.equal(stats().registrations, 0);
});

test("Sync never opens permission prompt", async () => {

    const { api, stats } = setup({
        permission: "prompt"
    });

    assert.equal(
        (await api.sync()).code,
        "PERMISSION_REQUIRED"
    );

    assert.equal(stats().requests, 0);
    assert.equal(stats().registrations, 0);
});

test("Granted sync remains fail closed", async () => {

    const { api, stats } = setup();

    const r = await api.sync();

    assert.equal(r.ok, false);
    assert.equal(r.code, "NATIVE_PUSH_PENDING");
    assert.equal(stats().registrations, 0);
});

test("Cleanup preserves existing compatibility", async () => {

    const { api, stats } = setup();

    const r = await api.cleanup();

    assert.equal(r.ok, true);
    assert.equal(r.code, "NO_WEB_PUSH_BINDING");
    assert.equal(stats().requests, 0);
    assert.equal(stats().registrations, 0);
});