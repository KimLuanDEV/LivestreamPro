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

// V1.4: store only the opaque object name. No user-provided URL is rendered.
function photoURL(owner, key) {
  if (!key) return "";
  try {
    const origin = new URL(process.env.R2_PUBLIC_URL);
    if (origin.protocol !== "https:" || origin.username || origin.password ||
        origin.pathname !== "/" || origin.search || origin.hash) return "";
    const prefix = crypto.createHash("sha256").update(owner).digest("hex");
    return origin.origin + "/lsp-user-media-v31/" + prefix + "/avatar/" + key;
  } catch { return ""; }
}
const validPhoto = key => typeof key === "string" && key.endsWith(".jpg") && validId(key.slice(0,-4));
function photoView(g) {
  const avatar = photoURL(g.owner,g.photo);
  return avatar ? {groupAvatar:avatar} : {};
}

// V1.5 attachment references use the existing authenticated chat upload routes.
// Store only the object key and kind. Never accept another account's path or an arbitrary host.
const mediaExts=Object.freeze({image:["jpg","png","webp","gif"],video:["mp4","webm","mov"]});
function validMedia(kind,key) {
  if (typeof kind!=="string" || !Object.hasOwn(mediaExts,kind) || typeof key!=="string") return false;
  const dot=key.lastIndexOf(".");
  return dot>0 && validId(key.slice(0,dot)) && mediaExts[kind].includes(key.slice(dot+1));
}
function mediaURL(uid,kind,key) {
  if (!validMedia(kind,key)) return "";
  const avatar=photoURL(uid,"placeholder.jpg");
  return avatar ? avatar.replace(/avatar\/placeholder\.jpg$/, "chat-"+kind+"/"+key) : "";
}
function messageMedia(m) {
  if (!m.media) return {};
  const url=mediaURL(m.from,m.media.kind,m.media.key);
  return url ? {media:{kind:m.media.kind,url}} : {media:{kind:m.media.kind,unavailable:true}};
}
const validCaption=t=>t==="" || validText(t);

function validate(db) {
 assert(exact(db, ["version", "groups"]) && [1,2,3,4,5].includes(db.version) && Array.isArray(db.groups) &&
    db.groups.length <= LIMIT.groups && unique(db.groups.map(g => g?.id)));
  const counts = new Map();
  for (const g of db.groups) {
    const fields = ["id","name","owner","members","invites","messages","nextSeq"];
    if (db.version >= 2) {
      if (Object.hasOwn(g,"photo")) { fields.push("photo"); assert(validPhoto(g.photo)); }
      if (Object.hasOwn(g,"requests")) {
        fields.push("requests");
        assert(Array.isArray(g.requests) && g.requests.length <= 19);
      }
    }
    assert(exact(g, fields) &&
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
      const sponsored = db.version >= 2 && Object.hasOwn(i,"by");
      if (sponsored) assert(i.by !== g.owner && g.members.some(m => m.uid === i.by));
      assert(exact(i, sponsored ? ["uid","expires","by"] : ["uid","expires"]) && uidOK(i.uid) && integer(i.expires) && i.expires > 0);
    }
    const participants = [...g.members, ...g.invites].map(m => m.uid);
    assert(unique(participants) && g.members.some(m => m.uid === g.owner));
    const queue = g.requests || [];
    assert(unique(queue.map(q=>q.id)) && unique(queue.map(q=>q.uid)));
    for (const q of queue) {
      assert(exact(q,["id","uid","by","expires"]) && validId(q.id) && uidOK(q.uid) &&
        integer(q.expires) && q.expires > 0 && !participants.includes(q.uid) &&
        q.by !== g.owner && g.members.some(m=>m.uid===q.by));
    }
    for (const uid of participants) {
      counts.set(uid, (counts.get(uid) || 0) + 1);
      assert(counts.get(uid) <= LIMIT.perAccount);
    }
    let prev = 0;
    for (const m of g.messages) {

const attached=db.version>=3 && Object.hasOwn(m,"media");
const recalled=db.version>=4 && Object.hasOwn(m,"recalled");
const hidden=db.version>=4 && Object.hasOwn(m,"hiddenFor");
const reply=db.version>=5 && Object.hasOwn(m,"replyTo");
const keys=["seq","from","clientId","text","time"];
if(attached)keys.push("media");
if(recalled)keys.push("recalled");
if(hidden)keys.push("hiddenFor");
if(reply)keys.push("replyTo");

      assert(exact(m,keys) &&
        integer(m.seq) && m.seq > prev && m.seq < g.nextSeq &&
        uidOK(m.from) && validId(m.clientId) && integer(m.time));
      if(recalled)assert(m.recalled===true && m.text==="" && !attached);
      else assert(attached ? validCaption(m.text) : validText(m.text));

      if(attached)assert(exact(m.media,["kind","key"]) && validMedia(m.media.kind,m.media.key));

if(reply)assert(
  integer(m.replyTo) &&
  m.replyTo > 0 &&
  m.replyTo < m.seq &&
  !recalled
);


      if(hidden)assert(Array.isArray(m.hiddenFor) && m.hiddenFor.length>0 &&
        m.hiddenFor.length<=LIMIT.members && unique(m.hiddenFor) &&
        m.hiddenFor.every(uid=>uidOK(uid) && g.members.some(x=>x.uid===uid && x.since<=m.seq)));
      prev = m.seq;
    }
    assert(unique(g.messages.map(m => JSON.stringify([m.from,m.clientId]))));
  }
}

function createGroupChat({
  dataDir,
  loadUsers,
  isDeleted,
  enabled = () => false,
  publish = () => {},
  notifyMessage = () => {}
}) {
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
if (db.version<5 && db.groups.some(g=>g.messages.some(m=>Object.hasOwn(m,"replyTo")))) db.version=5;
else if (db.version<4 && db.groups.some(g=>g.messages.some(m=>m.recalled || m.hiddenFor))) db.version=4;

    else if (db.version<3 && db.groups.some(g=>g.messages.some(m=>m.media))) db.version=3;
    else if (db.version<2 && db.groups.some(g=>g.photo || g.requests?.length || g.invites.some(i=>i.by))) db.version=2;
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

const messageVisible = (g, users, uid, m) => {
  const membership = member(g, uid);
  return !!membership &&
    m.seq >= membership.since &&
    !!account(users, m.from) &&
    !blocked(users, uid, m.from) &&
    !m.hiddenFor?.includes(uid);
};

const replyProjection = (g, users, uid, m) => {
  if (!Object.hasOwn(m, "replyTo") || m.recalled) return {};

  const target = g.messages.find(x => x.seq === m.replyTo);

  if (!target || target.recalled ||
      !messageVisible(g, users, uid, target)) {
    return {reply: {unavailable: true}};
  }

  return {
    reply: {
      seq: target.seq,
      name: display(users, target.from),
      text: target.text.slice(0, 200),
      ...(target.media ? {kind: target.media.kind} : {})
    }
  };
};



  const involved = (g, uid) => member(g, uid) || g.invites.some(i => i.uid === uid);
  const count = (db, uid) => db.groups.filter(g => involved(g, uid)).length;
  const eligible = (users, g, uid, by = g.owner) =>
    !!member(g, by) && available(users,g.owner) && !blocked(users,g.owner,by) &&
    friends(users, by, uid) &&
    g.members.every(m => !blocked(users, uid, m.uid));
  const canReceive = (users,g,i) => eligible(users,g,i.uid,i.by || g.owner);
  const queueFor = (users,g,uid,now) => (g.requests || []).filter(q =>
    (uid === g.owner || uid === q.by) && q.expires > now && canReceive(users,g,q));
  const participants = g => [...g.members, ...g.invites].map(m => m.uid);
  function signal(uids) {
    for (const uid of new Set(uids)) {
      try { publish(uid); } catch { /* durable commit is authoritative */ }
    }
  }
  function prune(db, now, users) {
    for (const g of db.groups) {
      g.invites = g.invites.filter(i => i.expires > now && (!i.by || canReceive(users,g,i)));
      if (g.requests) g.requests = g.requests.filter(q => q.expires > now && canReceive(users,g,q));
    }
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
    if (g.requests) g.requests = g.requests.filter(q=>!ids.includes(q.uid));
    g.invites.push(...ids.map(uid => ({ uid, expires: now + LIMIT.inviteMs })));
  }
  function remove(db, g, uid, erase = false) {
    g.members = g.members.filter(m => m.uid !== uid);
    g.invites = g.invites.filter(i => i.uid !== uid && i.by !== uid);
    if (g.requests) g.requests = g.requests.filter(q=>q.uid!==uid && q.by!==uid);
    if (erase) g.messages = g.messages.filter(m => m.from !== uid);
    // A departed membership cannot leave hidden-state references behind.
    for (const m of g.messages) if (m.hiddenFor?.includes(uid)) {
      m.hiddenFor=m.hiddenFor.filter(x=>x!==uid);
      if(!m.hiddenFor.length)delete m.hiddenFor;
    }
    if (!g.members.length) {
      db.groups = db.groups.filter(x => x !== g);
    } else if (g.owner === uid) {
      g.owner = g.members[0].uid;
      delete g.photo;
      delete g.requests;
      g.invites = [];
    }
  }
function list(db, users, uid, now) {
  return {
    accountUid: uid,
    groups: db.groups.filter(g => member(g,uid)).map(g => ({
        id:g.id, name:g.name, owner:g.owner === uid, ...photoView(g),
        ...(g.owner===uid && queueFor(users,g,uid,now).length ?
          {approvalCount:queueFor(users,g,uid,now).length} : {}),
        memberCount:g.members.filter(m => available(users,m.uid) && !blocked(users,uid,m.uid)).length
      })),
      invites: db.groups.filter(g => g.invites.some(i => i.uid === uid && i.expires > now && canReceive(users,g,i))).map(g => {
  const inviter = g.invites.find(i=>i.uid===uid).by || g.owner;
  const { avatar } = profileAvatar(users, inviter);

  return {
    id:g.id,
    name:g.name,
    inviter:display(users,inviter),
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
      propose:["id","uids"], approve:["id","requestId"], reject:["id","requestId"],
      withdraw:["id","requestId"], groupPhoto:["id","url"],
      list:[],view:["id"],friends:["id"],create:["name","uids"],invite:["id","uids"],
accept:["id"],decline:["id"],send:["id","text","clientId","baseSeq"],sendMedia:["id","text","clientId","baseSeq","kind","url"],recallMessage:["id","seq"],deleteMessage:["id","seq"],leave:["id"],remove:["id","uid"]
    };
  const hasReply =
  (op === "send" || op === "sendMedia") &&
  Object.hasOwn(payload, "replyTo");

if (!Object.hasOwn(fields,op) ||
    !exact(payload,["op",...fields[op],...(hasReply ? ["replyTo"] : [])])) {
  deny("INVALID_PAYLOAD");
}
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
nextSeq:g.nextSeq, ...photoView(g),
        canPropose:uid !== g.owner && available(users,g.owner) && !blocked(users,uid,g.owner),
        requests:queueFor(users,g,uid,now).map(q=>({
          id:q.id, name:display(users,q.uid), ...profileAvatar(users,q.uid),
          ...(uid===g.owner ? {byName:display(users,q.by)} : {})
        })),
members:g.members.filter(m => visible(m.uid)).map(m => ({
          uid:m.uid,name:display(users,m.uid),
...profileAvatar(users,m.uid),
owner:m.uid===g.owner,me:m.uid===uid
        })),
        pending:g.owner===uid ? g.invites.filter(i => i.expires>now && canReceive(users,g,i))
          .map(i=>({
  uid:i.uid,
  name:display(users,i.uid),
  ...profileAvatar(users,i.uid)
})) : [],

messages:g.messages.filter(m =>
  messageVisible(g,users,uid,m)
).map(m=>({

         seq:m.seq,name:display(users,m.from),
...profileAvatar(users,m.from),
me:m.from===uid,text:m.text,time:m.time,

...(m.recalled ? {recalled:true} : messageMedia(m)),
...replyProjection(g,users,uid,m)
        }))
      };
    }
    if (op === "friends") {
      let g = null;
      if (payload.id !== null) { g = group(original,payload.id); requireMember(g,uid); }
      const ids = account(users,uid).friends;
      const rows = Array.isArray(ids) ? [...new Set(ids)].filter(x => uidOK(x) &&
        friends(users,uid,x) && (!g || (!member(g,x) &&
          !g.invites.some(i=>i.uid===x && i.expires>now && (!i.by || canReceive(users,g,i))) &&
          !queueFor(users,g,uid,now).some(q=>q.uid===x) && eligible(users,g,x,uid)))) : [];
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
    prune(db,now,users);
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
        if (!canReceive(users,g,g.invites.find(i=>i.uid===uid))) deny("INVITE_DENIED");
        g.members.push({uid,since:g.nextSeq});
      }
      g.invites = g.invites.filter(i=>i.uid!==uid);
    } else {
      requireMember(g,uid);
      if (op === "recallMessage" || op === "deleteMessage") {
        if (!integer(payload.seq) || payload.seq<1) deny("INVALID_PAYLOAD");
        const membership=member(g,uid);
        const m=g.messages.find(x=>x.seq===payload.seq);
        if(!m || m.seq<membership.since || !account(users,m.from) || blocked(users,uid,m.from))deny("GROUP_DENIED");
        if(op==="recallMessage"){
          if(m.from!==uid || m.hiddenFor?.includes(uid))deny("GROUP_DENIED");
          if(m.recalled)return {};
          // No original payload remains in retained history. Keep seq/clientId
          // to prevent retries or late membership from resurrecting content.
 m.recalled=true; m.text=""; delete m.media;
delete m.replyTo;
          commit(db);
          signal(g.members.filter(x=>x.since<=m.seq && available(users,x.uid) &&
            !blocked(users,uid,x.uid) && !m.hiddenFor?.includes(x.uid)).map(x=>x.uid));
        }else{
          if(m.hiddenFor?.includes(uid))return {};
          (m.hiddenFor ||= []).push(uid);
          commit(db);
          signal([uid]); // User's other sessions only, not other members.
        }
        return {};
      }
      if (op === "groupPhoto") {
        requireOwner(g,uid);
        if (payload.url === null) delete g.photo;
        else {
          const key = typeof payload.url === "string" ? payload.url.split("/").pop() : "";
          if (!validPhoto(key) || photoURL(uid,key) !== payload.url) deny("INVALID_PAYLOAD");
          g.photo = key;
        }
        commit(db);
        signal(g.members.map(m=>m.uid));
        return {};
      }
      if (op === "propose") {
        const ids = payload.uids;
        if (uid === g.owner) deny("GROUP_DENIED");
        if (!Array.isArray(ids) || !ids.length || ids.length > 19 ||
            !ids.every(uidOK) || !unique(ids)) deny("INVALID_PAYLOAD");
        const queue = g.requests ||= [];
        if (queue.length + ids.length > 19 || g.members.length + g.invites.length + ids.length > LIMIT.members)
          deny("GROUP_FULL");
        for (const target of ids) {
          if (involved(g,target) || queue.some(q=>q.uid===target) ||
              !eligible(users,g,target,uid)) deny("INVITE_DENIED");
          queue.push({id:crypto.randomUUID(),uid:target,by:uid,expires:now+LIMIT.inviteMs});
        }
        commit(db);
        signal([uid,g.owner]);
        return {};
      }
      if (["approve","reject","withdraw"].includes(op)) {
        if (!validId(payload.requestId)) deny("INVALID_PAYLOAD");
        const q = g.requests?.find(q=>q.id===payload.requestId);
        if (!q || (op==="withdraw" ? uid!==q.by : uid!==g.owner)) deny("GROUP_DENIED");
        g.requests = g.requests.filter(x=>x!==q);
        if (op==="approve") {
          if (!canReceive(users,g,q) || involved(g,q.uid)) deny("INVITE_DENIED");
          if (g.members.length + g.invites.length >= LIMIT.members) deny("GROUP_FULL");
          if (count(db,q.uid)>=LIMIT.perAccount) deny("GROUP_LIMIT");
          g.invites.push({uid:q.uid,by:q.by,expires:now+LIMIT.inviteMs});
        }
        commit(db);
        signal([g.owner,q.by,...(op==="approve"?[q.uid]:[])]);
        return {};
      }
      if (op === "invite") {
        requireOwner(g,uid); invite(db,g,users,payload.uids,now);
      } else if (op === "remove") {
        requireOwner(g,uid);
        if (!uidOK(payload.uid) || payload.uid===uid || !involved(g,payload.uid)) deny("GROUP_DENIED");
        remove(db,g,payload.uid);
      } else if (op === "leave") {
        remove(db,g,uid);
} else if (op === "send" || op === "sendMedia") {

  const replyTo = hasReply ? payload.replyTo : undefined;

  if (hasReply && (!integer(replyTo) || replyTo < 1)) {
    deny("INVALID_PAYLOAD");
  }

  let media;
  if(op==="sendMedia"){
    const key=typeof payload.url==="string" ? payload.url.split("/").pop() : "";
    if(!validMedia(payload.kind,key) || mediaURL(uid,payload.kind,key)!==payload.url) deny("INVALID_PAYLOAD");
    media={kind:payload.kind,key};
  }

  if (
    !(media ? validCaption(payload.text) : validText(payload.text)) ||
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

    if (old.recalled) deny("MESSAGE_RETRY_EXPIRED");
if (old.text !== payload.text ||
    JSON.stringify(old.media)!==JSON.stringify(media) ||
    old.replyTo !== replyTo) {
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


if (hasReply) {
  const target = g.messages.find(m => m.seq === replyTo);

  if (!target || target.recalled ||
      !messageVisible(g, users, uid, target)) {
    deny("GROUP_DENIED");
  }
}


  const seq = g.nextSeq++;

  g.messages.push({
    seq,
    from: uid,
    clientId: payload.clientId,
    text: payload.text,
time: now,
...(media ? {media} : {}),
...(hasReply ? {replyTo} : {})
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

  /* ===== V1.8 GROUP MESSAGE NOTIFICATION ===== */

  const committedMessage =
    g.messages.find(m => m.seq === seq);

  if (committedMessage) {

    const recipients = new Set(
      g.members.map(m => m.uid).filter(
        x =>
          x !== uid &&
          available(users, x) &&
          messageVisible(
            g,
            users,
            x,
            committedMessage
          )
      )
    );

    for (const recipientUid of recipients) {

      try {

        const notification = Object.freeze({
          groupId: g.id,
          seq,
          fromUid: uid
        });

        Promise.resolve(
          notifyMessage(
            recipientUid,
            notification
          )
        ).catch(() => {});

      } catch {
        /* Notification failure must not
           invalidate a committed message. */
      }

    }

  }

  return { seq };

}
    }
    commit(db); signal([...changed,...participants(g)]); return {};
  }

  return Object.freeze({

    /* ===== V1.8 NOTIFICATION DELIVERY AUTHORIZATION ===== */

    canDeliverNotification(uid, event) {

      try {

        if (
          !enabled() ||
          !uidOK(uid) ||
          !event ||
          !uidOK(event.fromUid) ||
          !validId(event.groupId) ||
          !integer(event.seq) ||
          event.seq < 1 ||
          uid === event.fromUid
        ) {
          return false;
        }

        const users = loadUsers();

        if (
          !available(users, uid) ||
          !available(users, event.fromUid)
        ) {
          return false;
        }

        const db = read();

        const g = db.groups.find(
          group => group.id === event.groupId
        );

        if (
          !g ||
          !member(g, uid) ||
          !member(g, event.fromUid)
        ) {
          return false;
        }

        const message = g.messages.find(
          m => m.seq === event.seq
        );

        return (
          !!message &&
          message.from === event.fromUid &&
          !message.recalled &&
          messageVisible(
            g,
            users,
            uid,
            message
          )
        );

      } catch {

        return false;

      }

    },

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
        canReceive(users,g,g.invites.find(i=>i.uid===uid));
      if (g.requests?.some(q=>q.uid===uid && q.expires>now && canReceive(users,g,q))) {
        recipients.add(g.owner);
        for (const q of queueFor(users,g,g.owner,now)) if (q.uid===uid) recipients.add(q.by);
      }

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

      if (member(g,uid)) {
        for (const invite of g.invites) {
          if (
            invite.expires > now &&
            (invite.by || g.owner) === uid && canReceive(users,g,invite)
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
        if (!involved(g,uid) && !g.messages.some(m=>m.from===uid) && !g.requests?.some(q=>q.uid===uid)) continue;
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