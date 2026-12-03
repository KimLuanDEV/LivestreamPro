"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION = "V22.0D.3B.3E";

const ACCOUNT = "lsp-render-account-api-lab.js";
const SOCIAL = "lsp-render-social-lifecycle-lab.js";
const SOCKET = "lsp-render-sql-socket-test.js";

const SELF = "./lsp-render-social-api-lab";

/* ==========================================
   VERIFIED SOURCE FINGERPRINTS
========================================== */

const HASHES = {

  [ACCOUNT]:
    "281efefc4876eec6010d8e402cb90b2dab3e61947722d4cc756756d3d284a33a",

  [SOCIAL]:
    "5c73e0412e4ef1b5854894ce6d33130117b8138888209974e3391ad118b626d2",

  [SOCKET]:
    "e65ba058b31fcff5be78cbd93e31993f58d49d7ada24dfd2b64481550aa9e814",

  "lsp-render-account-read-test.js":
    "d10d5465235de5b6835fad0d7ea511a7d08c072bfa3204e00eff726a35c88d15",

  "lsp-render-sql-auth-lab.js":
    "ac257607542dfbe4681cce8b93476648972887ea2c9fba5b014a935cad19b522"

};

const flags = [

  "LSP_SOCIAL_SQL_ENABLED",

  "LSP_CONTENT_SQL_ENABLED",

  "LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED"

];

const hash = s => crypto
  .createHash("sha256")
  .update(s)
  .digest("hex");

const secret = () =>
  crypto.randomBytes(24).toString("hex");

const norm = s =>
  s.trim().replace(/\s+/g, " ");

const sleep = ms =>
  new Promise(r => setTimeout(r, ms));


function pinned(file) {

  const bytes = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.equal(
    hash(bytes),
    HASHES[file],
    "SOURCE_CHANGED:" + file
  );

  return bytes.toString("utf8");

}


function one(s, a, b) {

  assert.equal(
    s.split(a).length - 1,
    1,
    "PATCH_MISMATCH:" + a.slice(0, 100)
  );

  return s.replace(a, () => b);

}


function part(s, a, b, value) {

  const i = s.indexOf(a);

  const j = s.indexOf(b, i + a.length);

  assert.ok(
    i >= 0 &&
    j > i &&
    s.indexOf(a, i + a.length) < 0,
    "SECTION_MISMATCH:" + a
  );

  return s.slice(0, i) +
    value +
    s.slice(j);

}


function compile(file, s, extra = {}) {

  const filename = path.join(__dirname, file);

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = module.paths.slice();

  Object.assign(m, extra);

  m._compile(s, filename);

  m.loaded = true;

  return m.exports;

}


/* ==========================================
   DETERMINISTIC SYNTHETIC IDENTITIES
========================================== */

function ids(uid) {

  assert.match(
    uid,
    /^runtime-v6-[a-f0-9]{32}$/
  );

  return [

    uid,

    ...["peer", "admin"].map(t =>

      "runtime-v6-" +

      hash(t + ":" + uid).slice(0, 32)

    )

  ];

}

const postId = uid =>
  "lab-post-" + hash("post:" + uid);


/* ==========================================
   REUSE VERIFIED SOCIAL SQL ADAPTER
========================================== */
/* ==========================================
   V22 DURABLE LIFECYCLE AUDIT IPC BROKER

   Node.js Permission Model blocks fsync.
   Parent executes the original audit writer.

   No filesystem permission expansion.
   No mocked fsync.
========================================== */

const AUDIT_FILE =
  "/opt/render/project/data/account-lifecycle-audit.jsonl";

const AUDIT_REQUEST =
  "lsp-lifecycle-audit-v22";

const AUDIT_ACK =
  "lsp-lifecycle-audit-ack-v22";

const AUDIT_START =
  "function appendLifecycleAudit(event) {";

const AUDIT_END =
  "/* ==========================================\n   RESTRICTED LIFECYCLE WRITER";


/* ==========================================
   LOAD ORIGINAL DURABLE AUDIT FUNCTION

   Exact pinned production source.
   Executed only by the Lab parent.
========================================== */

function originalAuditWriter() {

  const bytes = fs.readFileSync(

    path.join(
      __dirname,
      "lsp-account-lifecycle.js"
    )

  );

  assert.equal(

    hash(bytes),

    "a1fd25701249e759a509753ce31cf754b8ce6f850911db42840f3005d33781ff",

    "LIFECYCLE_AUDIT_SOURCE_CHANGED"

  );

  const code = bytes.toString("utf8");

  const a = code.indexOf(AUDIT_START);

  const b = code.indexOf(AUDIT_END, a);

  assert.ok(a >= 0 && b > a);

  assert.equal(

    code.split(AUDIT_START).length - 1,

    1

  );

  return require("node:vm").compileFunction(

    code.slice(a, b) +

    "\nreturn appendLifecycleAudit;",

    [

      "fs",

      "path",

      "ensure",

      "LIFECYCLE_AUDIT_FILE"

    ]

  )(

    fs,

    path,

    (ok, code) => {

      if (!ok) {

        throw Object.assign(

          new Error(code),

          { code }

        );

      }

    },

    AUDIT_FILE

  );

}


/* ==========================================
   IN-MEMORY LIFECYCLE AUDIT TRANSPORT

   Preserve actual writer transaction logic.
   Await durable parent acknowledgment.
========================================== */

function patchLifecycleAudit(code) {

  code = part(

    code,

    AUDIT_START,

    AUDIT_END,

    `async function appendLifecycleAudit(event) {

  return module.labAudit(event);

}

`

  );

  assert.equal(

    (
      code.match(
        /appendLifecycleAudit\(\{/g
      ) || []
    ).length,

    4,

    "LIFECYCLE_AUDIT_CALL_COUNT_CHANGED"

  );

  return code.replace(

    /appendLifecycleAudit\(\{/g,

    "await appendLifecycleAudit({"

  );

}


/* ==========================================
   CHILD AUDIT REQUEST
========================================== */

function requestAudit(event) {

  assert.equal(

    process.env.LSP_FULL_BOOT_CHILD,

    "V22_RENDER_SYNTHETIC_ONLY"

  );

  assert.ok(

    process.connected &&

    typeof process.send === "function",

    "LAB_AUDIT_IPC_UNAVAILABLE"

  );

  const id = crypto.randomUUID();

  return new Promise((resolve, reject) => {

    let timer;

    let finished = false;

    const finish = error => {

      if (finished) return;

      finished = true;

      clearTimeout(timer);

      process.off(
        "message",
        onMessage
      );

      process.off(
        "disconnect",
        onDisconnect
      );

      if (error) {

        reject(error);

      } else {

        resolve();

      }

    };

    const onMessage = message => {

      if (

        message?.kind !== AUDIT_ACK ||

        message.id !== id

      ) return;

      finish(

        message.ok === true

          ? null

          : new Error(
              "LAB_AUDIT_BROKER_REJECTED"
            )

      );

    };

    const onDisconnect = () =>

      finish(

        new Error(
          "LAB_AUDIT_IPC_DISCONNECTED"
        )

      );

    process.on(

      "message",

      onMessage

    );

    process.once(

      "disconnect",

      onDisconnect

    );

    timer = setTimeout(

      () => finish(

        new Error(
          "LAB_AUDIT_ACK_TIMEOUT"
        )

      ),

      5000

    );

    try {

      process.send({

        kind: AUDIT_REQUEST,

        id,

        event

      }, error => {

        if (error) finish(error);

      });

    } catch (error) {

      finish(error);

    }

  });

}


/* ==========================================
   PARENT DURABLE AUDIT BROKER

   Fixed audit destination.
   Synthetic actor and target only.
   Strict operation state machine.

   ACK only after real fsync completes.
========================================== */

function bindAuditBroker(child, ctx) {

  assert.equal(

    process.env.LSP_APPLICATION_LAB,

    "V22_RENDER_ISOLATED"

  );

  assert.equal(

    process.env.RENDER_SERVICE_NAME,

    "lsp-application-lab-v22"

  );

  assert.ok(child.connected);

  assert.equal(

    fs.existsSync(AUDIT_FILE),

    false,

    "LAB_AUDIT_FILE_ALREADY_EXISTS"

  );

  const [, target, admin] = ids(ctx.uid);

  const append = originalAuditWriter();

  const seen = new Set();

  let pending = null;

  let completed = 0;

  let failed = false;


  child.on("message", message => {

    if (

      message?.kind !== AUDIT_REQUEST

    ) return;

    let ok = false;

    try {

      assert.equal(failed, false);

      assert.match(

        message.id,

        /^[a-f0-9-]{36}$/

      );

      assert.ok(

        !seen.has(message.id) &&

        seen.size < 8

      );

      seen.add(message.id);

      const event = message.event;

      assert.ok(

        event &&

        typeof event === "object" &&

        !Array.isArray(event)

      );

      /* Synthetic account isolation */

      assert.equal(event.uid, target);

      assert.equal(event.by, admin);

      assert.equal(

        event.reason,

        "Synthetic lifecycle"

      );

      assert.match(

        event.operationId,

        /^[a-f0-9-]{36}$/

      );

      assert.ok(completed < 2);

      assert.equal(

        event.action,

        completed === 0

          ? "lock"

          : "unlock"

      );


      /* Strict event fields */

      const keys = [

        "operationId",

        "uid",

        "by",

        "action",

        "reason",

        "status"

      ];

      if (event.status === "committed") {

        keys.push(

          "changed",

          "blocked"

        );

      }

      assert.deepEqual(

        Object.keys(event).sort(),

        keys.sort()

      );


      /* Operation state machine */

      if (event.status === "pending") {

        assert.equal(pending, null);

      } else {

        assert.ok([

          "committed",

          "aborted",

          "unknown"

        ].includes(event.status));

        assert.equal(

          event.operationId,

          pending

        );

      }

      if (event.status === "committed") {

        assert.equal(

          event.changed,

          true

        );

        assert.equal(

          event.blocked,

          event.action === "lock"

        );

      }


      /* ==================================
         ORIGINAL DURABLE JOURNAL WRITER

         File fsync and directory fsync.
         Never acknowledge before success.
      ================================== */

      append(event);


      if (event.status === "pending") {

        pending = event.operationId;

      } else {

        pending = null;

        if (event.status === "committed") {

          completed++;

        } else {

          failed = true;

        }

      }

      ok = true;

      console.log(

        "[LAB AUDIT FSYNC]",

        event.action,

        event.status,

        "PASS"

      );

    } catch (error) {

      failed = true;

      console.error(

        "[LAB AUDIT BROKER FAIL]",

        error.code || error.name

      );

    }

    if (child.connected) {

      child.send({

        kind: AUDIT_ACK,

        id: message.id,

        ok

      }, error => {

        if (error) {

          console.error(

            "[LAB AUDIT ACK FAIL]",

            error.code || error.name

          );

        }

      });

    }

  });

}


function helperSource() {

  let s = part(

    pinned(SOCIAL),

    "async function main() {",

    "if (require.main === module) {",

    ""

  );

  s = s.slice(
    0,
    s.indexOf("if (require.main === module) {")
  );

  s = part(

    s,

    "function verifyMode() {",

    "/* ==========================================\n   VERIFIED RECOVERY DATABASE",

    "function verifyMode() { module.labVerify(); }\n\n"

  );

  s = one(

    s,

    "  loaded._compile(code, filename);",

    `  assert.equal(require.cache[filename], undefined);
  require.cache[filename] = loaded;
  try { loaded._compile(code, filename); }
  catch (error) { delete require.cache[filename]; throw error; }`

  );


    /* ======================================
     PATCH LIFECYCLE MODULE IN MEMORY ONLY
  ====================================== */

  s = one(

    s,

    "  loaded.labPool = pool;",

    `  loaded.labPool = pool;

  if (file === "lsp-account-lifecycle.js") {

    code = module.labPatchLifecycle(code);

    loaded.labAudit = module.labAudit;

  }`

  );


  return s +

    "\nmodule.exports = { verifySources, installLabSqlFunctions, verifyOriginalSql, routeLabSql, extractQueries, loadModule };\n";

}


function helpers(guard) {

  return compile(

    SOCIAL,

    helperSource(),

    {

      labVerify: guard,

      labPatchLifecycle:
        patchLifecycleAudit,

      labAudit: async event => {

        guard();

        await requestAudit(event);

        guard();

      }

    }

  );

}

/* ==========================================
   STRICT SOCIAL SQL ROUTING
========================================== */

async function setupSql(writer, guard, uid) {

  const h = helpers(guard);

  h.verifySources();

  const aliases =
    await h.installLabSqlFunctions(writer);

  const write = new Set();

  const read = new Set();

  for (const f of [

    "lsp-social-authority.js",

    "lsp-content-writer.js",

    "lsp-account-lifecycle.js"

  ]) {

    for (const q of h.extractQueries(f, "client")) {

      if (
        /^SELECT (?:lsp_runtime\.(?:mutate_relationship_v1|write_post_v1|write_inbox_item_v1)|lsp_accounts\.set_account_block_v1|pg_advisory_xact_lock)\(/.test(q)
      ) {

        write.add(q);

      }

    }

  }

  for (const f of [

    "lsp-content-reader.js",

    "lsp-content-writer.js",

    "lsp-account-lifecycle.js"

  ]) {

    for (const q of h.extractQueries(f, "db")) {

      if (q.startsWith("SELECT ")) {

        read.add(q);

      }

    }

  }

  const [a, b] = ids(uid);


  function route(text, params) {

    const q = norm(text);

    assert.ok(
      write.has(q),
      "UNAPPROVED_SOCIAL_WRITE"
    );

    let category;


    /* Relationship mutations */

    if (
      q.startsWith(
        "SELECT lsp_runtime.mutate_relationship_v1("
      )
    ) {

      assert.ok(
        [a, b].includes(params[0]) &&
        [a, b].includes(params[1])
      );

      assert.notEqual(params[0], params[1]);

      assert.ok([

        "request", "accept", "reject",

        "cancel", "remove", "block", "unblock"

      ].includes(params[2]));

      category = "social";


    /* Non-financial post mutations */

    } else if (
      q.startsWith(
        "SELECT lsp_runtime.write_post_v1("
      )
    ) {

      assert.ok([a, b].includes(params[0]));

      assert.ok([

        "edit", "interact", "delete"

      ].includes(params[2]));

      assert.equal(params[3], postId(a));

      category = "post";


    /* Inbox mutations */

    } else if (
      q.startsWith(
        "SELECT lsp_runtime.write_inbox_item_v1("
      )
    ) {

      assert.ok(
        [a, b].includes(params[0]) &&
        [a, b].includes(params[2])
      );

      if (!q.includes("'append'::text")) {

        assert.ok([

          "seen_message", "revoke_message"

        ].includes(params[3]));

      }

      category = "inbox";


    /* Message lifecycle locks */

    } else if (
      q.startsWith(
        "SELECT pg_advisory_xact_lock("
      )
    ) {

      assert.equal(params.length, 1);

      assert.ok([a, b].includes(params[0]));

      category = "inbox";


    /* Account lifecycle */

    } else {

      assert.ok(

        q.startsWith(
          "SELECT lsp_accounts.set_account_block_v1("
        )

      );

      assert.equal(params[0], b);

      assert.equal(typeof params[1], "boolean");

      category = "lifecycle";

    }

    return {

      sql: h.routeLabSql(text, aliases),

      category

    };

  }

  return { h, read, write, route };

}


/* ==========================================
   INSTALL ACTUAL WRITER MODULES
========================================== */

function installModules(s, guard, pool, db) {

  const marker = Object.freeze({});

  const reader = {

    query: db.query,

    getPool: () => marker

  };

  const readOnly = async (p, target, fn) => {

    guard();

    assert.equal(p, marker);

    assert.equal(
      target,
      "lsp_integration_v22"
    );

    return fn({

      query: reader.query

    });

  };

  for (const file of [

    "lsp-social-authority.js",

    "lsp-content-reader.js",

    "lsp-content-writer.js",

    "lsp-account-lifecycle.js"

  ]) {

    s.h.loadModule(file, {

      guard,

      pool,

      reader,

      readOnly,

      auditFile:
        "/opt/render/project/data/account-lifecycle-audit.jsonl"

    });

  }

}


/* ==========================================
   SCOPED APPLICATION AUTHORITY
   IN-MEMORY ONLY
========================================== */

function patchApplication(s) {

  const i = s.indexOf(
    "ACCOUNT_AUTHORITY_CUTOVER_NOT_READY"
  );

  assert.ok(i > 0);

  let p = s.slice(0, i);

  for (const f of flags) {

    p = one(

      p,

      '"' + f + '"' +

      (f === "LSP_CONTENT_SQL_ENABLED" ? "" : ","),

      "/* SOCIAL API LAB ONLY */"

    );

  }

  s = p + s.slice(i);


  /* Select SQL admin identity for lifecycle.

     Never enable financial/game authority
     merely to access the admin selector.
  */

  const a = s.indexOf(
    "function getLspAdminActorUid() {"
  );

  const b = s.indexOf(
    "function lspAdminPasswordValid(",
    a
  );

  assert.ok(a >= 0 && b > a);

  return s.slice(0, a) +

    one(

      s.slice(a, b),

      "if (lspGameHistorySqlRequested()) {",

      "if (lspSqlLifecycleReady() || lspGameHistorySqlRequested()) {"

    ) +

    s.slice(b);

}


/* ==========================================
   VERIFY SQL CLEANUP
========================================== */

async function verifyAfterCleanup(db) {

  await helpers(() => {})
    .verifyOriginalSql(db);

  for (let i = 0; i < 20; i++) {

    const r = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_proc p

      JOIN pg_namespace n
        ON n.oid = p.pronamespace

      WHERE left(n.nspname, 8) = 'pg_temp_'

        AND p.proname = ANY($1::text[])

    `, [[

      "lsp_lab_mutate_relationship_v1",

      "lsp_lab_write_post_v1",

      "lsp_lab_write_inbox_item_v1"

    ]]);

    if (r.rows[0].n === 0) {

      console.log(
        "[CHECK] ORIGINAL_SQL_UNCHANGED_AND_TEMP_REMOVED PASS"
      );

      return;

    }

    await sleep(100);

  }

  throw Error("TEMPORARY_SQL_FUNCTIONS_REMAIN");

}


/* ==========================================
   EXTEND VERIFIED ACCOUNT API LAB
========================================== */

function accountSource() {

  let s = pinned(ACCOUNT);

  s = one(

    s,

    "  for (const key of forbiddenWriters) {",

    `  for (const key of forbiddenWriters) {
    if (child && module.social.flags.includes(key)) { assert.equal(process.env[key], "true"); continue; }`

  );

  s = one(

    s,

    "  if (child) {\n\n    assert.equal(",

    `  if (child) {
    assert.equal(process.env.LSP_ADMIN_ACTOR_UID, module.social.ids(process.env.LAB_SQL_UID)[2]);
    assert.equal(`

  );

  s = one(

    s,

    '                const tables = [\n\n                  "lsp_accounts.trusted_devices",',

    `                const all = module.social.ids(uid);
                await db.query("DELETE FROM lsp_runtime.posts WHERE post_id=$1 AND owner_uid=$2", [module.social.postId(uid),uid]);
                const tables = [
                  "lsp_runtime.inbox_items", "lsp_runtime.inbox_owners",
                  "lsp_accounts.trusted_devices",`

  );

  s = one(

    s,

    '" WHERE uid = $1",\n\n                    [uid]',

    '" WHERE uid = ANY($1::text[])",\n\n                    [all]'

  );

  s = one(

    s,

    '              await h.assertEmpty(db);\n\n              console.log(',

    `              await h.assertEmpty(db);
              await module.social.verifyAfterCleanup(db);
              console.log(`

  );

  s = one(

    s,

    '    await verifyParentLock();\n\n    ready = true;',

    `    await reader.query("SET default_transaction_read_only = on");
    await verifyParentLock();
    ready = true;`

  );

  s = one(

    s,

    'assert.equal(process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED, "true");',

    'assert.equal(process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED, "false");'

  );

  s = one(

    s,

    '    const regSql =',

    `    const socialSql = await module.social.setupSql(writer, childGuard, uid);
    const regSql =`

  );

  s = one(

    s,

    '              assert.equal(\n                params[0],\n                uid,\n                "FOREIGN_UID_BLOCKED"\n              );',

    `              assert.equal(q, authSql, "REGISTRATION_NOT_IN_SOCIAL_SCOPE");
              assert.ok(module.social.ids(uid).slice(0,2).includes(params[0]), "FOREIGN_UID_BLOCKED");
              assert.equal(params[1],"issue_device","AUTH_ACTION_OUTSIDE_SOCIAL_SCOPE");`

  );

  s = one(

    s,

    '            if (q === "COMMIT") {',

    `            if (socialSql.write.has(q)) {
              const routed= socialSql.route(text,params);
              assert.ok(action===null || action===routed.category);
              action=routed.category;
              return writer.query(routed.sql,params);
            }
            if (q === "COMMIT") {`

  );

  s = one(

    s,

    '          accountReadLab.approvedReadQuery(text),',

    '          accountReadLab.approvedReadQuery(text) || socialSql.read.has(normalize(text)),'

  );

  s = one(

    s,

    '    accountReadLab.installSocialReader();',

    '    module.social.installModules(socialSql, childGuard, pool, require.cache[dbPath].exports);'

  );

  s = one(

    s,

    '  return code;\n\n}\n\nfunction loadApplication()',

    '  return module.social.patchApplication(code);\n\n}\n\nfunction loadApplication()'

  );

  return s +

    '\nmodule.exports.verifyMode = verifyMode;\n';

}


const social = {

  flags,

  ids,

  postId,

  setupSql,

  installModules,

  patchApplication,

  verifyAfterCleanup

};


for (const file of Object.keys(HASHES)) {

  pinned(file);

}


const base = compile(

  ACCOUNT,

  accountSource(),

  { social }

);


/* ==========================================
   ACTUAL APPLICATION BOOT
========================================== */
function bootSource() {

  let s = base.bootSource();


  /* ======================================
     DEDICATED PARENT-CHILD IPC CHANNEL

     Preserve existing --permission flags.
     No additional outbound network access.
  ====================================== */

  s = one(

    s,

    'stdio: [\n          "ignore",\n          "pipe",\n          "pipe"\n        ]',

    'stdio: ["ignore", "pipe", "pipe", "ipc"]'

  );


  /* Attach the verified audit broker
     to the existing application child. */

  s = one(

    s,

    "    function collect(chunk) {",

    `    accountApi.bindAuditBroker(

      child,

      accountContext

    );

    function collect(chunk) {`

  );

  s = one(

    s,

    'require("./lsp-render-account-api-lab")',

    `require("${SELF}")`

  );

  s = one(

    s,

    'require.resolve("./lsp-render-account-api-lab")',

    `require.resolve("${SELF}")`

  );

  s = one(

    s,

    '      LSP_ACCOUNT_SQL_REGISTRATION_ENABLED: "true"',

    `      LSP_ACCOUNT_SQL_REGISTRATION_ENABLED: "false",
      LSP_SOCIAL_SQL_ENABLED: "true", LSP_CONTENT_SQL_ENABLED: "true", LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED: "true",
      LSP_ADMIN_ACTOR_UID: accountApi.adminUid(fixture.uid)`

  );

  s = one(

    s,

    '  origin: LAB_ORIGIN,\n\n  pass\n\n});',

    '  origin: LAB_ORIGIN,\n  adminPassword: childEnv.LSP_ADMIN_PASSWORD,\n  pass\n});'

  );

  s = one(

    s,

    'pass("EIGHT_REAL_SQL_COMMITS_AND_ROLLBACK_VERIFIED");',

    'pass("APPLICATION_SQL_COMMIT_SEQUENCE_VERIFIED");'

  );

  s = one(

    s,

    'version: "V22.0D.3B.3C.2",',

    `version: "${VERSION}",`

  );

  s = one(

    s,

    'realSqlCommitCount: 8,',

    'realSqlCommitCount: accountApi.commitCount(),\n      permanentClosureVerified: false,\n      rewardedPostVerified: false,'

  );

  s = one(

    s,

    '[ACCOUNT API REPORT]',

    '[SOCIAL API REPORT]'

  );

  s = one(

    s,

    'PASS_ACTUAL_ACCOUNT_API_COMMIT_INTEGRATION',

    'PASS_ACTUAL_SOCIAL_CONTENT_LIFECYCLE_APPLICATION'

  );

  return s;

}


/* ==========================================
   THREE SYNTHETIC SQL ACCOUNTS

   Parent owns exclusive database lock.
   Application cannot create extra accounts.
========================================== */

async function openParent(url, uid) {

  const ctx = await base.openParent(url, uid);

  const db = ctx.db;

  const all = ids(uid);

  const credentials = all.map(uid => ({

    uid,

    password: secret(),

    code: secret(),

    version: hash(secret())

  }));

  try {

    const bcrypt = require("bcrypt");

    await db.query("BEGIN");

    await db.query(
      "SET LOCAL synchronous_commit = on"
    );

    for (const c of credentials) {

      const r = await db.query(`

        SELECT lsp_accounts.register_account_v1(

          $1::text,

          $2::text,

          $3::text,

          $4::text

        ) AS result

      `, [

        c.uid,

        await bcrypt.hash(c.password, 10),

        await bcrypt.hash(c.code, 10),

        c.version

      ]);

      assert.equal(r.rows[0]?.result?.uid, c.uid);

      assert.equal(r.rows[0]?.result?.ok, true);

    }


    /* Synthetic admin fixture only */

    const admin = await db.query(`

      UPDATE lsp_accounts.credentials

      SET authorization_data = jsonb_set(

        jsonb_set(

          authorization_data,

          '{account,role}',

          '"admin"'::jsonb

        ),

        '{profile,role}',

        '"admin"'::jsonb

      )

      WHERE uid = $1

    `, [all[2]]);

    assert.equal(admin.rowCount, 1);


    /* Non-rewarded post fixture */

    const post = {

      id: postId(uid),

      uid,

      name: "Synthetic Lab",

      text: "Social application test",

      time: Date.now(),

      images: [],

      video: "",

      likes: [],

      comments: []

    };

    await db.query(`

      INSERT INTO lsp_runtime.posts(

        post_id,

        owner_uid,

        sort_key,

        payload

      )

      VALUES($1, $2, 1, $3::jsonb)

    `, [

      post.id,

      uid,

      JSON.stringify(post)

    ]);

    assert.equal(
      (await db.query("COMMIT")).command,
      "COMMIT"
    );

    console.log(
      "[CHECK] THREE_SYNTHETIC_ACCOUNTS_AND_POST_FIXTURE PASS"
    );

    return {

      ...ctx,

      credentials,

      post

    };

  } catch (e) {

    await db.query("ROLLBACK").catch(() => {});

    await ctx.cleanup();

    throw e;

  }

}


/* ==========================================
   REUSE REAL ENGINE.IO TRANSPORT

   Preserve unmatched packets for later
   realtime event assertions.
========================================== */

function socketSource() {

  let s = pinned(SOCKET);

  s = part(

    s,

    "  async function readPacket(",

    "  /* ======================================\n     CONNECT REAL APPLICATION SOCKET",

    `  async function readPacket(client,prefix,predicate=()=>true) {
    client.pending ??= [];
    for(let attempt=0;attempt<12;attempt++) {
      const i=client.pending.findIndex(p=>p.startsWith(prefix)&&predicate(p));
      if(i>=0) return client.pending.splice(i,1)[0];
      for(const packet of (await transport(client)).split("\\x1e")) {
        if(packet==="2") {await transport(client,"POST","3"); continue;}
        if(packet.startsWith("44")) throw Error("SOCKET_CONNECT_REJECTED:"+packet.slice(2));
        client.pending.push(packet);
      }
    }
    throw Error("EXPECTED_SOCKET_PACKET_NOT_RECEIVED:"+prefix);
  }

`

  );

  s = one(

    s,

    'if (options.profileMutation === true) {',

    `if (options.socialScenario) {
  try {return await options.socialScenario({connect,disconnect,transport,readPacket});}
  finally {for(const c of clients) await disconnect(c).catch(()=>{});}
}
if (options.profileMutation === true) {`

  );

  return s;

}


/* ==========================================
   ACTUAL APPLICATION TEST SCENARIO
========================================== */

let expected = [];

let observed = 0;


async function runTests(ctx, {

  baseUrl,

  origin,

  adminPassword,

  pass

}) {

  const { db, credentials, post } = ctx;

  const [a, b, admin] =
    credentials.map(c => c.uid);


  /* ========================================
     REAL HTTP REQUEST

     Preserve Host header for admin
     same-origin verification.
  ======================================== */

  async function http(route, body, cookie) {

    const url = new URL(route, baseUrl);

    assert.equal(url.hostname, "127.0.0.1");

    const payload = JSON.stringify(body);

    return new Promise((resolve, reject) => {

      const req = require("node:http").request(

        url,

        {

          method: "POST",

          timeout: 10000,

          headers: {

            Origin: origin,

            Host: new URL(origin).host,

            "Content-Type": "application/json",

            "Content-Length":
              Buffer.byteLength(payload),

            ...(cookie ? { Cookie: cookie } : {})

          }

        },

        res => {

          let text = "";

          res.setEncoding("utf8");

          res.on("data", chunk => {

            text += chunk;

          });

          res.on("error", reject);

          res.on("end", () => {

            try {

              resolve({

                status: res.statusCode,

                data: JSON.parse(text),

                cookies: res.headers["set-cookie"] || []

              });

            } catch (e) {

              reject(e);

            }

          });

        }

      );

      req.on("error", reject);

      req.on("timeout", () =>

        req.destroy(Error("HTTP_TIMEOUT"))

      );

      req.end(payload);

    });

  }


  function ok(r) {

    assert.equal(
      r.status,
      200,
      JSON.stringify(r.data)
    );

    assert.equal(r.data.ok, true);

  }


  function cookie(r, name) {

    const v = r.cookies.find(
      x => x.startsWith(name + "=")
    );

    assert.ok(v);

    return v.split(";")[0];

  }


  async function login(c) {

    const r = await http("/api/login", {

      username: c.uid,

      password: c.password,

      securityCode: c.code

    });

    ok(r);

    assert.equal(r.data.profile.uid, c.uid);

    expected.push("issue_device");

    return cookie(r, "lsp_spirit_sid");

  }


  /* ========================================
     INDEPENDENT SQL READBACK
  ======================================== */

  async function relations(uid) {

    const r = await db.query(

      "SELECT friends,incoming_requests,blocked_users FROM lsp_runtime.relationships WHERE uid=$1",

      [uid]

    );

    assert.equal(r.rowCount, 1);

    return r.rows[0];

  }


  async function readPost() {

    const r = await db.query(

      "SELECT payload,revision::text,deleted_at FROM lsp_runtime.posts WHERE post_id=$1",

      [post.id]

    );

    assert.equal(r.rowCount, 1);

    return r.rows[0];

  }


  async function account(uid) {

    const r = await db.query(`

      SELECT

        credential_data->>'authVersion'
          AS version,

        authorization_data->'profile'->'accountBlocked'
          AS blocked

      FROM lsp_accounts.credentials

      WHERE uid = $1

    `, [uid]);

    assert.equal(r.rowCount, 1);

    return r.rows[0];

  }


  async function protectedData() {

    return (await db.query(`

      SELECT

        p.uid,

        to_jsonb(p) AS profile,

        to_jsonb(w) AS wallet

      FROM lsp_accounts.profiles p

      JOIN lsp_runtime.wallets w
        ON w.uid = p.uid

      ORDER BY p.uid

    `)).rows;

  }


  const usersFile =
    "/opt/render/project/data/users.json";

  const jsonBefore = fs.readFileSync(usersFile);

  const statBefore = fs.statSync(

    usersFile,

    { bigint: true }

  );

  const before = await protectedData();

  assert.equal(before.length, 3);


  const ca = await login(credentials[0]);

  const cb = await login(credentials[1]);

  pass("TWO_REAL_SQL_LOGIN_COOKIES");


  const tester = compile(

    SOCKET,

    socketSource()

  );


  await tester.runSqlSocketTests({

    baseUrl,

    origin,

    uid: a,

    validCookie: ca,

    pass,

    socialScenario: async ({

      connect,

      disconnect,

      transport,

      readPacket

    }) => {


      const A = await connect(ca);

      const A2 = await connect(ca);

      const B = await connect(cb);

      const G = await connect(null);


      /* Real Socket.IO acknowledgment */

      async function emit(

        c,

        event,

        data,

        category = null,

        success = true

      ) {

        const id = String(++c.ackId);

        await transport(

          c,

          "POST",

          "42" + id + JSON.stringify([event, data])

        );

        const p = await readPacket(

          c,

          "43" + id + "["

        );

        const r = JSON.parse(

          p.slice(2 + id.length)

        )[0];

        assert.equal(
          r.ok,
          success,
          JSON.stringify(r)
        );

        if (success && category) {

          expected.push(category);

        }

        if (success && category === "post") {

          assert.equal(
            r.synchronizationPending,
            false
          );

        }

        return r;

      }


      async function event(c, name, predicate = () => true) {

        const p = await readPacket(

          c,

          '42["' + name + '",',

          p => predicate(JSON.parse(p.slice(2)))

        );

        return JSON.parse(p.slice(2));

      }


      /* Fresh subscription prevents stale
         feed packets from passing the test.
      */

      async function feed(visible) {

        const c = await connect(cb);

        try {

          await transport(

            c,

            "POST",

            '42["lp-request-feed"]'

          );

          const e = await event(

            c,

            "lp-init",

            e => e[2]?.authority === "POSTGRESQL"

          );

          assert.equal(

            e[1].some(x => x.id === post.id),

            visible

          );

        } finally {

          await disconnect(c);

        }

      }


      /* ==========================================
   VERIFY ACTUAL ENGINE.IO DISCONNECTION

   Drain pending server packets.
   Require the old SID to become invalid.

   Never disconnect the client manually
   to manufacture a successful test.
========================================== */

async function verifyServerDisconnect(client) {

  assert.ok(
    client.sid,
    "ENGINE_IO_SID_REQUIRED"
  );

  const oldSid = client.sid;

  let socketDisconnectReceived = false;

  let engineCloseReceived = false;

  let authErrorReceived = false;

  function inspectPackets(packets) {

    for (const packet of packets) {

      if (packet === "41") {

        socketDisconnectReceived = true;

      }

      if (packet === "1") {

        engineCloseReceived = true;

      }

      if (
        packet.startsWith('42["auth-error",')
      ) {

        authErrorReceived = true;

      }

    }

  }

  /* Inspect packets buffered by
     the existing polling test client. */

  inspectPackets(client.pending || []);

  client.pending = [];


  /* ======================================
     DRAIN SERVER CLOSE PACKETS
  ====================================== */

  for (let attempt = 0; attempt < 10; attempt++) {

    const url = new URL(
      "/socket.io/",
      baseUrl
    );

    assert.equal(
      url.hostname,
      "127.0.0.1"
    );

    url.searchParams.set("EIO", "4");

    url.searchParams.set(
      "transport",
      "polling"
    );

    url.searchParams.set(
      "sid",
      oldSid
    );

    url.searchParams.set(
      "t",
      crypto.randomBytes(8)
        .toString("hex")
    );

    const response = await fetch(

      url,

      {

        method: "GET",

        headers: {

          Origin: origin,

          ...(client.cookie

            ? { Cookie: client.cookie }

            : {})

        },

        redirect: "error",

        signal: AbortSignal.timeout(5000)

      }

    );

    const body = await response.text();


    /* ====================================
       OLD ENGINE.IO SESSION INVALIDATED
    ==================================== */

    if (response.status === 400) {

      const failure = JSON.parse(body);

      assert.equal(

        failure.code,

        1,

        "UNEXPECTED_ENGINE_IO_ERROR"

      );

      console.log(

        "[SOCKET DISCONNECT VERIFIED]",

        JSON.stringify({

          socketDisconnectReceived,

          engineCloseReceived,

          authErrorReceived,

          oldSidRejected: true,

          engineErrorCode: failure.code

        })

      );

      /* Mark the local test handle closed.
         Server already invalidated the SID. */

      client.sid = null;

      return;

    }


    /* A successful polling response may
       contain buffered disconnect packets. */

    assert.equal(

      response.status,

      200,

      "UNEXPECTED_POLLING_RESPONSE"

    );

    const packets = body.split("\x1e");

    inspectPackets(packets);

    console.log(

      "[SOCKET DISCONNECT DRAIN]",

      JSON.stringify({

        attempt: attempt + 1,

        socketDisconnectReceived,

        engineCloseReceived,

        authErrorReceived

      })

    );


    /* Respond to a ping only if the
       server has not sent a close packet. */

    if (

      packets.includes("2") &&

      !socketDisconnectReceived &&

      !engineCloseReceived

    ) {

      await transport(

        client,

        "POST",

        "3"

      );

    }

    await sleep(100);

  }

  throw new Error(

    "OLD_ENGINE_IO_SESSION_STILL_ACTIVE"

  );

}



      async function rel(c, event, data) {

        const r = await emit(

          c,

          event,

          data,

          "social"

        );

        assert.equal(
          r.synchronizationPending,
          false
        );

        return r;

      }


      /* ====================================
         FEED VISIBILITY + GUEST PROTECTION
      ==================================== */

      await feed(false);

      pass("NON_FOLLOWER_FEED_HIDDEN");

      await emit(

        G,

        "friend-request",

        { to: a },

        null,

        false

      );

      assert.deepEqual(

        (await relations(a)).incoming_requests,

        []

      );

      pass("GUEST_RELATIONSHIP_REJECTED");


      /* ====================================
         FOLLOW + VERIFIED UID
         MULTIPLE DEVICES
      ==================================== */

      await rel(B, "friend-request", {

        to: a,

        uid: a,

        from: a

      });

      assert.deepEqual(

        (await relations(a)).incoming_requests,

        [b]

      );

      for (const c of [A, A2]) {

        await event(

          c,

          "friend-request",

          e => e[1].from === b

        );

      }

      await feed(true);

      pass("FOLLOW_UID_AND_TWO_DEVICE_SYNC_AND_FEED");


      /* ====================================
         CANCEL / REJECT / ACCEPT
      ==================================== */

      await rel(B, "friend-cancel", {

        uid: a

      });

      assert.deepEqual(
        (await relations(a)).incoming_requests,
        []
      );

      await rel(A, "friend-request", {

        to: b

      });

      await rel(B, "friend-respond", {

        from: a,

        accept: false

      });

      assert.deepEqual(

        (await relations(b)).incoming_requests,

        []

      );

      pass("CANCEL_AND_REJECT_SQL_READBACK");


      await rel(B, "friend-request", { to: a });

      await rel(A, "friend-respond", {

        from: b,

        accept: true

      });

      assert.deepEqual(
        (await relations(a)).friends,
        [b]
      );

      assert.deepEqual(
        (await relations(b)).friends,
        [a]
      );

      pass("ACCEPT_FRIEND_SQL_READBACK");


      /* ====================================
         POST LIKE / COMMENT / REPLY
      ==================================== */

      await emit(B, "lp-like", {

        postId: post.id,

        liked: true,

        uid: a

      }, "post");

      assert.deepEqual(

        (await readPost()).payload.likes,

        [b]

      );

      pass("LIKE_USES_VERIFIED_UID");


      await emit(B, "lp-comment", {

        postId: post.id,

        requestId: secret(),

        text: "Synthetic comment",

        uid: a

      }, "post");

      let p = await readPost();

      assert.equal(p.payload.comments.length, 1);

      assert.equal(p.payload.comments[0].uid, b);


      await emit(A, "lp-reply", {

        postId: post.id,

        commentId: p.payload.comments[0].id,

        requestId: secret(),

        text: "Synthetic reply"

      }, "post");

      p = await readPost();

      assert.equal(

        p.payload.comments[0].replies[0].uid,

        a

      );

      pass("COMMENT_AND_REPLY_SQL_READBACK");


      /* ====================================
         POST EDIT AUTHORIZATION
      ==================================== */

      await emit(B, "lp-edit-post", {

        postId: post.id,

        expectedRevision: Number(p.revision),

        text: "Forbidden"

      }, null, false);

      assert.deepEqual(
        await readPost(),
        p
      );


      await emit(A, "lp-edit-post", {

        postId: post.id,

        expectedRevision: Number(p.revision),

        text: "Edited Lab"

      }, "post");

      assert.equal(

        (await readPost()).payload.text,

        "Edited Lab"

      );

      pass("OWNER_EDIT_AND_FOREIGN_DENIAL");


      /* ====================================
         ACTUAL PRIVATE MESSAGE
      ==================================== */

      const msg = {

        to: b,

        text: "Synthetic private message",

        msgId: secret()

      };

      const sent = await emit(

        A,

        "private-message",

        msg,

        "inbox"

      );

      assert.equal(sent.replayed, false);

      const id = sent.message.id;


      async function copies() {

        return (await db.query(

          "SELECT uid,payload FROM lsp_runtime.inbox_items WHERE uid=ANY($1::text[]) AND payload->>'id'=$2 ORDER BY uid",

          [[a, b], id]

        )).rows;

      }


      const original = await copies();

      assert.equal(original.length, 2);

      assert.ok(

        original.every(x =>

          x.payload.from === a &&

          x.payload.to === b &&

          x.payload.text === msg.text

        )

      );


      /* Actual Inbox HTTP API */

      const inbox = await fetch(

        baseUrl + "/api/inbox",

        {

          headers: {

            Origin: origin,

            Cookie: cb

          },

          redirect: "error",

          signal: AbortSignal.timeout(5000)

        }

      );

      assert.equal(inbox.status, 200);

      const ib = await inbox.json();

      assert.equal(ib.authority, "POSTGRESQL");

      assert.ok(ib.list.some(x => x.id === id));


      await emit(

        B,

        "clear-my-messages",

        {},

        null,

        false

      );

      assert.deepEqual(await copies(), original);

      pass("REAL_INBOX_API_AND_LOCAL_CLEAR_POLICY");


      /* Message replay */

      const replay = await emit(

        A,

        "private-message",

        msg,

        "inbox"

      );

      assert.equal(replay.replayed, true);

      assert.deepEqual(await copies(), original);

      pass("MESSAGE_COMMIT_AND_REPLAY");


      /* Seen + revoke */

      await emit(B, "msg-seen", {

        to: a,

        msgId: id

      }, "inbox");

      assert.equal(

        (await copies()).find(
          x => x.uid === b
        ).payload.seen,

        true

      );


      await emit(A, "revoke-message", {

        peer: b,

        msgId: id

      }, "inbox");

      assert.ok(

        (await copies()).every(x =>

          x.payload.revoked === true &&

          x.payload.text === "__REVOKED__"

        )

      );

      pass("MESSAGE_SEEN_AND_REVOKE");


      /* ====================================
         BLOCK VISIBILITY + CHAT PERMISSION
      ==================================== */

      await rel(A, "user-block", {

        uid: b

      });

      assert.deepEqual(

        (await relations(a)).blocked_users,

        [b]

      );

      assert.deepEqual(

        (await relations(b)).friends,

        []

      );

      await feed(false);


      await emit(A, "private-message", {

        ...msg,

        msgId: secret()

      }, null, false);

      pass("BLOCK_FEED_AND_CHAT_DENIED");


      /* ====================================
         UNBLOCK / REMOVE
      ==================================== */

      await rel(A, "user-unblock", {

        uid: b

      });

      assert.deepEqual(

        (await relations(a)).blocked_users,

        []

      );

      await rel(B, "friend-request", { to: a });

      await rel(A, "friend-respond", {

        from: b,

        accept: true

      });

      await rel(A, "friend-remove", {

        uid: b

      });

      assert.deepEqual(
        (await relations(a)).friends,
        []
      );

      assert.deepEqual(
        (await relations(b)).friends,
        []
      );

      pass("UNBLOCK_AND_REMOVE_FRIENDSHIP");


      /* ====================================
         POST DELETE
      ==================================== */

      p = await readPost();

      await emit(A, "lp-delete", {

        postId: post.id,

        expectedRevision: Number(p.revision)

      }, "post");

      assert.ok((await readPost()).deleted_at);

      pass("POST_DELETE_SQL_READBACK");


      /* ====================================
         ADMIN PRIVILEGE SPOOFING
      ==================================== */

      await transport(

        B,

        "POST",

        "42" + JSON.stringify([

          "register-admin",

          admin

        ])

      );

      const lockBody = {

        targetUid: b,

        lock: true,

        reason: "Synthetic lifecycle",

        adminUid: admin

      };

      const denied = await http(

        "/api/admin/lock-user",

        lockBody,

        cb

      );

      assert.equal(denied.status, 401);

      assert.equal(
        (await account(b)).blocked,
        false
      );

      pass("USER_ADMIN_SPOOF_REJECTED");


      /* ====================================
         ACTUAL ADMIN LOGIN
      ==================================== */

      const adminLogin = await http(

        "/api/admin/auth/login",

        { password: adminPassword }

      );

      ok(adminLogin);

      assert.equal(
        adminLogin.data.actorUid,
        admin
      );

      const ac = cookie(

        adminLogin,

        "lsp_admin_sid"

      );


      /* ====================================
         ACTUAL ADMIN ACCOUNT LOCK
      ==================================== */

      const prior = await account(b);

      const locked = await http(

        "/api/admin/lock-user",

        lockBody,

        ac

      );

      ok(locked);

      expected.push("lifecycle");

      assert.equal(locked.data.blocked, true);

      const after = await account(b);

      assert.equal(after.blocked, true);

      assert.notEqual(
        after.version,
        prior.version
      );


      await sleep(1800);


       /* ====================================
         VERIFY SERVER-INITIATED DISCONNECT
      ==================================== */

      await verifyServerDisconnect(B);

      pass("LOCKED_ACCOUNT_OLD_SOCKET_SID_REJECTED");


      /* ====================================
         VERIFY OLD HTTP SESSION REVOKED
      ==================================== */

      const oldSession = await http(

        "/api/auth/logout-all",

        {},

        cb

      );

      assert.equal(

        oldSession.status,

        401,

        "LOCKED_ACCOUNT_HTTP_SESSION_STILL_VALID"

      );

      pass("LOCKED_ACCOUNT_HTTP_SESSION_REJECTED");


      /* ====================================
         VERIFY STALE COOKIE CANNOT RESTORE
         AUTHENTICATED SOCKET PRIVILEGES
      ==================================== */

      const relationshipBefore =
        await relations(a);

      const lockedAccountBefore =
        await account(b);

      const staleSocket = await connect(cb);

      try {

        await emit(

          staleSocket,

          "friend-request",

          {

            to: a,

            uid: b,

            from: b

          },

          null,

          false

        );

        assert.deepEqual(

          await relations(a),

          relationshipBefore,

          "LOCKED_SOCKET_CHANGED_RELATIONSHIP"

        );

        assert.deepEqual(

          await account(b),

          lockedAccountBefore,

          "LOCKED_SOCKET_CHANGED_ACCOUNT_STATE"

        );

      } finally {

        await disconnect(staleSocket)
          .catch(() => {});

      }

      pass("LOCKED_ACCOUNT_STALE_SOCKET_WRITE_REJECTED");


      pass(
        "ADMIN_LOCK_ROTATES_VERSION_DISCONNECTS_SOCKET"
      );


      /* ====================================
         ACTUAL ADMIN ACCOUNT UNLOCK
      ==================================== */

      const unlocked = await http(

        "/api/admin/lock-user",

        {

          ...lockBody,

          lock: false

        },

        ac

      );

      ok(unlocked);

      expected.push("lifecycle");

      const end = await account(b);

      assert.equal(end.blocked, false);

      assert.notEqual(
        end.version,
        after.version
      );

      await sleep(1800);

      assert.equal(

        (await http(

          "/api/auth/logout-all",

          {},

          cb

        )).status,

        401

      );

      pass("ADMIN_UNLOCK_OLD_SESSION_REMAINS_REVOKED");

    }

  });


  /* ========================================
     VERIFY PROTECTED DATA
  ======================================== */

  assert.deepEqual(

    await protectedData(),

    before

  );


  /* Verify users.json was not rewritten
     during the application test scenario.
  */

  assert.deepEqual(

    fs.readFileSync(usersFile),

    jsonBefore

  );

  const afterStat = fs.statSync(

    usersFile,

    { bigint: true }

  );

  assert.equal(
    afterStat.mtimeNs,
    statBefore.mtimeNs
  );

  assert.equal(
    afterStat.ctimeNs,
    statBefore.ctimeNs
  );

  pass("USERS_JSON_NOT_WRITTEN_DURING_APPLICATION_TESTS");


  /* Financial tables must remain empty */

  for (const t of [

    "ledger",

    "operations",

    "holds"

  ]) {

    assert.equal(

      (await db.query(

        "SELECT count(*)::int AS n FROM lsp_runtime." + t

      )).rows[0].n,

      0

    );

  }


  /* ========================================
     DURABLE ADMIN AUDIT JOURNAL
  ======================================== */

  const journal = fs.readFileSync(

    "/opt/render/project/data/account-lifecycle-audit.jsonl",

    "utf8"

  ).trim().split("\n").map(JSON.parse);

  assert.equal(journal.length, 4);

  for (let i = 0; i < 4; i += 2) {

    assert.equal(journal[i].uid, b);

    assert.equal(journal[i].by, admin);

    assert.equal(journal[i].status, "pending");

    assert.equal(journal[i + 1].status, "committed");

    assert.equal(

      journal[i].operationId,

      journal[i + 1].operationId

    );

  }

  pass("LIFECYCLE_AUDIT_AND_FINANCIAL_DATA_INTEGRITY");

}


/* ==========================================
   EXACT BUSINESS COMMIT SEQUENCE
========================================== */

function verifyCommits(logTail) {

  const actual = [

    ...logTail.matchAll(

      /\[ACCOUNT API SQL\] COMMIT ([a-z_]+)/g

    )

  ].map(m => m[1]);

  assert.equal(expected.length, 24);

  assert.deepEqual(actual, expected);

  assert.ok(

    actual.includes("lifecycle") &&

    actual.includes("post") &&

    actual.includes("inbox") &&

    actual.includes("social")

  );

  assert.ok(

    logTail.includes("[ACCOUNT API SQL] ROLLBACK")

  );

  observed = actual.length;

}


/* ==========================================
   MODULE EXPORTS
========================================== */

module.exports = {

  bindAuditBroker,

  openParent,

  prepareChild: base.prepareChild,

  loadApplication: base.loadApplication,

  runTests,

  verifyCommits,

  commitCount: () => observed,

  adminUid: uid => ids(uid)[2],

  bootSource,

  applicationSource: base.applicationSource

};


/* ==========================================
   ENTRYPOINT
========================================== */

if (require.main === module) {

  if (process.argv[2] === "--check") {

    const vm = require("node:vm");

    for (const [name, code] of Object.entries({

      account: accountSource(),

      social: helperSource(),

      socket: socketSource(),

      boot: bootSource(),

         application: base.applicationSource(),

      lifecycleAudit: patchLifecycleAudit(

        fs.readFileSync(

          path.join(
            __dirname,
            "lsp-account-lifecycle.js"
          ),

          "utf8"

        )

      )

    })) {

      vm.compileFunction(code, [

        "require",

        "module",

        "__filename",

        "__dirname"

      ]);

      console.log(

        "[CHECK]",

        name,

        "PASS"

      );

    }

  } else {

    assert.ok(

      ["--account-api", "--child"]

        .includes(process.argv[2])

    );

    base.verifyMode(

      process.argv[2] === "--child"

    );

    if (process.argv[2] !== "--child") {

      assert.equal(process.env.RENDER, "true");

      assert.ok(process.env.RENDER_SERVICE_ID);

      assert.equal(
        process.env.RENDER_EXTERNAL_URL || "",
        ""
      );

      helpers(() => {}).verifySources();

    }

    compile(

      "lsp-render-full-boot.js",

      bootSource()

    );

  }

}


