"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const express = require("express");
const multer = require("multer");

const { createAuth } = require("../security-auth");
const { createNativeCors } = require("../lsp-native-cors");
const policy = require("../lsp-native-upload-policy");

const NATIVE = policy.NATIVE_ORIGIN;
const WEB = "https://livestreampro.tv";

const secret = crypto.randomBytes(48).toString("hex");

const users = {
    "10001": {
        authVersion: "version-1",
        profile: {
            uid: "10001",
            accountBlocked: false
        }
    },
    "10002": {
        authVersion: "version-1",
        profile: {
            uid: "10002",
            accountBlocked: true
        }
    }
};

const routes = [
    ["avatar", "avatar", "image/jpeg"],
    ["cover", "cover", "image/png"],
    ["chat-image", "image", "image/webp"],
    ["chat-video", "video", "video/mp4"],
    ["post-image", "image", "image/jpeg"],
    ["post-video", "video", "video/webm"]
];

function cookie(overrides = {}) {

    const payload = Buffer.from(JSON.stringify({
        uid: "10001",
        exp: Date.now() + 600000,
        nonce: crypto.randomBytes(16).toString("hex"),
        ver: "version-1",
        ...overrides
    })).toString("base64url");

    const signature = crypto
        .createHmac("sha256", secret)
        .update(payload)
        .digest("base64url");

    return `lsp_spirit_sid=${payload}.${signature}`;
}

const source = fs.readFileSync(
    require("node:path").join(__dirname, "../server.js"),
    "utf8"
);

const start = source.indexOf(
    "function lspOwnedMediaHandler(kind)"
);

const end = source.indexOf(
    "/* ==========================================",
    start
);

assert(start >= 0);
assert(end > start);

const handlerSource = source.slice(start, end);

assert(handlerSource.includes(
    "lspNativeUploadPolicy.validateFile"
));

assert(handlerSource.includes(
    "r2MediaCleanup.upload("
));

async function createLab(enabled) {

    const uploads = [];

    let parsed = 0;

    const auth = createAuth({
        secret,
        loadUsers: () => users,
        allowedOrigins: [WEB],
        allowScopedWriteOrigin: req =>
            policy.isAllowedRequest(req, enabled)
    });

    const context = vm.createContext({
        Buffer,
        console,
        loadUsers: () => users,
        lspDeletionAsyncInFlight: 0,
        lspDeletionTombstones: new Set(),
        LSP_NATIVE_UPLOAD_ENABLED: enabled,
        lspNativeUploadPolicy: policy,
        r2MediaCleanup: {
            async upload(uid, kind, file) {

                uploads.push({
                    uid,
                    kind,
                    size: file.size
                });

                return "https://example.test/media";
            }
        }
    });

    vm.runInContext(handlerSource, context);

    const app = express();

    app.use(createNativeCors({
        uploadEnabled: enabled,
        requireAuth: auth.requireAuth
    }));

    for (const [kind, field] of routes) {

        const path = "/api/upload-" + kind;

        const upload = multer({
            storage: multer.memoryStorage(),
            limits: {
                fileSize: policy.resolveRoute(path).maxBytes,
                files: 1,
                fields: 5,
                parts: 6
            }
        });

        app.post(
            path,
            auth.requireAuth,
            (req, res, next) => {
                parsed++;
                next();
            },
            upload.single(field),
            context.lspOwnedMediaHandler(kind)
        );
    }

    app.use((err, req, res, next) => {

        res.status(
            err.code === "LIMIT_FILE_SIZE" ? 413 : 400
        ).json({
            error: err.code || "MULTIPART_ERROR"
        });
    });

    const server = await new Promise(resolve => {
        const instance = app.listen(
            0,
            "127.0.0.1",
            () => resolve(instance)
        );
    });

    const base =
        `http://127.0.0.1:${server.address().port}`;

    async function request(kind, options = {}) {

        const {
            origin = NATIVE,
            session = cookie(),
            method = "POST",
            field = "avatar",
            mime = "image/jpeg",
            size = 16,
            empty = false,
            headers = {},
            json = false
        } = options;

        const requestHeaders = { ...headers };

        if (origin) requestHeaders.Origin = origin;
        if (session) requestHeaders.Cookie = session;

        let body;

        if (method === "POST") {

            if (json) {

                requestHeaders["Content-Type"] =
                    "application/json";

                body = "{}";

            } else {

                body = new FormData();

                if (!empty) {

                    body.append(
                        field,
                        new Blob(
                            [Buffer.alloc(size)],
                            { type: mime }
                        ),
                        "lab-media"
                    );
                }
            }
        }

        const response = await fetch(
            base + "/api/upload-" + kind,
            {
                method,
                headers: requestHeaders,
                body,
                signal: AbortSignal.timeout(10000)
            }
        );

        const text = await response.text();

        let data = null;

        try {
            data = JSON.parse(text);
        } catch {}

        return {
            status: response.status,
            headers: response.headers,
            data
        };
    }

    return {
        request,
        uploads,
        parsed: () => parsed,
        inFlight: () =>
            vm.runInContext(
                "lspDeletionAsyncInFlight",
                context
            ),
        close: () => new Promise(resolve =>
            server.close(resolve)
        )
    };
}

test("Native Upload HTTP Security LAB", async t => {

    const lab = await createLab(true);

    try {

        for (const [kind, field, mime] of routes) {

            await t.test(`Valid upload ${kind}`, async () => {

                const before = lab.uploads.length;

                const result = await lab.request(kind, {
                    field,
                    mime
                });

                assert.equal(result.status, 200);
                assert.equal(lab.uploads.length, before + 1);
                assert.equal(lab.uploads.at(-1).uid, "10001");
                assert.equal(lab.uploads.at(-1).kind, kind);

                assert.equal(
                    result.headers.get(
                        "access-control-allow-origin"
                    ),
                    NATIVE
                );
            });

            await t.test(`Guest denied ${kind}`, async () => {

                const before = lab.parsed();

                const result = await lab.request(kind, {
                    field,
                    mime,
                    session: null
                });

                assert.equal(result.status, 401);
                assert.equal(lab.parsed(), before);
            });

            await t.test(`Wrong MIME ${kind}`, async () => {

                const before = lab.uploads.length;

                const result = await lab.request(kind, {
                    field,
                    mime: mime.startsWith("image/")
                        ? "video/mp4"
                        : "image/jpeg"
                });

                assert.equal(result.status, 400);
                assert.equal(lab.uploads.length, before);
            });

            await t.test(`Wrong field ${kind}`, async () => {

                const before = lab.uploads.length;

                const result = await lab.request(kind, {
                    field: "invalid",
                    mime
                });

                assert.equal(result.status, 400);
                assert.equal(lab.uploads.length, before);
            });

            await t.test(`Preflight ${kind}`, async () => {

                const result = await lab.request(kind, {
                    method: "OPTIONS",
                    session: null,
                    headers: {
                        "Access-Control-Request-Method": "POST",
                        "Access-Control-Request-Headers":
                            "content-type,x-uid"
                    }
                });

                assert.equal(result.status, 204);

                assert.equal(
                    result.headers.get(
                        "access-control-allow-credentials"
                    ),
                    "true"
                );
            });
        }

        const denied = [
            ["Malformed cookie", {
                session: "lsp_spirit_sid=invalid"
            }],
            ["Expired session", {
                session: cookie({ exp: Date.now() - 1000 })
            }],
            ["Blocked account", {
                session: cookie({ uid: "10002" })
            }],
            ["Invalid session version", {
                session: cookie({ ver: "invalid" })
            }],
            ["Forged UID", {
                headers: { "x-uid": "10002" }
            }],
            ["Foreign origin", {
                origin: "https://evil.example"
            }],
            ["JSON denied", {
                json: true
            }],
            ["Missing file", {
                empty: true
            }],
            ["Empty file", {
                size: 0
            }],
            ["Oversized avatar", {
                size: 5 * 1024 * 1024 + 1
            }],
            ["Wrong method", {
                method: "PUT"
            }],
            ["Invalid preflight header", {
                method: "OPTIONS",
                headers: {
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers":
                        "authorization"
                }
            }]
        ];

        for (const [name, options] of denied) {

            await t.test(name, async () => {

                const before = lab.uploads.length;

                const result = await lab.request(
                    "avatar",
                    options
                );

                assert.ok(result.status >= 400);
                assert.equal(lab.uploads.length, before);
            });
        }

        await t.test("Website preserved", async () => {

            const result = await lab.request("avatar", {
                origin: WEB
            });

            assert.equal(result.status, 200);

            assert.notEqual(
                result.headers.get(
                    "access-control-allow-origin"
                ),
                NATIVE
            );
        });

        await t.test("Upload counter recovered", () => {

            assert.equal(lab.inFlight(), 0);
        });

    } finally {

        await lab.close();
    }
});

test("Native Upload Disabled LAB", async t => {

    const lab = await createLab(false);

    try {

        for (const [kind, field, mime] of routes) {

            await t.test(`Disabled ${kind}`, async () => {

                const result = await lab.request(kind, {
                    field,
                    mime
                });

                assert.equal(result.status, 403);
                assert.equal(lab.parsed(), 0);
                assert.equal(lab.uploads.length, 0);
            });
        }

    } finally {

        await lab.close();
    }
});