const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  process.argv[2] || "server.js",
  "utf8"
);

const start = source.indexOf(
  "function loadSocial()"
);

const end = source.indexOf(

  "/* ==========================================\n" +
  "   LIVESTREAM PRO - GLOBAL DOMAIN CONFIG",

  start

);

assert.ok(
  start >= 0 && end > start,
  "Storage block missing"
);

const storage = source.slice(start, end);

const dir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-social-")
);

const file = path.join(
  dir,
  "social_posts.json"
);

let failure = "";
let parentFd;
let exitCode = 0;


/* FAULT INJECTION */

const fakeFs = {

  ...fs,

  openSync(p, ...args) {

    if (p === dir) {

      if (failure === "parent") {

        throw Object.assign(
          new Error("test"),
          { code: "EIO" }
        );

      }

      // Simulate directory fsync on Windows.

      parentFd = process.platform === "win32"

        ? -1

        : fs.openSync(p, ...args);

      return parentFd;

    }

    return fs.openSync(p, ...args);

  },


  closeSync(fd) {

    if (fd !== -1) {

      fs.closeSync(fd);

    }

  },


  writeFileSync(...args) {

    if (failure === "write") {

      throw new Error("write failed");

    }

    return fs.writeFileSync(...args);

  },


  fsyncSync(fd) {

    if (
      failure === "fsync" &&
      fd !== parentFd
    ) {

      throw new Error("file sync failed");

    }

    if (fd !== -1) {

      fs.fsyncSync(fd);

    }

  },


  renameSync(...args) {

    if (failure === "rename") {

      throw new Error("rename failed");

    }

    return fs.renameSync(...args);

  }

};


let passed = 0;
let total = 0;


function test(name, run) {

  total++;

  try {

    run();

    passed++;

    console.log("[PASS]", name);

  } catch (err) {

    process.exitCode = 1;

    console.error(
      "[FAIL]",
      name,
      err.message
    );

  }

}


function make(initial) {

  failure = "";
  parentFd = undefined;
  exitCode = 0;

  fs.writeFileSync(
    file,
    JSON.stringify(initial)
  );

  const c = vm.createContext({

    fs: fakeFs,

    path,

    crypto,

    SOCIAL_FILE: file,

    console: { error() {} },

    process: {

      exit(code) {
        exitCode = code;
      }

    }

  });

  vm.runInContext(

    storage +

    "\nconst lpPosts = loadSocial();" +

    "\nlet lspSocialCommittedJson = " +
    "JSON.stringify(lpPosts);",

    c

  );

  return c;

}


const ram = c => vm.runInContext(
  "JSON.stringify(lpPosts)",
  c
);

const disk = () => JSON.stringify(

  JSON.parse(
    fs.readFileSync(file, "utf8")
  )

);


const initial = [

  {

    id: "old",

    comments: [

      {
        text: "original",
        likes: []
      }

    ]

  }

];


function mutation(c, code) {

  vm.runInContext(code, c);

}


try {


  test("ATOMIC_SUCCESS", () => {

    const c = make(initial);

    mutation(
      c,
      'lpPosts.push({id:"new"})'
    );

    assert.equal(c.saveSocial(), true);

    assert.equal(ram(c), disk());

    assert.equal(
      JSON.parse(disk()).length,
      2
    );

  });


  for (const phase of [

    "write",
    "fsync",
    "rename"

  ]) {

    test(
      "ROLLBACK_" + phase.toUpperCase(),

      () => {

        const c = make(initial);

        mutation(

          c,

          'lpPosts[0].comments[0].text = "edited";' +
          'lpPosts.push({id:"new"})'

        );

        failure = phase;

        assert.equal(c.saveSocial(), false);

        assert.equal(
          ram(c),
          JSON.stringify(initial)
        );

        assert.equal(
          disk(),
          JSON.stringify(initial)
        );

        assert.deepEqual(

          fs.readdirSync(dir),

          ["social_posts.json"]

        );

      }
    );

  }


  test("POST_LIMIT_ROLLBACK_200", () => {

    const rows = Array.from(

      { length: 200 },

      (_, i) => ({ id: "old" + i })

    );

    const c = make(rows);

    mutation(

      c,

      'lpPosts.unshift({id:"new"});' +
      'lpPosts.length = 200'

    );

    failure = "rename";

    assert.equal(c.saveSocial(), false);

    assert.equal(
      ram(c),
      JSON.stringify(rows)
    );

  });


  test("NEXT_SAVE_AFTER_FAILURE", () => {

    const c = make(initial);

    mutation(
      c,
      'lpPosts[0].comments[0].text = "failed"'
    );

    failure = "write";

    assert.equal(c.saveSocial(), false);

    failure = "";

    mutation(
      c,
      'lpPosts[0].comments[0].likes.push("user")'
    );

    assert.equal(c.saveSocial(), true);

    assert.equal(

      JSON.parse(disk())[0]
        .comments[0].text,

      "original"

    );

    assert.equal(

      JSON.parse(disk())[0]
        .comments[0].likes.length,

      1

    );

  });


  test("DELETION_CACHE_REBASE", () => {

    const c = make(initial);

    fs.writeFileSync(file, "[]");

    c.lspSocialReplaceCommitted([]);

    mutation(
      c,
      'lpPosts.push({id:"new"})'
    );

    failure = "rename";

    assert.equal(c.saveSocial(), false);

    assert.equal(ram(c), "[]");

    assert.equal(disk(), "[]");

  });


  test("POST_RENAME_UNCERTAINTY", () => {

    const c = make(initial);

    mutation(
      c,
      'lpPosts.push({id:"new"})'
    );

    failure = "parent";

    assert.equal(c.saveSocial(), false);

    assert.equal(exitCode, 1);

    assert.equal(ram(c), disk());

  });


  test("CORRUPT_FILE_FAIL_CLOSED", () => {

    const c = make(initial);

    fs.writeFileSync(file, "{invalid");

    assert.throws(
      () => c.loadSocial()
    );

    assert.equal(
      fs.readFileSync(file, "utf8"),
      "{invalid"
    );

  });


  test("NON_ARRAY_FAIL_CLOSED", () => {

    const c = make(initial);

    fs.writeFileSync(file, "{}");

    assert.throws(
      () => c.loadSocial()
    );

  });


  test(
    "MISSING_FILE_INITIALIZES_EMPTY",

    () => {

      const c = make(initial);

      fs.unlinkSync(file);

      assert.equal(

        JSON.stringify(c.loadSocial()),

        "[]"

      );

    }
  );


  test("NO_UNCHECKED_SAVE_CALLS", () => {

    assert.equal(

      /^\s*saveSocial\(\);\s*$/m.test(source),

      false

    );

    assert.ok(

      source.includes(
        "lspSocialReplaceCommitted(value);"
      )

    );

  });


  test("DELETE_NOTIFY_AFTER_COMMIT", () => {

    const a = source.indexOf(
      'lspSocialOn(socket, "lp-delete",'
    );

    const b = source.indexOf(
      'lspSocialOn(socket, "lp-request-feed",',
      a
    );

    const h = source.slice(a, b);

    assert.ok(a >= 0 && b > a);

    assert.ok(

      h.indexOf("if (!saveSocial())") >= 0 &&

      h.indexOf("emitPrivateSocialEvent(") >= 0 &&

      h.indexOf("if (!saveSocial())") <

      h.indexOf("emitPrivateSocialEvent(")

    );

  });


} finally {

  fs.rmSync(dir, {

    recursive: true,
    force: true

  });

  console.log(
    "TOTAL=" + passed + "/" + total
  );

}