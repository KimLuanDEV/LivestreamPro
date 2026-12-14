
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");

const source = fs.readFileSync("server.js", "utf8");

const start = source.indexOf(
    "const LSP_MARKET_RECEIPT_TTL ="
);

const end = source.indexOf(
    "REGISTER MARKET REQUEST GUARD",
    start
);

assert.ok(start >= 0);
assert.ok(end > start);

const boundary = source.lastIndexOf("/*", end);

assert.ok(boundary > start);

const engineSource = source.slice(start, boundary);

const UID = "10001";
const OTHER = "10002";
const TTL = 7 * 86400000;

function requestId(time = Date.now()) {
    return time + "." + crypto.randomUUID();
}

function createLab() {

    const users = {
        [UID]: {
            profile: { uid: UID }
        },
        [OTHER]: {
            profile: { uid: OTHER }
        }
    };

    let commits = 0;
    let commitFailure = false;

    const context = vm.createContext({

        console: {
            error() {}
        },

        loadUsers: () => users,

        lspMarketObjectRecord: value =>
            value !== null &&
            typeof value === "object" &&
            !Array.isArray(value),

        lspMarketHash: value =>
            crypto.createHash("sha256")
                .update(JSON.stringify(value))
                .digest("hex"),

        lspMarketCommit() {

            if (commitFailure) {
                throw new Error("MOCK_COMMIT_FAILED");
            }

            commits++;
        }
    });

    vm.runInContext(engineSource, context);

    function request(options = {}) {

        const id = options.id ?? requestId();

        const req = {

            auth: options.guest
                ? undefined
                : { uid: options.uid || UID },

            headers: {
                "x-market-actor":
                    options.actor || options.uid || UID,

                "x-market-request-id": id
            },

            path: options.path || "/api/market/rent",

            body: options.body === undefined
                ? { boothId: 1, days: 7 }
                : options.body
        };

        let next = false;

        const res = {

            statusCode: 200,

            data: null,

            status(code) {
                this.statusCode = code;
                return this;
            },

            json(data) {
                this.data = data;
                return this;
            }
        };

        context.lspMarketRequestGuard(
            req,
            res,
            () => { next = true; }
        );

        return {
            id,
            req,
            res,
            next
        };
    }

    function commit(result) {

        context.lspMarketCommitRequest(
            result.req,
            users,
            {},
            result.req.auth.uid
        );

        result.res.json({ ok: true });
    }

    return {
        users,
        request,
        commit,
        commits: () => commits,
        failCommit: () => { commitFailure = true; }
    };
}

test("Market guest denied", () => {

    const result = createLab().request({
        guest: true
    });

    assert.equal(result.res.statusCode, 401);
    assert.equal(result.next, false);
});

test("Market forged actor denied", () => {

    const result = createLab().request({
        actor: OTHER
    });

    assert.equal(result.res.statusCode, 403);
    assert.equal(result.next, false);
});

test("Market invalid request ID denied", () => {

    const result = createLab().request({
        id: "invalid"
    });

    assert.equal(result.res.statusCode, 400);
    assert.equal(result.next, false);
});

test("Market expired request denied", () => {

    const result = createLab().request({
        id: requestId(Date.now() - TTL - 1000)
    });

    assert.equal(result.res.statusCode, 409);
    assert.equal(result.next, false);
});

test("Market future request denied", () => {

    const result = createLab().request({
        id: requestId(Date.now() + 600000)
    });

    assert.equal(result.res.statusCode, 409);
    assert.equal(result.next, false);
});

test("Market invalid payload denied", () => {

    const result = createLab().request({
        body: []
    });

    assert.equal(result.res.statusCode, 400);
    assert.equal(result.next, false);
});

for (const path of [
    "/api/market/rent",
    "/api/market/extend",
    "/api/market/product/buy"
]) {

    test("Market commit " + path, () => {

        const lab = createLab();

        const result = lab.request({ path });

        assert.equal(result.next, true);

        lab.commit(result);

        assert.equal(lab.commits(), 1);

        assert.equal(
            result.res.data.marketCommitted,
            true
        );

        assert.equal(
            result.res.data.marketRequestId,
            result.id
        );
    });
}

test("Market replay does not commit twice", () => {

    const lab = createLab();

    const first = lab.request();

    lab.commit(first);

    const replay = lab.request({
        id: first.id
    });

    assert.equal(replay.next, false);
    assert.equal(replay.res.data.replayed, true);
    assert.equal(replay.res.data.marketCommitted, true);
    assert.equal(lab.commits(), 1);
});

test("Market changed payload conflict", () => {

    const lab = createLab();

    const first = lab.request();

    lab.commit(first);

    const second = lab.request({
        id: first.id,
        body: { boothId: 2 }
    });

    assert.equal(second.res.statusCode, 409);
    assert.equal(second.next, false);
    assert.equal(lab.commits(), 1);
});

test("Market changed route conflict", () => {

    const lab = createLab();

    const first = lab.request();

    lab.commit(first);

    const second = lab.request({
        id: first.id,
        path: "/api/market/extend"
    });

    assert.equal(second.res.statusCode, 409);
    assert.equal(second.next, false);
});

test("Market receipt isolated by account", () => {

    const lab = createLab();

    const first = lab.request();

    lab.commit(first);

    const second = lab.request({
        id: first.id,
        uid: OTHER
    });

    assert.equal(second.next, true);

    lab.commit(second);

    assert.equal(lab.commits(), 2);
});

test("Market confirmed rejection acknowledgement", () => {

    const lab = createLab();

    const result = lab.request();

    result.res.status(400).json({
        ok: false,
        error: "invalid"
    });

    assert.equal(
        result.res.data.marketCommitted,
        false
    );

    assert.equal(
        result.res.data.marketRequestId,
        result.id
    );

    assert.equal(lab.commits(), 0);
});

test("Market server failure remains uncertain", () => {

    const lab = createLab();

    const result = lab.request();

    result.res.status(503).json({
        ok: false,
        error: "market_unavailable"
    });

    assert.equal(
        result.res.data.marketCommitted,
        undefined
    );

    assert.equal(lab.commits(), 0);
});

test("Market commit failure never acknowledges success", () => {

    const lab = createLab();

    const result = lab.request();

    lab.failCommit();

    assert.throws(
        () => lab.commit(result),
        /MOCK_COMMIT_FAILED/
    );

    assert.equal(
        result.req.lspMarketRequest.committed,
        false
    );

    assert.equal(lab.commits(), 0);
});

test("Market duplicate commit blocked", () => {

    const lab = createLab();

    const result = lab.request();

    lab.commit(result);

    assert.throws(
        () => lab.commit(result),
        /MARKET_REQUEST_INVALID/
    );

    assert.equal(lab.commits(), 1);
});

test("Market expired receipts cleaned", () => {

    const lab = createLab();

    const expired = requestId(
        Date.now() - TTL - 1000
    );

    lab.users[UID].lspMarketReceipts = {
        [expired]: { hash: "expired" }
    };

    const result = lab.request();

    lab.commit(result);

    assert.equal(
        Object.hasOwn(
            lab.users[UID].lspMarketReceipts,
            expired
        ),
        false
    );
});

test("Market receipt capacity enforced", () => {

    const lab = createLab();

    const receipts = {};

    for (let i = 0; i < 1000; i++) {
        receipts[requestId()] = { hash: "lab" };
    }

    lab.users[UID].lspMarketReceipts = receipts;

    const result = lab.request();

    assert.equal(result.res.statusCode, 429);
    assert.equal(result.next, false);
    assert.equal(lab.commits(), 0);
});

test("Market malformed receipt storage denied", () => {

    const lab = createLab();

    lab.users[UID].lspMarketReceipts = [];

    const result = lab.request();

    assert.equal(result.res.statusCode, 503);
    assert.equal(result.next, false);
});

test("Market unknown account denied", () => {

    const result = createLab().request({
        uid: "99999"
    });

    assert.equal(result.res.statusCode, 401);
    assert.equal(result.next, false);
});
