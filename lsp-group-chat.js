"use strict";

/* LIVESTREAMPRO - GROUP CHAT V1.0 (single server writer, text only) */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const LIMIT = Object.freeze({
  members: 20, groups: 200, perAccount: 20,
  messages: 300, text: 2000, name: 60,
  bytes: 16 * 1024 * 1024, inviteMs: 7 * 86400000
});
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const uidOK = x => typeof x === "string" && x.length > 0 && x.length <= 128 &&
  !/[\u0000-\u001f\u007f]/.test(x) && !["__proto__", "constructor", "prototype"].includes(x);
const record = x => !!x && typeof x === "object" && !Array.isArray(x) &&
  Object.getPrototypeOf(x) === Object.prototype;
const exact = (x, keys) => record(x) && Object.keys(x).length === keys.length &&
  keys.every(k => Object.hasOwn(x, k));
const integer = x => Number.isSafeInteger(x) && x >= 0;
const bounded = (x, n) => typeof x === "string" && x.length <= n && !!x.trim();
const validName = x => bounded(x, LIMIT.name) && !/[\u0000-\u001f\u007f]/.test(x);
const validText = x => bounded(x, LIMIT.text) && !/[\u0000]/.test(x);
const validId = x => typeof x === "string" && UUID.test(x);
const unique = a => new Set(a).size === a.length;
class GroupError extends Error {}
function deny(code) { throw new GroupError(code); }
function assert(ok) { if (!ok) throw new Error("GROUP_STORAGE_INVALID"); }

function validate(db) {
  assert(exact(db, ["version", "groups"]) && db.version === 1 && Array.isArray(db.groups) &&
    db.groups.length <= LIMIT.groups && unique(db.groups.map(g => g?.id)));
  const counts = new Map();
  for (const g of db.groups) {
    assert(exact(g, ["id","name","owner","members","invites","messages","nextSeq"]) &&
      validId(g.id) && validName(g.name) && uidOK(g.owner) &&
      integer(g.nextSeq) && g.nextSeq > 0 &&
      Array.isArray(g.members) && g.members.length > 0 &&
      Array.isArray(g.invites) && g.members.length + g.invites.length <= LIMIT.members &&
      Array.isArray(g.messages) && g.messages.length <= LIMIT.messages);
    for (const m of g.members) {
      assert(exact(m, ["uid","since"]) && uidOK(m.uid) && integer(m.since) &&
        m.since > 0 && m.since <= g.nextSeq);
    }
    for (const i of g.invites) {
      assert(exact(i, ["uid","expires"]) && uidOK(i.uid) && integer(i.expires) && i.expires > 0);
    }
    const participants = [...g.members, ...g.invites].map(m => m.uid);
    assert(unique(participants) && g.members.some(m => m.uid === g.owner));
    for (const uid of participants) {
      counts.set(uid, (counts.get(uid) || 0) + 1);
      assert(counts.get(uid) <= LIMIT.perAccount);
    }
    let prev = 0;
    for (const m of g.messages) {
      assert(exact(m, ["seq","from","clientId","text","time"]) &&
        integer(m.seq) && m.seq > prev && m.seq < g.nextSeq &&
        uidOK(m.from) && validId(m.clientId) && validText(m.text) && integer(m.time));
      prev = m.seq;
    }
    assert(unique(g.messages.map(m => JSON.stringify([m.from,m.clientId]))));
  }
}

function createGroupChat({ dataDir, loadUsers, isDeleted, enabled = () => false, publish = () => {} }) {
  const file = path.join(dataDir, "lsp-group-chat-v1.json");
  let cached, faulted = false;
  const buckets = new Map();
  function read() {
    if (faulted) throw new Error("GROUP_STORAGE_FAULTED");
    if (cached) return cached;
    let raw;
    try {
      if (fs.statSync(file).size > LIMIT.bytes) throw new Error("GROUP_STORAGE_LIMIT");
      raw = fs.readFileSync(file, "utf8");
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      return (cached = { version: 1, groups: [] });
    }
    const db = JSON.parse(raw);
    validate(db);
    return (cached = db);
  }
  function commit(db) {
    validate(db);
    const raw = JSON.stringify(db);
    if (Buffer.byteLength(raw) > LIMIT.bytes) deny("GROUP_STORAGE_LIMIT");
    const tmp = file + "." + crypto.randomUUID() + ".tmp";
    let fd, renamed = false, owned = false;
    try {
      fd = fs.openSync(tmp, "wx", 0o600); owned = true;
      fs.writeFileSync(fd, raw, "utf8"); fs.fsyncSync(fd);
      fs.closeSync(fd); fd = undefined;
      fs.renameSync(tmp, file); renamed = true;
      // Windows isolated LAB: directory handles cannot reliably be fsynced.
      // Production Render is Linux and must complete directory fsync.
      if (process.platform !== "win32") {
        const dir = fs.openSync(dataDir, "r");
        try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
      }
      cached = db;
    } catch (e) {
      if (renamed) { faulted = true; cached = undefined; }
      throw e;
    } finally {
      if (fd !== undefined) try { fs.closeSync(fd); } catch {}
      if (owned && !renamed) try { fs.unlinkSync(tmp); } catch {}
    }
  }
  const account = (users, uid) => uidOK(uid) && Object.hasOwn(users, uid) && !isDeleted(uid) ?
    users[uid]?.profile : null;
  const available = (users, uid) => {
    const p = account(users, uid);
    return !!p && !p.accountBlocked;
  };
  const blocked = (users, a, b) => {
    const x = account(users, a), y = account(users, b);
    return !!(x?.blockedUsers?.includes?.(b) || y?.blockedUsers?.includes?.(a));
  };
  const friends = (users, a, b) => {
    const x = account(users, a), y = account(users, b);
    return a !== b && available(users, a) && available(users, b) &&
      Array.isArray(x.friends) && x.friends.includes(b) &&
      Array.isArray(y.friends) && y.friends.includes(a) && !blocked(users, a, b);
  };
  const display = (users, uid) => {
    const p = account(users, uid);
    return typeof p?.name === "string" ? p.name.slice(0, 120) : "Former member";
  };

  /* ===== V1.3 PROFILE AVATAR PROJECTION ===== */

  const profileAvatar = (users, uid) => {
    if (!available(users, uid)) return {};

    const value = account(users, uid)?.avatar;

    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.length > 2048 ||
      /[\u0000-\u0020\u007f\\]/.test(value)
    ) {
      return {};
    }

if (
  value === "/icons/icon-192.png" ||
  value === "/assets/default-cover.png"
) {
  return { avatar: "/icons/icon-192.png" };
}

if (value.startsWith("/avatars/")) {
  try {
    const url = new URL(
      value,
      "https://avatar-validation.invalid"
    );

    if (
      !url.pathname.startsWith("/avatars/") ||
      /%2f|%5c/i.test(url.pathname)
    ) {
      return {};
    }

    return { avatar: url.pathname + url.search };

  } catch {
    return {};
  }
}

    try {
      const url = new URL(value);

      if (
        !["https:", "http:"].includes(url.protocol) ||
        url.username ||
        url.password
      ) {
        return {};
      }

      return { avatar: url.href };

    } catch {
      return {};
    }
  };


  const member = (g, uid) => g.members.find(m => m.uid === uid);
  const involved = (g, uid) => member(g, uid) || g.invites.some(i => i.uid === uid);
  const count = (db, uid) => db.groups.filter(g => involved(g, uid)).length;
  const eligible = (users, g, uid) => friends(users, g.owner, uid) &&
    g.members.every(m => !blocked(users, uid, m.uid));
  const participants = g => [...g.members, ...g.invites].map(m => m.uid);
  function signal(uids) {
    for (const uid of new Set(uids)) {
      try { publish(uid); } catch { /* durable commit is authoritative */ }
    }
  }
  function prune(db, now) {
    for (const g of db.groups) g.invites = g.invites.filter(i => i.expires > now);
  }
  function rate(uid, op, now) {
    const key = uid + (op === "list" || op === "view" || op === "friends" ? ":read" : ":write");
    if (buckets.size >= 4000) {
      for (const [k,v] of buckets) if (now >= v.until) buckets.delete(k);
      if (buckets.size >= 4000 && !buckets.has(key)) deny("RATE_LIMIT");
    }
    let b = buckets.get(key);
    if (!b || now >= b.until) { b = { until: now + 60000, n: 0 }; buckets.set(key,b); }
    if (++b.n > (key.endsWith(":read") ? 90 : 30)) deny("RATE_LIMIT");
  }
  function group(db, id) {
    if (!validId(id)) deny("INVALID_PAYLOAD");
    const g = db.groups.find(g => g.id === id);
    if (!g) deny("GROUP_DENIED");
    return g;
  }
  function requireMember(g, uid) { if (!member(g,uid)) deny("GROUP_DENIED"); }
  function requireOwner(g, uid) { if (g.owner !== uid) deny("GROUP_DENIED"); }
  function invite(db, g, users, ids, now) {
    if (!Array.isArray(ids) || !ids.length || ids.length > LIMIT.members - 1 ||
      !unique(ids) || !ids.every(uidOK)) deny("INVALID_PAYLOAD");
    if (g.members.length + g.invites.length + ids.length > LIMIT.members) deny("GROUP_FULL");
    for (const uid of ids) {
      if (involved(g,uid) || !eligible(users,g,uid)) deny("INVITE_DENIED");
      if (count(db,uid) >= LIMIT.perAccount) deny("GROUP_LIMIT");
    }
    g.invites.push(...ids.map(uid => ({ uid, expires: now + LIMIT.inviteMs })));
  }
  function remove(db, g, uid, erase = false) {
    g.members = g.members.filter(m => m.uid !== uid);
    g.invites = g.invites.filter(i => i.uid !== uid);
    if (erase) g.messages = g.messages.filter(m => m.from !== uid);
    if (!g.members.length) {
      db.groups = db.groups.filter(x => x !== g);
    } else if (g.owner === uid) {
      g.owner = g.members[0].uid;
      g.invites = [];
    }
  }
function list(db, users, uid, now) {
  return {
    accountUid: uid,
    groups: db.groups.filter(g => member(g,uid)).map(g => ({
        id:g.id, name:g.name, owner:g.owner === uid,
        memberCount:g.members.filter(m => available(users,m.uid) && !blocked(users,uid,m.uid)).length
      })),
      invites: db.groups.filter(g => g.invites.some(i => i.uid === uid && i.expires > now) &&
       eligible(users,g,uid)).map(g => {
  const { avatar } = profileAvatar(users, g.owner);

  return {
    id:g.id,
    name:g.name,
    inviter:display(users,g.owner),
    ...(avatar ? { inviterAvatar:avatar } : {})
  };
})
    };
  }
  function execute(uid, payload) {
    if (!enabled()) deny("GROUP_DISABLED");
    if (!record(payload) || typeof payload.op !== "string") deny("INVALID_PAYLOAD");
    const op = payload.op;
    const fields = {
      list:[],view:["id"],friends:["id"],create:["name","uids"],invite:["id","uids"],
accept:["id"],decline:["id"],send:["id","text","clientId","baseSeq"],leave:["id"],remove:["id","uid"]
    };
    if (!Object.hasOwn(fields,op) || !exact(payload,["op",...fields[op]])) deny("INVALID_PAYLOAD");
    const users = loadUsers();
    if (!available(users,uid)) deny("AUTH_REQUIRED");
    const now = Date.now();
    rate(uid,op,now);
    const original = read();
    if (op === "list") return list(original,users,uid,now);
    if (op === "view") {
      const g = group(original,payload.id);
      requireMember(g,uid);
      const since = member(g,uid).since;
      const visible = x => available(users,x) && !blocked(users,uid,x);
      return {
id:g.id,name:g.name,owner:g.owner === uid,
nextSeq:g.nextSeq,
members:g.members.filter(m => visible(m.uid)).map(m => ({
          uid:m.uid,name:display(users,m.uid),
...profileAvatar(users,m.uid),
owner:m.uid===g.owner,me:m.uid===uid
        })),
        pending:g.owner===uid ? g.invites.filter(i => i.expires>now && eligible(users,g,i.uid))
          .map(i=>({
  uid:i.uid,
  name:display(users,i.uid),
  ...profileAvatar(users,i.uid)
})) : [],
        messages:g.messages.filter(m => m.seq>=since && account(users,m.from) &&
          !blocked(users,uid,m.from)).map(m=>({
         seq:m.seq,name:display(users,m.from),
...profileAvatar(users,m.from),
me:m.from===uid,text:m.text,time:m.time
        }))
      };
    }
    if (op === "friends") {
      let g = null;
      if (payload.id !== null) { g = group(original,payload.id); requireOwner(g,uid); }
      const ids = account(users,uid).friends;
      const rows = Array.isArray(ids) ? [...new Set(ids)].filter(x => uidOK(x) &&
        friends(users,uid,x) && (!g || (!member(g,x) &&
          !g.invites.some(i=>i.uid===x && i.expires>now) && eligible(users,g,x)))) : [];
  return {
  friends: rows.slice(0,500).map(x => ({
    uid:x,
    name:display(users,x),
    ...profileAvatar(users,x)
  }))
};
    }

    // Synchronous copy-on-write: no await between checks and fsync/rename.
    const db = structuredClone(original);
    prune(db,now);
    if (op === "create") {
      if (!validName(payload.name)) deny("INVALID_PAYLOAD");
      if (db.groups.length >= LIMIT.groups || count(db,uid) >= LIMIT.perAccount) deny("GROUP_LIMIT");
      const g = {id:crypto.randomUUID(),name:payload.name.trim(),owner:uid,
        members:[{uid,since:1}],invites:[],messages:[],nextSeq:1};
      invite(db,g,users,payload.uids,now);
      db.groups.push(g); commit(db); signal(participants(g)); return {id:g.id};
    }
    const g = group(db,payload.id);
    const changed = participants(g);
    if (op === "accept" || op === "decline") {
      if (!g.invites.some(i=>i.uid===uid)) deny("GROUP_DENIED");
      if (op === "accept") {
        if (!eligible(users,g,uid)) deny("INVITE_DENIED");
        g.members.push({uid,since:g.nextSeq});
      }
      g.invites = g.invites.filter(i=>i.uid!==uid);
    } else {
      requireMember(g,uid);
      if (op === "invite") {
        requireOwner(g,uid); invite(db,g,users,payload.uids,now);
      } else if (op === "remove") {
        requireOwner(g,uid);
        if (!uidOK(payload.uid) || payload.uid===uid || !involved(g,payload.uid)) deny("GROUP_DENIED");
        remove(db,g,payload.uid);
      } else if (op === "leave") {
        remove(db,g,uid);
} else if (op === "send") {

  if (
    !validText(payload.text) ||
    !validId(payload.clientId) ||
    !integer(payload.baseSeq) ||
    payload.baseSeq < 1
  ) {
    deny("INVALID_PAYLOAD");
  }

  const membership = member(g, uid);

  if (
    payload.baseSeq < membership.since ||
    payload.baseSeq > g.nextSeq
  ) {
    deny("MESSAGE_SEQUENCE_INVALID");
  }

  const old = g.messages.find(
    m =>
      m.from === uid &&
      m.clientId === payload.clientId
  );

  if (old) {

    if (old.seq < membership.since) {
      deny("MESSAGE_RETRY_EXPIRED");
    }

    if (old.text !== payload.text) {
      deny("MESSAGE_CONFLICT");
    }

    return { seq: old.seq };

  }

  // Fail closed when the original send outcome
  // cannot be established from retained history.
  if (payload.baseSeq !== g.nextSeq) {
    deny("MESSAGE_RETRY_UNCERTAIN");
  }

  if (g.nextSeq >= Number.MAX_SAFE_INTEGER) {
    deny("GROUP_LIMIT");
  }

  const seq = g.nextSeq++;

  g.messages.push({
    seq,
    from: uid,
    clientId: payload.clientId,
    text: payload.text,
    time: now
  });

  if (g.messages.length > LIMIT.messages) {
    g.messages.shift();
  }

  commit(db);

  signal(
    g.members.map(m => m.uid).filter(
      x =>
        available(users, x) &&
        !blocked(users, uid, x)
    )
  );

  return { seq };

}
    }
    commit(db); signal([...changed,...participants(g)]); return {};
  }

  return Object.freeze({
    execute(uid,payload) {
      try { return {ok:true,...execute(uid,payload)}; }
      catch (e) {
        if (!(e instanceof GroupError)) console.error("[GROUP CHAT] operation failed",e.code || e.name);
        return {ok:false,error:e instanceof GroupError ? e.message : "GROUP_UNAVAILABLE"};
      }
    },


    /* ===== V1.3 PROFILE AVATAR INVALIDATION ===== */

profileAvatarChanged(uid, expectedAvatar) {
  try {
    if (
      !enabled() ||
      !uidOK(uid) ||
      typeof expectedAvatar !== "string"
    ) {
      return;
    }

    const users = loadUsers();

    if (
      !available(users, uid) ||
      account(users, uid)?.avatar !== expectedAvatar
    ) {
      return;
    }

    const db = read();
    const now = Date.now();
    const recipients = new Set();

    for (const g of db.groups) {
      const changedMember = !!member(g, uid);

      const changedPending =
        g.invites.some(i =>
          i.uid === uid &&
          i.expires > now
        ) &&
        eligible(users, g, uid);

      for (const viewer of g.members) {
        if (
          !available(users, viewer.uid) ||
          blocked(users, viewer.uid, uid)
        ) {
          continue;
        }

        const seesHistory = g.messages.some(m =>
          m.from === uid &&
          m.seq >= viewer.since
        );

        if (
          changedMember ||
          seesHistory ||
          (changedPending && viewer.uid === g.owner)
        ) {
          recipients.add(viewer.uid);
        }
      }

      if (g.owner === uid) {
        for (const invite of g.invites) {
          if (
            invite.expires > now &&
            eligible(users, g, invite.uid)
          ) {
            recipients.add(invite.uid);
          }
        }
      }
    }

    signal([...recipients]);

  } catch (e) {
    console.error(
      "[GROUP CHAT] Avatar refresh failed",
      e.code || e.name
    );
  }
},


    // Must run before core account deletion commits, even when feature is disabled.
    purge(uid) {
      if (!uidOK(uid)) throw new Error("GROUP_INVALID_UID");
      const original = read();
      const db = structuredClone(original);
      const changed = [];
      for (const g of [...db.groups]) {
        if (!involved(g,uid) && !g.messages.some(m=>m.from===uid)) continue;
        changed.push(...participants(g));
        remove(db,g,uid,true);
      }
      if (changed.length) { commit(db); signal(changed.filter(x=>x!==uid)); }
    }
  });
}

function attachGroupChatSocket(socket, runtime, getIdentity) {
  socket.on("lsp-group-chat:request", (payload, ack) => {
    if (typeof ack !== "function") return;
    try {
      const identity = getIdentity(socket);
      const uid = identity?.uid;
      if (socket.data.authenticated !== true || !uidOK(uid) || uid !== socket.data.uid) {
        return ack({ok:false,error:"AUTH_REQUIRED"});
      }
      ack(runtime.execute(uid,payload));
    } catch { ack({ok:false,error:"GROUP_UNAVAILABLE"}); }
  });
}
module.exports = {createGroupChat,attachGroupChatSocket,LIMIT};