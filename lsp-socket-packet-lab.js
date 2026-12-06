"use strict";

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs
  .readFileSync("server.js", "utf8")
  .replace(/\r\n/g, "\n");

const start = source.indexOf(
  "const LSP_SOCKET_PACKET_CODES = new Set(["
);

const end = source.indexOf(
  "/* INSTALL SOCKET PACKET PROTECTION */",
  start
);

assert(start >= 0, "DIAGNOSTICS_START_NOT_FOUND");
assert(end > start, "DIAGNOSTICS_END_NOT_FOUND");

const logs = [];

const context = vm.createContext({

  console: {

    warn(...args) {
      logs.push(args);
    }

  },

  setInterval() {

    return {

      unref() {}

    };

  }

});

vm.runInContext(
  source.slice(start, end),
  context
);

const record =
  context.lspRecordSocketPacketError;

const flush =
  context.lspFlushSocketPacketErrors;

let passed = 0;

function test(name, fn) {

  try {

    fn();

    passed++;

    console.log("[PASS]", name);

  } catch (error) {

    console.error(
      "[FAIL]",
      name,
      error.message
    );

    process.exitCode = 1;

  }

}


test("AUTH_LIMIT_CLASSIFICATION", () => {

  record(new Error("SOCKET_AUTH_LIMIT"));

  assert.equal(
    logs[0][1].code,
    "SOCKET_AUTH_LIMIT"
  );

});


test("DUPLICATE_WARNING_BLOCKED", () => {

  const before = logs.length;

  for (let i = 0; i < 100; i++) {

    record(new Error("SOCKET_AUTH_LIMIT"));

  }

  assert.equal(logs.length, before);

});


test("SESSION_EXPIRED_CLASSIFICATION", () => {

  record(new Error("SESSION_EXPIRED"));

  assert.equal(
    logs.at(-1)[1].code,
    "SESSION_EXPIRED"
  );

});


test("INVALID_PAYLOAD_SUMMARY_ONLY", () => {

  const before = logs.length;

  record(new Error("INVALID_SOCKET_PAYLOAD"));

  assert.equal(logs.length, before);

});


test("UNKNOWN_ERROR_REDACTED", () => {

  record(
    new Error("PRIVATE_TEST_VALUE")
  );

  assert.equal(
    logs.at(-1)[1].code,
    "UNKNOWN_PACKET_ERROR"
  );

  assert(
    !JSON.stringify(logs)
      .includes("PRIVATE_TEST_VALUE")
  );

});


test("SUMMARY_COUNTS_CORRECT", () => {

  flush();

  const summary = logs.at(-1)[1].byCode;

  assert.equal(
    summary.SOCKET_AUTH_LIMIT,
    101
  );

  assert.equal(
    summary.SESSION_EXPIRED,
    1
  );

  assert.equal(
    summary.INVALID_SOCKET_PAYLOAD,
    1
  );

  assert.equal(
    summary.UNKNOWN_PACKET_ERROR,
    1
  );

});


test("EMPTY_WINDOW_NO_LOG", () => {

  const before = logs.length;

  flush();

  assert.equal(logs.length, before);

});


test("NEW_WINDOW_WARNING_ALLOWED", () => {

  const before = logs.length;

  record(new Error("SOCKET_AUTH_LIMIT"));

  assert.equal(logs.length, before + 1);

});


test("PRODUCTION_HANDLER_CONNECTED", () => {

  assert(
    /socket\.on\("error",\s*\(error\)\s*=>\s*\{\s*lspRecordSocketPacketError\(error\);/.test(source)
  );

});


console.log(`TOTAL=${passed}/9`);

if (passed !== 9) {

  process.exitCode = 1;

}