"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    createNativeCors,
    isScopedNativeOrigin
} = require("../lsp-native-cors");

const ORIGIN = "https://app.livestreampro.tv";

const REGISTER = "/api/native-push/register";
const UNREGISTER = "/api/native-push/unregister";

const ENABLED = {
    authEnabled: true,
    pushEnabled: true
};

function request(overrides = {}) {

    return {
        method: "POST",
        path: REGISTER,
        headers: { origin: ORIGIN },
        is: type => type === "application/json",
        ...overrides
    };
}

function runCors(req, options = ENABLED) {

    const result = {
        status: 200,
        headers: {},
        next: false
    };

    const res = {

        vary() {},

        setHeader(name, value) {
            result.headers[name.toLowerCase()] = value;
        },

        status(code) {
            result.status = code;
            return this;
        },

        sendStatus(code) {
            result.status = code;
            return this;
        },

        json(body) {
            result.body = body;
            return this;
        },

        end() {
            return this;
        }
    };

    createNativeCors(options)(
        req,
        res,
        () => { result.next = true; }
    );

    return result;
}

function preflight(path = REGISTER, method = "POST",
                   headers = "content-type") {

    return request({
        path,
        method: "OPTIONS",
        headers: {
            origin: ORIGIN,
            "access-control-request-method": method,
            "access-control-request-headers": headers
        }
    });
}

for (const path of [REGISTER, UNREGISTER]) {

    test("Firewall POST allowed: " + path, () => {

        assert.equal(
            isScopedNativeOrigin(
                request({ path }),
                ENABLED
            ),
            true
        );
    });

    test("Firewall preflight allowed: " + path, () => {

        assert.equal(
            isScopedNativeOrigin(
                preflight(path),
                ENABLED
            ),
            true
        );
    });

    test("CORS preflight: " + path, () => {

        const r = runCors(preflight(path));

        assert.equal(r.status, 204);

        assert.equal(
            r.headers["access-control-allow-origin"],
            ORIGIN
        );

        assert.equal(
            r.headers["access-control-allow-credentials"],
            "true"
        );

        assert.equal(
            r.headers["access-control-allow-methods"],
            "POST"
        );

        assert.equal(
            r.headers["cache-control"],
            "no-store"
        );
    });
}

test("Firewall disabled by default", () => {

    assert.equal(
        isScopedNativeOrigin(request(), {
            authEnabled: true
        }),
        false
    );
});

test("Native auth dependency", () => {

    assert.equal(
        isScopedNativeOrigin(request(), {
            pushEnabled: true
        }),
        false
    );
});

test("CORS disabled by default", () => {

    assert.equal(
        runCors(request(), {}).status,
        403
    );
});

test("Foreign origin denied by firewall", () => {

    assert.equal(
        isScopedNativeOrigin(
            request({
                headers: {
                    origin: "https://evil.example"
                }
            }),
            ENABLED
        ),
        false
    );
});

test("Foreign origin receives no CORS grant", () => {

    const r = runCors(request({
        headers: {
            origin: "https://evil.example"
        }
    }));

    assert.equal(
        r.headers["access-control-allow-origin"],
        undefined
    );
});

test("GET denied", () => {

    assert.equal(
        runCors(request({ method: "GET" })).status,
        405
    );
});

test("Invalid preflight method denied", () => {

    assert.equal(
        runCors(preflight(REGISTER, "DELETE")).status,
        403
    );
});

test("Unauthorized header denied", () => {

    assert.equal(
        runCors(preflight(
            REGISTER,
            "POST",
            "content-type, authorization"
        )).status,
        403
    );
});

test("Non JSON denied", () => {

    assert.equal(
        runCors(request({ is: () => false })).status,
        415
    );
});

test("Unknown native push route denied", () => {

    assert.equal(
        runCors(request({
            path: "/api/native-push/admin"
        })).status,
        403
    );
});

test("Valid JSON reaches route authentication", () => {

    const r = runCors(request());

    assert.equal(r.next, true);
    assert.equal(r.headers["cache-control"], "no-store");
});

test("Existing authentication route preserved", () => {

    assert.equal(
        runCors(request({
            path: "/api/login"
        })).next,
        true
    );
});

test("Existing Web Push not granted native access", () => {

    assert.equal(
        runCors(request({
            path: "/api/push-subscribe"
        })).status,
        403
    );
});