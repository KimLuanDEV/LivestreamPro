
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const express = require("express");
const multer = require("multer");

const policy = require("../lsp-native-upload-policy");

const source = fs.readFileSync("server.js", "utf8");

const PRODUCT = "/api/upload-product-image";
const DISPUTE = "/api/upload-dispute-media";
const ORIGIN = policy.NATIVE_ORIGIN;
const UID = "10001";

function extract(start, end) {
    const a = source.indexOf(start);
    const b = source.indexOf(end, a + start.length);

    assert.ok(a >= 0, start);
    assert.ok(b > a, end);

    return source.slice(a, b);
}

function routeSource(path) {

    const start = `app.post("${path}",`;
    const a = source.indexOf(start);

    assert.ok(a >= 0, path);

    const tail = source.slice(a);

    const candidates =
        tail.matchAll(/\}\s*\);/g);

    for (const match of candidates) {

        const candidate = tail.slice(
            0,
            match.index + match[0].length
        );

        try {

            new vm.Script(candidate);

            return candidate;

        } catch (error) {

            if (!(error instanceof SyntaxError)) {
                throw error;
            }
        }
    }

    throw new Error(
        "MARKET_ROUTE_EXTRACTION_FAILED: " + path
    );
}
async function createLab(options = {}) {

    const app = express();
    const uploads = [];

    const imageTypes = new Set([
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif"
    ]);

    const videoTypes = new Set([
        "video/mp4",
        "video/webm",
        "video/quicktime"
    ]);

    const context = vm.createContext({

        app,
        crypto,
        Buffer,

        console: {
            error() {}
        },

        SPIRIT_SECRET: "market-lab-secret".repeat(4),

        LSP_IMAGE_TYPES: imageTypes,
        LSP_VIDEO_TYPES: videoTypes,

        lspNativeUploadPolicy: policy,

        LSP_NATIVE_UPLOAD_ENABLED:
            options.enabled !== false,

        lspDeletionAsyncInFlight: 0,

        spiritAuth(req, res, next) {

            if (options.guest) {
                return res.sendStatus(401);
            }

            req.auth = {
                uid: options.uid || UID
            };

            next();
        },

        postMediaUpload: multer({
            storage: multer.memoryStorage(),
            limits: {
                fileSize: 30 * 1024 * 1024
            }
        }),

        loadMarket: () => ({}),

        lspMarketFindSettlementOrder(db, id) {

            if (id !== "order-1") {
                return null;
            }

            return {
                order: {
                    buyerUid: UID,
                    status:
                        options.status || "contacted"
                }
            };
        },

        async uploadPrivateDispute(buffer, key, mime) {

            if (options.failure) {
                throw new Error("MOCK_R2_FAILURE");
            }

            uploads.push({
                private: true,
                key,
                mime
            });
        },

        async uploadToR2(buffer, key, mime) {

            uploads.push({
                private: false,
                key,
                mime
            });

            return "https://example.test/product.webp";
        }
    });

    vm.runInContext(
        extract(
            "function lspEvidenceMime(",
            "function lspEvidenceValidate("
        ),
        context
    );

    vm.runInContext(
        extract(
            "function lspNativeMarketUploadGuard(",
            `app.post("${DISPUTE}",`
        ),
        context
    );

    vm.runInContext(routeSource(DISPUTE), context);
    vm.runInContext(routeSource(PRODUCT), context);

    app.use((err, req, res, next) => {

        res.status(
            err.code === "LIMIT_FILE_SIZE"
                ? 413
                : 400
        ).json({ ok: false });
    });

    const server = await new Promise(resolve => {

        const instance = app.listen(
            0,
            "127.0.0.1",
            () => resolve(instance)
        );
    });

    async function send(path, config = {}) {

        const form = new FormData();

        if (!config.noFile) {

            form.append(
                config.field ||
                    (path === PRODUCT ? "image" : "file"),

                new Blob(
                    ["market-lab"],
                    {
                        type: config.mime || "image/jpeg"
                    }
                ),

                "test.jpg"
            );
        }

        if (path === DISPUTE && !config.noOrder) {

            form.append(
                "orderId",
                config.orderId ?? "order-1"
            );
        }

        if (config.duplicate) {
            form.append("orderId", "order-2");
        }

        if (config.extra) {
            form.append("extra", "denied");
        }

        const response = await fetch(
            `http://127.0.0.1:${server.address().port}${path}`,
            {
                method: "POST",
                headers: {
                    Origin: ORIGIN
                },
                body: form
            }
        );

        return {
            status: response.status,
            data: await response.json().catch(() => null)
        };
    }

    return {
        send,
        uploads,
        inFlight: () => context.lspDeletionAsyncInFlight,
        close: () => new Promise(
            resolve => server.close(resolve)
        )
    };
}

const cases = [

    ["Product valid", PRODUCT, {}, {}, 200],

    ["Product guest", PRODUCT,
        { guest: true }, {}, 401],

    ["Product disabled", PRODUCT,
        { enabled: false }, {}, 403],

    ["Product video denied", PRODUCT,
        {}, { mime: "video/mp4" }, 400],

    ["Product missing file", PRODUCT,
        {}, { noFile: true }, 400],

    ["Product wrong field", PRODUCT,
        {}, { field: "file" }, 400],

    ["Product extra field", PRODUCT,
        {}, { extra: true }, 400],

    ["Dispute valid image", DISPUTE,
        {}, {}, 200],

    ["Dispute valid video", DISPUTE,
        {}, { mime: "video/mp4" }, 200],

    ["Dispute buyer received", DISPUTE,
        { status: "buyer_received" }, {}, 200],

    ["Dispute foreign buyer", DISPUTE,
        { uid: "10002" }, {}, 404],

    ["Dispute unknown order", DISPUTE,
        {}, { orderId: "unknown" }, 404],

    ["Dispute invalid status", DISPUTE,
        { status: "completed" }, {}, 409],

    ["Dispute missing order", DISPUTE,
        {}, { noOrder: true }, 400],

    ["Dispute duplicate order", DISPUTE,
        {}, { duplicate: true }, 400],

    ["Dispute extra field", DISPUTE,
        {}, { extra: true }, 400],

    ["Dispute missing file", DISPUTE,
        {}, { noFile: true }, 400],

    ["Dispute invalid MIME", DISPUTE,
        {}, { mime: "text/html" }, 400],

    ["Dispute guest", DISPUTE,
        { guest: true }, {}, 401],

    ["Dispute disabled", DISPUTE,
        { enabled: false }, {}, 403],

    ["Dispute storage failure", DISPUTE,
        { failure: true }, {}, 503]
];

for (const [name, path, options, config, expected] of cases) {

    test(name, async () => {

        const lab = await createLab(options);

        try {

            const result = await lab.send(path, config);

            assert.equal(result.status, expected);

            assert.equal(
                lab.uploads.length,
                expected === 200 ? 1 : 0
            );

            assert.equal(lab.inFlight(), 0);

            if (expected === 200 && path === PRODUCT) {

                assert.equal(
                    result.data.url,
                    "https://example.test/product.webp"
                );

                assert.equal(
                    lab.uploads[0].private,
                    false
                );
            }

            if (expected === 200 && path === DISPUTE) {

                assert.equal(result.data.ok, true);

                assert.match(
                    result.data.evidence.receipt,
                    /^[a-f0-9]{64}$/
                );

                assert.equal(
                    lab.uploads[0].private,
                    true
                );

                assert.match(
                    lab.uploads[0].key,
                    /^disputes\//
                );

                assert.equal(
                    result.data.evidence.url,
                    undefined
                );
            }

        } finally {

            await lab.close();
        }
    });
}
