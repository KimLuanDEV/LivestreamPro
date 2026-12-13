"use strict";

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { randomUUID } = require("node:crypto");

const source = fs.readFileSync("server.js", "utf8");

const start = source.indexOf(
    'lspSocialOn(socket, "lp-post", (post, ack) => {'
);

const end = source.indexOf(
    'lspSocialOn(socket, "lp-like",',
    start
);

assert.ok(start >= 0 && end > start);

const handlerSource = source.slice(start, end);

function createLab(initialPosts = []) {

    let handler;

    const state = {
        posts: JSON.parse(JSON.stringify(initialPosts)),
        committed: JSON.stringify(initialPosts),
        saves: 0,
        deliveries: 0,
        notifications: 0,
        failSave: false,
        failDelivery: false,
        failNotification: false,
        events: []
    };

    const socket = {
        data: {
            uid: "100001",
            authenticated: true
        }
    };

    const users = {
        "100001": {
            profile: { name: "LAB USER" }
        },
        "100002": {
            profile: { name: "SECOND USER" }
        }
    };

    const context = {

        socket,
        Date,
        Math,
        String,
        Array,

        console: {
            warn() {},
            error() {}
        },

        lpPosts: state.posts,

        LSP_SOCIAL_POST_TEXT_MAX: 2000,

        loadUsers: () => users,

        lspSocialOn(sock, event, callback) {
            assert.equal(event, "lp-post");
            handler = callback;
        },

        lspSocialReject(sock, event, error, ack) {

            if (typeof ack === "function") {
                ack({ ok: false, event, error });
            }
        },

        saveSocial() {

            state.saves++;

            if (state.failSave) {

                state.posts.splice(
                    0,
                    state.posts.length,
                    ...JSON.parse(state.committed)
                );

                return false;
            }

            state.committed = JSON.stringify(state.posts);
            state.events.push("COMMIT");

            return true;
        },

        emitSocialPostToAllowedUsers() {

            state.deliveries++;
            state.events.push("DELIVERY");

            if (state.failDelivery) {
                throw new Error("DELIVERY_FAILED");
            }
        },

        lspNotifyNewSocialPost() {

            state.notifications++;
            state.events.push("NOTIFICATION");

            if (state.failNotification) {
                throw new Error("NOTIFICATION_FAILED");
            }
        }
    };

    vm.runInNewContext(handlerSource, context);

    assert.equal(typeof handler, "function");

    function submit(payload) {

        const results = [];

        handler(payload, result => {

            state.events.push("ACK");
            results.push(result);
        });

        assert.equal(results.length, 1);

        return results[0];
    }

    return {
        state,
        socket,
        handler,
        submit
    };
}

function post(id = randomUUID()) {

    return {
        clientRequestId: id,
        text: "LAB POST",
        images: [],
        video: ""
    };
}

test("01 - Successful committed ACK", () => {

    const lab = createLab();
    const result = lab.submit(post());

    assert.equal(result.ok, true);
    assert.equal(result.event, "lp-post");
    assert.equal(result.postId, lab.state.posts[0].id);
    assert.equal(lab.state.saves, 1);
});

test("02 - Commit precedes ACK", () => {

    const lab = createLab();

    lab.submit(post());

    assert.deepEqual(lab.state.events, [
        "COMMIT",
        "ACK",
        "DELIVERY",
        "NOTIFICATION"
    ]);
});

test("03 - Save failure rejects ACK", () => {

    const lab = createLab();

    lab.state.failSave = true;

    const result = lab.submit(post());

    assert.equal(result.ok, false);
    assert.equal(result.error, "SOCIAL_SAVE_FAILED");
    assert.equal(lab.state.posts.length, 0);
});

test("04 - Failed save suppresses delivery", () => {

    const lab = createLab();

    lab.state.failSave = true;
    lab.submit(post());

    assert.equal(lab.state.deliveries, 0);
    assert.equal(lab.state.notifications, 0);
});

test("05 - Duplicate UUID returns original post", () => {

    const lab = createLab();
    const payload = post();

    const first = lab.submit(payload);
    const second = lab.submit(payload);

    assert.equal(second.ok, true);
    assert.equal(second.duplicate, true);
    assert.equal(second.postId, first.postId);
    assert.equal(lab.state.posts.length, 1);
});

test("06 - Duplicate does not save again", () => {

    const lab = createLab();
    const payload = post();

    lab.submit(payload);
    lab.submit(payload);

    assert.equal(lab.state.saves, 1);
});

test("07 - Duplicate does not broadcast again", () => {

    const lab = createLab();
    const payload = post();

    lab.submit(payload);
    lab.submit(payload);

    assert.equal(lab.state.deliveries, 1);
    assert.equal(lab.state.notifications, 1);
});

test("08 - UUID survives JSON reload", () => {

    const first = createLab();
    const payload = post();

    const original = first.submit(payload);

    const restarted = createLab(
        JSON.parse(first.state.committed)
    );

    const result = restarted.submit(payload);

    assert.equal(result.duplicate, true);
    assert.equal(result.postId, original.postId);
    assert.equal(restarted.state.saves, 0);
});

test("09 - UUID isolated by account", () => {

    const lab = createLab();
    const payload = post();

    const first = lab.submit(payload);

    lab.socket.data.uid = "100002";

    const second = lab.submit(payload);

    assert.equal(second.ok, true);
    assert.notEqual(second.postId, first.postId);
    assert.equal(lab.state.posts.length, 2);
});

test("10 - Different UUID creates new post", () => {

    const lab = createLab();

    lab.submit(post());
    lab.submit(post());

    assert.equal(lab.state.posts.length, 2);
});

test("11 - Unknown account rejected", () => {

    const lab = createLab();

    lab.socket.data.uid = "UNKNOWN";

    const result = lab.submit(post());

    assert.equal(result.ok, false);
    assert.equal(result.error, "POST_ACCESS_DENIED");
    assert.equal(lab.state.saves, 0);
});

test("12 - Empty post rejected", () => {

    const lab = createLab();

    const result = lab.submit({
        ...post(),
        text: " "
    });

    assert.equal(result.ok, false);
    assert.equal(result.error, "EMPTY_POST");
});

test("13 - Legacy client without UUID", () => {

    const lab = createLab();

    const result = lab.submit({
        text: "LEGACY POST"
    });

    assert.equal(result.ok, true);
    assert.equal(lab.state.posts.length, 1);
});

test("14 - Legacy client without ACK", () => {

    const lab = createLab();

    lab.handler({ text: "LEGACY POST" });

    assert.equal(lab.state.posts.length, 1);
    assert.equal(lab.state.deliveries, 1);
    assert.equal(lab.state.notifications, 1);
});

test("15 - Delivery exception preserves commit", () => {

    const lab = createLab();

    lab.state.failDelivery = true;

    const result = lab.submit(post());

    assert.equal(result.ok, true);
    assert.equal(lab.state.posts.length, 1);
    assert.equal(lab.state.notifications, 1);
});

test("16 - Notification exception preserves commit", () => {

    const lab = createLab();

    lab.state.failNotification = true;

    const result = lab.submit(post());

    assert.equal(result.ok, true);
    assert.equal(lab.state.posts.length, 1);
});

test("17 - ACK exception preserves commit", () => {

    const lab = createLab();

    lab.handler(post(), () => {
        throw new Error("ACK_CONNECTION_LOST");
    });

    assert.equal(lab.state.posts.length, 1);
    assert.equal(lab.state.deliveries, 1);
});

test("18 - Retry after failed save", () => {

    const lab = createLab();
    const payload = post();

    lab.state.failSave = true;

    assert.equal(lab.submit(payload).ok, false);

    lab.state.failSave = false;

    assert.equal(lab.submit(payload).ok, true);
    assert.equal(lab.state.posts.length, 1);
});

test("19 - UUID stored in committed snapshot", () => {

    const lab = createLab();
    const payload = post();

    lab.submit(payload);

    const saved = JSON.parse(lab.state.committed);

    assert.equal(
        saved[0].clientRequestId,
        payload.clientRequestId
    );
});

test("20 - Failed commit preserves existing posts", () => {

    const lab = createLab();

    lab.submit(post());

    const before = lab.state.committed;

    lab.state.failSave = true;
    lab.submit(post());

    assert.equal(lab.state.committed, before);
    assert.equal(lab.state.posts.length, 1);
});