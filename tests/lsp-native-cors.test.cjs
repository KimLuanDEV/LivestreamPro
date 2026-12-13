
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const {
    NATIVE_ORIGIN,
    createNativeCors
} = require("../lsp-native-cors");

test("Native Authentication CORS LAB", async t => {

    const app = express();

    app.use(createNativeCors());

    app.use((req, res) => {
        res.json({ ok: true });
    });

    const server = app.listen(0, "127.0.0.1");

    await new Promise(resolve => {
        server.once("listening", resolve);
    });

    try {

        const base =
            "http://127.0.0.1:" +
            server.address().port;

        async function request(
            path,
            method = "POST",
            origin = NATIVE_ORIGIN,
            extra = {}
        ) {
return fetch(base + path, {
    method,
    headers: {
        Origin: origin,
        ...(method === "POST"
            ? { "Content-Type": "application/json" }
            : {}),
        ...extra
    },
    ...(method === "POST"
        ? { body: JSON.stringify({ username: "lab" }) }
        : {})
});
        }

        for (const route of [
            "/api/login",
            "/api/prelogin",
            "/api/check-trusted"
        ]) {

            await t.test("Allowed " + route, async () => {

                const r = await request(route);

                assert.equal(r.status, 200);

                assert.equal(
                    r.headers.get("access-control-allow-origin"),
                    NATIVE_ORIGIN
                );

                assert.equal(
                    r.headers.get("access-control-allow-credentials"),
                    "true"
                );
            });
        }

        await t.test("Session GET", async () => {

            const r = await request(
                "/api/push-current-account",
                "GET"
            );

            assert.equal(r.status, 200);
        });

        await t.test("Valid preflight", async () => {

            const r = await request(
                "/api/login",
                "OPTIONS",
                NATIVE_ORIGIN,
                {
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "content-type"
                }
            );

            assert.equal(r.status, 204);
        });

        await t.test("Invalid preflight method", async () => {

            const r = await request(
                "/api/login",
                "OPTIONS",
                NATIVE_ORIGIN,
                {
                    "Access-Control-Request-Method": "DELETE"
                }
            );

            assert.equal(r.status, 403);
        });

        await t.test("Invalid preflight header", async () => {

            const r = await request(
                "/api/login",
                "OPTIONS",
                NATIVE_ORIGIN,
                {
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "authorization"
                }
            );

            assert.equal(r.status, 403);
        });

        await t.test("Unauthorized method", async () => {

            const r = await request("/api/login", "GET");

            assert.equal(r.status, 405);
        });

        for (const route of [
            "/api/admin",
            "/api/withdraw",
            "/api/transfer",
            "/api/register",
            "/api/sfu/token"
        ]) {

            await t.test("Blocked " + route, async () => {

                const r = await request(route);

                assert.equal(r.status, 403);
            });
        }

        for (const origin of [
            "https://evil.example",
            "https://app.livestreampro.tv.evil.example",
            "http://app.livestreampro.tv",
            "null"
        ]) {

            await t.test("No CORS grant " + origin, async () => {

                const r = await request(
                    "/api/login",
                    "POST",
                    origin
                );

                assert.equal(
                    r.headers.get("access-control-allow-origin"),
                    null
                );
            });
        }

        await t.test("Existing website unaffected", async () => {

            const r = await request(
                "/api/login",
                "POST",
                "https://livestreampro.tv"
            );

            assert.equal(r.status, 200);

            assert.equal(
                r.headers.get("access-control-allow-origin"),
                null
            );
        });

        await t.test("Authentication response no-store", async () => {

            const r = await request("/api/login");

            assert.equal(
                r.headers.get("cache-control"),
                "no-store"
            );
        });


        await t.test("Missing Content-Type denied", async () => {

            const r = await fetch(base + "/api/login", {
                method: "POST",
                headers: {
                    Origin: NATIVE_ORIGIN
                }
            });

            assert.equal(r.status, 415);
            assert.equal(
                (await r.json()).error,
                "NATIVE_CONTENT_TYPE_DENIED"
            );
        });

        for (const contentType of [
            "text/plain",
            "application/x-www-form-urlencoded",
            "application/octet-stream"
        ]) {

            await t.test(
                "Invalid Content-Type " + contentType,
                async () => {

                    const r = await request(
                        "/api/login",
                        "POST",
                        NATIVE_ORIGIN,
                        { "Content-Type": contentType }
                    );

                    assert.equal(r.status, 415);
                }
            );
        }

        await t.test("JSON charset accepted", async () => {

            const r = await request(
                "/api/login",
                "POST",
                NATIVE_ORIGIN,
                {
                    "Content-Type":
                        "application/json; charset=utf-8"
                }
            );

            assert.equal(r.status, 200);
        });

        await t.test("Website Origin Vary", async () => {

            const r = await request(
                "/api/login",
                "POST",
                "https://livestreampro.tv"
            );

            assert.equal(r.status, 200);

            assert.match(
                r.headers.get("vary") || "",
                /\bOrigin\b/i
            );
        });

        await t.test("Denied route no-store", async () => {

            const r = await request("/api/admin");

            assert.equal(r.status, 403);

            assert.equal(
                r.headers.get("cache-control"),
                "no-store"
            );

            assert.equal(
                r.headers.get("access-control-allow-origin"),
                null
            );
        });



    } finally {

        await new Promise(resolve => {
            server.close(resolve);
        });
    }
});
