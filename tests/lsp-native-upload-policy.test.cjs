"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const policy = require(
    "../lsp-native-upload-policy"
);

const ORIGIN = "https://app.livestreampro.tv";

const routes = [
    ["/api/upload-avatar", "avatar", 5, "image/jpeg"],
    ["/api/upload-cover", "cover", 5, "image/png"],
    ["/api/upload-chat-image", "image", 20, "image/webp"],
    ["/api/upload-chat-video", "video", 20, "video/mp4"],
    ["/api/upload-post-image", "image", 30, "image/jpeg"],
    ["/api/upload-post-video", "video", 30, "video/webm"]
];

function request(path, overrides = {}) {

    return {
        path,
        method: "POST",
        headers: { origin: ORIGIN },
        is: type => type === "multipart/form-data",
        ...overrides
    };
}

function file(field, mime, overrides = {}) {

    return {
        fieldname: field,
        mimetype: mime,
        size: 16,
        buffer: Buffer.alloc(16),
        ...overrides
    };
}

for (const [path, field, limit, mime] of routes) {

    test(`Route policy ${path}`, () => {

        const route = policy.resolveRoute(path);

        assert.equal(route.field, field);
        assert.equal(route.method, "POST");
        assert.equal(route.authenticated, true);
        assert.equal(
            route.maxBytes,
            limit * 1024 * 1024
        );
    });

    test(`Allowed request ${path}`, () => {

        assert.equal(
            policy.isAllowedRequest(request(path), true),
            true
        );
    });

    test(`Disabled flag ${path}`, () => {

        assert.equal(
            policy.isAllowedRequest(request(path), false),
            false
        );
    });

    test(`Valid file ${path}`, () => {

        assert.equal(
            policy.validateFile(path, file(field, mime)),
            null
        );
    });

    test(`Wrong field ${path}`, () => {

        assert.equal(
            policy.validateFile(path, file("invalid", mime)),
            "INVALID_UPLOAD_FIELD"
        );
    });

    test(`Wrong MIME ${path}`, () => {

        const wrongMime = mime.startsWith("image/")
            ? "video/mp4"
            : "image/jpeg";

        assert.equal(
            policy.validateFile(path, file(field, wrongMime)),
            "INVALID_MEDIA_TYPE"
        );
    });

    test(`Oversized file ${path}`, () => {

        const size = limit * 1024 * 1024 + 1;

        assert.equal(
            policy.validateFile(path, file(field, mime, {
                size,
                buffer: Buffer.alloc(size)
            })),
            "FILE_TOO_LARGE"
        );
    });
}

for (const path of [
    "/api/upload-product-image",
    "/api/upload-dispute-media",
    "/api/admin/upload",
    "/api/upload-avatar/",
    "/api/upload-avatar?uid=other",
    "/api/upload-avatar/../admin",
    "/api/UPLOAD-AVATAR",
    "/api/withdraw",
    "__proto__",
    "constructor"
]) {

    test(`Denied route ${path}`, () => {

        assert.equal(policy.resolveRoute(path), null);

        assert.equal(
            policy.isAllowedRequest(request(path), true),
            false
        );
    });
}

for (const origin of [
    "https://livestreampro.tv",
    "https://evil.example",
    "http://app.livestreampro.tv",
    "https://app.livestreampro.tv.evil.example",
    undefined
]) {

    test(`Denied origin ${origin}`, () => {

        assert.equal(
            policy.isAllowedRequest(
                request("/api/upload-avatar", {
                    headers: { origin }
                }),
                true
            ),
            false
        );
    });
}

for (const method of [
    "GET", "PUT", "PATCH", "DELETE", "OPTIONS"
]) {

    test(`Denied method ${method}`, () => {

        assert.equal(
            policy.isAllowedRequest(
                request("/api/upload-avatar", { method }),
                true
            ),
            false
        );
    });
}

test("JSON request denied", () => {

    assert.equal(
        policy.isAllowedRequest(
            request("/api/upload-avatar", {
                is: () => false
            }),
            true
        ),
        false
    );
});

test("Missing file denied", () => {

    assert.equal(
        policy.validateFile("/api/upload-avatar", null),
        "NO_FILE"
    );
});

test("Empty file denied", () => {

    assert.equal(
        policy.validateFile(
            "/api/upload-avatar",
            file("avatar", "image/jpeg", {
                size: 0,
                buffer: Buffer.alloc(0)
            })
        ),
        "INVALID_FILE_SIZE"
    );
});

test("Buffer size mismatch denied", () => {

    assert.equal(
        policy.validateFile(
            "/api/upload-avatar",
            file("avatar", "image/jpeg", { size: 999 })
        ),
        "INVALID_FILE_SIZE"
    );
});

test("Policy immutable", () => {

    const route = policy.resolveRoute("/api/upload-avatar");

    assert.ok(Object.isFrozen(policy));
    assert.ok(Object.isFrozen(route));
    assert.ok(Object.isFrozen(route.types));
    assert.ok(Object.isFrozen(route.headers));
});