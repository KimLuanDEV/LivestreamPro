"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("server.js", "utf8");

const anchor = 'app.get("/api/deposit-history",(req,res)=>{';

assert.equal(source.split(anchor).length - 1, 1);

const start = source.indexOf(anchor);
const end = source.indexOf("\n});", start);

assert.ok(end > start);

const route = source.slice(start, end + 4);

const DAY = 86400000;
const TODAY = 1800000000000;

function execute(auth, headers = {}, options = {}) {

    let handler;
    let status = 200;
    let body;
    let reads = 0;

    const responseHeaders = {};

    const users = options.users || {
        "10001": {
            profile: {
                depositLogs: [
                    { time: TODAY - 1, amount: 10 },
                    { time: TODAY, amount: 100 },
                    { time: TODAY + 1000, amount: 200 },
                    { time: TODAY + DAY, amount: 300 },
                    { time: "invalid", amount: 400 }
                ]
            }
        },
        "10002": {
            profile: {
                depositLogs: [
                    { time: TODAY, amount: 999 }
                ]
            }
        }
    };

    vm.runInNewContext(route, {
        app: {
            get(path, callback) {
                assert.equal(path, "/api/deposit-history");
                handler = callback;
            }
        },
        loadUsers() {
            reads++;
            return users;
        },
        getTodayStartTsVN: () => TODAY
    });

    const res = {
        set(key, value) {
            responseHeaders[key.toLowerCase()] = value;
            return this;
        },
        status(value) {
            status = value;
            return this;
        },
        json(value) {
            body = JSON.parse(JSON.stringify(value));
            return this;
        }
    };

    handler({ auth, headers }, res);

    return {
        status,
        body,
        reads,
        headers: responseHeaders
    };
}

test("Authenticated account history", () => {

    const r = execute({ uid: "10001" });

    assert.equal(r.status, 200);
    assert.equal(r.body.history.length, 2);
    assert.equal(r.reads, 1);
});

test("Foreign UID header cannot select account", () => {

    const r = execute(
        { uid: "10001" },
        { "x-uid": "10002" }
    );

    assert.deepEqual(
        r.body.history.map(x => x.amount),
        [100, 200]
    );
});

test("Second account isolated", () => {

    const r = execute({ uid: "10002" });

    assert.deepEqual(
        r.body.history.map(x => x.amount),
        [999]
    );
});

test("Missing authentication denied", () => {

    const r = execute(undefined);

    assert.equal(r.status, 401);
    assert.equal(r.reads, 0);
});

test("Header-only authentication denied", () => {

    const r = execute(
        undefined,
        { "x-uid": "10001" }
    );

    assert.equal(r.status, 401);
    assert.equal(r.reads, 0);
});

test("Unknown account returns empty history", () => {

    const r = execute({ uid: "99999" });

    assert.deepEqual(r.body.history, []);
});

test("Invalid history storage handled", () => {

    const r = execute(
        { uid: "10001" },
        {},
        {
            users: {
                "10001": {
                    profile: {
                        depositLogs: null
                    }
                }
            }
        }
    );

    assert.deepEqual(r.body.history, []);
});

test("Daily boundary and invalid timestamp", () => {

    const r = execute({ uid: "10001" });

    assert.deepEqual(
        r.body.history.map(x => x.time),
        [TODAY, TODAY + 1000]
    );
});

test("Authenticated response no-store", () => {

    const r = execute({ uid: "10001" });

    assert.equal(r.headers["cache-control"], "no-store");
});

test("Unauthorized response no-store", () => {

    const r = execute(undefined);

    assert.equal(r.headers["cache-control"], "no-store");
});