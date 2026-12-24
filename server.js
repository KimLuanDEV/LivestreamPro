/* ==========================================
   ACCOUNT DELETION ENGINE V3.0 - ONLINE
   Single Node.js writer only.
========================================== */
const lspDeletionEngine = require("./account-deletion-engine");
const lspDeletionDataDir = "/opt/render/project/data";
const lspDeletionTombstones = lspDeletionEngine.loadTombstones(lspDeletionDataDir);
const lspDeletionQueue = new Set();
let lspDeletionAsyncInFlight = 0;
let lspDeletionRunning = false;

function lspDeletionGuardUserSave(db) {
  for (const uid of lspDeletionTombstones) {
    if (Object.hasOwn(db, uid)) throw new Error("DELETED_UID_WRITE_REJECTED");
  }
}

const MAX_VIEWERS = 20;
const SOFT_CAP = 15;

const bcrypt = require("bcrypt");
const crypto = require("crypto");

/* ==========================================
   LIVESTREAM PRO - TRANSACTION SECURITY
========================================== */

const securityTransaction =
  require("./security-transaction");

console.log(
  "[TRANSACTION SECURITY] V1.0 enabled"
);

/* ==========================================
   LIVESTREAM PRO
   DATABASE SECURITY & BACKUP V1.0
========================================== */

const securityDatabase =
  require("./security-database");


  /* ==========================================
   LIVESTREAM PRO
   INTRUSION DETECTION SYSTEM V1.0
========================================== */

const securityIDS =
  require("./security-ids");

  /* ==========================================
   SECURITY MONITORING CENTER V2.0
========================================== */

const securityMonitor =
  require("./security-monitor");



const ROOM_RELEASE_DELAY = 180000; // 3 minutes

const multer = require("multer");
const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const {
  AccessToken,
  RoomServiceClient,
  TrackSource
} = require("livekit-server-sdk");




const fs = require("fs");

/* ==========================================
   LIVESTREAM PRO STORAGE AUDIT V1.0A
========================================== */

const lspStorageAudit =
  require("./lsp-storage-audit");

/* ==========================================
   LSP STORAGE ENGINE V1.2A
   READ-ONLY RAM CACHE
========================================== */

const lspUsersCache =
  require("./lsp-users-cache");

/* ==========================================
   STORAGE ENGINE V1.3A.1
   WRITE VERSION MONITOR
========================================== */

const lspWriteVersion =
  require("./lsp-write-version");







// ================================
// 📜 WHEEL8 USER BET HISTORY
// ================================
const WHEEL8_USER_HISTORY_FILE =
"/opt/render/project/data/wheel8_user_history.json"

/* ==========================================
   WHEEL8 TRANSACTION SAFETY V1.5D.2
   STRICT JSON READER
========================================== */

function wheel8ReadJson(file, fallback, validate) {

  if (!fs.existsSync(file)) {

    return fallback;

  }

  const data = JSON.parse(
    fs.readFileSync(file, "utf8")
  );

  if (!validate(data)) {

    throw new Error(
      "WHEEL8_INVALID_JSON: " +
      path.basename(file)
    );

  }

  return data;

}


/* LOAD USER HISTORY */

function loadWheel8UserHistory(){

  return wheel8ReadJson(

    WHEEL8_USER_HISTORY_FILE,

    {},

    data =>
      data &&
      typeof data === "object" &&
      !Array.isArray(data) &&
      Object.values(data).every(Array.isArray)

  );

}


/* ATOMIC USER HISTORY SAVE */

function saveWheel8UserHistory(db){

  return timeRaceSaveJsonAtomic(
    WHEEL8_USER_HISTORY_FILE,
    db
  );

}


/* ==========================================
   LSP STORAGE ENGINE V1.1A
   ADMIN SNAPSHOT REUSE
========================================== */

function getAdminWheel8Data(users){

  users = users ?? (
    wheel8Round.bets.length
      ? loadUsersReadOnly()
      : {}
  );
  const slotPool = [0,0,0,0,0,0,0,0]

  const map = {}

wheel8Round.bets.forEach(b=>{

    // tổng pool
    slotPool[b.slot-1] += b.bet

    // gom theo user
    if(!map[b.uid]){
   map[b.uid] = {
  name: users[b.uid]?.profile?.name || "Player",
  coins: users[b.uid]?.profile?.coins || 0,
  total: 0,
  slots: [0,0,0,0,0,0,0,0]
}
    }

    map[b.uid].slots[b.slot-1] += b.bet
    map[b.uid].total += b.bet

  })

  return {
    round: wheel8Round.id,
    pool: slotPool,
    players: Object.values(map)
  }
}



function getTimeRaceBetList(){

 
  const list = {}

  // 👤 PLAYER
  timeRaceRound.bets.forEach(b=>{
    if(!list[b.uid]){
      list[b.uid] = {
        name: "???",
        total: 0
      }
    }
    list[b.uid].total += b.bet
  })

  // 🤖 BOT (KHÔNG RANDOM LẠI)
  if(timeRaceRound.bots){
    timeRaceRound.bots.forEach(bot=>{
      list[bot.uid] = bot
    })
  }

  return Object.values(list)
}



let wheel8UserHistory = loadWheel8UserHistory()
let wheel8NeedReset = false


const WHEEL8_ROUND_FILE =
"/opt/render/project/data/wheel8_round_count.json"



/* ==========================================
   WHEEL8 V1.5D.2
   PROTECTED ROUND COUNTER
========================================== */

function loadWheel8Round(){

  return wheel8ReadJson(

    WHEEL8_ROUND_FILE,

    {
      dayTs: getTodayStartTsVN(),
      count: 0
    },

    data =>

      data &&

      Number.isSafeInteger(data.dayTs) &&

      data.dayTs >= 0 &&

      Number.isSafeInteger(data.count) &&

      data.count >= 0

  );

}


function saveWheel8Round(data){

  return timeRaceSaveJsonAtomic(
    WHEEL8_ROUND_FILE,
    data
  );

}


const WHEEL8_HISTORY_FILE =
"/opt/render/project/data/wheel8_history.json"

const MAX_WHEEL8_HISTORY = 500


/* ==========================================
   WHEEL8 V1.5D.2
   ATOMIC GLOBAL HISTORY
========================================== */

function loadWheel8History(){

  return wheel8ReadJson(

    WHEEL8_HISTORY_FILE,

    [],

    Array.isArray

  );

}


function saveWheel8History(list){

  return timeRaceSaveJsonAtomic(
    WHEEL8_HISTORY_FILE,
    list
  );

}






// ================================
// 🧠 HEALTH DATA (PER USER)
// ================================
const HEALTH_DIR = path.join("/opt/render/project/data", "health");

if (!fs.existsSync(HEALTH_DIR)) {
  fs.mkdirSync(HEALTH_DIR, { recursive: true });
  console.log("📁 Created health data dir");
}




const ONE_DAY = 24 * 60 * 60 * 1000; // 🔥 24h





function getTodayStartTsVN() {
  // VN = UTC+7
  const offsetMin = 7 * 60;

  const now = Date.now();

  // đổi sang "giờ VN"
  const vnNow = now + offsetMin * 60 * 1000;

  // lấy 00:00 theo VN (tính trên epoch VN)
  const vnDayStart = Math.floor(vnNow / ONE_DAY) * ONE_DAY;

  // trả về timestamp thật (UTC epoch)
  return vnDayStart - offsetMin * 60 * 1000;
}




/* ==========================================
   TIME RACE - DAILY BET HISTORY
   Vietnam Time GMT+7
========================================== */

function filterTimeRaceHistoryToday(list) {

  const todayStart = getTodayStartTsVN();
  const todayEnd = todayStart + 86400000;

  if (!Array.isArray(list)) {
    return [];
  }

  return list.filter(item => {

    const ts = Number(item?.ts);

    return (
      Number.isFinite(ts) &&
      ts >= todayStart &&
      ts < todayEnd
    );

  }).slice(0, 30);

}













const webpush = require("web-push");

const {

  uploadToR2,

  uploadPrivateDispute,

  readPrivateDispute

} = require("./r2");

const lspAndroidRelease = require("./lsp-android-release");
/* ==========================================
   R2 MEDIA CLEANUP V3.1
========================================== */

const r2MediaCleanup =
  require("./r2-media-cleanup");

const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL || "";

/* ==========================================
   LIVESTREAM PRO
   GLOBAL DEFAULT AVATAR
========================================== */

const DEFAULT_AVATAR = "/icons/icon-192.png";


/* ==========================================
   LIVESTREAM PRO
   GLOBAL DEFAULT COVER V2.0
========================================== */

const DEFAULT_COVER =
  "/assets/default-cover-v2.jpg";

function normalizeCover(url) {

  if (typeof url !== "string" || !url.trim()) {
    return DEFAULT_COVER;
  }

  url = url.trim();

  // Chuyển ảnh cover mặc định cũ sang ảnh mới
  const legacyCover =
    /^(?:https:\/\/(?:www\.)?livestreampro\.tv)?\/assets\/default-cover\.(?:jpg|png)(?:[?#].*)?$/i;

  if (legacyCover.test(url)) {
    return DEFAULT_COVER;
  }

  // Giữ nguyên ảnh cá nhân lưu trên R2
  if (url.startsWith("/covers/")) {
    return R2_PUBLIC_URL + url;
  }

  return url;
}



const LEGACY_DEFAULT_AVATAR =
  "/assets/default-cover.png";

function normalizeAvatar(url) {

  if (typeof url !== "string" || !url.trim()) {
    return DEFAULT_AVATAR;
  }

  url = url.trim();

  // Chuyển avatar mặc định cũ sang asset nội bộ
  if (
    url.startsWith(LEGACY_DEFAULT_AVATAR)
  ) {
    return DEFAULT_AVATAR;
  }

  // Giữ nguyên avatar cá nhân trên Cloudflare R2
  if (url.startsWith("/avatars/")) {
    return R2_PUBLIC_URL + url;
  }

  return url;
}

/* ==========================================
   SECURITY - MEDIA FILE FILTER
========================================== */

const LSP_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif"
]);

const LSP_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime"
]);

function lspMediaFilter(req, file, cb) {

  const type = String(
    file.mimetype || ""
  ).toLowerCase();

  if (
    LSP_IMAGE_TYPES.has(type) ||
    LSP_VIDEO_TYPES.has(type)
  ) {
    return cb(null, true);
  }

  return cb(
    new Error("INVALID_MEDIA_TYPE")
  );

}

function lspImageFilter(req, file, cb) {

  const type = String(
    file.mimetype || ""
  ).toLowerCase();

  if (LSP_IMAGE_TYPES.has(type)) {
    return cb(null, true);
  }

  return cb(
    new Error("INVALID_MEDIA_TYPE")
  );

}

const chatUpload = multer({

  storage: multer.memoryStorage(),

  fileFilter: lspMediaFilter,

  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
    fields: 10,
    parts: 12
  }

});

const avatarCoverUpload = multer({

  storage: multer.memoryStorage(),

  fileFilter: lspImageFilter,

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 5,
    parts: 7
  }

});

const postMediaUpload = multer({

  storage: multer.memoryStorage(),

  fileFilter: lspMediaFilter,

  limits: {
    fileSize: 30 * 1024 * 1024,
    files: 1,
    fields: 10,
    parts: 12
  }

});


const LIVE_STATE_FILE = path.join("/opt/render/project/data", "live_state.json");
const SOCIAL_FILE = path.join("/opt/render/project/data", "social_posts.json");

/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0B
   PERSISTENT STORAGE CONFIG
========================================== */

const SOCIAL_NOTIFICATION_FILE = path.join(
  "/opt/render/project/data",
  "social_notifications.json"
);

const SOCIAL_NOTIFICATION_MAX = 200;

const SOCIAL_NOTIFICATION_TTL =
  30 * 24 * 60 * 60 * 1000;

const SOCIAL_NOTIFICATION_TYPES = new Set([
  "new-post",
  "post-like",
  "post-comment",
  "comment-like",
  "comment-reply",
  "reply-like",
  "reply-child",
  "reply-child-like",
  "post-gift"
]);

let lspSocialNotificationCache = null;

const MEDIA_DIRS = [
  "/opt/render/project/data/post-images",
  "/opt/render/project/data/post-videos"
];

MEDIA_DIRS.forEach(dir=>{
  if(!fs.existsSync(dir)){
    fs.mkdirSync(dir,{ recursive:true });
    console.log("📁 Created", dir);
  }
});







const INBOX_FILE = "/opt/render/project/data/inbox.json";



/* ==========================================
   LSP STORAGE INTEGRITY V1.0D.1
   STRICT INBOX READER
========================================== */

function lspValidateInbox(db) {

  if (

    !db ||

    typeof db !== "object" ||

    Array.isArray(db) ||

    Object.values(db).some(list =>

      !Array.isArray(list) ||

      list.some(item =>

        !item ||

        typeof item !== "object" ||

        Array.isArray(item)

      )

    )

  ) {

    throw new Error(
      "INBOX_SCHEMA_INVALID"
    );

  }

}


function loadInbox() {

  let raw;

  try {

    raw = fs.readFileSync(
      INBOX_FILE,
      "utf8"
    );

  } catch (error) {

    // Allow initial creation only when file is missing.

    if (error.code === "ENOENT") {

      return {};

    }

    throw error;

  }


  try {

    const db = JSON.parse(raw);

    lspValidateInbox(db);

    return db;

  } catch (error) {

    console.error(

      "[INBOX STORAGE] Invalid file; original preserved"

    );

    throw error;

  }

}










/* ==========================================
   LSP SERVER HARDENING V1.1C.1
   MARKET TRANSACTION & CRASH RECOVERY
========================================== */

const MARKET_FILE =
  "/opt/render/project/data/market_booths.json";

const LSP_MARKET_JOURNAL_FILE =
  path.join(
    path.dirname(MARKET_FILE),
    "market_tx_pending.json"
  );


function lspMarketObjectRecord(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}


function lspMarketReadJson(file, fallback) {

  let value;

  try {
    value = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {

    if (
      error.code === "ENOENT" &&
      fallback !== undefined
    ) {
      return fallback;
    }

    throw error;
  }

  if (!lspMarketObjectRecord(value)) {
    throw new Error("MARKET_INVALID_JSON_OBJECT");
  }

  return value;
}


function lspMarketHash(db) {

  return crypto.createHash("sha256")
    .update(JSON.stringify(db, (key, value) => {

      if (
        typeof value === "number" &&
        !Number.isFinite(value)
      ) {
        throw new Error("MARKET_INVALID_NUMBER");
      }

      return value;

    }))
    .digest("hex");
}


function loadMarket() {
  return lspMarketReadJson(MARKET_FILE, {});
}


function saveMarket(db) {

  if (!lspMarketObjectRecord(db)) {
    throw new Error("MARKET_INVALID_DATA");
  }

  lspMarketHash(db);

  timeRaceSaveJsonAtomic(MARKET_FILE, db);
}


function lspMarketClearJournal() {

  fs.unlinkSync(LSP_MARKET_JOURNAL_FILE);

  const parent = fs.openSync(
    path.dirname(LSP_MARKET_JOURNAL_FILE),
    "r"
  );

  try {
    fs.fsyncSync(parent);
  } finally {
    fs.closeSync(parent);
  }
}


/* ==========================================
   MARKET TRANSACTION RECOVERY
========================================== */

function lspMarketRecoverPending() {

  const journal = lspMarketReadJson(
    LSP_MARKET_JOURNAL_FILE,
    null
  );

  if (journal === null) return;

  if (
    journal.version !== 1 ||
    typeof journal.id !== "string" ||
    !/^[a-f0-9-]{36}$/.test(journal.id) ||
    typeof journal.uid !== "string" ||
    !journal.uid ||
    typeof journal.beforeHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(journal.beforeHash) ||
    typeof journal.afterHash !== "string" ||
    !lspMarketObjectRecord(journal.after) ||
    lspMarketHash(journal.after) !== journal.afterHash
  ) {
    throw new Error("MARKET_JOURNAL_INVALID");
  }

  const users = lspMarketReadJson(USERS_FILE);

  const account = Object.hasOwn(users, journal.uid)
    ? users[journal.uid]
    : null;

  if (!account?.profile) {
    throw new Error("MARKET_JOURNAL_ACCOUNT_MISSING");
  }

  const walletCommitted =
    account.lspMarketTxId === journal.id;

  const currentHash =
    lspMarketHash(loadMarket());

  if (walletCommitted) {

    if (currentHash !== journal.afterHash) {

      if (currentHash !== journal.beforeHash) {
        throw new Error("MARKET_JOURNAL_CONFLICT");
      }

      saveMarket(journal.after);
    }

    lspMarketClearJournal();

    console.log(
      "[MARKET TX] RECOVERED",
      journal.id
    );

    return;
  }

  if (currentHash !== journal.beforeHash) {
    throw new Error("MARKET_JOURNAL_CONFLICT");
  }

  lspMarketClearJournal();

  console.log(
    "[MARKET TX] ABORTED",
    journal.id
  );
}


/* ==========================================
   MARKET TRANSACTION COMMIT
========================================== */

function lspMarketCommit(users, market, uid) {

  if (
    typeof uid !== "string" ||
    !Object.hasOwn(users, uid) ||
    !users[uid]?.profile ||
    !lspMarketObjectRecord(market)
  ) {
    throw new Error("MARKET_TX_INVALID");
  }

  if (
    lspMarketReadJson(
      LSP_MARKET_JOURNAL_FILE,
      null
    ) !== null
  ) {

    console.error(
      "[MARKET TX] Unexpected pending journal; stopping"
    );

    process.exit(1);
  }

  const id = crypto.randomUUID();

  const journal = {
    version: 1,
    id,
    uid,
    beforeHash: lspMarketHash(loadMarket()),
    afterHash: lspMarketHash(market),
    after: market
  };

  users[uid].lspMarketTxId = id;

  try {

    // Persist transaction intent first.
    timeRaceSaveJsonAtomic(
      LSP_MARKET_JOURNAL_FILE,
      journal
    );

    // Protected Storage Engine V1.6 write.
    saveUsers(users, true, true);

    // Verify the wallet commit on disk.
    const committed =
      lspMarketReadJson(USERS_FILE);

    if (
      !Object.hasOwn(committed, uid) ||
      committed[uid]?.lspMarketTxId !== id
    ) {
      throw new Error(
        "MARKET_WALLET_COMMIT_UNVERIFIED"
      );
    }

    // Commit Market data.
    saveMarket(market);

    // Transaction completed.
    lspMarketClearJournal();

  } catch (error) {

    console.error(
      "[MARKET TX] Commit uncertain; recovery required:",
      id,
      error.message
    );

    process.exit(1);
  }
}


// 🔒 HELPER: CHẶN MỌI HÀNH ĐỘNG KHI BOOTH BỊ KHOÁ
/* ==========================================
   LSP SERVER HARDENING V1.1D
   MARKET EXPIRY & ESCROW SAFETY
========================================== */

function lspMarketOrderIsClosed(order) {

  return lspMarketObjectRecord(order) &&
    typeof order.id === "string" &&
    order.id.length > 0 &&

    [
      "done",
      "refunded",
      "cancelled"
    ].includes(order.status) &&

    order.escrow === 0;
}


function lspMarketCanReleaseBooth(booth) {

  if (!lspMarketObjectRecord(booth)) {
    return false;
  }

  if (booth.orders === undefined) {
    return true;
  }

  if (!Array.isArray(booth.orders)) {
    return false;
  }

  return booth.orders.every(
    lspMarketOrderIsClosed
  );
}


function lspMarketExpiryState(
  booth,
  now = Date.now()
) {

  if (
    !lspMarketObjectRecord(booth) ||
    !Number.isSafeInteger(booth.expireAt) ||
    booth.expireAt <= 0
  ) {
    return "invalid";
  }

  return booth.expireAt <= now
    ? "expired"
    : "active";
}


/* ==========================================
   BOOTH ACCESS PROTECTION
========================================== */

function blockIfBoothLockedById(
  boothId,
  uid,
  allowExpired = false
) {

  if (!boothId || !uid) return false;

  const market = loadMarket();
  const booth = market[boothId];

  if (!booth) return false;

  const state = lspMarketExpiryState(booth);

  if (
    state === "invalid" ||
    (
      state === "expired" &&
      !allowExpired
    )
  ) {
    return true;
  }

  const users = loadUsers();
  const me = users[uid];

  const isAdmin = me?.role === "admin";

  return Boolean(
    booth.locked && !isAdmin
  );
}


function blockSocketIfBoothLocked(socket, boothId) {
  const uid = socket.data.uid;
  if (!uid || !boothId) return false;

if (blockIfBoothLockedById(boothId, uid)) {
  socket.emit("booth-locked", {
    boothId,
    message: "This booth has been locked by an admin"
  });
    return true;
  }
  return false;
}



/* ==========================================
   SAFE MARKET EXPIRY CLEANUP
========================================== */

function cleanupExpiredBooths() {

  const market = loadMarket();
  const now = Date.now();

  const released = [];

  for (
    const [id, booth] of Object.entries(market)
  ) {

    if (
      lspMarketExpiryState(booth, now)
        !== "expired"
    ) {
      continue;
    }

    // Never release a booth that still
    // contains unsettled orders or escrow.

    if (!lspMarketCanReleaseBooth(booth)) {
      continue;
    }

    market[id] = null;

    released.push(id);
  }

  if (!released.length) return;

  saveMarket(market);

  for (const id of released) {

    console.log(
      "[MARKET EXPIRY] RELEASED",
      id
    );

    try {

      emitMarketUpdate("expired", id);

    } catch (error) {

      console.error(
        "[MARKET EXPIRY NOTIFY]",
        error.message
      );
    }
  }
}






const WITHDRAW_FILE = "/opt/render/project/data/withdraw_requests.json";

/* ==========================================
   WITHDRAWAL STORAGE PROTECTION
========================================== */

function loadWithdraws() {

  if (!fs.existsSync(WITHDRAW_FILE)) {
    return [];
  }

  const raw = fs.readFileSync(
    WITHDRAW_FILE,
    "utf8"
  );

  const list = JSON.parse(raw);

  if (!Array.isArray(list)) {

    throw new Error(
      "Invalid withdrawal database"
    );

  }

  return list;

}


function saveWithdraws(list) {

  if (!Array.isArray(list)) {

    throw new Error(
      "Invalid withdrawal records"
    );

  }

  const tempFile =

    WITHDRAW_FILE +

    "." +

    crypto.randomUUID() +

    ".tmp";

  let fd;

  /* LSP FINANCIAL POST-RENAME GUARD V1 */
  let renamed = false;

  try {

    fd = fs.openSync(
      tempFile,
      "wx",
      0o600
    );

    fs.writeFileSync(

      fd,

      JSON.stringify(list, null, 2),

      "utf8"

    );

    fs.fsyncSync(fd);

    fs.closeSync(fd);

    fd = undefined;

    fs.renameSync(
      tempFile,
      WITHDRAW_FILE
    );

    renamed = true;

    /* LSP WITHDRAW DIRECTORY DURABILITY V1 */

    const parent = fs.openSync(
      path.dirname(WITHDRAW_FILE),
      "r"
    );

    try {

      fs.fsyncSync(parent);

    } finally {

      fs.closeSync(parent);

    }

  } catch (error) {

    if (renamed) {

      console.error(
        "[WITHDRAW STORAGE] Post-rename durability uncertain; stopping"
      );

      process.exit(1);

    }

    throw error;

  } finally {

    if (fd !== undefined) {

      try {
        fs.closeSync(fd);
      } catch {}

    }

    try {

      fs.unlinkSync(tempFile);

    } catch {}

  }

}


/* ==========================================
   LSP STORAGE INTEGRITY V1.0D.2
   ATOMIC INBOX WRITER
========================================== */

function saveInbox(db) {

  /* VALIDATE BEFORE WRITE */

  lspValidateInbox(db);


  /* CREATE UNIQUE TEMPORARY FILE */

  const temp =

    INBOX_FILE +

    "." +

    crypto.randomUUID() +

    ".tmp";


  let fd;

  let renamed = false;


  try {


    /* EXCLUSIVE TEMP FILE */

    fd = fs.openSync(

      temp,

      "wx",

      0o600

    );


    /* WRITE COMPLETE DATABASE */

    fs.writeFileSync(

      fd,

      JSON.stringify(db, null, 2),

      "utf8"

    );


    /* FLUSH FILE TO STORAGE */

    fs.fsyncSync(fd);

    fs.closeSync(fd);

    fd = undefined;


    /* ATOMIC FILE REPLACEMENT */

    fs.renameSync(
      temp,
      INBOX_FILE
    );

    renamed = true;


    /* DIRECTORY DURABILITY BARRIER */

    const dir = fs.openSync(

      path.dirname(INBOX_FILE),

      "r"

    );

    try {

      fs.fsyncSync(dir);

    } finally {

      fs.closeSync(dir);

    }


  } catch (error) {


    /* ======================================
       POST-RENAME UNCERTAIN DURABILITY

       Do not allow RAM rollback after the
       new file has already replaced the old.
    ====================================== */

    if (renamed) {

      console.error(

        "[INBOX STORAGE] Post-rename durability uncertain; stopping"

      );

      process.exit(1);

    }


    throw error;


  } finally {


    /* CLOSE TEMP FILE DESCRIPTOR */

    if (fd !== undefined) {

      try {

        fs.closeSync(fd);

      } catch {}

    }


    /* REMOVE UNCOMMITTED TEMP FILE */

    try {

      fs.unlinkSync(temp);

    } catch {}

  }

}

let userInbox = new Map(Object.entries(loadInbox()));


/* ==========================================
   LIVESTREAM PRO PRIVATE CHAT V2.1C.1
   GLOBAL UID REACTION RATE LIMIT
========================================== */

const LSP_CHAT_LIKE_RATE_WINDOW = 60000;

const LSP_CHAT_LIKE_RATE_MAX = 60;

const LSP_CHAT_LIKE_RATE_MAX_ACTORS = 50000;

const lspChatLikeRateActors = new Map();

let lspChatLikeRateLastCleanup = 0;


/* CLEAN EXPIRED RATE LIMIT RECORDS */

function lspChatLikeRateCleanup(now = Date.now()) {

  for (const [uid, state] of lspChatLikeRateActors) {

    if (
      !state ||
      now >= state.expiresAt
    ) {

      lspChatLikeRateActors.delete(uid);

    }

  }

  lspChatLikeRateLastCleanup = now;

}


/* GLOBAL UID RATE LIMIT */

function lspChatLikeRateAllow(uid) {

  if (
    typeof uid !== "string" ||
    !uid ||
    uid.length > 128
  ) {
    return false;
  }

  const now = Date.now();

  if (
    now - lspChatLikeRateLastCleanup >=
    LSP_CHAT_LIKE_RATE_WINDOW
  ) {

    lspChatLikeRateCleanup(now);

  }

  let state = lspChatLikeRateActors.get(uid);

  if (
    !state ||
    now >= state.expiresAt
  ) {

    if (
      !state &&
      lspChatLikeRateActors.size >=
      LSP_CHAT_LIKE_RATE_MAX_ACTORS
    ) {

      lspChatLikeRateCleanup(now);

      if (
        lspChatLikeRateActors.size >=
        LSP_CHAT_LIKE_RATE_MAX_ACTORS
      ) {
        return false;
      }

    }

    state = {
      count: 0,
      expiresAt:
        now + LSP_CHAT_LIKE_RATE_WINDOW
    };

    lspChatLikeRateActors.set(uid, state);

  }

  if (
    state.count >= LSP_CHAT_LIKE_RATE_MAX
  ) {
    return false;
  }

  state.count++;

  return true;

}


/* ==========================================
   LIVESTREAM PRO SERVER HARDENING V1.0C
   INBOX STATE SYNCHRONIZATION CORE
========================================== */

function lspInboxList(uid) {
  const list = userInbox.get(uid);

  return Array.isArray(list) ? list : [];
}


function lspInboxIsMessage(m) {

  return (
    !!m?.id &&
    typeof m.from === "string" &&
    typeof m.to === "string"
  );

}


/* VERIFIED CONNECTED SOCKETS */

function lspInboxSockets(uid) {

  const result = [];

  for (const sid of activeUsers.get(uid) || []) {

    const target = io.sockets.sockets.get(sid);

    if (
      target?.connected &&
      target.data.authenticated === true &&
      target.data.uid === uid
    ) {

      result.push(target);

    }

  }

  return result;

}


/* QUEUE MESSAGE STATE */

function lspInboxQueueState(updates, record, patch) {

  updates.set(record, {
    ...updates.get(record),
    ...patch
  });

}


/* UPDATE BOTH MESSAGE COPIES */

function lspInboxQueueCopies(updates, message, patch) {

  for (const uid of new Set([
    message.from,
    message.to
  ])) {

    for (const item of lspInboxList(uid)) {

      if (
        item?.id === message.id &&
        item.from === message.from &&
        item.to === message.to
      ) {

        lspInboxQueueState(
          updates,
          item,
          patch
        );

      }

    }

  }

}


/* COMMIT MESSAGE STATE WITH RAM ROLLBACK */

function lspInboxCommitState(updates) {

  const undo = [];

  try {

    for (const [record, patch] of updates) {

      for (const [key, value] of Object.entries(patch)) {

        if (record[key] === value) continue;

        undo.push({
          record,
          key,
          existed: Object.hasOwn(record, key),
          value: record[key]
        });

        record[key] = value;

      }

    }

    if (undo.length) {

      saveInbox(
        Object.fromEntries(userInbox)
      );

    }

  } catch (error) {

    for (const old of undo.reverse()) {

      if (old.existed) {

        old.record[old.key] = old.value;

      } else {

        delete old.record[old.key];

      }

    }

    throw error;

  }

}


/* PERSIST NEW MESSAGE */



/* ==========================================
   PRIVATE CHAT V2.1C.3A
   REPLY TARGET SECURITY ENGINE
========================================== */

function lspValidatePrivateChatReply(
  fromUid,
  to,
  replyTo,
  newMessageId
) {

  if (replyTo == null) {

    return {
      ok: true,
      replyTo: null
    };

  }

  if (

    typeof replyTo !== "string" ||

    !replyTo ||

    replyTo.length > 128 ||

    replyTo === newMessageId

  ) {

    return {
      ok: false,
      error: "INVALID_REPLY"
    };

  }


  /* VALIDATE CONVERSATION OWNERSHIP */

  const matches = lspInboxList(fromUid)
    .filter(m =>

      lspInboxIsMessage(m) &&

      m.id === replyTo &&

      (
        (m.from === fromUid && m.to === to) ||

        (m.from === to && m.to === fromUid)
      )

    );


  if (matches.length !== 1) {

    return {
      ok: false,
      error: "REPLY_UNAVAILABLE"
    };

  }


  const original = matches[0];


  /* VERIFY ALL EXISTING INBOX COPIES */

  for (const participant of new Set([
    original.from,
    original.to
  ])) {

    const copies = lspInboxList(participant)
      .filter(item =>

        item?.id === original.id &&

        item.from === original.from &&

        item.to === original.to

      );


    if (copies.length > 1) {

      return {
        ok: false,
        error: "REPLY_UNAVAILABLE"
      };

    }


    /* REVOKED COPY ALWAYS WINS */

    if (copies.some(item =>

      item.revoked ||

      item.text === "__REVOKED__"

    )) {

      return {
        ok: false,
        error: "REPLY_UNAVAILABLE"
      };

    }

  }


  return {

    ok: true,

    replyTo: original.id

  };

}



function lspInboxStoreMessage(message) {

  const previous = new Map();

  try {

    for (const uid of new Set([
      message.from,
      message.to
    ])) {

      const list = lspInboxList(uid);

      if (
        list.some(m =>
          m?.id === message.id &&
          m.from === message.from &&
          m.to === message.to
        )
      ) {
        continue;
      }

      previous.set(
        uid,
        userInbox.get(uid)
      );

      userInbox.set(uid, [
        ...list,
        { ...message }
      ]);

    }

    saveInbox(
      Object.fromEntries(userInbox)
    );

  } catch (error) {

    for (const [uid, list] of previous) {

      if (list === undefined) {

        userInbox.delete(uid);

      } else {

        userInbox.set(uid, list);

      }

    }

    throw error;

  }

}


/* ACCURATE UNREAD COUNTER */

function lspInboxUnread(uid) {

  return lspInboxList(uid).filter(m => {

    if (!m || typeof m !== "object") {
      return false;
    }

    if (lspInboxIsMessage(m)) {

      return (
        m.to === uid &&
        m.from !== uid &&
        m.seen !== true
      );

    }

    return (
      m.seen !== true &&
      m.read !== true
    );

  }).length;

}


/* REALTIME BADGE SYNCHRONIZATION */

/* ==========================================
   LSP INBOX BADGE V1.2F.2
   SEPARATE PRIVATE CHAT UNREAD COUNT
========================================== */

function lspInboxEmitBadge(socket, uid) {

  // Giữ nguyên tổng số thông báo Inbox.
  const count = lspInboxUnread(uid);

  if (count > 0) {

    // Chỉ đếm tin nhắn cá nhân chưa đọc.
    const chatCount = lspInboxList(uid).filter(m =>

      lspInboxIsMessage(m) &&

      m.to === uid &&

      m.from !== uid &&

      m.seen !== true

    ).length;

    socket.emit("inbox-new", {

      count,

      chatCount

    });

  } else {

    socket.emit("inbox-clear");

  }

}


/* VERIFIED MESSAGE RECEIPT */

function lspInboxEmitStatus(message, status) {

  for (const target of lspInboxSockets(message.from)) {

    target.emit("msg-status", {
      msgId: message.id,
      status
    });

  }

}






/* ==========================================
   SFU STABILITY V1.0E - LIVE STATE PROTECTION
========================================== */

const LSP_LIVE_STATE_VERSION = 1;
const LSP_LIVE_STATE_HEARTBEAT = 30000;

let lspLiveStateWriteBlocked = false;
let lspLiveStateLastJson = null;


/* SFU SESSION REPORT V1.0H.2B.2D.4F.2B
   PERSISTENCE RETRY STATE */

let lspLiveStateRetryPending = false;


function loadLiveState() {

  let raw;

  try {

    raw = fs.readFileSync(LIVE_STATE_FILE, "utf8");

  } catch (error) {

    if (error.code !== "ENOENT") {

      lspLiveStateWriteBlocked = true;

      console.error(
        "[LIVE STATE READ]",
        error.code || error.name
      );

    }

    return {};
  }

  try {

    const data = JSON.parse(raw);

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {
      throw new Error("LIVE_STATE_INVALID_ROOT");
    }

    lspLiveStateLastJson = JSON.stringify(data);

    return data;

  } catch (error) {

    const archive =
      LIVE_STATE_FILE +
      ".corrupt." +
      crypto.randomUUID();

    try {

      fs.copyFileSync(
        LIVE_STATE_FILE,
        archive,
        fs.constants.COPYFILE_EXCL
      );

      fs.chmodSync(archive, 0o600);

      console.error(
        "[LIVE STATE CORRUPT ARCHIVED]",
        archive
      );

    } catch (archiveError) {

      lspLiveStateWriteBlocked = true;

      console.error(
        "[LIVE STATE WRITE BLOCKED]",
        archiveError.code || archiveError.name
      );

    }

    return {};
  }
}

function saveLiveState(state) {

  /* SFU SESSION REPORT V1.0H.2B.3B.3B.2B.5C.2B
   PERSISTENCE CACHE FAILURE PROTECTION */

if (lspLiveStateWriteBlocked) {

  lspLiveStateLastJson = null;

  return false;

}

  let temp;
  let fd;

  try {

    const json = JSON.stringify(state);

if (
  !lspLiveStateRetryPending &&
  json === lspLiveStateLastJson
) {
  return true;
}
    temp =
      LIVE_STATE_FILE +
      "." +
      crypto.randomUUID() +
      ".tmp";

    fd = fs.openSync(temp, "wx", 0o600);

    fs.writeFileSync(fd, json, "utf8");
    fs.fsyncSync(fd);
    fs.closeSync(fd);

    fd = undefined;

    fs.renameSync(temp, LIVE_STATE_FILE);

    if (process.platform !== "win32") {

      const dir = fs.openSync(
        path.dirname(LIVE_STATE_FILE),
        "r"
      );

      try {

        fs.fsyncSync(dir);

      } finally {

        fs.closeSync(dir);

      }
    }

    lspLiveStateLastJson = json;

    return true;

} catch (error) {

  /* INVALIDATE UNCONFIRMED PERSISTENCE CACHE */

  lspLiveStateLastJson = null;

  console.error(
    "[LIVE STATE WRITE]",
    error.code || error.name
  );

  return false;

  } finally {

    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch {}
    }

    if (temp) {
      try { fs.unlinkSync(temp); } catch {}
    }
  }
}



/* SFU SESSION REPORT V1.0H.2B.2D.4B
   PERSISTENT SESSION IDENTITY */

function lspValidLiveReportSessionId(value) {

  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );

}



function lspValidateLiveStateRecord(id, row, now) {

  const validUid = value =>
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 128;

  const validList = list =>
    Array.isArray(list) &&
    list.length <= 10000 &&
    list.every(validUid);

  return (

    /^[0-9]{6}$/.test(id) &&

    row &&

    row.version === LSP_LIVE_STATE_VERSION &&

    validUid(row.ownerUid) &&

    Number.isSafeInteger(row.liveStartTs) &&
    row.liveStartTs > 0 &&
    row.liveStartTs <= now &&

(
  row.liveReportSessionId === undefined ||
  row.liveReportSessionId === null ||
  lspValidLiveReportSessionId(
    row.liveReportSessionId
  )
) &&


/* SFU SESSION REPORT V1.0H.2B.3B.3B.2B.5B
   PERSISTENT START IDENTITY VALIDATION */

(
  row.liveReportStartRequestId === undefined ||
  row.liveReportStartRequestId === null ||
  (
    lspValidLiveReportSessionId(
      row.liveReportStartRequestId
    ) &&
    lspValidLiveReportSessionId(
      row.liveReportSessionId
    )
  )
) &&

    Number.isSafeInteger(row.recoverUntil) &&
    row.recoverUntil > now &&
    row.recoverUntil <= now + ROOM_RELEASE_DELAY &&
    row.recoverUntil > row.liveStartTs &&

    typeof row.liveTopic === "string" &&
    row.liveTopic.length <= 60 &&

    (
      row.passwordHash === null ||
      (
        typeof row.passwordHash === "string" &&
        /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/
          .test(row.passwordHash)
      )
    ) &&

    ["user", "environment"]
      .includes(row.cameraFacing) &&

    validList(row.mutedViewers) &&
    validList(row.kickedViewers)

  );
}

function lspPersistLiveState() {

  const now = Date.now();
  const state = Object.create(null);

  for (const [id, room] of rooms) {

    if (
      !room.liveStartTs ||
      !room.ownerUid ||
      room.mediaMode !== "sfu"
    ) continue;

    if (
      lspDeletionTombstones.has(
        String(room.ownerUid)
      )
    ) continue;

    const host = io.sockets.sockets.get(
      room.broadcasterId
    );

    if (

      room.streamReady &&
      host?.connected &&

      host.data.authenticated === true &&

      String(host.data.uid) ===
        String(room.ownerUid) &&

      host.data.roomId === id

    ) {

      room.liveRecoverUntil =
        now + ROOM_RELEASE_DELAY;

    }

    const row = {

      version: LSP_LIVE_STATE_VERSION,

      ownerUid: String(room.ownerUid),

liveStartTs: room.liveStartTs,

liveReportSessionId:
  lspValidLiveReportSessionId(
    room.liveReportSessionId
  )
    ? room.liveReportSessionId
    : null,


liveReportStartRequestId:
  room.liveReportStartRequestId ?? null,


recoverUntil: room.liveRecoverUntil,

      liveTopic: String(
        room.liveTopic || "Welcome to my live"
      ).slice(0, 60),

      passwordHash: room.passwordHash ?? null,

      cameraFacing:
        room.sfuCameraFacing === "user"
          ? "user"
          : "environment",

      mutedViewers: [
        ...(room.mutedViewers || [])
      ],

      kickedViewers: [
        ...(room.kickedViewers || [])
      ]

    };

    if (lspValidateLiveStateRecord(id, row, now)) {

      state[id] = row;

    }
  }

  const persisted = saveLiveState(state) === true;

if (!persisted) {

  if (!lspLiveStateRetryPending) {

    console.error(
      "[LIVE STATE] PERSISTENCE_RETRY_PENDING"
    );

  }

  lspLiveStateRetryPending = true;

  return false;

}

if (lspLiveStateRetryPending) {

  console.log(
    "[LIVE STATE] PERSISTENCE_RECOVERED"
  );

}

lspLiveStateRetryPending = false;

return true;
}

function lspRestoreLiveState() {

  const persisted = loadLiveState();
  const now = Date.now();

  let db;

  try {

    db = loadUsers();

    if (
      !db ||
      typeof db !== "object" ||
      Array.isArray(db)
    ) {
      throw new Error("LIVE_STATE_INVALID_USERS");
    }

  } catch (error) {

    lspLiveStateWriteBlocked = true;

    console.error(
      "[LIVE STATE OWNER VALIDATION]",
      error.message
    );

    return;
  }

  let restored = 0;

  for (const [id, row] of Object.entries(persisted)) {

    if (
      !lspValidateLiveStateRecord(id, row, now)
    ) continue;

    const owner = row.ownerUid;

    const account = Object.hasOwn(db, owner)
      ? db[owner]
      : null;

    if (

      !account?.profile ||
      account.profile.accountBlocked ||

      lspDeletionTombstones.has(owner) ||

      rooms.has(id)

    ) continue;

    const room = getRoom(id);

    Object.assign(room, {

      ownerUid: owner,

      mediaMode: "sfu",

liveStartTs: row.liveStartTs,

liveReportSessionId:
  lspValidLiveReportSessionId(
    row.liveReportSessionId
  )
    ? row.liveReportSessionId
    : null,


    liveReportStartRequestId:
  row.liveReportStartRequestId ?? null,


liveRecoverUntil: row.recoverUntil,

      liveTopic: row.liveTopic,

      passwordHash: row.passwordHash,

      sfuCameraFacing: row.cameraFacing,

      mutedViewers: new Set(row.mutedViewers),

      kickedViewers: new Set(row.kickedViewers),

      hostProfile: {

        uid: owner,

        name: safeName(
          account.profile.name || "Host"
        ),

        avatar: account.profile.avatar || "",

        level: lspProfileDisplayLevel(
          account.profile
        ),

        ts: now

      },

      broadcasterId: null,

      streamReady: false,

      pendingRelease: true

    });

    const remaining = Math.max(
      0,
      row.recoverUntil - Date.now()
    );

    room.releaseTimer = setTimeout(() => {

      if (

        rooms.get(id) === room &&

        !room.streamReady &&

        room.liveRecoverUntil <= Date.now()

      ) {

        closeRoom(id, "host_timeout");

      }

    }, remaining);

    room.releaseTimer.unref?.();

    restored++;
  }

  console.log("[LIVE STATE RESTORE]", {

    restored,

    skipped:
      Object.keys(persisted).length - restored

  });

  lspPersistLiveState();
}


/* SFU SESSION REPORT V1.0H.2B.2D.4F.2D.3
   PERSISTENT IDENTITY RESYNCHRONIZATION */



   /* SFU SESSION REPORT V1.0H.2B.3B.3B.2B.5C.1
   EXACT PERSISTED IDENTITY VERIFICATION */

function lspHasPersistedReportIdentity(roomId, room) {

  if (
    !room ||
    lspLiveStateWriteBlocked ||
    lspLiveStateRetryPending ||
    !lspValidLiveReportSessionId(
      room.liveReportSessionId
    )
  ) {
    return false;
  }

  try {

    const id = String(roomId);
    const persisted = JSON.parse(lspLiveStateLastJson);

    if (
      !persisted ||
      typeof persisted !== "object" ||
      Array.isArray(persisted) ||
      !Object.hasOwn(persisted, id)
    ) {
      return false;
    }

    const row = persisted[id];

    return Boolean(
      lspValidateLiveStateRecord(id, row, Date.now()) &&
      row.ownerUid === String(room.ownerUid) &&
      row.liveStartTs === room.liveStartTs &&
      row.liveReportSessionId === room.liveReportSessionId &&
      (row.liveReportStartRequestId ?? null) ===
        (room.liveReportStartRequestId ?? null)
    );

  } catch {

    return false;

  }

}



function lspSyncPersistedReportIdentities() {

  let persisted;

  try {

    persisted = JSON.parse(lspLiveStateLastJson);

  } catch {

    return;

  }

  if (
    !persisted ||
    typeof persisted !== "object" ||
    Array.isArray(persisted)
  ) {
    return;
  }

  for (const [id, room] of rooms) {

    if (
      room.mediaMode !== "sfu" ||
      room.streamReady !== true ||
      !room.ownerUid ||
      !lspValidLiveReportSessionId(
        room.liveReportSessionId
      )
    ) {
      continue;
    }

    if (!Object.hasOwn(persisted, id)) {
      continue;
    }

    const row = persisted[id];

    if (
      !lspValidateLiveStateRecord(id, row, Date.now()) ||
      row.ownerUid !== String(room.ownerUid) ||
      row.liveStartTs !== room.liveStartTs ||
      row.liveReportSessionId !== room.liveReportSessionId ||

(row.liveReportStartRequestId ?? null) !==
(room.liveReportStartRequestId ?? null)
    ) {
      continue;
    }

    const host = io.sockets.sockets.get(
      room.broadcasterId
    );

    if (
      !host?.connected ||
      host.data.authenticated !== true ||
      String(host.data.uid) !== String(room.ownerUid) ||
      String(host.data.roomId) !== String(id)
    ) {
      continue;
    }

host.emit("sfu:session:identity", {
  version: 1,
  roomId: String(id),
  sessionId: room.liveReportSessionId,
  startedAt: room.liveStartTs,
  startRequestId:
    room.liveReportStartRequestId ?? null
});

  }

}


function lspLiveStateHeartbeat() {

  const now = Date.now();

  for (const [id, room] of rooms) {

    if (

      room.liveStartTs &&

      !room.streamReady &&

      Number.isSafeInteger(room.liveRecoverUntil) &&

      room.liveRecoverUntil <= now

    ) {

      closeRoom(id, "host_timeout");

    }
  }

  if (lspPersistLiveState() === true) {

    lspSyncPersistedReportIdentities();

  }

}
/* ==========================================
   LSP SERVER HARDENING V1.2B
   SOCIAL ATOMIC STORAGE & ROLLBACK
========================================== */

function loadSocial() {

  try {

    const data = JSON.parse(
      fs.readFileSync(
        SOCIAL_FILE,
        "utf8"
      )
    );

    if (!Array.isArray(data)) {

      throw new Error(
        "SOCIAL_INVALID_DATABASE"
      );

    }

    return data;

  } catch (error) {

    // Only initialize when file does not exist.

    if (error.code === "ENOENT") {
      return [];
    }

    console.error(
      "[SOCIAL STORAGE] Load failed:",
      error.name
    );

    // Never replace corrupted data
    // with an empty database.

    throw error;

  }

}


/* RESTORE LAST COMMITTED SNAPSHOT */

function lspSocialRestoreCommitted() {

  const data = JSON.parse(
    lspSocialCommittedJson
  );

  lpPosts.length = 0;

  for (const post of data) {

    lpPosts.push(post);

  }

}


/* UPDATE EXTERNAL COMMITTED SNAPSHOT */

function lspSocialReplaceCommitted(data) {

  if (!Array.isArray(data)) {

    throw new Error(
      "SOCIAL_INVALID_DATABASE"
    );

  }

  lspSocialCommittedJson =
    JSON.stringify(data);

  lspSocialRestoreCommitted();

}


/* ATOMIC SOCIAL STORAGE */

function saveSocial() {

  let temp;
  let fd;

  let renamed = false;

  try {

    const json = JSON.stringify(
      lpPosts,
      null,
      2
    );

    temp =
      SOCIAL_FILE +
      "." +
      crypto.randomUUID() +
      ".tmp";


    // Create isolated temporary file.

    fd = fs.openSync(
      temp,
      "wx",
      0o600
    );


    // Write complete JSON.

    fs.writeFileSync(
      fd,
      json,
      "utf8"
    );


    // Ensure file contents are synchronized.

    fs.fsyncSync(fd);

    fs.closeSync(fd);

    fd = undefined;


    // Atomic replacement.

    fs.renameSync(
      temp,
      SOCIAL_FILE
    );

    renamed = true;


    // Ensure directory entry is synchronized.

    const parent = fs.openSync(
      path.dirname(SOCIAL_FILE),
      "r"
    );

    try {

      fs.fsyncSync(parent);

    } finally {

      fs.closeSync(parent);

    }


    // Publish new committed snapshot.

    lspSocialCommittedJson = json;

    return true;


  } catch (error) {

    console.error(
      "[SOCIAL STORAGE]",
      error.name,
      error.code || ""
    );


    /* UNCERTAIN DURABILITY PROTECTION */

    if (renamed) {

      console.error(
        "[SOCIAL STORAGE] COMMIT_UNCERTAIN; restarting required"
      );

      // File replacement already happened.
      // Do not continue with an old RAM snapshot.

      process.exit(1);

      return false;

    }


    // Write failed before replacement.
    // Restore the last committed data.

    lspSocialRestoreCommitted();

    return false;


  } finally {

    if (fd !== undefined) {

      try {

        fs.closeSync(fd);

      } catch {}

    }


    if (temp) {

      try {

        fs.unlinkSync(temp);

      } catch {}

    }

  }

}

/* ==========================================
   LIVESTREAM PRO - GLOBAL DOMAIN CONFIG
========================================== */

const LSP_SITE_DEFAULT = "https://livestreampro.tv";

function normalizeLspOrigin(value) {
  try {
    const url = new URL(String(value || "").trim());

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return "";
    }

    return url.origin;

  } catch {
    return "";
  }
}

// Main website domain
const LSP_PUBLIC_URL =
  normalizeLspOrigin(process.env.LSP_PUBLIC_URL) ||
  LSP_SITE_DEFAULT;


const LSP_ALLOWED_ORIGINS = new Set(
  [
    LSP_PUBLIC_URL,
    "https://livestreampro.tv",
    "https://www.livestreampro.tv",

    ...String(process.env.LSP_ALLOWED_ORIGINS || "")
      .split(",")
  ]
    .map(normalizeLspOrigin)
    .filter(Boolean)
);

function isLspAllowedOrigin(origin) {
  return (
    typeof origin === "string" &&
    LSP_ALLOWED_ORIGINS.has(origin)
  );
}

/* ==========================================
   LSP NATIVE AUTHENTICATION V1.0
========================================== */

const lspNativeCors = require("./lsp-native-cors");

const LSP_NATIVE_AUTH_ENABLED =
  process.env.LSP_NATIVE_AUTH_ENABLED === "true";

const LSP_NATIVE_SOCKET_ENABLED =
  LSP_NATIVE_AUTH_ENABLED &&
  process.env.LSP_NATIVE_SOCKET_ENABLED === "true";

const LSP_NATIVE_SFU_ENABLED =
  LSP_NATIVE_SOCKET_ENABLED &&
  process.env.LSP_NATIVE_SFU_ENABLED === "true";

const LSP_NATIVE_API_ENABLED =
    LSP_NATIVE_AUTH_ENABLED &&
    process.env.LSP_NATIVE_API_ENABLED === "true";

const LSP_NATIVE_ACCOUNT_ENABLED =
    LSP_NATIVE_AUTH_ENABLED &&
    process.env.LSP_NATIVE_ACCOUNT_ENABLED === "true";

const lspNativeAccountPolicy = require(
    "./lsp-native-account-policy"
);

const lspNativeUploadPolicy = require(
    "./lsp-native-upload-policy"
);

const LSP_NATIVE_UPLOAD_ENABLED =
    LSP_NATIVE_AUTH_ENABLED &&
    process.env.LSP_NATIVE_UPLOAD_ENABLED === "true";

function lspIsNativeSocketOrigin(origin) {
  return origin === lspNativeCors.NATIVE_ORIGIN;
}

function lspIsAllowedSocketOrigin(origin) {
  if (lspIsNativeSocketOrigin(origin)) {
    return LSP_NATIVE_SOCKET_ENABLED;
  }

  return !origin || isLspAllowedOrigin(origin);
}

console.log("[LSP DOMAIN] Primary:", LSP_PUBLIC_URL);
console.log("[LSP DOMAIN] Allowed:", [...LSP_ALLOWED_ORIGINS]);




const app = express();
const server = http.createServer(app);

/* ==========================================
   LIVESTREAM PRO - SECURITY FIREWALL
========================================== */

const securityFirewall =
  require("./security-firewall");

// Render reverse proxy
app.set("trust proxy", 1);



/* ==========================================
   LIVESTREAM PRO
   CLOUDFLARE EDGE SECURITY V1.0
========================================== */

const LSP_EDGE_SECRET =
  process.env.LSP_EDGE_SECRET || "";

const LSP_EDGE_REQUIRED =
  process.env.LSP_EDGE_REQUIRED === "true";

const lspEdgeNet = require("net");

if (
  LSP_EDGE_REQUIRED &&
  LSP_EDGE_SECRET.length < 32
) {
  throw new Error(
    "[EDGE SECURITY] Invalid LSP_EDGE_SECRET"
  );
}

// Precompute expected hash
const lspEdgeExpectedHash = crypto
  .createHash("sha256")
  .update(LSP_EDGE_SECRET, "utf8")
  .digest();


/* ==========================================
   VERIFY CLOUDFLARE SECRET
========================================== */

function lspVerifyCloudflare(req) {

  const supplied =
    req.headers["x-lsp-edge-secret"];

  if (
    LSP_EDGE_SECRET.length < 32 ||
    typeof supplied !== "string" ||
    supplied.length > 256
  ) {
    return false;
  }

  const actual = crypto
    .createHash("sha256")
    .update(supplied, "utf8")
    .digest();

  return crypto.timingSafeEqual(
    actual,
    lspEdgeExpectedHash
  );

}


/* ==========================================
   TRUSTED CLOUDFLARE CLIENT IP
========================================== */

function lspGetClientIp(req) {

  if (lspVerifyCloudflare(req)) {

    const cfIP =
      req.headers["cf-connecting-ip"];

    if (
      typeof cfIP === "string" &&
      lspEdgeNet.isIP(cfIP)
    ) {
      return cfIP;
    }

  }

  return (
    req.ip ||
    req.socket?.remoteAddress ||
    "unknown"
  );

}



/* ==========================================
   IDS - TRUSTED CLIENT IP
========================================== */

function lspIDSClientIp(req) {

  if (!req) return null;

  if (!lspVerifyCloudflare(req)) {

    return null;

  }

  const ip =
    req.headers["cf-connecting-ip"];

  if (
    typeof ip !== "string" ||
    !lspEdgeNet.isIP(ip)
  ) {

    return null;

  }

  return ip;

}

/* ==========================================
   HTTP EDGE ACCESS CONTROL
========================================== */

app.use((req, res, next) => {

  // Preserve Render health checks
  if (
    req.path === "/healthz" &&
    ["GET", "HEAD"].includes(req.method)
  ) {
    return next();
  }

  const verified = lspVerifyCloudflare(req);

  if (LSP_EDGE_REQUIRED && !verified) {

securityIDS.record(

  "EDGE_DENIED",

  null

);

    res.setHeader("Cache-Control", "no-store");

    return res.status(403).json({
      ok: false,
      error: "EDGE_ACCESS_DENIED",
      message: "Access denied."
    });

  }

  next();

});




/* ==========================================
   IDS - HTTP THREAT MONITOR
========================================== */

securityIDS.installHttp(app, {

  getClientIp: lspIDSClientIp

});

console.log(
  "[IDS] HTTP monitoring enabled"
);



/* ==========================================
   NATIVE PUSH FEATURE FLAG V1.0
========================================== */

const lspNativePushPolicy = require(
    "./lsp-native-push-policy"
);

const LSP_NATIVE_PUSH_ENABLED =
    LSP_NATIVE_AUTH_ENABLED === true &&
    process.env.LSP_NATIVE_PUSH_ENABLED === "true";


securityFirewall.installHttp(app, {
  allowedOrigins: [...LSP_ALLOWED_ORIGINS],
  getClientIp: lspGetClientIp,

  allowScopedOrigin(req) {
    return lspNativeCors.isScopedNativeOrigin(req, {
      authEnabled: LSP_NATIVE_AUTH_ENABLED,
      sfuEnabled: LSP_NATIVE_SFU_ENABLED,
      apiEnabled: LSP_NATIVE_API_ENABLED,
      accountEnabled: LSP_NATIVE_ACCOUNT_ENABLED,
      uploadEnabled: LSP_NATIVE_UPLOAD_ENABLED,
      pushEnabled: LSP_NATIVE_PUSH_ENABLED
    });
  }
});




console.log(
  "[EDGE SECURITY]",
  LSP_EDGE_REQUIRED
    ? "ENFORCED"
    : "TEST MODE"
);



console.log("[FIREWALL] HTTP protection enabled");

/* ==========================================
   SOCKET.IO - DOMAIN CONFIGURATION
========================================== */

/* ==========================================
   NATIVE AUTHENTICATION CORS
========================================== */

if (LSP_NATIVE_AUTH_ENABLED) {
  app.use(
    lspNativeCors.createNativeCors({
      sfuEnabled: LSP_NATIVE_SFU_ENABLED,

      apiEnabled: LSP_NATIVE_API_ENABLED,

accountEnabled: LSP_NATIVE_ACCOUNT_ENABLED,
uploadEnabled: LSP_NATIVE_UPLOAD_ENABLED,
pushEnabled: LSP_NATIVE_PUSH_ENABLED,

      requireAuth(req, res, next) {
        return securityAuth.requireAuth(
          req,
          res,
          next
        );
      }
    })
  );
}


/* ==========================================
   SECURE SOCKET.IO SERVER
========================================== */

const io = new Server(server, {


cors: false,



  // Maximum incoming message: 1 MB
  maxHttpBufferSize: 1024 * 1024,

  pingInterval: 20000,
pingTimeout: 45000,

allowRequest: (req, callback) => {

  // Cloudflare Edge Authentication
  if (
    LSP_EDGE_REQUIRED &&
    !lspVerifyCloudflare(req)
  ) {
    return callback(
      "EDGE_ACCESS_DENIED",
      false
    );
  }

  // Origin validation
  const origin = req.headers.origin;

const allowed =
  lspIsAllowedSocketOrigin(origin);

  return callback(null, allowed);

}

});

/* ==========================================
   ENGINE.IO - EDGE REQUEST PROTECTION
========================================== */

io.engine.use((req, res, next) => {

  if (
    LSP_EDGE_REQUIRED &&
    !lspVerifyCloudflare(req)
  ) {

    return next(
      new Error("EDGE_ACCESS_DENIED")
    );

  }


  // LSP NATIVE SOCKET REQUEST ORIGIN GUARD V1.0

  const origin = req.headers.origin;

  if (!lspIsAllowedSocketOrigin(origin)) {
    return next(
      new Error("SOCKET_ORIGIN_DENIED")
    );
  }



  const sid = req._query?.sid;

  if (sid) {

    const client = io.engine.clients[sid];

    if (client) {

      const initialOrigin =
        client.request?.headers?.origin;

      const nativeSession =
        lspIsNativeSocketOrigin(initialOrigin);

      const nativeRequest =
        lspIsNativeSocketOrigin(origin);

      if (
        (nativeSession || nativeRequest) &&
        initialOrigin !== origin
      ) {
        return next(
          new Error("SOCKET_ORIGIN_MISMATCH")
        );
      }
    }
  }


  next();

});


/* ==========================================
   LSP SOCKET SCOPED CORS V1.0
========================================== */

const lspSocketCors = require("cors");

io.engine.use(
  lspSocketCors((req, callback) => {

    const origin = req.headers.origin;

    const allowed =
      Boolean(origin) &&
      lspIsAllowedSocketOrigin(origin);

    callback(null, {

      origin: allowed ? origin : false,

      methods: ["GET", "POST"],

      credentials:
        allowed &&
        LSP_NATIVE_SOCKET_ENABLED &&
        lspIsNativeSocketOrigin(origin),

      optionsSuccessStatus: 204

    });

  })
);



/* ==========================================
   SOCKET.IO FIREWALL
========================================== */


/* ==========================================
   IDS - SOCKET.IO THREAT MONITOR
========================================== */

securityIDS.installSocket(io, {

  getClientIp: lspIDSClientIp

});

console.log(
  "[IDS] Socket.IO monitoring enabled"
);


securityFirewall.installSocket(
  io,
  LSP_EDGE_REQUIRED
    ? {
        getClientIp: lspGetClientIp
      }
    : {}
);

console.log(
  "[FIREWALL] Socket.IO protection enabled"
);

console.log(
  "[INTRUSION DETECTION] V1.0 MONITOR MODE enabled"
);

/* ==========================================
   SOCKET.IO - ENGINE ERROR DIAGNOSTICS
========================================== */

io.engine.on("connection_error", err => {

  console.warn("[ENGINE.IO] Connection error", {
    code: err.code,
    message: err.message,
    context: err.context,
    transport: err.req?._query?.transport
  });

});



const activeUsers = new Map();




/* =========================================
   WHEEL8 - DAILY USER BET HISTORY
   RESET AT 00:00 VIETNAM TIME
========================================= */

let wheel8HistoryDayTs = null;

function cleanWheel8UserHistory(forceSave = false) {

  const todayStart = getTodayStartTsVN();
  const todayEnd = todayStart + 86400000;

  const isNewDay =
    wheel8HistoryDayTs !== null &&
    wheel8HistoryDayTs !== todayStart;

  // Không cần xử lý lại nếu vẫn cùng ngày
  if (!forceSave && wheel8HistoryDayTs === todayStart) {
    return;
  }

  const cleanedHistory = {};
  let changed = false;

  for (const [uid, list] of Object.entries(wheel8UserHistory || {})) {

    if (!Array.isArray(list)) {
      changed = true;
      continue;
    }

    // Chỉ giữ lịch sử thuộc ngày hôm nay
    const todayHistory = list.filter(item => {

      const ts = Number(item?.ts);

      return (
        Number.isFinite(ts) &&
        ts >= todayStart &&
        ts < todayEnd
      );

    });

    if (todayHistory.length !== list.length) {
      changed = true;
    }

    if (todayHistory.length > 0) {
      cleanedHistory[uid] = todayHistory;
    } else {
      changed = true;
    }

  }

/* ==========================================
   WHEEL8 HISTORY COMMIT BEFORE RAM UPDATE
========================================== */

if (changed || forceSave) {

  saveWheel8UserHistory(cleanedHistory);

}

wheel8UserHistory = cleanedHistory;

wheel8HistoryDayTs = todayStart;

  // Thông báo tới tất cả người chơi khi qua ngày mới
  if (isNewDay) {

    console.log("WHEEL8: RESET DAILY BET HISTORY");

    io.emit("wheel8-my-history-reset", {
      dayTs: todayStart
    });

  }

}

// Làm sạch lịch sử ngay khi server khởi động
cleanWheel8UserHistory();

// Kiểm tra ngày mới mỗi giây
setInterval(() => {

  try {

    cleanWheel8UserHistory();

  } catch (error) {

    console.error(
      "[WHEEL8 HISTORY CLEANUP]",
      error.name
    );

  }

}, 1000);




// ================================
// 🎡 LUCKY WHEEL 8 ENGINE
// ================================

// load history
let wheel8History = loadWheel8History()

// chỉ giữ 24h
const ONE_DAYS = 24 * 60 * 60 * 1000

wheel8History = wheel8History.filter(
  h => Date.now() - h.ts <= ONE_DAYS
)

saveWheel8History(wheel8History)


// ================================
// ROUND STATE
// ================================

const wheel8State = loadWheel8Round()

let wheel8RoundCounter = wheel8State.count || 0
let wheel8RoundDayTs   = wheel8State.dayTs || getTodayStartTsVN()

const wheel8TodayStart = getTodayStartTsVN()

// reset khi qua ngày
if(wheel8TodayStart !== wheel8RoundDayTs){

  wheel8RoundCounter = 0
  wheel8RoundDayTs = wheel8TodayStart

  saveWheel8Round({
    dayTs: wheel8RoundDayTs,
    count: wheel8RoundCounter
  })

}


// ================================
// SLOT TABLE
// ================================

const WHEEL8_SLOTS = [
  { m:5,  w:19.6 },
  { m:10, w:10 },
  { m:15, w:6.6 },
  { m:25, w:4 },
  { m:45, w:1 },
  { m:5,  w:19.6 },
  { m:5,  w:19.6 },
  { m:5,  w:19.6 }
];


// ================================
// CREATE ROUND
// ================================




/* =====================================
   WHEEL8 ADMIN PASSWORD AUTHENTICATION
===================================== */

const WHEEL8_ADMIN_ROOM = "wheel8-admin";
const WHEEL8_ADMIN_PASSWORD =
  process.env.WHEEL8_ADMIN_PASSWORD || "";

function wheel8PasswordMatches(password) {
  if (!WHEEL8_ADMIN_PASSWORD) return false;
  if (typeof password !== "string") return false;
  if (password.length > 256) return false;

  const provided = crypto
    .createHash("sha256")
    .update(password, "utf8")
    .digest();

  const expected = crypto
    .createHash("sha256")
    .update(WHEEL8_ADMIN_PASSWORD, "utf8")
    .digest();

  return crypto.timingSafeEqual(provided, expected);
}

function emitWheel8Admin(event, data) {
  io.to(WHEEL8_ADMIN_ROOM).emit(event, data);
}



/* ==========================================
   WHEEL8 V1.5D.2
   PROTECTED ROUND CREATION
========================================== */

function createWheel8Round(){

  const todayStart =
    getTodayStartTsVN();

  const reset =

    wheel8NeedReset ||

    todayStart !== wheel8RoundDayTs;


  const dayTs = reset
    ? todayStart
    : wheel8RoundDayTs;


  const count =
    (reset ? 0 : wheel8RoundCounter) + 1;


  if (
    !Number.isSafeInteger(count) ||
    count <= 0
  ) {

    throw new Error(
      "WHEEL8_ROUND_COUNTER_INVALID"
    );

  }

  const now = Date.now();


  /* PREPARE NEW ROUND */

  const round = {

    id: count,

    storageKey: crypto.randomUUID(),

    startAt: now,

    endAt: now + 35000,

    bets: [],

    slotPool: [0,0,0,0,0,0,0,0],

    hotSlot: crypto.randomInt(1, 9),

    hotSlotEmitted: false

  };


  /* PREPARE ROUND SECRET */

  const result = pickWheel8();

  round.secret = {

    slot: result.slot,

    multiplier: result.multiplier,

    hash: crypto

      .createHash("sha256")

      .update(
        round.id + ":" +
        result.slot + ":" +
        result.multiplier
      )

      .digest("hex")

  };


  /* ATOMIC ROUND COUNTER COMMIT */

  saveWheel8Round({

    dayTs,

    count

  });


  /* APPLY AFTER CONFIRMED COMMIT */

  wheel8RoundCounter = count;

  wheel8RoundDayTs = dayTs;

  wheel8NeedReset = false;


  /* START ROUND CLOCK AFTER COMMIT */

  round.startAt = Date.now();

  round.endAt = round.startAt + 35000;


  /* NOTIFY ADMIN */

  try {

    emitWheel8Admin(
      "admin-wheel8-secret",
      {

        roundId: round.id,

        slot: round.secret.slot,

        multiplier: round.secret.multiplier,

        hash: round.secret.hash,

        endAt: round.endAt

      }
    );

  } catch (error) {

    console.error(

      "[WHEEL8 ROUND NOTIFY]",

      error.name

    );

  }

  return round;

}



let wheel8Round = createWheel8Round()

let lastWheel8Result = null


/* ==========================================
   WHEEL8 TRANSACTION SAFETY V1.5B.2
   PROTECTED BET COMMIT ENGINE
========================================== */

let wheel8PendingBetCheck = null;


/* ==========================================
   WHEEL8 TRANSACTION SAFETY V1.5C
   PERSISTENT BET JOURNAL
========================================== */

function wheel8ReadJournal(user) {

  const journal = user?.wheel8PendingRound;

  if (journal === undefined) {
    return null;
  }

  /* VALIDATE JOURNAL STRUCTURE */

  if (
    !journal ||

    typeof journal.roundKey !== "string" ||

    !journal.roundKey ||

    !Number.isSafeInteger(journal.roundId) ||

    journal.roundId <= 0 ||

    !Array.isArray(journal.bets) ||

    !journal.bets.length
  ) {

    throw new Error("WHEEL8_INVALID_JOURNAL");

  }

  const ids = new Set();

  let total = 0;


  /* VALIDATE EVERY BET */

  for (const item of journal.bets) {

    if (
      !item ||

      typeof item.id !== "string" ||

      !item.id ||

      ids.has(item.id) ||

      !Number.isSafeInteger(item.slot) ||

      item.slot < 1 ||

      item.slot > 8 ||

      !Number.isSafeInteger(item.bet) ||

      item.bet <= 0
    ) {

      throw new Error(
        "WHEEL8_INVALID_JOURNAL_BET"
      );

    }

    ids.add(item.id);

    total += item.bet;

    if (!Number.isSafeInteger(total)) {

      throw new Error(
        "WHEEL8_JOURNAL_OVERFLOW"
      );

    }

  }


  /* VALIDATE LAST COMMIT MARKER */

  const last =
    journal.bets[journal.bets.length - 1];

  const marker =
    user.wheel8LastBetCommit;

  if (
    !marker ||

    marker.id !== last.id ||

    marker.roundKey !== journal.roundKey ||

    marker.roundId !== journal.roundId ||

    marker.slot !== last.slot ||

    marker.bet !== last.bet
  ) {

    throw new Error(
      "WHEEL8_JOURNAL_MARKER_MISMATCH"
    );

  }

  return {
    journal,
    total
  };

}


/* ==========================================
   VERIFY RAM AND PERSISTENT JOURNAL
========================================== */

function wheel8AssertJournalMatches(
  user,
  round,
  uid,
  entry = null
) {

  const parsed =
    wheel8ReadJournal(user);

  const expected =
    round.bets.filter(b => b.uid === uid);


  /* INCLUDE UNCONFIRMED RAM COMMIT */

  if (entry) {

    if (
      entry.uid !== uid ||

      entry.round !== round ||

      entry.roundKey !== round.storageKey ||

      entry.roundId !== round.id
    ) {

      throw new Error(
        "WHEEL8_PENDING_ROUND_MISMATCH"
      );

    }

    if (
      !expected.some(b => b.id === entry.id)
    ) {

      expected.push(entry);

    }

  }


  /* NO ACTIVE BETS */

  if (!expected.length) {

    if (
      parsed ||

      (
        round.storageKey &&

        user?.wheel8LastBetCommit?.roundKey ===
          round.storageKey
      )
    ) {

      throw new Error(
        "WHEEL8_UNEXPECTED_JOURNAL"
      );

    }

    return null;

  }


  /* VALIDATE ROUND IDENTITY */

  if (
    !parsed ||

    parsed.journal.roundKey !==
      round.storageKey ||

    parsed.journal.roundId !== round.id ||

    parsed.journal.bets.length !==
      expected.length
  ) {

    throw new Error(
      "WHEEL8_JOURNAL_RAM_MISMATCH"
    );

  }


  /* VERIFY ALL BET ENTRIES */

  for (
    let i = 0;
    i < expected.length;
    i++
  ) {

    const actual =
      parsed.journal.bets[i];

    const bet =
      expected[i];

    if (
      actual.id !== bet.id ||

      actual.slot !== bet.slot ||

      actual.bet !== bet.bet
    ) {

      throw new Error(
        "WHEEL8_JOURNAL_BET_MISMATCH"
      );

    }

  }

  return parsed;

}



/* APPLY CONFIRMED BET TO RAM */



/* ==========================================
   WHEEL8 V1.5F.1
   INTERRUPTED ROUND RECOVERY
========================================== */

let wheel8RecoveryReady = false;
let wheel8RecoveryAttempt = null;

function wheel8RecoveryJournalHash(journal) {
  return crypto.createHash("sha256")
    .update(
      JSON.stringify(
        journal.bets.map(b => [
          b.id,
          b.slot,
          b.bet
        ])
      )
    )
    .digest("hex");
}

function wheel8RecoverInterruptedRounds() {

  if (wheel8RecoveryReady) return true;

  try {

    if (
      process.env.LSP_WRITE_VERSION_ENFORCE_PILOT !== "true" ||
      !fs.existsSync(USERS_FILE)
    ) {
      throw new Error(
        "WHEEL8_RECOVERY_STORAGE_UNAVAILABLE"
      );
    }

    if (
      wheel8Round.bets.length ||
      wheel8PendingBetCheck
    ) {
      throw new Error(
        "WHEEL8_RECOVERY_ACTIVE_ROUND"
      );
    }

    const users = loadUsers();

    if (
      !users ||
      typeof users !== "object" ||
      Array.isArray(users)
    ) {
      throw new Error(
        "WHEEL8_RECOVERY_INVALID_USERS"
      );
    }

    const pending = new Map();

    for (const [uid, user] of Object.entries(users)) {

      const parsed = wheel8ReadJournal(user);

      if (!parsed) continue;

      const { journal, total } = parsed;

      if (
        user.wheel8LastSettlement?.roundKey === journal.roundKey ||
        user.wheel8LastRecovery?.roundKey === journal.roundKey
      ) {
        throw new Error(
          "WHEEL8_RECOVERY_JOURNAL_ALREADY_CLOSED"
        );
      }

      pending.set(uid, {

        uid,

        roundKey: journal.roundKey,

        roundId: journal.roundId,

        lastBetId:
          journal.bets[journal.bets.length - 1].id,

        amount: total,

        journalHash:
          wheel8RecoveryJournalHash(journal)

      });

    }

    if (!wheel8RecoveryAttempt && pending.size) {

      wheel8RecoveryAttempt = {

        id: crypto.randomUUID(),

        at: Date.now(),

        entries: [...pending.values()]

      };

    }

    const attempt = wheel8RecoveryAttempt;

    if (attempt) {

      let confirmed = 0;

      for (const entry of attempt.entries) {

        const user = users[entry.uid];

        if (!user?.profile) {
          throw new Error(
            "WHEEL8_RECOVERY_ACCOUNT_MISSING"
          );
        }

        const marker = user.wheel8LastRecovery;

        if (marker?.id === attempt.id) {

          if (
            pending.has(entry.uid) ||
            marker.roundKey !== entry.roundKey ||
            marker.roundId !== entry.roundId ||
            marker.lastBetId !== entry.lastBetId ||
            marker.amount !== entry.amount ||
            marker.journalHash !== entry.journalHash ||
            marker.at !== attempt.at
          ) {
            throw new Error(
              "WHEEL8_RECOVERY_MARKER_MISMATCH"
            );
          }

          confirmed++;

          continue;

        }

        const current = pending.get(entry.uid);

        if (
          !current ||
          current.roundKey !== entry.roundKey ||
          current.roundId !== entry.roundId ||
          current.lastBetId !== entry.lastBetId ||
          current.amount !== entry.amount ||
          current.journalHash !== entry.journalHash
        ) {
          throw new Error(
            "WHEEL8_RECOVERY_JOURNAL_CHANGED"
          );
        }

      }

      if (
        confirmed > 0 &&
        confirmed !== attempt.entries.length
      ) {
        throw new Error(
          "WHEEL8_RECOVERY_PARTIAL_COMMIT"
        );
      }

      if (
        pending.size !==
        attempt.entries.length - confirmed
      ) {
        throw new Error(
          "WHEEL8_RECOVERY_UNEXPECTED_JOURNAL"
        );
      }

      if (!confirmed) {

        for (const entry of attempt.entries) {

          const user = users[entry.uid];

          const balance = user.profile.coins;

          if (
            !Number.isSafeInteger(balance) ||
            balance < 0 ||
            !Number.isSafeInteger(balance + entry.amount)
          ) {
            throw new Error(
              "WHEEL8_RECOVERY_INVALID_BALANCE"
            );
          }

          user.profile.coins =
            balance + entry.amount;

          user.wheel8LastRecovery = {

            id: attempt.id,

            roundKey: entry.roundKey,

            roundId: entry.roundId,

            lastBetId: entry.lastBetId,

            amount: entry.amount,

            journalHash: entry.journalHash,

            at: attempt.at

          };

          delete user.wheel8PendingRound;

        }

        saveUsers(users, true, true);

      }

    }

    wheel8RecoverSettlementHistory(users);

    wheel8RestorePendingDoubles(users);

    wheel8RecoveryReady = true;

    wheel8RecoveryAttempt = null;

    console.log("[WHEEL8 RECOVERY READY]", {

      accounts: attempt?.entries.length || 0

    });

    for (const entry of attempt?.entries || []) {

      try {

        emitCoinUpdate(entry.uid, users);

      } catch (error) {

        console.error(
          "[WHEEL8 RECOVERY NOTIFY]",
          error.name
        );

      }

    }

    return true;

  } catch (error) {

    console.error(
      "[WHEEL8 RECOVERY PAUSED]",
      error.code || error.message
    );

    return false;

  }

}



function wheel8ApplyCommittedBet(entry) {

  const round = wheel8Round;

  if (
    round !== entry.round ||
    round.storageKey !== entry.roundKey
  ) {
    throw new Error("WHEEL8_ROUND_CHANGED");
  }

  const existing = round.bets.find(
    b => b.id === entry.id
  );

  if (existing) {

    if (
      existing.uid !== entry.uid ||
      existing.slot !== entry.slot ||
      existing.bet !== entry.bet
    ) {
      throw new Error("WHEEL8_BET_ID_MISMATCH");
    }

    return;

  }

  const index = entry.slot - 1;

  const userSlots = [
    ...(
      round.userBets?.[entry.uid] ||
      Array(8).fill(0)
    )
  ];

  const pool = [...round.slotPool];

  const userTotal =
    userSlots[index] + entry.bet;

  const poolTotal =
    pool[index] + entry.bet;

  if (
    !Number.isSafeInteger(userTotal) ||
    userTotal < 0 ||

    !Number.isSafeInteger(poolTotal) ||
    poolTotal < 0
  ) {
    throw new Error("WHEEL8_RAM_BET_INVALID");
  }

  userSlots[index] = userTotal;
  pool[index] = poolTotal;

  round.userBets = {
    ...round.userBets,
    [entry.uid]: userSlots
  };

  round.slotPool = pool;

  round.bets.push({
    id: entry.id,
    uid: entry.uid,
    slot: entry.slot,
    bet: entry.bet
  });

}


/* REALTIME SYNCHRONIZATION */

function wheel8PublishBetState(entry, users) {

  try {

    emitCoinUpdate(entry.uid, users);

    io.emit(
      "wheel8-pool-update",
      wheel8Round.slotPool
    );

    emitToUser(
      entry.uid,
      "wheel8-my-bets",
      wheel8Round.userBets?.[entry.uid] ||
      Array(8).fill(0)
    );

    emitWheel8Admin(
      "admin-wheel8-bets-update",
      getAdminWheel8Data(users)
    );

  } catch (error) {

    console.error(
      "[WHEEL8 BET SYNC]",
      error.name
    );

  }

}


/* VERIFY UNCERTAIN COMMIT */

function wheel8ResolvePendingBet() {

  const entry = wheel8PendingBetCheck;

  if (!entry) return true;

  try {

    if (
      !fs.existsSync(USERS_FILE) ||

      wheel8Round !== entry.round ||

      wheel8Round.storageKey !== entry.roundKey
    ) {
      return false;
    }

    const latest = loadUsers();

    const account = latest[entry.uid];

    if (!account?.profile) {
      return false;
    }

    const marker =
      account.wheel8LastBetCommit;

    const markerId =
      marker?.id ?? null;

    if (markerId === entry.id) {

      if (
        marker.roundKey !== entry.roundKey ||

        marker.roundId !== entry.roundId ||

        marker.slot !== entry.slot ||

        marker.bet !== entry.bet
      ) {
        return false;
      }


      entry.committed = true;


      /* VERIFY PERSISTENT JOURNAL */

      wheel8AssertJournalMatches(
        account,
        entry.round,
        entry.uid,
        entry
      );


      /* APPLY CONFIRMED BET */

      wheel8ApplyCommittedBet(entry);

      entry.applied = true;

    } else if (

      entry.committed ||

      markerId !== entry.previousId

    ) {

      return false;

    } else {

      /* VERIFY PREVIOUS JOURNAL */

      wheel8AssertJournalMatches(
        account,
        entry.round,
        entry.uid
      );

    }


    wheel8PendingBetCheck = null;

    wheel8PublishBetState(entry, latest);

    return true;

  } catch (error) {

    console.error(
      "[WHEEL8 BET RECONCILE]",
      error.name
    );

    return false;

  }

}


/* BACKGROUND RECONCILIATION */

setInterval(() => {

  if (wheel8PendingBetCheck) {

    wheel8ResolvePendingBet();

  }

}, 1000).unref();



function pickWheel8(){

const total = WHEEL8_SLOTS.reduce((s,x)=>s+x.w,0)

let r = Math.random()*total

for(let i=0;i<WHEEL8_SLOTS.length;i++){

const s = WHEEL8_SLOTS[i]

if((r-=s.w)<=0){
return {
slot:i+1,
multiplier:s.m
}
}

}

return {slot:1,multiplier:5}

}



/* ==========================================
   WHEEL8 - PREPARE FINAL STOP
========================================== */

function w8PrepareFinalStop(round) {
  if (!round || round.finalStop) return;

  let winSlots;
  let multiplier;
  let specialEvent = false;

  if (round.forcedEvent === "x5-all") {
    specialEvent = true;
    winSlots = [1, 6, 7, 8];
    multiplier = 5;

  } else if (round.forcedEvent === "x45-all") {
    specialEvent = true;
    winSlots = [2, 3, 4, 5];
    multiplier = 45;

  } else if (round.secret.overridden) {
    winSlots = [round.secret.slot];
    multiplier = round.secret.multiplier;

  } else if (Math.random() < 0.0001) {
    specialEvent = true;

    if (Math.random() < 0.5) {
      winSlots = [1, 6, 7, 8];
      multiplier = 5;
    } else {
      winSlots = [2, 3, 4, 5];
      multiplier = 45;
    }

  } else {
    winSlots = [round.secret.slot];
    multiplier = round.secret.multiplier;
  }


/* ==========================================
   WHEEL8 - LAST SECOND TWIST
   Server quyết định cả kết quả và hiệu ứng
========================================== */

const targetSlot = Number(winSlots[0]);

// -1: lùi một ô
//  0: đứng im
//  1: tiến một ô
const finalMove =
  crypto.randomInt(3) - 1;

// Vị trí dừng ở mốc còn 1 giây.
// Sau finalMove sẽ luôn tới đúng targetSlot.
const preStopSlot =
  ((targetSlot - finalMove - 1 + 8) % 8) + 1;

round.finalStop = {
  winSlots,
  multiplier,
  specialEvent,
  finalMove,
  preStopSlot
};




io.emit("wheel8-final-stop", {

  roundId: round.id,

  // Kết quả thật, vẫn từ server
  targetSlot: winSlots[0],

  winSlots: [...winSlots],

  endAt: round.endAt,

  // Hiệu ứng kịch tính cuối phiên
  preStopSlot,
  finalMove

});



}




// ================================
// ⏱ WHEEL8 TIMER REALTIME
// ================================

let w8LastTimerValue = null;

setInterval(() => {
  const remainingMs =
    Math.max(0, wheel8Round.endAt - Date.now());

  const remain = Math.max(
    0,
    Math.ceil(remainingMs / 1000)
  );

  // Phát timer khi số giây thay đổi
  if (remain !== w8LastTimerValue) {
    w8LastTimerValue = remain;
    io.emit("wheel8-timer", remain);
  }


// ==========================================
// HOT SLOT - TRIGGER AT 25 SECONDS
// ==========================================

if (
  remainingMs <= 25000 &&
  remainingMs > 0 &&
  !wheel8Round.hotSlotEmitted
) {
  wheel8Round.hotSlotEmitted = true;

  io.emit("wheel8-hot-slot", {
    roundId: wheel8Round.id,
    slot: wheel8Round.hotSlot
  });
}




  // Khóa kết quả trước khi bắt đầu giảm tốc
  if (
    remainingMs <= 5000 &&
    remainingMs > 0 &&
    !wheel8Round.finalStop
  ) {
    w8PrepareFinalStop(wheel8Round);
  }
}, 100);



// ================================
// 🎯 WHEEL8 PREDICTION
// ================================
function generateWheel8Prediction(){

  const arr = []

  while(arr.length < 3){

    const s = Math.floor(Math.random()*8)+1

    if(!arr.includes(s)){
      arr.push(s)
    }

  }

  return arr

}



/* ==========================================
   WHEEL8 - DOUBLE OR NOTHING ENGINE
========================================== */

const W8_DOUBLE_TIMEOUT = 60000;




/* ==========================================
   WHEEL8 TRANSACTION SAFETY V1.5E.1
   PROTECTED DOUBLE REWARD ENGINE
========================================== */

const wheel8PendingDouble = new Map();


/* ==========================================
   STABLE DOUBLE OFFER IDENTITY
========================================== */

function wheel8DoubleOfferId(uid, offer) {

  if (
    !offer ||

    !Number.isSafeInteger(offer.roundId) ||

    offer.roundId <= 0 ||

    !Number.isSafeInteger(offer.profit) ||

    offer.profit <= 0 ||

    !Number.isSafeInteger(offer.expiresAt) ||

    offer.expiresAt <= 0
  ) {

    throw new Error(
      "WHEEL8_INVALID_DOUBLE_OFFER"
    );

  }

  if (
    typeof offer.offerId === "string" &&
    offer.offerId
  ) {

    return offer.offerId;

  }

  if (offer.offerId !== undefined) {

    throw new Error(
      "WHEEL8_INVALID_DOUBLE_ID"
    );

  }


  /* SUPPORT LEGACY DOUBLE OFFERS */

  return "legacy:" + crypto

    .createHash("sha256")

    .update(
      JSON.stringify([
        uid,
        offer.roundId,
        offer.expiresAt,
        offer.profit
      ])
    )

    .digest("hex");

}


/* ==========================================
   VERIFY DOUBLE COMMIT STATE
========================================== */



/* ==========================================
   WHEEL8 V1.5F.2 — DURABLE DOUBLE INTENT
========================================== */

function wheel8DoubleIntentRecord(entry) {

  return {

    version: 1,

    id: entry.id,

    uid: entry.uid,

    offerId: entry.offerId,

    roundId: entry.roundId,

    expiresAt: entry.expiresAt,

    profit: entry.profit,

    previousId: entry.previousId,

    action: entry.action,

    color: entry.color,

    win: entry.win,

    reward: entry.reward,

    completedAt: entry.completedAt

  };

}


/* VALIDATE PERSISTENT DECISION */

function wheel8ReadDoubleIntent(uid, user) {

  const record = user?.wheel8DoubleIntent;

  if (record === undefined) return null;

  if (

    !record ||

    typeof record !== "object" ||

    Array.isArray(record) ||

    record.version !== 1 ||

    record.uid !== uid ||

    typeof record.id !== "string" ||

    !record.id ||

    !(
      record.previousId === null ||
      (
        typeof record.previousId === "string" &&
        record.previousId
      )
    ) ||

    record.previousId === record.id ||

    !["keep", "red", "black"].includes(record.action) ||

    !Number.isSafeInteger(record.completedAt) ||

    record.completedAt <= 0 ||

    !Number.isSafeInteger(record.reward) ||

    record.reward < 0

  ) {

    throw new Error(
      "WHEEL8_DOUBLE_INTENT_INVALID"
    );

  }

  const keep = record.action === "keep";

  if (

    (keep && record.color !== null) ||

    (
      !keep &&
      !["red", "black"].includes(record.color)
    ) ||

    record.win !== (
      !keep && record.action === record.color
    ) ||

    record.reward !== (
      keep
        ? record.profit
        : record.win
          ? record.profit * 2
          : 0
    )

  ) {

    throw new Error(
      "WHEEL8_DOUBLE_INTENT_OUTCOME_MISMATCH"
    );

  }

  const entry = {

    ...wheel8DoubleIntentRecord(record),

    committed: false,

    durable: true

  };

  if (
    wheel8DoubleCheckEntry(user, entry) !== "pending"
  ) {

    throw new Error(
      "WHEEL8_DOUBLE_INTENT_STATE_CONFLICT"
    );

  }

  return entry;

}


/* VERIFY PERSISTENT DECISION IDENTITY */

function wheel8AssertDoubleIntent(uid, user, entry) {

  const stored =
    wheel8ReadDoubleIntent(uid, user);

  if (!stored) {

    throw new Error(
      "WHEEL8_DOUBLE_INTENT_MISSING"
    );

  }

  const expected =
    wheel8DoubleIntentRecord(entry);

  for (const key of Object.keys(expected)) {

    if (stored[key] !== expected[key]) {

      throw new Error(
        "WHEEL8_DOUBLE_INTENT_CHANGED"
      );

    }

  }

  entry.durable = true;

}


/* PERSIST BEFORE WALLET CREDIT */

function wheel8EnsureDoubleIntent(users, uid, entry) {

  const user = users[uid];

  if (user.wheel8DoubleIntent !== undefined) {

    wheel8AssertDoubleIntent(
      uid,
      user,
      entry
    );

    return users;

  }

  if (entry.durable) {

    throw new Error(
      "WHEEL8_DOUBLE_INTENT_LOST"
    );

  }

  user.wheel8DoubleIntent =
    wheel8DoubleIntentRecord(entry);

  try {

    saveUsers(users, true, true);

  } catch (error) {

    users = loadUsers();

    if (users[uid]?.wheel8DoubleIntent === undefined) {

      throw error;

    }

  }

  wheel8AssertDoubleIntent(
    uid,
    users[uid],
    entry
  );

  return users;

}


/* RESTORE DURABLE DECISIONS AFTER RESTART */

function wheel8RestorePendingDoubles(users) {

  const restored = new Map();

  for (const [uid, user] of Object.entries(users)) {

    const entry =
      wheel8ReadDoubleIntent(uid, user);

    if (entry) {

      restored.set(uid, entry);

    }

  }

  if (wheel8PendingDouble.size) {

    throw new Error(
      "WHEEL8_DOUBLE_RECOVERY_ACTIVE"
    );

  }

  for (const [uid, entry] of restored) {

    wheel8PendingDouble.set(uid, entry);

  }

  console.log("[WHEEL8 DOUBLE RECOVERY READY]", {

    pending: restored.size

  });

}



function wheel8DoubleCheckEntry(user, entry) {

  const offer =
    user?.wheel8DoubleOffer;

  if (
    !user?.profile ||

    wheel8DoubleOfferId(
      entry.uid,
      offer
    ) !== entry.offerId ||

    offer.roundId !== entry.roundId ||

    offer.profit !== entry.profit ||

    offer.expiresAt !== entry.expiresAt
  ) {

    throw new Error(
      "WHEEL8_DOUBLE_OFFER_CHANGED"
    );

  }

  const marker =
    user.wheel8LastDoubleCommit;


  /* ALREADY COMMITTED */

  if (marker?.id === entry.id) {

    if (

      user.wheel8DoubleIntent !== undefined ||

      marker.offerId !== entry.offerId ||

      marker.roundId !== entry.roundId ||

      marker.action !== entry.action ||

      marker.color !== entry.color ||

      marker.win !== entry.win ||

      marker.profit !== entry.profit ||

      marker.reward !== entry.reward ||

      marker.completedAt !== entry.completedAt ||

      offer.status !== "completed" ||

      offer.action !== entry.action ||

      offer.color !== entry.color ||

      offer.win !== entry.win ||

      offer.reward !== entry.reward ||

      offer.completedAt !== entry.completedAt

    ) {

      throw new Error(
        "WHEEL8_DOUBLE_MARKER_MISMATCH"
      );

    }

    return "committed";

  }


  /* REJECT UNEXPECTED STATE */

  if (

    entry.committed ||

    offer.status !== "pending" ||

    (marker?.id ?? null) !==
      entry.previousId

  ) {

    throw new Error(
      "WHEEL8_DOUBLE_COMMIT_CONFLICT"
    );

  }

  return "pending";

}


/* ==========================================
   PUBLISH CONFIRMED DOUBLE RESULT
========================================== */

function wheel8PublishDouble(entry, users) {

  const result = {

    ok: true,

    offerId: entry.offerId,

    roundId: entry.roundId,

    action: entry.action,

    color: entry.color,

    win: entry.win,

    profit: entry.profit,

    reward: entry.reward

  };

  wheel8PendingDouble.delete(entry.uid);

  try {

    emitCoinUpdate(
      entry.uid,
      users
    );

    emitToUser(
      entry.uid,
      "wheel8-double-result",
      result
    );

  } catch (error) {

    console.error(

      "[WHEEL8 DOUBLE NOTIFY]",

      error.name

    );

  }

  return result;

}


/* ==========================================
   DOUBLE COMMIT RECONCILIATION
========================================== */

function wheel8ResolvePendingDouble(uid) {

  const entry =
    wheel8PendingDouble.get(uid);

  if (!entry) return null;

  try {

    if (

      process.env.LSP_WRITE_VERSION_ENFORCE_PILOT
        !== "true" ||

      !fs.existsSync(USERS_FILE)

    ) {

      throw new Error(
        "WHEEL8_STORAGE_UNAVAILABLE"
      );

    }

    let users = loadUsers();

    let user = users[uid];


    /* CHECK EXISTING COMMIT */

    if (

      wheel8DoubleCheckEntry(
        user,
        entry
      ) === "committed"

    ) {

      return wheel8PublishDouble(
        entry,
        users
      );

    }


    /* ==========================================
       PERSIST DECISION BEFORE WALLET CREDIT
    ========================================== */

    users = wheel8EnsureDoubleIntent(
      users,
      uid,
      entry
    );

    user = users[uid];


    /* VALIDATE CURRENT BALANCE */

    const balance =
      user.profile.coins;

    if (

      !Number.isSafeInteger(balance) ||

      balance < 0 ||

      !Number.isSafeInteger(
        balance + entry.reward
      )

    ) {

      throw new Error(
        "WHEEL8_DOUBLE_BALANCE_INVALID"
      );

    }


    /* PREPARE WALLET CREDIT */

    user.profile.coins =
      balance + entry.reward;


    /* COMPLETE DOUBLE OFFER */

    Object.assign(

      user.wheel8DoubleOffer,

      {

        offerId: entry.offerId,

        status: "completed",

        action: entry.action,

        color: entry.color,

        win: entry.win,

        reward: entry.reward,

        completedAt: entry.completedAt

      }

    );


    /* PERSIST DOUBLE COMMIT MARKER */

    user.wheel8LastDoubleCommit = {

      id: entry.id,

      offerId: entry.offerId,

      roundId: entry.roundId,

      action: entry.action,

      color: entry.color,

      win: entry.win,

      profit: entry.profit,

      reward: entry.reward,

      completedAt: entry.completedAt

    };


    /* ==========================================
       CLOSE DURABLE DOUBLE INTENT
       WITH WALLET COMMIT
    ========================================== */

    delete user.wheel8DoubleIntent;


    /* ATOMIC COMMIT */

    try {

      saveUsers(users, true, true);

      entry.committed = true;

    } catch (error) {

      /* VERIFY AFTER UNCERTAIN WRITE */

      users = loadUsers();

      if (

        wheel8DoubleCheckEntry(
          users[uid],
          entry
        ) !== "committed"

      ) {

        throw error;

      }

    }


    /* PUBLISH CONFIRMED RESULT */

    return wheel8PublishDouble(
      entry,
      users
    );

  } catch (error) {

    console.error(

      "[WHEEL8 DOUBLE PAUSED]",

      error.code || error.message

    );

    return {

      ok: false,

      message: "Reward verification pending"

    };

  }

}


/* ==========================================
   INITIAL DOUBLE REWARD REQUEST
========================================== */

function settleWheel8Double(
  uid,
  action,
  expectedOfferId
) {

  if (
    !["keep", "red", "black"].includes(action)
  ) {

    return {

      ok: false,

      message: "Invalid selection"

    };

  }

  /* ==========================================
     WHEEL8 V1.5F.1 — RECOVERY GUARD
  ========================================== */

  if (!wheel8RecoverInterruptedRounds()) {

    return {

      ok: false,

      message: "Wallet recovery pending"

    };

  }

  try {

    if (

      process.env.LSP_WRITE_VERSION_ENFORCE_PILOT
        !== "true" ||

      !fs.existsSync(USERS_FILE)

    ) {

      throw new Error(
        "WHEEL8_STORAGE_UNAVAILABLE"
      );

    }


    /* REUSE AN EXISTING DECISION */

    const pending =
      wheel8PendingDouble.get(uid);

    if (pending) {

      if (

        expectedOfferId !== undefined &&

        expectedOfferId !== pending.offerId

      ) {

        return {

          ok: false,

          message: "Reward changed"

        };

      }

      return wheel8ResolvePendingDouble(uid);

    }


    /* LOAD CURRENT OFFER */

    const users = loadUsers();

    const user = users[uid];

    const offer =
      user?.wheel8DoubleOffer;

    if (!user?.profile || !offer) {

      return {

        ok: false,

        message: "No pending reward"

      };

    }

    const offerId =
      wheel8DoubleOfferId(uid, offer);


    /* VERIFY REQUEST IDENTITY */

    if (

      expectedOfferId !== undefined &&

      expectedOfferId !== offerId

    ) {

      return {

        ok: false,

        message: "Reward changed"

      };

    }


/* ==========================================
   WHEEL8 V1.5E.2
   IDEMPOTENT DOUBLE RESULT REPLAY
========================================== */

/* RECOVER AN EXISTING DURABLE DECISION */

if (user.wheel8DoubleIntent !== undefined) {

  const entry =
    wheel8ReadDoubleIntent(uid, user);

  wheel8PendingDouble.set(
    uid,
    entry
  );

  return wheel8ResolvePendingDouble(uid);

}


if (offer.status !== "pending") {

  const marker =
    user.wheel8LastDoubleCommit;

  if (

    expectedOfferId === offerId &&

    marker?.offerId === offerId &&

    typeof marker.id === "string" &&

    marker.id &&

    wheel8DoubleCheckEntry(user, {

      ...marker,

      uid,

      expiresAt: offer.expiresAt,

      committed: true

    }) === "committed"

  ) {

    return {

      ok: true,

      offerId,

      roundId: marker.roundId,

      action: marker.action,

      color: marker.color,

      win: marker.win,

      profit: marker.profit,

      reward: marker.reward

    };

  }

  return {

    ok: false,

    message: "No pending reward"

  };

}


    /* EXPIRED OFFER — AUTO KEEP */

    if (Date.now() >= offer.expiresAt) {

      action = "keep";

    }


    /* FREEZE REWARD OUTCOME */

    let color = null;

    let win = false;

    let reward = offer.profit;

    if (action !== "keep") {

      color = crypto.randomInt(2) === 0

        ? "red"

        : "black";

      win = action === color;

      reward = win
        ? offer.profit * 2
        : 0;

    }


    /* SAFE INTEGER VALIDATION */

    const balance =
      user.profile.coins;

    if (

      !Number.isSafeInteger(reward) ||

      reward < 0 ||

      !Number.isSafeInteger(balance) ||

      balance < 0 ||

      !Number.isSafeInteger(
        balance + reward
      )

    ) {

      return {

        ok: false,

        message: "Invalid reward balance"

      };

    }


    /* REGISTER FROZEN DECISION */

    wheel8PendingDouble.set(uid, {

      id: crypto.randomUUID(),

      uid,

      offerId,

      roundId: offer.roundId,

      expiresAt: offer.expiresAt,

      profit: offer.profit,

      previousId:
        user.wheel8LastDoubleCommit?.id ?? null,

      action,

      color,

      win,

      reward,

      completedAt: Date.now(),

      committed: false

    });


    /* EXECUTE PROTECTED COMMIT */

    return wheel8ResolvePendingDouble(uid);

  } catch (error) {

    console.error(

      "[WHEEL8 DOUBLE ERROR]",

      error.code || error.message

    );

    return {

      ok: false,

      message: "Wallet temporarily unavailable"

    };

  }

}


/* ==========================================
   DOUBLE COMMIT RETRY TIMER
========================================== */

setInterval(() => {

  if (!wheel8RecoveryReady) return;

  for (const uid of wheel8PendingDouble.keys()) {

    wheel8ResolvePendingDouble(uid);

  }

}, 1000).unref();


/* ==========================================
   EXPIRED DOUBLE OFFERS
   PROTECTED AUTOMATIC KEEP
========================================== */

setInterval(() => {

  try {

    const users = loadUsersReadOnly();

    for (const [uid, user] of Object.entries(users)) {

      const offer =
        user?.wheel8DoubleOffer;

      if (

        offer?.status === "pending" &&

        Date.now() >= offer.expiresAt

      ) {

        const offerId =
          wheel8DoubleOfferId(uid, offer);

        settleWheel8Double(

          uid,

          "keep",

          offerId

        );

      }

    }

  } catch (error) {

    console.error(

      "[WHEEL8 DOUBLE EXPIRY]",

      error.name

    );

  }

}, 15000);


/* ==========================================
   WHEEL8 TRANSACTION SAFETY V1.5D.1
   ATOMIC WALLET SETTLEMENT ENGINE
========================================== */

function wheel8BuildSettlementTotals(round) {

  const result = round.finalStop;

  if (
    !result ||
    !Array.isArray(result.winSlots) ||
    !result.winSlots.length ||

    new Set(result.winSlots).size !==
      result.winSlots.length ||

    result.winSlots.some(
      s => !Number.isSafeInteger(s) ||
      s < 1 ||
      s > 8
    )
  ) {

    throw new Error("WHEEL8_INVALID_RESULT");

  }

  const totals = new Map();

  const ids = new Set();

  for (const b of round.bets) {

    if (
      !b.id ||
      ids.has(b.id) ||
      !b.uid ||

      !Number.isSafeInteger(b.slot) ||
      b.slot < 1 ||
      b.slot > 8 ||

      !Number.isSafeInteger(b.bet) ||
      b.bet <= 0
    ) {

      throw new Error("WHEEL8_INVALID_RAM_BET");

    }

    ids.add(b.id);

    const item = totals.get(b.uid) || {

      totalBet: 0,
      totalWin: 0,
      lastBetId: null

    };

    const win = result.winSlots.includes(b.slot)
      ? b.bet * WHEEL8_SLOTS[b.slot - 1].m
      : 0;

    item.totalBet += b.bet;

    item.totalWin += win;

    item.lastBetId = b.id;

    if (
      !Number.isSafeInteger(win) ||
      win < 0 ||

      !Number.isSafeInteger(item.totalBet) ||

      !Number.isSafeInteger(item.totalWin)
    ) {

      throw new Error(
        "WHEEL8_SETTLEMENT_OVERFLOW"
      );

    }

    totals.set(b.uid, item);

  }

  return totals;

}


/* ==========================================
   PROTECTED WALLET SETTLEMENT
========================================== */



/* ==========================================
   WHEEL8 V1.5F.3
   FREEZE ROUND HISTORY
========================================== */

function wheel8FreezeRoundHistory(round, users) {

  const {
    winSlots,
    multiplier,
    specialEvent
  } = round.finalStop;

  const resultSlot = winSlots[0] || 1;



if (!round.finalResult) {

  // =======================
  // 🏆 TOP WINNERS
  // =======================

  const winMap = {};

  round.bets.forEach(o => {

    let win = 0;

    if (winSlots.includes(o.slot)) {

      const slotMulti =
        WHEEL8_SLOTS[o.slot - 1].m;

      win = o.bet * slotMulti;

    }

    if (win > 0) {

      const user = users[o.uid];

      let displayName = "???";

      if (user?.profile?.showTopName) {

        displayName = user.profile.name;

      }

      if (!winMap[o.uid]) {

        winMap[o.uid] = {
          uid: o.uid,
          name: displayName,
          win: 0
        };

      }

      winMap[o.uid].win += win;

    }

  });


  // =======================
  // 🤖 BOT CONFIG
  // =======================

  const botNames = [
    "???", "???", "???",
    "???", "???", "???"
  ];


  function fakeWin(winSlots) {

    let totalWin = 0;

    const isEvent = winSlots.length > 1;


    // EVENT — MULTI SLOT

    if (isEvent) {

      const betCount =
        Math.floor(Math.random() * 3) + 2;

      for (let i = 0; i < betCount; i++) {

        const slotIndex =
          Math.floor(
            Math.random() * WHEEL8_SLOTS.length
          ) + 1;

        const slot =
          WHEEL8_SLOTS[slotIndex - 1];

        const m = slot.m;

        let betList;

        if (m === 5) {

          betList = [
            500,600,700,800,900,1000,
            1100,1200,1300,1400,1500,
            1600,1700,1800,1900,2000,
            2100,2200,2300,2400,2500,
            2600,2700,2800,2900,3000,
            3100,3200,3300,3400,3500,
            3600,3700,3800,3900,4000,
            4500,5000,5500,6000
          ];

        } else if (m === 10 || m === 15) {

          betList = [
            800,900,1000,1100,1200,
            1300,1400,1500,1600,1700,
            1800,1900,2000,2100,2200,
            2300,2400,2500,2600,2700,
            2800,2900,3000
          ];

        } else if (m === 25) {

          betList = [
            400,500,600,700,800,900,
            1000,1100,1200,1300,
            1400,1500,1600,1700,
            1800,1900,2000
          ];

        } else if (m === 45) {

          betList = [
            200,300,400,500,600,700,
            800,900,1000,1100,1200,
            1300,1400,1500
          ];

        } else {

          betList = [
            500,600,700,800,900,1000
          ];

        }

        const bet =
          betList[
            Math.floor(
              Math.random() * betList.length
            )
          ];

        if (winSlots.includes(slotIndex)) {

          totalWin += bet * m;

        }

      }

    }


    // NORMAL — SINGLE SLOT

    else {

      const slotIndex = winSlots[0];

      const slot =
        WHEEL8_SLOTS[slotIndex - 1];

      const m = slot.m;

      let betList;

      if (m === 5) {

        betList = [
          500,600,700,800,900,1000,
          1100,1200,1300,1400,1500,
          1600,1700,1800,1900,2000,
          2100,2200,2300,2400,2500,
          2600,2700,2800,2900,3000,
          3500,4000,4500,5000,5500,6000
        ];

      } else if (m === 10 || m === 15) {

        betList = [
          800,900,1000,1100,1200,
          1300,1400,1500,1600,1700,
          1800,1900,2000,2100,2200,
          2300,2400,2500,2600,2700,
          2800,2900,3000
        ];

      } else if (m === 25) {

        betList = [
          400,500,600,700,800,900,
          1000,1100,1200,1300,
          1400,1500,1600,1700,
          1800,1900,2000
        ];

      } else if (m === 45) {

        betList = [
          200,300,400,500,600,700,
          800,900,1000,1100,1200,
          1300,1400,1500
        ];

      } else {

        betList = [
          500,600,700,800,900,1000
        ];

      }

      const bet =
        betList[
          Math.floor(
            Math.random() * betList.length
          )
        ];

      totalWin = bet * m;

    }

    // ENSURE NON-ZERO WIN

    if (totalWin === 0) {

      return fakeWin(winSlots);

    }

    // TOP WIN VARIANCE

    if (Math.random() < 0.3) {

      totalWin *= 2;

    }

    return totalWin;

  }


  // =======================
  // 🤖 CREATE BOT FIRST
  // =======================

  let botTop = [];

  while (botTop.length < 5) {

    const win = fakeWin(winSlots);

    botTop.push({

      uid: "bot_" + Math.random(),

      name: botNames[
        Math.floor(
          Math.random() * botNames.length
        )
      ],

      win,

      fake: true

    });

  }


  // =======================
  // 🧑 PLAYER LIST
  // =======================

  let playerList =
    Object.values(winMap);


  // =======================
  // MERGE BOT AND PLAYER
  // =======================

  let merged = [...botTop];

  playerList.forEach(p => {

    const minBotWin =
      Math.min(
        ...merged.map(x => x.win)
      );

    if (p.win > minBotWin) {

      merged.push(p);

    }

  });


  // =======================
  // SORT FINAL TOP 5
  // =======================

  merged.sort(
    (a, b) => b.win - a.win
  );

  const topWinners =
    merged.slice(0, 5);


  /* ==========================================
     FREEZE GLOBAL ROUND RESULT
  ========================================== */

  round.finalResult = {

    slot: resultSlot,

    slots: [...winSlots],

    multiplier,

    event: specialEvent
      ? (
          winSlots.includes(1)
            ? "x5-all"
            : "x45-all"
        )
      : null,

    top: topWinners

  };

}



  round.historyEntry ||= {

    roundKey: round.storageKey,

    roundId: round.id,

    slot: round.finalResult.slot,

    multi: round.finalResult.multiplier,

    ts: Date.now(),

    slots: round.finalResult.slots,

    event: round.finalResult.event,

    topWinners: round.finalResult.top

  };

}




/* ==========================================
   WHEEL8 V1.5F.3
   DURABLE HISTORY RECEIPT
========================================== */

function wheel8MakeHistoryReceipt(
  round,
  uid,
  count,
  settledAt
) {

  const global = round.historyEntry;

  if (!global) {
    throw new Error(
      "WHEEL8_HISTORY_RESULT_MISSING"
    );
  }

  const rows = round.bets
    .filter(b => b.uid === uid)
    .map(b => ({

      roundKey: round.storageKey,

      betId: b.id,

      roundId: round.id,

      slot: b.slot,

      bet: b.bet,

      multiplier: global.multi,

      win: global.slots.includes(b.slot)
        ? b.bet * WHEEL8_SLOTS[b.slot - 1].m
        : 0,

      winSlot: global.slot,

      event: global.event,

      ts: round.startAt

    }));

  return {

    version: 1,

    uid,

    participants: count,

    settledAt,

    global,

    rows

  };

}


/* ==========================================
   VERIFY DURABLE HISTORY RECEIPTS
========================================== */

function wheel8ReadHistoryReceipts(users) {

  const groups = new Map();

  for (const [uid, user] of Object.entries(users)) {

    const r = user?.wheel8PendingHistory;

    if (r === undefined) continue;

    const g = r?.global;

    const m = user?.wheel8LastSettlement;

    if (

      !r ||

      r.version !== 1 ||

      r.uid !== uid ||

      !user?.profile ||

      !Number.isSafeInteger(r.participants) ||

      r.participants <= 0 ||

      !Number.isSafeInteger(r.settledAt) ||

      r.settledAt <= 0 ||

      !g ||

      typeof g.roundKey !== "string" ||

      !g.roundKey ||

      !Number.isSafeInteger(g.roundId) ||

      g.roundId <= 0 ||

      !Number.isSafeInteger(g.ts) ||

      g.ts <= 0 ||

      !Number.isSafeInteger(g.multi) ||

      g.multi <= 0 ||

      !Array.isArray(g.slots) ||

      !g.slots.length ||

      new Set(g.slots).size !== g.slots.length ||

      g.slots.some(
        s => !Number.isSafeInteger(s) ||
             s < 1 ||
             s > 8
      ) ||

      g.slot !== g.slots[0] ||

      ![null, "x5-all", "x45-all"].includes(g.event) ||

      !Array.isArray(g.topWinners) ||

      !Array.isArray(r.rows) ||

      !r.rows.length ||

      !m ||

      m.roundKey !== g.roundKey ||

      m.roundId !== g.roundId ||

      m.settledAt !== r.settledAt ||

      m.lastBetId !== r.rows[r.rows.length - 1]?.betId

    ) {

      throw new Error(
        "WHEEL8_HISTORY_RECEIPT_INVALID"
      );

    }

    let group = groups.get(g.roundKey);

    if (!group) {

      group = {

        global: g,

        count: r.participants,

        entries: [],

        ids: new Set()

      };

      groups.set(g.roundKey, group);

    }

    if (

      group.count !== r.participants ||

      JSON.stringify(group.global) !==
        JSON.stringify(g)

    ) {

      throw new Error(
        "WHEEL8_HISTORY_RECEIPT_CONFLICT"
      );

    }

    let totalBet = 0;

    let totalWin = 0;

    for (const row of r.rows) {

      if (

        !row ||

        row.roundKey !== g.roundKey ||

        row.roundId !== g.roundId ||

        typeof row.betId !== "string" ||

        !row.betId ||

        group.ids.has(row.betId) ||

        !Number.isSafeInteger(row.slot) ||

        row.slot < 1 ||

        row.slot > 8 ||

        !Number.isSafeInteger(row.bet) ||

        row.bet <= 0 ||

        !Number.isSafeInteger(row.win) ||

        row.win < 0 ||

        !Number.isSafeInteger(row.ts) ||

        row.ts <= 0 ||

        row.multiplier !== g.multi ||

        row.winSlot !== g.slot ||

        row.event !== g.event ||

        (
          !g.slots.includes(row.slot) &&
          row.win !== 0
        )

      ) {

        throw new Error(
          "WHEEL8_HISTORY_RECEIPT_ROW_INVALID"
        );

      }

      group.ids.add(row.betId);

      totalBet += row.bet;

      totalWin += row.win;

    }

    if (

      !Number.isSafeInteger(totalBet) ||

      !Number.isSafeInteger(totalWin) ||

      totalBet !== m.totalBet ||

      totalWin !== m.totalWin

    ) {

      throw new Error(
        "WHEEL8_HISTORY_RECEIPT_TOTAL_MISMATCH"
      );

    }

    group.entries.push({

      uid,

      rows: r.rows

    });

  }

  for (const group of groups.values()) {

    if (group.entries.length !== group.count) {

      throw new Error(
        "WHEEL8_HISTORY_RECEIPT_PARTIAL"
      );

    }

  }

  return groups;

}


/* ==========================================
   RECOVER SETTLED ROUND HISTORY
========================================== */

function wheel8RecoverSettlementHistory(users) {

  const groups =
    wheel8ReadHistoryReceipts(users);

  if (!groups.size) return;

  const personal =
    loadWheel8UserHistory();

  let history =
    loadWheel8History();

  const today =
    getTodayStartTsVN();

  const end =
    today + 86400000;


  /* RECOVER PERSONAL HISTORY */

  for (const group of groups.values()) {

    for (const entry of group.entries) {

      const { uid, rows } = entry;

      if (!Object.hasOwn(personal, uid)) {

        Object.defineProperty(personal, uid, {

          value: [],

          writable: true,

          enumerable: true,

          configurable: true

        });

      }

      const list = personal[uid];

      for (const row of rows) {

        if (
          row.ts < today ||
          row.ts >= end
        ) continue;

        const matches = list.filter(h =>

          h.roundKey === row.roundKey &&

          h.betId === row.betId

        );

        if (

          matches.length > 1 ||

          (
            matches.length &&

            JSON.stringify(matches[0]) !==
              JSON.stringify(row)
          )

        ) {

          throw new Error(
            "WHEEL8_PERSONAL_HISTORY_CONFLICT"
          );

        }

        if (!matches.length) {

          list.unshift(row);

        }

      }


      /* KEEP LAST 50 ROUNDS */

      const byRound = new Map();

      for (const row of list) {

        if (!(
          row.ts >= today &&
          row.ts < end
        )) continue;

        const key =
          row.roundKey || String(row.roundId);

        if (!byRound.has(key)) {

          byRound.set(key, []);

        }

        byRound.get(key).push(row);

      }

      personal[uid] = [...byRound.values()]

        .sort(
          (a, b) => b[0].ts - a[0].ts
        )

        .slice(0, 50)

        .flat();

      if (!personal[uid].length) {

        delete personal[uid];

      }

    }


    /* RECOVER GLOBAL HISTORY */

    const g = group.global;

    const matches = history.filter(
      h => h.roundKey === g.roundKey
    );

    if (

      matches.length > 1 ||

      (
        matches.length &&

        JSON.stringify(matches[0]) !==
          JSON.stringify(g)
      )

    ) {

      throw new Error(
        "WHEEL8_GLOBAL_HISTORY_CONFLICT"
      );

    }

    if (

      !matches.length &&

      Date.now() - g.ts <= 86400000

    ) {

      history.unshift(g);

    }

  }


  /* APPLY HISTORY RETENTION */

  history = history

    .filter(
      h => Date.now() - h.ts <= 86400000
    )

    .sort(
      (a, b) => b.ts - a.ts
    )

    .slice(0, MAX_WHEEL8_HISTORY);


  /* ATOMIC HISTORY FILE COMMITS */

  saveWheel8UserHistory(personal);

  wheel8UserHistory = personal;

  wheel8HistoryDayTs = today;


  saveWheel8History(history);

  wheel8History = history;


  /* CLOSE RECOVERY RECEIPTS */

  for (const group of groups.values()) {

    for (const { uid } of group.entries) {

      delete users[uid].wheel8PendingHistory;

    }

  }

  saveUsers(users, true, true);

  console.log("[WHEEL8 HISTORY RECOVERY READY]", {

    rounds: groups.size

  });

}


/* ==========================================
   CLOSE CONFIRMED HISTORY RECEIPTS
========================================== */

function wheel8CloseHistoryReceipt(round) {

  if (
    !round.bets.length ||
    round.historyReceiptClosed
  ) return;

  const users = loadUsers();

  const groups =
    wheel8ReadHistoryReceipts(users);

  const group =
    groups.get(round.storageKey);

  if (!group) {

    if (
      !round.historyReceiptClosing ||
      groups.size
    ) {

      throw new Error(
        "WHEEL8_HISTORY_RECEIPT_MISSING"
      );

    }

    round.historyReceiptClosed = true;

    return;

  }

  const totals =
    wheel8BuildSettlementTotals(round);

  if (

    groups.size !== 1 ||

    group.count !== totals.size ||

    JSON.stringify(group.global) !==
      JSON.stringify(round.historyEntry) ||

    group.entries.some(
      e => !totals.has(e.uid)
    )

  ) {

    throw new Error(
      "WHEEL8_HISTORY_RECEIPT_CLOSE_CONFLICT"
    );

  }

  for (const { uid } of group.entries) {

    delete users[uid].wheel8PendingHistory;

  }

  round.historyReceiptClosing = true;

  saveUsers(users, true, true);

  round.historyReceiptClosed = true;

}



function wheel8CommitRoundWallets(round) {

  const totals =
    wheel8BuildSettlementTotals(round);


  /* IDLE ROUND — NO WALLET I/O */

  if (!totals.size) {
    return {};
  }


  /* STORAGE VALIDATION */

  if (
    !round.storageKey ||

    process.env.LSP_WRITE_VERSION_ENFORCE_PILOT
      !== "true" ||

    !fs.existsSync(USERS_FILE)
  ) {

    throw new Error(
      "WHEEL8_STORAGE_UNAVAILABLE"
    );

  }


  /* ==========================================
   V1.5E.1 — DOUBLE SETTLEMENT INTERLOCK
========================================== */

for (const uid of totals.keys()) {

  if (

    wheel8PendingDouble.has(uid) &&

    !wheel8ResolvePendingDouble(uid)?.ok

  ) {

    throw new Error(
      "WHEEL8_DOUBLE_PENDING"
    );

  }

}


  const users = loadUsers();

  if (
    !users ||

    typeof users !== "object" ||

    Array.isArray(users)
  ) {

    throw new Error("WHEEL8_INVALID_USERS");

  }

  let committed = 0;


  /* CHECK PREVIOUS SETTLEMENT COMMIT */

  for (const [uid, item] of totals) {

    const user = users[uid];

    if (!user?.profile) {

      throw new Error(
        "WHEEL8_ACCOUNT_MISSING"
      );

    }

    const marker =
      user.wheel8LastSettlement;

    if (
      marker?.roundKey === round.storageKey
    ) {

      const payout =
        item.totalWin > item.totalBet
          ? item.totalBet
          : item.totalWin;

      if (
        user.wheel8PendingRound !== undefined ||

        marker.roundId !== round.id ||

        marker.lastBetId !== item.lastBetId ||

        marker.totalBet !== item.totalBet ||

        marker.totalWin !== item.totalWin ||

        marker.payout !== payout ||

        !Number.isSafeInteger(
          marker.previousReward
        ) ||

        marker.previousReward < 0
      ) {

        throw new Error(
          "WHEEL8_SETTLEMENT_MARKER_MISMATCH"
        );

      }

      committed++;

    }

  }


  /* REJECT PARTIAL SETTLEMENT */

  if (
    committed > 0 &&
    committed !== totals.size
  ) {

    throw new Error(
      "WHEEL8_PARTIAL_SETTLEMENT"
    );

  }

  if (
    round.walletSettled &&
    committed !== totals.size
  ) {

    throw new Error(
      "WHEEL8_SETTLEMENT_MARKER_LOST"
    );

  }


  /* VERIFY ALL PERSISTENT JOURNALS */

  for (const [uid, user] of Object.entries(users)) {

    if (!totals.has(uid)) {

      if (
        user?.wheel8PendingRound !== undefined
      ) {

        throw new Error(
          "WHEEL8_ORPHAN_JOURNAL"
        );

      }

      continue;

    }

    if (!committed) {

      wheel8AssertJournalMatches(
        user,
        round,
        uid
      );

    }

  }


  /* PREVENT DUPLICATE PAYOUT */

  if (committed === totals.size) {

    round.walletSettled = true;

    return users;

  }


  /* ==========================================
     PREPARE ALL WALLET MUTATIONS
  ========================================== */

  wheel8FreezeRoundHistory(round, users);

  if (wheel8ReadHistoryReceipts(users).size) {

    throw new Error(
      "WHEEL8_HISTORY_RECEIPT_UNRESOLVED"
    );

  }

  const settledAt = Date.now();

  for (const [uid, item] of totals) {

    const user = users[uid];

    let balance =
      user.profile.coins;

    if (
      !Number.isSafeInteger(balance) ||
      balance < 0
    ) {

      throw new Error(
        "WHEEL8_INVALID_BALANCE"
      );

    }


    /* ==========================================
       DURABLE DOUBLE SETTLEMENT INTERLOCK
    ========================================== */

    if (user.wheel8DoubleIntent !== undefined) {

      throw new Error(
        "WHEEL8_DOUBLE_INTENT_UNRESOLVED"
      );

    }


    /* HANDLE PREVIOUS DOUBLE REWARD */

    let previousReward = 0;

    const previous =
      user.wheel8DoubleOffer;

    if (previous?.status === "pending") {

      previousReward = previous.profit;

      if (
        !Number.isSafeInteger(previousReward) ||

        previousReward <= 0 ||

        !Number.isSafeInteger(
          balance + previousReward
        )
      ) {

        throw new Error(
          "WHEEL8_INVALID_PREVIOUS_REWARD"
        );

      }

      balance += previousReward;

      previous.status = "completed";

      previous.action = "keep";

      previous.reward = previousReward;

      previous.completedAt = settledAt;

    }


    /* CALCULATE PAYOUT */

    const profit =
      item.totalWin - item.totalBet;

    const payout =
      profit > 0
        ? item.totalBet
        : item.totalWin;

    if (
      !Number.isSafeInteger(balance + payout)
    ) {

      throw new Error(
        "WHEEL8_PAYOUT_OVERFLOW"
      );

    }

    user.profile.coins = balance + payout;


    /* CREATE PERSISTENT DOUBLE REWARD */

    if (profit > 0) {

      user.wheel8DoubleOffer = {

        offerId: crypto.randomUUID(),

        roundKey: round.storageKey,

        roundId: round.id,

        profit,

        totalBet: item.totalBet,

        totalWin: item.totalWin,

        expiresAt:
          settledAt + W8_DOUBLE_TIMEOUT,

        status: "pending"

      };

    }


    /* PERSIST SETTLEMENT COMMIT IDENTITY */

    user.wheel8LastSettlement = {

      roundKey: round.storageKey,

      roundId: round.id,

      lastBetId: item.lastBetId,

      totalBet: item.totalBet,

      totalWin: item.totalWin,

      payout,

      previousReward,

      settledAt

    };


    /* ==========================================
       PERSIST SETTLED HISTORY RECEIPT
    ========================================== */

    user.wheel8PendingHistory =
      wheel8MakeHistoryReceipt(

        round,

        uid,

        totals.size,

        settledAt

      );


    /* CLOSE PERSISTENT BET JOURNAL */

    delete user.wheel8PendingRound;

  }


  /* ==========================================
     ATOMIC COMMIT
     WALLET + REWARD + JOURNAL CLOSURE
  ========================================== */

  saveUsers(users, true, true);

  round.walletSettled = true;

  return users;

}



/* ==========================================
   WHEEL8 V1.5D.1
   POST-COMMIT USER HISTORY
========================================== */

function wheel8RecordSettledHistory(round) {

  const {
    winSlots,
    multiplier,
    specialEvent
  } = round.finalStop;

  const touched = new Set();

  for (const b of round.bets) {

    const list =
      wheel8UserHistory[b.uid] ||= [];


    /* PREVENT DUPLICATE HISTORY */

    if (
      !list.some(row =>
        row.roundKey === round.storageKey &&
        row.betId === b.id
      )
    ) {

      list.unshift({

        roundKey: round.storageKey,

        betId: b.id,

        roundId: round.id,

        slot: b.slot,

        bet: b.bet,

        multiplier,

        win: winSlots.includes(b.slot)
          ? b.bet * WHEEL8_SLOTS[b.slot - 1].m
          : 0,

        winSlot: winSlots[0],

        event: specialEvent
          ? (
              winSlots.includes(1)
                ? "x5-all"
                : "x45-all"
            )
          : null,

        ts: Number(round.startAt) || Date.now()

      });

    }

    touched.add(b.uid);

  }


  /* KEEP LAST 50 ROUNDS */

  for (const uid of touched) {

    const groups = new Map();

    for (const row of wheel8UserHistory[uid]) {

      const key =
        row.roundKey || String(row.roundId);

      if (!groups.has(key)) {

        groups.set(key, []);

      }

      groups.get(key).push(row);

    }

    wheel8UserHistory[uid] =

      [...groups.values()]

        .sort(
          (a, b) =>
            (b[0]?.ts || 0) -
            (a[0]?.ts || 0)
        )

        .slice(0, 50)

        .flat();

  }

  cleanWheel8UserHistory(true);

}



// ================================
// 🎡 WHEEL8 AUTO ROUND
// ================================
setInterval(()=>{

/* ==========================================
   WHEEL8 V1.5B.2
   PENDING BET SETTLEMENT GUARD
========================================== */



/* ==========================================
   WHEEL8 V1.5D.1
   PROTECTED ROUND SETTLEMENT
========================================== */

/* WHEEL8 V1.5D.1 — PROTECTED ROUND SETTLEMENT */

if (!wheel8RecoverInterruptedRounds()) return;

const round = wheel8Round;

if (Date.now() < round.endAt) return;




round.settlementLocked = true;

try {


/* VERIFY UNCONFIRMED BETS */

if (!wheel8ResolvePendingBet()) return;


let users;

try {

  /* FREEZE ROUND RESULT */

  if (!wheel8Round.finalStop) {

    w8PrepareFinalStop(wheel8Round);

  }


  /* ATOMIC WALLET SETTLEMENT */

  users =
    wheel8CommitRoundWallets(wheel8Round);


  /* HISTORY AFTER CONFIRMED COMMIT */

 if (!round.userHistorySaved) {

  wheel8RecordSettledHistory(round);

  round.userHistorySaved = true;

}

} catch (error) {

  console.error(

    "[WHEEL8 SETTLEMENT PAUSED]",

    error.code || error.message

  );

  return;

}


/* USE CONFIRMED ROUND RESULT */

const {

  winSlots,

  multiplier,

  specialEvent

} = wheel8Round.finalStop;

const resultSlot = winSlots[0] || 1;


/* ==========================================
   PUBLISH CONFIRMED WALLET STATE ONCE
========================================== */

if (!round.walletPublished) {

round.walletPublished = true;

for (
  const uid of new Set(
    wheel8Round.bets.map(b => b.uid)
  )
) {

  try {

    const offer =
      users[uid]?.wheel8DoubleOffer;

    if (
      offer?.status === "pending" &&

      offer.roundKey === wheel8Round.storageKey
    ) {

emitToUser(
  uid,
  "wheel8-double-offer",
  {

    offerId:
      wheel8DoubleOfferId(uid, offer),

    roundId: offer.roundId,

    profit: offer.profit,

    expiresAt: offer.expiresAt

  }
);

    }

    emitCoinUpdate(uid, users);

  } catch (error) {

    console.error(

      "[WHEEL8 SETTLEMENT NOTIFY]",

      error.name

    );

  }

}

}


wheel8FreezeRoundHistory(round, users);


/* ==========================================
   ATOMIC GLOBAL HISTORY COMMIT
========================================== */

if (!round.globalHistorySaved) {

  /* REMOVE DUPLICATE ROUND HISTORY */

  const nextHistory = [

    round.historyEntry,

    ...wheel8History.filter(
      h => h.roundKey !== round.storageKey
    )

  ].slice(0, MAX_WHEEL8_HISTORY);


  /* COMMIT BEFORE RAM UPDATE */

  saveWheel8History(nextHistory);

  wheel8History = nextHistory;

  round.globalHistorySaved = true;

}


/* ==========================================
   CLOSE CONFIRMED HISTORY RECEIPT
========================================== */

wheel8CloseHistoryReceipt(round);


/* ==========================================
   PUBLISH ROUND RESULT ONCE
========================================== */

if (!round.resultPublished) {

  lastWheel8Result = round.finalResult;

  round.resultPublished = true;

  try {

    io.emit(
      "wheel8-result",
      lastWheel8Result
    );

    io.emit(
      "wheel8-history",
      wheel8History
    );

  } catch (error) {

    console.error(

      "[WHEEL8 RESULT NOTIFY]",

      error.name

    );

  }

}


/* ==========================================
   PROTECTED NEXT ROUND TRANSITION
========================================== */

const nextRound = createWheel8Round();

wheel8Round = nextRound;


try {

  io.emit("wheel8-round-info", {

    roundId: nextRound.id,

    endAt: nextRound.endAt

  });


  io.emit(

    "wheel8-pool-update",

    nextRound.slotPool

  );


  io.emit("wheel8-round-new", {

    roundId: nextRound.id

  });


  /* PREDICTION AFTER 5 SECONDS */

  setTimeout(() => {

    if (wheel8Round !== nextRound) return;

    try {

      const prediction =
        generateWheel8Prediction();

      io.emit("wheel8-prediction", {

        slots: prediction

      });

    } catch (error) {

      console.error(

        "[WHEEL8 PREDICTION NOTIFY]",

        error.name

      );

    }

  }, 5000);


  emitWheel8Admin(

    "admin-wheel8-bets-update",

    getAdminWheel8Data({})

  );

} catch (error) {

  console.error(

    "[WHEEL8 NEW ROUND NOTIFY]",

    error.name

  );

}


} catch (error) {

  console.error(

    "[WHEEL8 FINALIZATION PAUSED]",

    error.code || error.message

  );

}

},1000)


// ================================
// 🐉🐯🔥 DTP ROUND COUNT (24H)
// ================================



const DTP_ROUND_FILE =
"/opt/render/project/data/dtp_round_count.json";

const DTP_HISTORY_FILE =
"/opt/render/project/data/dtp_history.json";


let fakePool = {
  dragon: 0,
  tiger: 0,
  phoenix: 0
};



/* ======================================
   DTP ADMIN - PASSWORD AUTHENTICATION
====================================== */

const DTP_ADMIN_PASSWORD =
  process.env.DTP_ADMIN_PASSWORD || "";

const DTP_ADMIN_TTL_MS = 8 * 60 * 60 * 1000;
const dtpAdminAttempts = new Map();

// Dọn dữ liệu chống thử mật khẩu liên tục
setInterval(() => {
  const now = Date.now();

  for (const [ip, entry] of dtpAdminAttempts) {
    if (
      now - entry.lastAttempt > 30 * 60 * 1000 &&
      now > entry.blockedUntil
    ) {
      dtpAdminAttempts.delete(ip);
    }
  }
}, 10 * 60 * 1000).unref();

// So sánh mật khẩu phía server
function dtpPasswordMatches(password) {
  if (
    !DTP_ADMIN_PASSWORD ||
    typeof password !== "string" ||
    !password ||
    password.length > 256
  ) {
    return false;
  }

  const a = crypto
    .createHash("sha256")
    .update(password, "utf8")
    .digest();

  const b = crypto
    .createHash("sha256")
    .update(DTP_ADMIN_PASSWORD, "utf8")
    .digest();

  return crypto.timingSafeEqual(a, b);
}

// Kiểm tra quyền trên từng kết nối
function isDtpAdminSocket(socket) {
  const expiresAt = Number(
    socket.data.dtpAdminUntil || 0
  );

  if (expiresAt > Date.now()) {
    return true;
  }

  socket.data.dtpAdminUntil = 0;
  return false;
}

// Dữ liệu đầy đủ của bảng quản trị
function getDtpAdminSnapshot() {
  return {
    round: dtpRound.id,
    secret: dtpRound.secretResult,
    endAt: dtpRound.endAt,
    pool: getDtpPool(),
    bets: getAdminDtpBetList()
  };
}

// Chỉ gửi sự kiện cho kết nối đã xác thực
function emitToDtpAdmins(event, data) {
  for (const client of io.sockets.sockets.values()) {
    if (isDtpAdminSocket(client)) {
      client.emit(event, data);
    }
  }
}


function getDtpPool(){

  const pool = {
    dragon: fakePool.dragon,
    tiger: fakePool.tiger,
    phoenix: fakePool.phoenix
  };

  dtpRound.bets.forEach(b=>{
    pool[b.side] += b.bet;
  });

  return pool;
}


/* ==========================================
   LSP STORAGE ENGINE V1.1B
   DTP SNAPSHOT REUSE
========================================== */

function getAdminDtpBetList(users){

  if (!dtpRound.bets.length) return [];

  users = users ?? loadUsersReadOnly();

const map = {};

dtpRound.bets.forEach(b=>{

if(!map[b.uid]){
  map[b.uid] = {
    name: users[b.uid]?.profile?.name || "Player",
    dragon:0,
    tiger:0,
    phoenix:0
  };
}

map[b.uid][b.side] += b.bet;

});

return Object.values(map).map(p=>({

name:p.name,
dragon:p.dragon,
tiger:p.tiger,
phoenix:p.phoenix,
total:p.dragon + p.tiger + p.phoenix

}));

}



function emitAdminDtpBets(users) {

  emitToDtpAdmins(
    "admin-dtp-bets-update",
    {
      round: dtpRound.id,
      pool: getDtpPool(),
      bets: getAdminDtpBetList(users)
    }
  );

}


setInterval(()=>{

  const remain =
    Math.floor((dtpRound.endAt - Date.now())/1000);

  const elapsed =
    Math.floor((Date.now() - dtpRound.startAt)/1000);

  // ❌ 5s đầu: animation result
  if(elapsed < 5) return;

  // ❌ 5s cuối: khóa cược
  if(remain <= 5) return;

  const sides = ["dragon","tiger","phoenix"];
  const side = sides[Math.floor(Math.random()*3)];

  const fakeBet = (Math.floor(Math.random()*100) + 1) * 10;

  fakePool[side] += fakeBet;

  io.emit("dtp-bet-update", getDtpPool());

},500);



let dtpHistory = loadDtpHistory();
const MAX_DTP_HISTORY = 8;


function loadDtpHistory(){
  try{
    if(!fs.existsSync(DTP_HISTORY_FILE)) return [];
    return JSON.parse(
      fs.readFileSync(DTP_HISTORY_FILE,"utf8")
    );
  }catch(e){
    console.error("❌ Load DTP history failed",e);
    return [];
  }
}

function saveDtpHistory(list){
  try{
    fs.writeFileSync(
      DTP_HISTORY_FILE,
      JSON.stringify(list,null,2)
    );
  }catch(e){
    console.error("❌ Save DTP history failed",e);
  }
}


function loadDtpRoundCount(){
  try{
    if(!fs.existsSync(DTP_ROUND_FILE)){
      return {
        dayTs: getTodayStartTsVN(),
        count: 0
      };
    }
    return JSON.parse(
      fs.readFileSync(DTP_ROUND_FILE,"utf8")
    );
  }catch(e){
    return {
      dayTs: getTodayStartTsVN(),
      count: 0
    };
  }
}

function saveDtpRoundCount(data){
  fs.writeFileSync(
    DTP_ROUND_FILE,
    JSON.stringify(data,null,2)
  );
}


function pickDtpWinner(){

  const r = Math.random();

  if(r < 0.333) return "dragon";
  if(r < 0.666) return "tiger";
  return "phoenix";

}



const dtpRoundState = loadDtpRoundCount();

let dtpRoundCount =
  dtpRoundState.count || 0;

let dtpRoundDayTs =
  dtpRoundState.dayTs || getTodayStartTsVN();


// ================================
// 🐉🐯🔥 DRAGON TIGER PHOENIX ROUND
// ================================

dtpRoundCount++;

saveDtpRoundCount({
  dayTs: dtpRoundDayTs,
  count: dtpRoundCount
});

let dtpRound = {
  id: dtpRoundCount,
  startAt: Date.now(),
  endAt: Date.now() + 35000,
  bets: [],
  secretResult: pickDtpWinner()
};


/* ==========================================
   STORAGE ENGINE V1.3A.4E.2B
   DTP BET COMMIT RECONCILIATION
========================================== */



/* ==========================================
   LSP STORAGE ENGINE V1.3A.4E.2D
   DTP PERSISTENT ROUND RECOVERY
========================================== */

let dtpRecoveryReady = false;

function dtpReadJournal(user) {

  const journal = user?.dtpPendingRound;

  if (journal === undefined) return null;

  if (
    !journal ||
    typeof journal.key !== "string" ||
    !journal.key ||
    !Number.isSafeInteger(journal.roundId) ||
    !Array.isArray(journal.bets) ||
    !journal.bets.length
  ) {
    throw new Error("DTP_INVALID_JOURNAL");
  }

  const ids = new Set();
  let total = 0;

  for (const b of journal.bets) {

    if (
      !b ||
      typeof b.id !== "string" ||
      !b.id ||
      ids.has(b.id) ||
      !["dragon", "tiger", "phoenix"]
        .includes(b.side) ||
      !Number.isSafeInteger(b.bet) ||
      b.bet <= 0
    ) {
      throw new Error("DTP_INVALID_JOURNAL_BET");
    }

    ids.add(b.id);

    total += b.bet;

    if (!Number.isSafeInteger(total)) {
      throw new Error("DTP_JOURNAL_OVERFLOW");
    }

  }

  return { journal, total };

}


/* ==========================================
   RECOVER INTERRUPTED ROUNDS
========================================== */

function dtpRecoverInterruptedRounds() {

  if (dtpRecoveryReady) return true;

  try {

    if (
      process.env.LSP_WRITE_VERSION_ENFORCE_PILOT
      !== "true"
    ) {
      throw new Error(
        "DTP_PROTECTED_WRITE_REQUIRED"
      );
    }

    if (!fs.existsSync(USERS_FILE)) {
      throw new Error("DTP_USERS_MISSING");
    }

    const users = loadUsers();

    if (
      !users ||
      typeof users !== "object" ||
      Array.isArray(users)
    ) {
      throw new Error("DTP_INVALID_USERS");
    }

    const refunded = [];

    for (
      const [uid, user] of Object.entries(users)
    ) {

      const pending = dtpReadJournal(user);

      if (!pending) continue;

      const { journal, total } = pending;

      if (
        user.dtpLastSettlement?.key === journal.key ||
        user.dtpLastRecovery?.key === journal.key
      ) {
        throw new Error(
          "DTP_JOURNAL_ALREADY_CLOSED"
        );
      }

      const balance = Number(
        user.profile?.coins
      );

      if (
        !Number.isSafeInteger(balance) ||
        balance < 0 ||
        !Number.isSafeInteger(balance + total)
      ) {
        throw new Error("DTP_INVALID_BALANCE");
      }

      user.profile.coins = balance + total;

      user.dtpLastRecovery = {
        key: journal.key,
        roundId: journal.roundId,
        amount: total,
        at: Date.now()
      };

      delete user.dtpPendingRound;

      refunded.push(uid);

    }

    if (refunded.length) {

      saveUsers(users, true, true);

    }

    dtpRecoveryReady = true;

    console.log(
      "[DTP RECOVERY READY]",
      { accounts: refunded.length }
    );

    for (const uid of refunded) {

      try {

        emitCoinUpdate(uid, users);

      } catch (error) {

        console.error(
          "[DTP RECOVERY NOTIFY]",
          error.name
        );

      }

    }

    return true;

  } catch (error) {

    console.error(
      "[DTP RECOVERY PAUSED]",
      error.code || error.message
    );

    return false;

  }

}


/* ==========================================
   RAM AND PERSISTENT JOURNAL RECONCILIATION
========================================== */

function dtpCheckRoundJournals(
  users,
  round,
  alreadyCommitted
) {

  const expected = new Map();

  for (const b of round.bets) {

    if (!expected.has(b.uid)) {
      expected.set(b.uid, new Map());
    }

    const entries = expected.get(b.uid);

    if (!b.id || entries.has(b.id)) {
      throw new Error("DTP_DUPLICATE_RAM_BET");
    }

    entries.set(b.id, b);

  }

  for (
    const [uid, user] of Object.entries(users)
  ) {

    const pending = dtpReadJournal(user);
    const entries = expected.get(uid);

    if (alreadyCommitted) {

      if (pending) {
        throw new Error(
          "DTP_CLOSED_JOURNAL_REMAINS"
        );
      }

      continue;

    }

    if (!pending && !entries) continue;

    if (
      !pending ||
      !entries ||
      pending.journal.key !== round.storageKey ||
      pending.journal.roundId !== round.id ||
      pending.journal.bets.length !== entries.size
    ) {
      throw new Error("DTP_JOURNAL_MISMATCH");
    }

    for (const b of pending.journal.bets) {

      const original = entries.get(b.id);

      if (
        !original ||
        original.side !== b.side ||
        original.bet !== b.bet
      ) {
        throw new Error(
          "DTP_JOURNAL_BET_MISMATCH"
        );
      }

    }

  }

}



let dtpPendingBetCheck = null;

function dtpResolvePendingBet() {

  const pending = dtpPendingBetCheck;

  if (!pending) return true;

  try {

    if (!fs.existsSync(USERS_FILE)) {
      return false;
    }

    const latest = loadUsers();

    const account = latest[pending.uid];

    if (
      !account?.profile ||
      dtpRound.id !== pending.roundId
    ) {

      return false;

    }

    const marker =
      account.dtpLastBetCommit;

    const markerId =
      marker?.id ?? null;

    if (markerId === pending.id) {

      if (
        marker.roundId !== pending.roundId ||
        marker.side !== pending.side ||
        marker.bet !== pending.bet
      ) {

        return false;

      }

      // Restore only the confirmed visible bet.

      if (
        !dtpRound.bets.some(
          b => b.id === pending.id
        )
      ) {

        dtpRound.bets.push({

          id: pending.id,

          uid: pending.uid,

          side: pending.side,

          bet: pending.bet

        });

      }

    } else if (
      markerId !== pending.previousId
    ) {

      // Unexpected state. Do not settle.

      return false;

    }

    dtpPendingBetCheck = null;

    /* Synchronize realtime state */

    try {

      emitCoinUpdate(pending.uid, latest);

      emitAdminDtpBets(latest);

      io.emit(
        "dtp-bet-update",
        getDtpPool()
      );

      const myBet = {
        dragon: 0,
        tiger: 0,
        phoenix: 0
      };

      for (const bet of dtpRound.bets) {

        if (bet.uid === pending.uid) {

          myBet[bet.side] += bet.bet;

        }

      }

      emitToUser(
        pending.uid,
        "dtp-my-bet",
        myBet
      );

    } catch (error) {

      console.error(
        "[DTP BET SYNC]",
        error.name
      );

    }

    return true;

  } catch (error) {

    console.error(
      "[DTP BET RECONCILE]",
      error.name
    );

    return false;

  }

}




/* ==========================================
   LSP STORAGE ENGINE V1.3A.4E.2C
   DTP SETTLEMENT PROTECTION
========================================== */

setInterval(() => {

    if (!dtpRecoverInterruptedRounds()) return;

  if (!dtpResolvePendingBet()) return;

  const round = dtpRound;

  // Lock settlement identity and winner
    round.settlementKey ||=
    round.storageKey || crypto.randomUUID();

  round.settlementWinner ||=
    round.secretResult || pickDtpWinner();

  const winner = round.settlementWinner;

  const uids = [
    ...new Set(round.bets.map(b => b.uid))
  ];

  let users = {};

  /* ==========================================
     WALLET SETTLEMENT
  ========================================== */

  if (!round.settlementComplete) {

    try {

      if (uids.length) {

        if (!fs.existsSync(USERS_FILE)) {
          throw new Error("DTP_USERS_MISSING");
        }

        users = loadUsers();

        for (const uid of uids) {

          if (!users[uid]?.profile) {
            throw new Error("DTP_ACCOUNT_MISSING");
          }

        }

        // Detect previously committed settlement

        const committed = uids.filter(uid => {

          const marker =
            users[uid].dtpLastSettlement;

          if (marker?.key !== round.settlementKey) {
            return false;
          }

          if (marker.winner !== winner) {
            throw new Error(
              "DTP_SETTLEMENT_MISMATCH"
            );
          }

          return true;

        });

        // Partial settlement must never be replayed

        if (
          committed.length !== 0 &&
          committed.length !== uids.length
        ) {
          throw new Error(
            "DTP_PARTIAL_SETTLEMENT"
          );
        }

                dtpCheckRoundJournals(
          users,
          round,
          committed.length > 0
        );

        if (!committed.length) {

          const todayStart =
            getTodayStartTsVN();

          const todayEnd =
            todayStart + 86400000;

          for (const o of round.bets) {

            const me = users[o.uid];

            if (
              !["dragon", "tiger", "phoenix"]
                .includes(o.side) ||
              !Number.isSafeInteger(o.bet) ||
              o.bet <= 0
            ) {
              throw new Error("DTP_INVALID_BET");
            }

            const balance =
              Number(me.profile.coins);

            const win =
              o.side === winner
                ? o.bet * 3
                : 0;

            if (
              !Number.isSafeInteger(balance) ||
              balance < 0 ||
              !Number.isSafeInteger(win) ||
              !Number.isSafeInteger(balance + win)
            ) {
              throw new Error(
                "DTP_INVALID_BALANCE"
              );
            }

            me.profile.coins = balance + win;

            /* DAILY USER HISTORY */

            me.dtpHistory = (
              Array.isArray(me.dtpHistory)
                ? me.dtpHistory
                : []
            ).filter(r => {

              const ts = Number(r?.ts);

              return (
                Number.isFinite(ts) &&
                ts >= todayStart &&
                ts < todayEnd
              );

            });

            let row = me.dtpHistory.find(r =>
              r.round === round.id &&
              r.ts >= todayStart
            );

            if (!row) {

              row = {
                round: round.id,
                ts: Date.now(),
                dragon: 0,
                tiger: 0,
                phoenix: 0,
                win: 0,
                winner
              };

              me.dtpHistory.unshift(row);

            }

            row[o.side] += o.bet;
            row.win += win;

            me.dtpHistory =
              me.dtpHistory.slice(0, 30);

          }

          // Save settlement identity together
          // with wallet balances and history

                   for (const uid of uids) {

            delete users[uid].dtpPendingRound;

            users[uid].dtpLastSettlement = {
              key: round.settlementKey,
              roundId: round.id,
              winner,
              at: Date.now()
            };

          }

          // Protected atomic write + Journal Barrier

          saveUsers(users, true, true);

        }

      }

      round.settlementComplete = true;

    } catch (error) {

      console.error(
        "[DTP SETTLEMENT PAUSED]",
        error.code || error.message
      );

      return;

    }

  }

  /* ==========================================
     PUBLISH RESULT ONCE
  ========================================== */

  if (!round.settlementPublished) {

    round.settlementPublished = true;

    try {

      for (const uid of uids) {
        emitCoinUpdate(uid, users);
      }

      io.emit("dtp-result", {
        roundId: round.id,
        winner
      });

      dtpHistory.unshift(winner);

      if (
        dtpHistory.length > MAX_DTP_HISTORY
      ) {
        dtpHistory.pop();
      }

      saveDtpHistory(dtpHistory);

      io.emit(
        "dtp-history-update",
        dtpHistory
      );

    } catch (error) {

      console.error(
        "[DTP SETTLEMENT NOTIFY]",
        error.name
      );

    }

  }

  /* ==========================================
     NEXT ROUND
  ========================================== */

  const todayStart = getTodayStartTsVN();

  const nextCount =
    todayStart !== dtpRoundDayTs
      ? 1
      : dtpRoundCount + 1;

  try {

    saveDtpRoundCount({
      dayTs: todayStart,
      count: nextCount
    });

  } catch (error) {

    console.error(
      "[DTP NEXT ROUND PAUSED]",
      error.name
    );

    return;

  }

  dtpRoundDayTs = todayStart;
  dtpRoundCount = nextCount;

  dtpRound = {
    id: dtpRoundCount,
    startAt: Date.now(),
    endAt: Date.now() + 35000,
    bets: [],
    secretResult: pickDtpWinner()
  };

  fakePool = {
    dragon: 0,
    tiger: 0,
    phoenix: 0
  };

  try {

    io.emit("dtp-round-new", {
      roundId: dtpRound.id
    });

    emitAdminDtpBets();

  } catch (error) {

    console.error(
      "[DTP NEXT ROUND NOTIFY]",
      error.name
    );

  }

}, 35000);


setInterval(()=>{

  const remain =
    Math.max(
      0,
      Math.floor((dtpRound.endAt - Date.now())/1000)
    );

  io.emit("dtp-timer", remain);

},1000);






// ================================
// 🔢 TIME RACE ROUND COUNT (24H)
// ================================
const TIME_RACE_ROUND_FILE =
  "/opt/render/project/data/time_race_round_count.json";

function loadTimeRaceRoundCount(){
  try{
    if(!fs.existsSync(TIME_RACE_ROUND_FILE)){
      return {
        dayTs: getTodayStartTsVN(),
        count: 0
      };
    }
    return JSON.parse(
      fs.readFileSync(TIME_RACE_ROUND_FILE,"utf8")
    );
  }catch(e){
    return {
      dayTs: getTodayStartTsVN(),
      count: 0
    };
  }
}


/* ==========================================
   LSP STORAGE ENGINE V1.3A.4F.3
   TIME RACE ATOMIC JSON WRITER
========================================== */

function timeRaceSaveJsonAtomic(file, data) {

  const temp =
    file +
    "." +
    crypto.randomUUID() +
    ".tmp";

  let fd;

  try {

    fd = fs.openSync(
      temp,
      "wx",
      0o600
    );

    fs.writeFileSync(
      fd,
      JSON.stringify(data, null, 2),
      "utf8"
    );

    fs.fsyncSync(fd);

    fs.closeSync(fd);

    fd = undefined;

    fs.renameSync(temp, file);

    const parent = fs.openSync(
      path.dirname(file),
      "r"
    );

    try {

      fs.fsyncSync(parent);

    } finally {

      fs.closeSync(parent);

    }

  } finally {

    if (fd !== undefined) {

      try {
        fs.closeSync(fd);
      } catch {}

    }

    try {
      fs.unlinkSync(temp);
    } catch {}

  }

}


function saveTimeRaceRoundCount(data) {

  return timeRaceSaveJsonAtomic(
    TIME_RACE_ROUND_FILE,
    data
  );

}


/* ==========================================
   TIME RACE - RANDOM 20 TO 30 BOTS PER ROUND
========================================== */

function startFakeBotFlow() {

  if (!timeRaceRound) return;

  const round = timeRaceRound;
  const roundId = round.id;

  // Mỗi phiên chọn ngẫu nhiên từ 20 đến 30 bot
  const botCount =
    Math.floor(Math.random() * 11) + 20;


  // Mệnh giá phổ biến xuất hiện nhiều lần hơn
  const betList = [
    50, 50, 50,
    100, 100, 100, 100,
    200, 200, 200,
    500, 500, 500, 500,
    1000, 1000, 1000, 1000,
    2000, 2000,
    3000, 3000,
    4000, 4000,
    5000, 5000,
    6000, 6000,
    10000, 15000, 20000
  ];

  // Mệnh giá dùng chung cho một nhóm bot trong phiên
  const sharedBet = betList[
    Math.floor(Math.random() * betList.length)
  ];


  round.bots = [];

// Chờ 3 giây đầu phiên.
// Tạo đủ bot trước khi đóng cược 3 giây.
// Dự phòng 500ms cho bộ hẹn giờ.
const availableTime = Math.max(
  1000,
  round.betEndAt - Date.now() - 6500
);

  const spawnDelay = Math.floor(
    availableTime / botCount
  );

  let botIndex = 0;

  function spawnOne() {

    // Không tạo bot cho phiên đã kết thúc
    if (timeRaceRound !== round) return;
    if (timeRaceRound.id !== roundId) return;

    // Dừng khi đã đủ số lượng
    if (botIndex >= botCount) return;

    // Không tạo bot sau khi đóng cược
    if (Date.now() >= round.betEndAt - 3000) {
      return;
    }


const isSharedBet = botIndex % 4 === 0;

const botAmount = isSharedBet
  ? sharedBet
  : betList[
      Math.floor(Math.random() * betList.length)
    ];

const bot = {
  uid: "bot_" + roundId + "_" + botIndex,
  name: "???",
  total: botAmount,
  simulated: true
};


    round.bots.push(bot);
    botIndex++;

    // Gửi danh sách mới cho tất cả người xem
    io.emit(
      "time-race-bet-list",
      getTimeRaceBetList()
    );

    if (botIndex < botCount) {
      setTimeout(spawnOne, spawnDelay);
    }
  }


  // Bắt đầu tạo bot sau 3 giây kể từ đầu phiên
setTimeout(() => {

  // Chỉ chạy nếu vẫn đúng phiên hiện tại
  if (timeRaceRound !== round) return;

  spawnOne();

}, 3000);
}



const timeRaceRoundState = loadTimeRaceRoundCount();

let timeRaceRoundCount =
  timeRaceRoundState.count || 0;

let timeRaceRoundDayTs =
  timeRaceRoundState.dayTs || getTodayStartTsVN();




// ================================
// 📜 TIME RACE HISTORY (GLOBAL)
// ================================
const TIME_RACE_HISTORY_FILE =
  "/opt/render/project/data/time_race_history.json";

const MAX_TIME_RACE_HISTORY = 20;

function loadTimeRaceHistory(){
  try{
    if(!fs.existsSync(TIME_RACE_HISTORY_FILE)) return [];
    return JSON.parse(
      fs.readFileSync(TIME_RACE_HISTORY_FILE,"utf8")
    );
  }catch(e){
    console.error("❌ Load time race history failed",e);
    return [];
  }
}

/* ==========================================
   TIME RACE ATOMIC GLOBAL HISTORY
========================================== */

function saveTimeRaceHistory(list) {

  return timeRaceSaveJsonAtomic(
    TIME_RACE_HISTORY_FILE,
    list
  );

}

let timeRaceHistory = loadTimeRaceHistory();



// ================================
// ⏱️ TIME RACE (CRASH GAME)
// ================================

const TIME_RACE_TOTAL = 60000;   // 60s 1 round
const TIME_RACE_BET = 15000;     // 15s đặt cược
const TIME_RACE_TICK = 100;      // update mỗi 100ms

function pickCrashPoint(){

  const houseEdge = 0.05; // 5% nhà cái

  const r = Math.random();

  // 1% auto crash tại x1.00 (tăng cảm giác kịch tính)
if(r < 0.01){
  return 0;
}

  const crash = (1 - houseEdge) / (1 - r);

  return Number(Math.max(1, crash).toFixed(2));
}

function createTimeRaceRound(){

  const todayStart = getTodayStartTsVN();
  if(todayStart !== timeRaceRoundDayTs){
    timeRaceRoundCount = 0;
    timeRaceRoundDayTs = todayStart;
  }

  const now = Date.now();

  return {
    id: timeRaceRoundCount + 1,   // ✅ dùng round trong ngày
    startAt: now,
    betEndAt: now + TIME_RACE_BET,
    endAt: now + TIME_RACE_TOTAL,
    crashPoint: pickCrashPoint(),
    currentMultiplier: 1,
    bets: [],
    stopped: [],
    crashed: false,
    overridden: false, // ✅ THÊM DÒNG NÀY
      // ✅ CHÈN NGAY ĐÂY
    bots: []
  };
}


let timeRaceRound = createTimeRaceRound();

/* ==========================================
   LSP STORAGE ENGINE V1.3A.4F.1
   TIME RACE ATOMIC BET PROTECTION
========================================== */



let timeRacePendingBet = null;

/* ==========================================
   LSP STORAGE ENGINE V1.3A.4F.4
   TIME RACE PERSISTENT ROUND RECOVERY
========================================== */

let timeRaceRecoveryReady = false;

let timeRaceRecoveryRetryAt = 0;


/* VALIDATE PERSISTENT JOURNAL */

function timeRaceJournalMatches(
  journal,
  roundKey,
  roundId,
  betId,
  bet
) {

  return (
    !!journal &&
    typeof journal.betId === "string" &&
    !!journal.betId &&
    typeof journal.roundKey === "string" &&
    !!journal.roundKey &&
    Number.isSafeInteger(journal.roundId) &&
    journal.roundId > 0 &&
    Number.isSafeInteger(journal.bet) &&
    journal.bet > 0 &&
    journal.roundKey === roundKey &&
    journal.roundId === roundId &&
    journal.betId === betId &&
    journal.bet === bet
  );

}


/* VERIFY JOURNAL HAS NOT BEEN SETTLED */

function timeRaceOpenJournalMatches(
  me,
  roundKey,
  roundId,
  betId,
  bet
) {

  if (
    !timeRaceJournalMatches(
      me?.timeRacePendingRound,
      roundKey,
      roundId,
      betId,
      bet
    )
  ) {
    return false;
  }

  const debit =
    me.timeRaceLastBetCommit;

  const stop =
    me.timeRaceLastStopCommit;

  const loss =
    me.timeRaceLastLossCommit;

  const recovery =
    me.timeRaceLastRecovery;

  return (
    debit?.id === betId &&
    debit.roundKey === roundKey &&
    debit.roundId === roundId &&
    debit.bet === bet &&
    stop?.roundKey !== roundKey &&
    stop?.betId !== betId &&
    loss?.key !== roundKey &&
    loss?.betId !== betId &&
    recovery?.roundKey !== roundKey &&
    recovery?.betId !== betId
  );

}


/* ==========================================
   RECOVER INTERRUPTED TIME RACE ROUNDS
========================================== */

function timeRaceRecoverInterruptedRounds() {

  if (timeRaceRecoveryReady) return true;

  if (
    Date.now() < timeRaceRecoveryRetryAt
  ) {
    return false;
  }

  timeRaceRecoveryRetryAt =
    Date.now() + 1000;

  try {

    if (
      process.env.LSP_WRITE_VERSION_ENFORCE_PILOT
        !== "true"
    ) {

      throw new Error(
        "TIME_RACE_PROTECTED_WRITE_REQUIRED"
      );

    }

    if (!fs.existsSync(USERS_FILE)) {

      throw new Error(
        "TIME_RACE_USERS_MISSING"
      );

    }

    const users = loadUsers();

    if (
      !users ||
      typeof users !== "object" ||
      Array.isArray(users)
    ) {

      throw new Error(
        "TIME_RACE_INVALID_USERS"
      );

    }

    const refunded = [];

    for (
      const [uid, me] of Object.entries(users)
    ) {

      const journal =
        me?.timeRacePendingRound;

      if (journal === undefined) {
        continue;
      }

      const debit =
        me?.timeRaceLastBetCommit;

      if (
        !timeRaceJournalMatches(
          journal,
          debit?.roundKey,
          debit?.roundId,
          debit?.id,
          debit?.bet
        )
      ) {

        throw new Error(
          "TIME_RACE_RECOVERY_BET_MISMATCH"
        );

      }

      const stop =
        me.timeRaceLastStopCommit;

      const loss =
        me.timeRaceLastLossCommit;

      const recovery =
        me.timeRaceLastRecovery;

      if (
        stop?.roundKey === journal.roundKey ||
        stop?.betId === journal.betId ||
        loss?.key === journal.roundKey ||
        loss?.betId === journal.betId ||
        recovery?.roundKey === journal.roundKey ||
        recovery?.betId === journal.betId
      ) {

        throw new Error(
          "TIME_RACE_RECOVERY_ALREADY_CLOSED"
        );

      }

      const balance = Number(
        me.profile?.coins
      );

      if (
        !Number.isSafeInteger(balance) ||
        balance < 0 ||
        !Number.isSafeInteger(
          balance + journal.bet
        )
      ) {

        throw new Error(
          "TIME_RACE_RECOVERY_INVALID_BALANCE"
        );

      }

      /* REFUND ORIGINAL BET */

      me.profile.coins =
        balance + journal.bet;

      /* PERSIST RECOVERY IDENTITY */

      me.timeRaceLastRecovery = {

        roundKey: journal.roundKey,

        roundId: journal.roundId,

        betId: journal.betId,

        amount: journal.bet,

        at: Date.now()

      };

      delete me.timeRacePendingRound;

      refunded.push(uid);

    }

    /* ATOMIC RECOVERY COMMIT */

    if (refunded.length) {

      saveUsers(users, true, true);

    }

    timeRaceRecoveryReady = true;

    console.log(
      "[TIME RACE RECOVERY READY]",
      {
        accounts: refunded.length
      }
    );

    for (const uid of refunded) {

      try {

        emitCoinUpdate(uid, users);

      } catch (error) {

        console.error(
          "[TIME RACE RECOVERY NOTIFY]",
          error.name
        );

      }

    }

    return true;

  } catch (error) {

    console.error(
      "[TIME RACE RECOVERY PAUSED]",
      error.code || error.message
    );

    return false;

  }

}


/* ==========================================
   LSP STORAGE ENGINE V1.3A.4F.2
   TIME RACE STOP SETTLEMENT PROTECTION
========================================== */

let timeRacePendingStop = null;

function timeRaceStopMarkerMatches(marker, entry) {

  return (
    marker?.id === entry.id &&
    marker.roundKey === entry.roundKey &&
    marker.roundId === entry.round.id &&
    marker.betId === entry.betId &&
    marker.bet === entry.bet &&
    marker.multiplier === entry.multiplier &&
    marker.win === entry.win
  );

}


/* ==========================================
   APPLY CONFIRMED STOP
========================================== */

function timeRaceApplyCommittedStop(entry, users) {

  const round = entry.round;

  if (
    timeRaceRound !== round ||
    round.storageKey !== entry.roundKey ||
    !round.bets.some(b =>
      b.uid === entry.uid &&
      b.id === entry.betId &&
      b.bet === entry.bet
    )
  ) {
    throw new Error(
      "TIME_RACE_STOP_MISMATCH"
    );
  }

  if (round.stopped.includes(entry.uid)) {
    return;
  }

  round.stopped.push(entry.uid);

  try {

    emitCoinUpdate(entry.uid, users);

    emitTimeRacePlayers(users);

    emitToUser(
      entry.uid,
      "time-race-my-history",
      filterTimeRaceHistoryToday(
        users[entry.uid].timeRaceHistory
      )
    );

    emitToUser(
      entry.uid,
      "time-race-stopped",
      {
        multiplier: entry.multiplier,
        win: entry.win
      }
    );

  } catch (error) {

    console.error(
      "[TIME RACE STOP NOTIFY]",
      error.name
    );

  }

}


/* ==========================================
   VERIFY UNCERTAIN STOP COMMIT
========================================== */

function timeRaceResolvePendingStop() {

  const entry = timeRacePendingStop;

  if (!entry) return true;

  if (
    Date.now() < (entry.retryAt || 0)
  ) {
    return false;
  }

  entry.retryAt = Date.now() + 1000;

  try {

    if (
      entry.round !== timeRaceRound ||
      !fs.existsSync(USERS_FILE)
    ) {
      return false;
    }

    const users = loadUsers();

    const me = users[entry.uid];

    if (!me?.profile) return false;

    const marker =
      me.timeRaceLastStopCommit;

    const markerId =
      marker?.id ?? null;

    if (markerId === entry.id) {

      if (
        !timeRaceStopMarkerMatches(
          marker,
          entry
        )
      ) {
        return false;
      }

      if (me.timeRacePendingRound !== undefined) {

        return false;

      }

      timeRaceApplyCommittedStop(
        entry,
        users
      );

      entry.committed = true;

    } else if (
      markerId !== entry.previousId ||
      entry.committed
    ) {

      return false;

    }

    timeRacePendingStop = null;

    return true;

  } catch (error) {

    console.error(
      "[TIME RACE STOP RECONCILE]",
      error.name
    );

    return false;

  }

}


/* ==========================================
   UNIFIED TIME RACE STORAGE GUARD
========================================== */

function timeRaceStorageReady() {

  return (
    timeRaceRecoverInterruptedRounds() &&
    timeRaceResolvePendingBet() &&
    timeRaceResolvePendingStop()
  );

}

function timeRaceApplyCommittedBet(entry, users) {

  const round = entry.round;

  if (
    timeRaceRound !== round ||
    round.storageKey !== entry.roundKey
  ) {
    throw new Error(
      "TIME_RACE_ROUND_MISMATCH"
    );
  }

  const existing = round.bets.find(
    b => b.uid === entry.uid
  );

  if (
    existing &&
    existing.id !== entry.id
  ) {
    throw new Error(
      "TIME_RACE_BET_MISMATCH"
    );
  }

  if (!existing) {

    round.bets.push({
      id: entry.id,
      uid: entry.uid,
      bet: entry.bet
    });

  }

  try {

    emitCoinUpdate(entry.uid, users);

    emitTimeRacePlayers(users);

    emitToUser(
      entry.uid,
      "time-race-bet-ok"
    );

    io.emit(
      "time-race-bet-list",
      getTimeRaceBetList()
    );

  } catch (error) {

    console.error(
      "[TIME RACE BET NOTIFY]",
      error.name
    );

  }

}


/* ==========================================
   VERIFY UNCERTAIN BET COMMIT
========================================== */

function timeRaceResolvePendingBet() {

  const pending = timeRacePendingBet;

  if (!pending) return true;

  if (
    Date.now() < (pending.retryAt || 0)
  ) {
    return false;
  }

  pending.retryAt = Date.now() + 1000;

  try {

    if (
      pending.round !== timeRaceRound ||
      !fs.existsSync(USERS_FILE)
    ) {
      return false;
    }

    const users = loadUsers();

    const me = users[pending.uid];

    if (!me?.profile) return false;

    const marker =
      me.timeRaceLastBetCommit;

    const markerId =
      marker?.id ?? null;

    if (markerId === pending.id) {

      if (
        marker.roundKey !== pending.roundKey ||
        marker.roundId !== pending.round.id ||
        marker.bet !== pending.bet
      ) {
        return false;
      }

      if (
        !timeRaceOpenJournalMatches(
          me,
          pending.roundKey,
          pending.round.id,
          pending.id,
          pending.bet
        )
      ) {

        return false;

      }

      timeRaceApplyCommittedBet(
        pending,
        users
      );

      pending.committed = true;

    } else if (
      markerId !== pending.previousId
    ) {

      return false;

    }

    timeRacePendingBet = null;

    return true;

  } catch (error) {

    console.error(
      "[TIME RACE BET RECONCILE]",
      error.name
    );

    return false;

  }

}


// Tạo bot ngay cho vòng đầu tiên khi server khởi động
startFakeBotFlow();


/* ==========================================
   LSP STORAGE ENGINE V1.1B
   TIME RACE SNAPSHOT REUSE
========================================== */

function emitTimeRacePlayers(users){

  users = users ?? (
    timeRaceRound.bets.length
      ? loadUsersReadOnly()
      : {}
  );

  const list = timeRaceRound.bets.map(b=>{
    const me = users[b.uid];
    return {
      uid: b.uid,
      name: me?.profile?.name || "Player",
      bet: b.bet,
      stopped: timeRaceRound.stopped.includes(b.uid)
    };
  });

  io.emit("admin-time-race-players",{
    roundId: timeRaceRound.id,
    players: list
  });
}



// 🔔 Emit secret round đầu tiên cho admin
io.on("connection", socket => {
  const usersNow = loadUsers();
  const uid = socket.data?.uid;
  if (!uid) return;

  const me = usersNow[uid];
  if (me?.role === "admin") {
    socket.emit("admin-time-race-secret-update", {
      roundId: timeRaceRound.id,
      crashPoint: timeRaceRound.crashPoint,
      betEndAt: timeRaceRound.betEndAt,
      endAt: timeRaceRound.endAt,
      crashed: timeRaceRound.crashed
    });
  }
});



/* ==========================================
   LSP STORAGE ENGINE V1.3A.4F.3
   TIME RACE CRASH SETTLEMENT PROTECTION
========================================== */

function timeRaceFinishCrash(round) {

  if (
    round !== timeRaceRound ||
    !round.crashed
  ) {
    return;
  }

  const now = Date.now();

  if (
    round.crashPublished &&
    now < round.nextRoundAt
  ) {
    return;
  }

  // Limit storage retry to once per second

  if (
    now < (round.crashRetryAt || 0)
  ) {
    return;
  }

  round.crashRetryAt = now + 1000;

  try {

    round.storageKey ||= crypto.randomUUID();

    const key = round.storageKey;

    const crashPoint = round.crashPoint;

    if (
      !Number.isFinite(crashPoint) ||
      crashPoint < 0
    ) {
      throw new Error(
        "TIME_RACE_INVALID_CRASH"
      );
    }

    /* ==========================================
       VERIFY AND COMMIT LOSS HISTORY
    ========================================== */

    if (!round.lossComplete) {

      const losses = round.bets.filter(
        b => !round.stopped.includes(b.uid)
      );

      let users = {};

      if (losses.length) {

        if (!fs.existsSync(USERS_FILE)) {

          throw new Error(
            "TIME_RACE_USERS_MISSING"
          );

        }

        users = loadUsers();

        let committed = 0;

        const seen = new Set();

        /* VERIFY ALL ORIGINAL BETS */

        for (const b of losses) {

          const me = users[b.uid];

          const debit =
            me?.timeRaceLastBetCommit;

          if (
            seen.has(b.uid) ||
            !b.id ||
            !Number.isSafeInteger(b.bet) ||
            b.bet <= 0 ||
            !me?.profile ||
            debit?.id !== b.id ||
            debit.roundKey !== key ||
            debit.roundId !== round.id ||
            debit.bet !== b.bet
          ) {

            throw new Error(
              "TIME_RACE_LOSS_BET_MISMATCH"
            );

          }

          seen.add(b.uid);

          /* PROTECT CONFIRMED STOP */

          const stop =
            me.timeRaceLastStopCommit;

          if (
            stop?.roundKey === key ||
            stop?.betId === b.id
          ) {

            throw new Error(
              "TIME_RACE_LOSS_STOP_CONFLICT"
            );

          }

          /* DETECT PREVIOUS LOSS COMMIT */

          const marker =
            me.timeRaceLastLossCommit;

          if (
            marker?.key === key ||
            marker?.betId === b.id
          ) {

            if (
              marker.key !== key ||
              marker.roundId !== round.id ||
              marker.betId !== b.id ||
              marker.bet !== b.bet ||
              marker.crashPoint !== crashPoint
            ) {

              throw new Error(
                "TIME_RACE_LOSS_MARKER_MISMATCH"
              );

            }


            if (
              me.timeRacePendingRound !== undefined
            ) {

              throw new Error(
                "TIME_RACE_CLOSED_JOURNAL_REMAINS"
              );

            }

            committed++;

          } else {

            if (
              !timeRaceOpenJournalMatches(
                me,
                key,
                round.id,
                b.id,
                b.bet
              )
            ) {

              throw new Error(
                "TIME_RACE_LOSS_JOURNAL_MISMATCH"
              );

            }

          }

        }

        /* VERIFY NO ORPHAN PENDING JOURNAL */

        for (
          const [uid, account] of Object.entries(users)
        ) {

          if (
            account?.timeRacePendingRound !== undefined &&
            !seen.has(uid)
          ) {

            throw new Error(
              "TIME_RACE_ORPHAN_JOURNAL"
            );

          }

        }

        /* REJECT PARTIAL COMMIT */


        if (
          committed !== 0 &&
          committed !== losses.length
        ) {

          throw new Error(
            "TIME_RACE_PARTIAL_LOSS_COMMIT"
          );

        }

        /* SAVE LOSS HISTORY ONCE */

        if (committed === 0) {

          for (const b of losses) {

            const me = users[b.uid];

            me.timeRaceHistory =
              filterTimeRaceHistoryToday(
                me.timeRaceHistory
              );

            me.timeRaceHistory.unshift({

              roundId: round.id,

              ts: round.crashAt,

              bet: b.bet,

              stopMultiplier: crashPoint,

              win: 0,

              result: "lose"

            });

            me.timeRaceHistory =
              filterTimeRaceHistoryToday(
                me.timeRaceHistory
              );

            /* PERSIST LOSS COMMIT MARKER */

            me.timeRaceLastLossCommit = {

              key,

              roundId: round.id,

              betId: b.id,

              bet: b.bet,

              crashPoint

            };

            /* CLOSE PERSISTENT BET JOURNAL */

            delete me.timeRacePendingRound;

          }

          /* PROTECTED JOURNAL COMMIT */

          saveUsers(users, true, true);

        }

      }

      /* PREPARE CONFIRMED NOTIFICATIONS */

      round.lossNotifications =
        losses.map(b => ({

          uid: b.uid,

          history:
            filterTimeRaceHistoryToday(
              users[b.uid].timeRaceHistory
            )

        }));

      round.lossComplete = true;

    }


    /* ==========================================
       ATOMIC GLOBAL HISTORY
    ========================================== */

    if (!round.globalHistoryComplete) {

      const nextHistory = [

        {
          key,
          roundId: round.id,
          crashPoint,
          ts: round.crashAt
        },

        ...timeRaceHistory.filter(
          row => row.key !== key
        )

      ].slice(0, MAX_TIME_RACE_HISTORY);

      saveTimeRaceHistory(
        nextHistory
      );

      timeRaceHistory = nextHistory;

      round.globalHistoryComplete = true;

    }


    /* ==========================================
       PUBLISH CRASH ONCE
    ========================================== */

    if (!round.crashPublished) {

      round.crashPublished = true;

      try {

        io.emit(
          "time-race-history-update",
          timeRaceHistory
        );

        for (
          const item of round.lossNotifications
        ) {

          emitToUser(
            item.uid,
            "time-race-lost",
            { crashPoint }
          );

          emitToUser(
            item.uid,
            "time-race-my-history",
            item.history
          );

        }

        io.emit("time-race-crash", {

          crashPoint:
            crashPoint <= 1
              ? 0
              : crashPoint

        });

      } catch (error) {

        console.error(
          "[TIME RACE CRASH NOTIFY]",
          error.name
        );

      }

      // Preserve the 5-second round transition

      round.nextRoundAt =
        Date.now() + 5000;

      return;

    }


    /* ==========================================
       SAFE NEXT ROUND
    ========================================== */

    if (Date.now() < round.nextRoundAt) {
      return;
    }

    saveTimeRaceRoundCount({

      dayTs: timeRaceRoundDayTs,

      count: round.id

    });

    timeRaceRoundCount = round.id;

    timeRaceRound = createTimeRaceRound();

    try {

      startFakeBotFlow();

      io.emit(
        "time-race-bet-list",
        []
      );

      emitTimeRacePlayers();

      io.emit(
        "admin-time-race-secret-update",
        {

          roundId: timeRaceRound.id,

          crashPoint:
            timeRaceRound.crashPoint,

          betEndAt:
            timeRaceRound.betEndAt,

          endAt:
            timeRaceRound.endAt,

          crashed: false

        }
      );

      io.emit(
        "time-race-round-count",
        {
          roundCountToday:
            timeRaceRoundCount
        }
      );

      io.emit("time-race-new", {

        roundId: timeRaceRound.id,

        betEndAt:
          timeRaceRound.betEndAt,

        serverNow: Date.now()

      });

      io.emit("time-race-tick", {
        multiplier: 1
      });

    } catch (error) {

      console.error(
        "[TIME RACE NEXT ROUND NOTIFY]",
        error.name
      );

    }

  } catch (error) {

    console.error(
      "[TIME RACE CRASH PAUSED]",
      error.code || error.message
    );

  }

}


/* ==========================================
   TIME RACE MAIN TIMER
========================================== */

setInterval(() => {

  /* VERIFY BET AND STOP STORAGE */

  if (!timeRaceStorageReady()) return;

  const round = timeRaceRound;

  const now = Date.now();

  /* RETRY UNFINISHED CRASH SETTLEMENT */

  if (round.crashed) {

    timeRaceFinishCrash(round);

    return;

  }

  if (now < round.betEndAt) return;

  const elapsed =
    (now - round.betEndAt) / 1000;

  const multiplier = Number(

    Math.exp(
      elapsed * 0.045
    ).toFixed(2)

  );

  round.currentMultiplier =
    multiplier;

  try {

    io.emit("time-race-tick", {
      multiplier
    });

  } catch (error) {

    console.error(
      "[TIME RACE TICK NOTIFY]",
      error.name
    );

  }

  /* LOCK CRASH BEFORE SETTLEMENT */

  if (
    multiplier >= round.crashPoint
  ) {

    round.crashed = true;

    round.crashAt = now;

    timeRaceFinishCrash(round);

  }

}, TIME_RACE_TICK);



// ================================
// 🔐 SOCKET AUTH & FORCE LOGOUT (FIX)
// ================================
io.on("connection", socket => {



  
// UID was verified by Socket.IO middleware
const uid = socket.data.uid;

// Device identifier is client metadata only
const deviceId =
  socket.handshake.auth?.deviceId || null;

socket.data.deviceId = deviceId;


// =======================================
// DTP ADMIN - LOGIN BẰNG MẬT KHẨU
// =======================================

socket.data.dtpAdminUntil = 0;

socket.on("dtp-admin-login", (data, callback) => {

  const reply = typeof callback === "function"
    ? callback
    : () => {};

  const ip = String(
    socket.handshake.address || "unknown"
  );

  const now = Date.now();

  const record = dtpAdminAttempts.get(ip) || {
    failures: 0,
    blockedUntil: 0,
    lastAttempt: now
  };

  record.lastAttempt = now;

  // Khóa tạm thời khi thử quá nhiều lần
  if (now < record.blockedUntil) {
    return reply({
      ok: false,
      message: "Too many attempts. Please try again in 15 minutes."
    });
  }

  if (!DTP_ADMIN_PASSWORD) {
    return reply({
      ok: false,
      message: 	"DTP_ADMIN_PASSWORD has not been configured on the server."
    });
  }

  if (!dtpPasswordMatches(data?.password)) {

    record.failures++;

    if (record.failures >= 5) {
      record.failures = 0;
      record.blockedUntil =
        now + 15 * 60 * 1000;
    }

    dtpAdminAttempts.set(ip, record);

    return reply({
      ok: false,
      message: "Incorrect admin password."
    });
  }

  // Xác thực thành công
  dtpAdminAttempts.delete(ip);

  socket.data.dtpAdminUntil =
    now + DTP_ADMIN_TTL_MS;

  return reply({
    ok: true,
    ...getDtpAdminSnapshot()
  });

});


// =======================================
// DTP ADMIN - GET CURRENT STATE
// =======================================

socket.on("dtp-admin-get-state", (_data, callback) => {

  const reply = typeof callback === "function"
    ? callback
    : () => {};

  if (!isDtpAdminSocket(socket)) {
    return reply({
      ok: false,
      code: "AUTH_REQUIRED",
      message: "Please enter your password again."
    });
  }

  reply({
    ok: true,
    ...getDtpAdminSnapshot()
  });

});


// =======================================
// DTP ADMIN - OVERRIDE RESULT
// =======================================

socket.on("dtp-admin-override", (data, callback) => {

  const reply = typeof callback === "function"
    ? callback
    : () => {};

  // BẮT BUỘC ĐÃ XÁC THỰC
  if (!isDtpAdminSocket(socket)) {
    return reply({
      ok: false,
      code: "AUTH_REQUIRED",
      message: "Your authentication session has expired."
    });
  }

  const winner = data?.winner;

  if (!["dragon", "tiger", "phoenix"].includes(winner)) {
    return reply({
      ok: false,
      message: "Invalid result."
    });
  }

  if (Date.now() >= dtpRound.endAt) {
    return reply({
      ok: false,
      message: "The current round has ended."
    });
  }

  // Cập nhật kết quả hiện tại
  dtpRound.secretResult = winner;

  console.warn(
    "[DTP ADMIN] Change result",
    dtpRound.id,
    winner
  );

  const snapshot = getDtpAdminSnapshot();

  reply({
    ok: true,
    ...snapshot
  });

  // Đồng bộ riêng cho admin
  emitToDtpAdmins(
    "dtp-admin-secret-update",
    snapshot
  );

});


// =======================================
// DTP ADMIN - LOGOUT
// =======================================

socket.on("dtp-admin-logout", (_data, callback) => {

  socket.data.dtpAdminUntil = 0;

  if (typeof callback === "function") {
    callback({ ok: true });
  }

});

  
// ========================================
// 🔐 WHEEL8 ADMIN - PASSWORD LOGIN
// ========================================

socket.data.wheel8Admin = false;

let wheel8LoginFailures = 0;
let wheel8LoginBlockedUntil = 0;

socket.on("wheel8-admin-login", async (data, callback) => {
  lspDeletionAsyncInFlight++;
  try {

  const reply = typeof callback === "function"
    ? callback
    : () => {};

  if (socket.data.wheel8Admin) {
    return reply({ ok: true });
  }

  const now = Date.now();

  if (now < wheel8LoginBlockedUntil) {
    return reply({
      ok: false,
      message: "Too many attempts. Please try again later."
    });
  }

  if (!WHEEL8_ADMIN_PASSWORD) {
    return reply({
      ok: false,
      message: "The Wheel8 admin password has not been configured on the server."
    });
  }

  const password = data?.password;

  if (!wheel8PasswordMatches(password)) {
    wheel8LoginFailures++;

    if (wheel8LoginFailures >= 5) {
      wheel8LoginBlockedUntil = Date.now() + 60000;
      wheel8LoginFailures = 0;
    }

    return reply({
      ok: false,
      message: "Incorrect admin password."
    });
  }

  wheel8LoginFailures = 0;
  wheel8LoginBlockedUntil = 0;

  socket.data.wheel8Admin = true;
  socket.join(WHEEL8_ADMIN_ROOM);

  reply({ ok: true });

  // Gửi dữ liệu hiện tại sau khi xác thực
  if (wheel8Round?.secret) {
    socket.emit("admin-wheel8-secret", {
      roundId: wheel8Round.id,
      slot: wheel8Round.secret.slot,
      multiplier: wheel8Round.secret.multiplier,
      hash: wheel8Round.secret.hash,
      endAt: wheel8Round.endAt,
      overridden: wheel8Round.secret.overridden || false,
      event: wheel8Round.forcedEvent || null
    });
  }

  socket.emit(
    "admin-wheel8-bets-update",
    getAdminWheel8Data()
  );

  } finally { lspDeletionAsyncInFlight--; }
});

// ========================================
// 🛠 WHEEL8 ADMIN OVERRIDE - PASSWORD AUTH
// ========================================

socket.on("admin-wheel8-override", (data, callback) => {

  const reply = typeof callback === "function"
    ? callback
    : () => {};

  // 🔒 Chỉ kết nối đã nhập đúng mật khẩu
  if (!socket.data.wheel8Admin) {
    return reply({
      ok: false,
      message: "You have not authenticated with the admin password."
    });
  }

  if (!wheel8Round?.secret) {
    return reply({
      ok: false,
      message: "No Wheel8 round is currently available."
    });
  }

  const validEvents = ["x5-all", "x45-all"];
  const event = data?.event;
  const isEvent = validEvents.includes(event);

  const slot = Number(data?.slot);

  if (!isEvent &&
      (!Number.isInteger(slot) || slot < 1 || slot > 8)) {
    return reply({
      ok: false,
      message: "Invalid slot."
    });
  }

  const remain = Math.max(
    0,
    Math.floor((wheel8Round.endAt - Date.now()) / 1000)
  );


  if (remain <= 5 || wheel8Round.finalStop) {
    return reply({
      ok: false,
      message: "The customization window has expired."
    });
  }

  const selectedSlot = isEvent
    ? (event === "x5-all" ? 1 : 2)
    : slot;

  const multiplier = isEvent
    ? (event === "x5-all" ? 5 : 45)
    : WHEEL8_SLOTS[selectedSlot - 1].m;

  wheel8Round.forcedEvent = isEvent ? event : null;

  wheel8Round.secret = {
    slot: selectedSlot,
    multiplier,
    event: wheel8Round.forcedEvent,

    hash: crypto
      .createHash("sha256")
      .update(
        wheel8Round.id + ":" +
        selectedSlot + ":" +
        multiplier + ":" +
        (wheel8Round.forcedEvent || "")
      )
      .digest("hex"),

    overridden: true
  };

  console.log("🛠 WHEEL8 ADMIN OVERRIDE:", {
    roundId: wheel8Round.id,
    slot: selectedSlot,
    multiplier,
    event: wheel8Round.forcedEvent
  });

  emitWheel8Admin("admin-wheel8-secret", {
    roundId: wheel8Round.id,
    slot: selectedSlot,
    multiplier,
    hash: wheel8Round.secret.hash,
    endAt: wheel8Round.endAt,
    overridden: true,
    event: wheel8Round.forcedEvent
  });

  reply({
    ok: true,
    message: 	"The Wheel8 result has been updated."
  });
});



  if (!uid) return;


// ================================
// 🎡 RESTORE WHEEL8 BETS WHEN RELOAD
// ================================



socket.on("toggle-top-name", ()=>{

  const uid = socket.data.uid
  if(!uid) return

  const users = loadUsers()
  const me = users[uid]

  if(!me?.profile) return

  me.profile.showTopName = !me.profile.showTopName

  saveUsers(users)

  socket.emit("top-name-status", me.profile.showTopName)

})




/* ==========================================
   WHEEL8 DOUBLE REWARD - SOCKET EVENTS
========================================== */

socket.on("wheel8-double-get", () => {

  const uid = socket.data.uid;

  if (!uid) return;

  try {

    const users =
      loadUsersReadOnly();

    const offer =
      users[uid]?.wheel8DoubleOffer;

    if (

      !offer ||

      offer.status !== "pending"

    ) return;


    const offerId =
      wheel8DoubleOfferId(uid, offer);


    if (Date.now() >= offer.expiresAt) {

      settleWheel8Double(

        uid,

        "keep",

        offerId

      );

      return;

    }


    socket.emit("wheel8-double-offer", {

      offerId,

      roundId: offer.roundId,

      profit: offer.profit,

      expiresAt: offer.expiresAt

    });

  } catch (error) {

    console.error(

      "[WHEEL8 DOUBLE GET]",

      error.name

    );

  }

});


socket.on("wheel8-double-select", (data, callback) => {
  const reply = typeof callback === "function"
    ? callback
    : () => {};

  const uid = socket.data.uid;

  if (!uid) {
    return reply({
      ok: false,
      message: "Authentication required"
    });
  }

  const action = data?.action;

  if (!["keep", "red", "black"].includes(action)) {
    return reply({
      ok: false,
      message: "Invalid selection"
    });
  }

/* ==========================================
   REQUIRED DOUBLE OFFER IDENTITY
========================================== */

const offerId = data?.offerId;

if (

  typeof offerId !== "string" ||

  !offerId ||

  offerId.length > 200

) {

  return reply({

    ok: false,

    message: "Reward identity required"

  });

}


const result = settleWheel8Double(

  uid,

  action,

  offerId

);

reply(result);


});


socket.on("wheel8-get-history",()=>{
socket.emit("wheel8-history",wheel8History)
})


socket.emit("wheel8-round-info",{
  roundId: wheel8Round.id,
  endAt: wheel8Round.endAt
})

// ================================
// 📜 SEND USER BET HISTORY
// ================================

socket.on("wheel8-get-my-history", () => {

  const uid = socket.data.uid;
  if (!uid) return;

// Đồng bộ lịch sử theo ngày hiện tại

try {

  cleanWheel8UserHistory();

} catch (error) {

  console.error(
    "[WHEEL8 HISTORY READ]",
    error.name
  );

  return;

}

  // Chỉ gửi dữ liệu còn hiệu lực
  socket.emit(
    "wheel8-my-history",
    wheel8UserHistory[uid] || []
  );

});





// gửi round hiện tại khi user vào game
socket.emit("wheel8-round-new",{
roundId: wheel8Round.id
})


// Người vào khi đồng hồ đã qua mốc 20s
// vẫn nhìn thấy HOT SLOT hiện tại.

if (
  wheel8Round.hotSlotEmitted &&
  wheel8Round.endAt > Date.now()
) {
  socket.emit("wheel8-hot-slot", {
    roundId: wheel8Round.id,
    slot: wheel8Round.hotSlot
  });
}



socket.emit("wheel8-history",wheel8History)



const myWheelBets = [0,0,0,0,0,0,0,0];

wheel8Round.bets
.filter(b => b.uid === uid)
.forEach(b => {
  myWheelBets[b.slot - 1] += b.bet;
});

socket.emit("wheel8-my-bets", myWheelBets);



// 🔥 gửi danh sách cược hiện tại cho admin
emitAdminDtpBets();

// ==========================================
// SECURE SOCKET USER BINDING
// ==========================================

if (
  socket.data.authenticated === true &&
  socket.data.uid
) {
  bindSocketToUser(
    socket.data.uid,
    socket
  );
}




  const usersNow = loadUsers();
  const meNow = usersNow[uid];







// ================================
// 💎 SEND DIAMOND WHEN CONNECT
// ================================
if (meNow?.profile) {

  meNow.profile.diamonds = Math.floor(
    Number(meNow.profile.diamonds || 0)
  );

    meNow.profile.coins = Math.floor(
    Number(meNow.profile.coins || 0)
  );


socket.emit("coin-update", {
  coins: meNow.profile.coins
});
}





// ================================
// 💣 SEND CURRENT TIME RACE SECRET TO ADMIN
// ================================
if (meNow?.role === "admin" && timeRaceRound) {

  socket.emit("admin-time-race-secret-update", {
    roundId: timeRaceRound.id,
    crashPoint: timeRaceRound.crashPoint,
    betEndAt: timeRaceRound.betEndAt,
    endAt: timeRaceRound.endAt,
    crashed: timeRaceRound.crashed
  });

}




  // 🔥 GỬI COIN NGAY KHI CONNECT (QUAN TRỌNG)
  const users = loadUsers();
  const me = users[uid];

  const coins = Number(me?.profile?.coins || 0);





// ================================
// 🎡 WHEEL8 BET
// ================================

const betCooldown = new Map()

socket.on("wheel8-bet", (data) => {

if (!data || typeof data !== "object" || Array.isArray(data)) {
  socket.emit("wheel8-bet-fail", {
    message: "Invalid bet"
  });
  return;
}

let { slot, bet } = data;

const uid = socket.data.uid

if (!uid) return;


/* ==========================================
   WHEEL8 PROTECTED STORAGE GUARD
========================================== */

if (
  process.env.LSP_WRITE_VERSION_ENFORCE_PILOT !== "true" ||
  !wheel8RecoverInterruptedRounds() ||
  !wheel8ResolvePendingBet() ||
  !fs.existsSync(USERS_FILE)
) {
  socket.emit("wheel8-bet-fail", {
    message: "Wallet temporarily unavailable"
  });
  return;
}

// =====================
// 🚫 ANTI SPAM
// =====================
const now = Date.now()
const last = betCooldown.get(uid) || 0

if(now - last < 80){
return
}

betCooldown.set(uid, now)


// =====================
// ⏱ TIME CHECK
// =====================
const remain = Math.max(
0,
Math.floor((wheel8Round.endAt - Date.now()) / 1000)
)

if (wheel8Round.settlementLocked || remain <= 5) {


socket.emit("wheel8-bet-fail",{
  message:"Betting closed"
})
return
}


// =====================
// 👤 USER
// =====================

let users;

try {

  users = loadUsers();

} catch (error) {

  console.error(
    "[WHEEL8 BET LOAD]",
    error.name
  );

  socket.emit("wheel8-bet-fail", {
    message: "Wallet temporarily unavailable"
  });

  return;

}

const me = users[uid];

if (!me?.profile) return;


// =====================
// 🔧 FIX INPUT
// =====================
/* ==========================================
   WHEEL8 TRANSACTION SAFETY V1.5B.1
   SAFE INPUT & BALANCE VALIDATION
========================================== */

const numericInput = value =>
  typeof value === "number" ||
  (
    typeof value === "string" &&
    value.trim() !== ""
  );

slot = numericInput(slot)
  ? Number(slot)
  : NaN;

bet = numericInput(bet)
  ? Number(bet)
  : NaN;


/* VALIDATE SLOT */

if (
  !Number.isSafeInteger(slot) ||
  slot < 1 ||
  slot > 8
) {

  socket.emit("wheel8-bet-fail", {
    message: "Invalid slot"
  });

  return;

}


/* VALIDATE BET */

if (
  !Number.isSafeInteger(bet) ||
  bet <= 0
) {

  socket.emit("wheel8-bet-fail", {
    message: "Invalid bet"
  });

  return;

}


/* VALIDATE WALLET BALANCE */

const balance = Number(me.profile.coins);

if (
  !Number.isSafeInteger(balance) ||
  balance < 0
) {

  socket.emit("wheel8-bet-fail", {
    message: "Invalid balance"
  });

  return;

}


/* CHECK AVAILABLE BALANCE */

if (balance < bet) {

  socket.emit("wheel8-bet-fail", {
    message: "Not enough coins"
  });

  return;

}


/* CHECK ACCUMULATED BET VALUES */

const currentUserBet =
  wheel8Round.userBets?.[uid]?.[slot - 1] ?? 0;

const currentSlotPool =
  wheel8Round.slotPool?.[slot - 1] ?? 0;

if (
  !Number.isSafeInteger(currentUserBet) ||
  currentUserBet < 0 ||

  !Number.isSafeInteger(currentSlotPool) ||
  currentSlotPool < 0 ||

  !Number.isSafeInteger(currentUserBet + bet) ||

  !Number.isSafeInteger(currentSlotPool + bet)
) {

  socket.emit("wheel8-bet-fail", {
    message: "Bet exceeds limit"
  });

  return;

}


/* ==========================================
   WHEEL8 TRANSACTION SAFETY V1.5B.2
   PROTECTED WALLET DEBIT
========================================== */

wheel8Round.storageKey ||= crypto.randomUUID();


/* UNIQUE TRANSACTION IDENTITY */

const entry = {

  id: crypto.randomUUID(),

  uid,

  slot,

  bet,

  round: wheel8Round,

  roundId: wheel8Round.id,

  roundKey: wheel8Round.storageKey,

  previousId:
    me.wheel8LastBetCommit?.id ?? null,

  committed: false,

  applied: false

};


/* ==========================================
   WHEEL8 V1.5C
   PERSISTENT BET JOURNAL + WALLET DEBIT
========================================== */

try {

  /* VERIFY EXISTING JOURNAL */

  const old =
    wheel8AssertJournalMatches(
      me,
      wheel8Round,
      uid
    );

  const previousBets = old
    ? old.journal.bets
    : [];


  /* APPEND NEW BET */

  me.wheel8PendingRound = {

    roundKey: entry.roundKey,

    roundId: entry.roundId,

    bets: [

      ...previousBets,

      {
        id: entry.id,
        slot,
        bet
      }

    ]

  };


  /* STORE COMMIT IDENTITY */

  me.wheel8LastBetCommit = {

    id: entry.id,

    roundId: entry.roundId,

    roundKey: entry.roundKey,

    slot,

    bet

  };


  /* VALIDATE COMPLETE JOURNAL */

  wheel8AssertJournalMatches(
    me,
    wheel8Round,
    uid,
    entry
  );


  /* SAFE WALLET DEBIT */

  me.profile.coins = balance - bet;

} catch (error) {

  console.error(
    "[WHEEL8 JOURNAL PAUSED]",
    error.message
  );

  socket.emit("wheel8-bet-fail", {
    message: "Wallet storage unavailable"
  });

  return;

}


wheel8PendingBetCheck = entry;


/* ==========================================
   ATOMIC WALLET COMMIT
   FRESH WRITE + JOURNAL BARRIER
========================================== */

try {

  saveUsers(users, true, true);

  entry.committed = true;


  /* APPLY RAM ONLY AFTER COMMIT */

  wheel8ApplyCommittedBet(entry);

  entry.applied = true;

  wheel8PendingBetCheck = null;

} catch (error) {


  /* WRITE VERSION REJECTED */

  if (
    !entry.committed &&

    error.code === "LSP_WRITE_VERSION_CONFLICT"
  ) {

    wheel8PendingBetCheck = null;

    socket.emit("wheel8-bet-fail", {
      message: "Account data changed. Bet not saved."
    });

    return;

  }


  /* UNCERTAIN COMMIT RECONCILIATION */

  console.error(
    "[WHEEL8 BET UNCONFIRMED]",
    error.name
  );

  const resolved =
    wheel8ResolvePendingBet();

  if (resolved && entry.applied) {

    socket.emit("wheel8-bet-ok");

  } else {

    socket.emit("wheel8-bet-fail", {

      message: resolved
        ? "Bet not saved"
        : "Bet verification pending. Check your balance."

    });

  }

  return;

}


/* PUBLISH CONFIRMED TRANSACTION */

wheel8PublishBetState(entry, users);

socket.emit("wheel8-bet-ok");



})





//=====DTP=====

// =====================
// SEND CURRENT BETS
// =====================

const betSummary = {
  dragon:0,
  tiger:0,
  phoenix:0
};

const myBetRestore = {
  dragon:0,
  tiger:0,
  phoenix:0
};

dtpRound.bets.forEach(b=>{

  // tổng bet toàn phòng
  if(betSummary[b.side] !== undefined){
     betSummary[b.side] += b.bet;
  }

  // bet của chính user
  if(b.uid === uid){
     if(myBetRestore[b.side] !== undefined){
        myBetRestore[b.side] += b.bet;
     }
  }

});






/* ==========================================
   DTP - GET TODAY'S BET HISTORY
========================================== */

socket.on("dtp-get-my-history", () => {

  const uid = socket.data.uid;

  if (!socket.data.authenticated || !uid) {
    socket.emit("dtp-my-history", []);
    return;
  }

const users = loadUsersReadOnly();
const user = users[uid];

  if (!user) {
    socket.emit("dtp-my-history", []);
    return;
  }

  const todayStart = getTodayStartTsVN();
  const todayEnd = todayStart + 86400000;

  const list = Array.isArray(user.dtpHistory)
    ? user.dtpHistory.filter(r => {

        const ts = Number(r?.ts);

        return (
          Number.isFinite(ts) &&
          ts >= todayStart &&
          ts < todayEnd
        );

      }).slice(0, 30)
    : [];

  socket.emit("dtp-my-history", list);

});



socket.emit("dtp-round-new",{
  roundId: dtpRound.id
});

socket.emit("dtp-history-update", dtpHistory);

socket.emit("dtp-bet-update", betSummary);

// restore cược user
socket.emit("dtp-my-bet", myBetRestore);


socket.on("dtp-bet", ({ side, bet }) => {

  const uid = socket.data.uid;

  if (!uid) return;

    if (
    !dtpRecoverInterruptedRounds() ||
    !dtpResolvePendingBet()
  ) {

    socket.emit("notify", {

      type: "bad",

      message:
        "DTP storage verification pending. Please wait."

    });

    return;

  }


  /* ==========================================
     LSP STORAGE ENGINE V1.3A.4E.2C
     DTP SETTLEMENT LOCK
  ========================================== */

  if (dtpRound.settlementKey) {
    socket.emit("notify", {
      type: "bad",
      message: "Betting closed"
    });
    return;
  }

  // Khóa cược trong 5 giây cuối phiên
  const remainMs = dtpRound.endAt - Date.now();

  if (remainMs <= 5000) {
    socket.emit("notify", {
      type: "bad",
      message: "Betting closed"
    });
    return;
  }

  // Kiểm tra cửa cược hợp lệ
  if (!["dragon", "tiger", "phoenix"].includes(side)) {
    return;
  }

  bet = Number(bet);

  if (!Number.isSafeInteger(bet) || bet <= 0) {
    return;
  }

let users;

try {

  users = loadUsers();

} catch (error) {

  console.error(
    "[DTP BET LOAD]",
    error.name
  );

  socket.emit("notify", {

    type: "bad",

    message:
      "Wallet temporarily unavailable."

  });

  return;

}


  const me = users[uid];
  if(!me?.profile) return;

  bet = Number(bet || 0);

  if(me.profile.coins < bet){
    socket.emit("notify",{
      type:"bad",
      message:"Not enough coins"
    });
    return;
  }

/* ==========================================
   STORAGE ENGINE V1.3A.4E.2B
   DTP ATOMIC BET PROTECTION
========================================== */

const entry = {

  id: crypto.randomUUID(),

  uid,

  side,

  bet,

  roundId: dtpRound.id,

  previousId:
    me.dtpLastBetCommit?.id ?? null

};

// Deduct wallet balance.


  /* ==========================================
     DTP PERSISTENT BET JOURNAL
  ========================================== */

  try {

    dtpRound.storageKey ||= crypto.randomUUID();

    const old = dtpReadJournal(me);

    if (
      old &&
      (
        old.journal.key !== dtpRound.storageKey ||
        old.journal.roundId !== dtpRound.id
      )
    ) {
      throw new Error("DTP_JOURNAL_MISMATCH");
    }

    const balance = Number(me.profile.coins);

    if (
      !Number.isSafeInteger(balance) ||
      balance < bet
    ) {
      throw new Error("DTP_INVALID_BALANCE");
    }

    const bets = old
      ? old.journal.bets
      : [];

    me.dtpPendingRound = {

      key: dtpRound.storageKey,

      roundId: dtpRound.id,

      bets: [
        ...bets,
        {
          id: entry.id,
          side,
          bet
        }
      ]

    };

    dtpReadJournal(me);

    me.profile.coins = balance - bet;

  } catch (error) {

    console.error(
      "[DTP JOURNAL PAUSED]",
      error.code || error.message
    );

    socket.emit("notify", {
      type: "bad",
      message: "DTP storage unavailable."
    });

    return;

  }


// Store commit marker with the debit.

  me.dtpLastBetCommit = {
    id: entry.id,
    roundId: entry.roundId,
    side,
    bet
  };

  try {

    saveUsers(users, true, true);

  } catch (error) {

  // Write Guard rejected before saving.

  if (
    error.code === "LSP_WRITE_VERSION_CONFLICT"
  ) {

    socket.emit("notify", {

      type: "bad",

      message:
        "Account data changed or unavailable. Bet not saved."

    });

    return;

  }

  // The save outcome is uncertain.

  dtpPendingBetCheck = entry;

  console.error(
    "[DTP BET UNCONFIRMED]",
    error.name
  );

  dtpResolvePendingBet();

  socket.emit("notify", {

    type: "bad",

    message:
      "Bet confirmation uncertain. Check your current bets and balance before trying again."

  });

  return;

}

/* ==========================================
   REGISTER BET AFTER SUCCESSFUL COMMIT
========================================== */

dtpRound.bets.push({

  id: entry.id,

  uid,

  side,

  bet

});

emitAdminDtpBets(users);

emitCoinUpdate(uid, users);
  // =====================
  // UPDATE POOL (REAL + FAKE)
  // =====================

  io.emit("dtp-bet-update", getDtpPool());

  // =====================
  // UPDATE MY BET
  // =====================

  const myBet = {
    dragon:0,
    tiger:0,
    phoenix:0
  };

  dtpRound.bets.forEach(b=>{
    if(b.uid === uid){
      if(myBet[b.side] !== undefined){
        myBet[b.side] += b.bet;
      }
    }
  });

  socket.emit("dtp-my-bet", myBet);

});











socket.emit("coin-update", { coins });



// ================================
// 🔄 RESTORE TIME RACE STATE
// ================================

if(timeRaceRound){

  const uidNow = socket.data.uid;

  const myBetObj = timeRaceRound.bets.find(
    b => b.uid === uidNow
  );

  const hasStopped =
    timeRaceRound.stopped.includes(uidNow);

  socket.emit("time-race-restore",{
    roundId: timeRaceRound.id,
    betEndAt: timeRaceRound.betEndAt,
    serverNow: Date.now(),
    multiplier: timeRaceRound.currentMultiplier,
    crashed: timeRaceRound.crashed,
    hasBet: !!myBetObj,
    stopped: hasStopped,
    myBet: myBetObj?.bet || 0   // 🔥 THÊM DÒNG NÀY
  });

}


// ================================
// ⏱️ SEND TIME RACE STATE
// ================================
socket.emit("time-race-state",{
  roundId: timeRaceRound.id,
  betEndAt: timeRaceRound.betEndAt,
  multiplier: timeRaceRound.currentMultiplier,
  crashed: timeRaceRound.crashed,
  serverNow: Date.now()
});


socket.emit("time-race-history",
  timeRaceHistory
);


socket.emit(
  "time-race-my-history",
  filterTimeRaceHistoryToday(
    me?.timeRaceHistory
  )
);


/* ==========================================
   TIME RACE - GET TODAY'S HISTORY
========================================== */

socket.on("time-race-get-my-history", () => {

  const uid = socket.data.uid;

  if (!socket.data.authenticated || !uid) {
    socket.emit("time-race-my-history", []);
    return;
  }

const users = loadUsersReadOnly();
const me = users[uid];

  if (!me) {
    socket.emit("time-race-my-history", []);
    return;
  }

  const history = filterTimeRaceHistoryToday(
    me.timeRaceHistory
  );

  socket.emit("time-race-my-history", history);

});



socket.emit("time-race-round-count",{
  roundCountToday: timeRaceRoundCount + 1
});







socket.on("time-race-bet", data => {

  const uid = socket.data.uid;

  if (!uid) return;

  /* VERIFY PENDING BET AND STOP */

  if (!timeRaceStorageReady()) {

    return socket.emit("time-race-error", {
      message: "STORAGE_PENDING"
    });

  }

  const round = timeRaceRound;

  /* BET TIME VALIDATION */

  if (
    round.crashed ||
    round.betEndAt - Date.now() <= 3000
  ) {

    return socket.emit("time-race-error", {
      message: "BET_CLOSED"
    });

  }

  /* BET AMOUNT VALIDATION */

  const bet = Math.floor(
    Number(data?.bet)
  );

  if (
    !Number.isSafeInteger(bet) ||
    bet <= 0
  ) {

    return socket.emit("time-race-error", {
      message: "BET_INVALID"
    });

  }

  /* PROTECT AGAINST DUPLICATE BET */

  if (
    round.bets.some(b => b.uid === uid)
  ) {

    return socket.emit("time-race-error", {
      message: "ALREADY_BET"
    });

  }

  /* LOAD AUTHORITATIVE WALLET */

  let users;

  try {

    if (!fs.existsSync(USERS_FILE)) {

      throw new Error(
        "TIME_RACE_USERS_MISSING"
      );

    }

    users = loadUsers();

  } catch (error) {

    console.error(
      "[TIME RACE BET LOAD]",
      error.name
    );

    return socket.emit("time-race-error", {
      message: "STORAGE_UNAVAILABLE"
    });

  }

  const me = users[uid];

  if (!me?.profile) return;

  const balance = Number(
    me.profile.coins
  );

  if (
    !Number.isSafeInteger(balance) ||
    balance < 0 ||
    balance < bet
  ) {

    return socket.emit("time-race-error", {
      message: "NOT_ENOUGH_COIN"
    });

  }

  /* ==========================================
     CREATE BET TRANSACTION IDENTITY
  ========================================== */

  if (me.timeRacePendingRound !== undefined) {

    return socket.emit("time-race-error", {
      message: "STORAGE_CONFLICT"
    });

  }

  round.storageKey ||= crypto.randomUUID();

  const entry = {

    id: crypto.randomUUID(),

    uid,

    bet,

    round,

    roundKey: round.storageKey,

    previousId:
      me.timeRaceLastBetCommit?.id ?? null

  };

  /* ATOMIC WALLET DEBIT */

  me.profile.coins = balance - bet;

  me.timeRaceLastBetCommit = {

    id: entry.id,

    roundKey: entry.roundKey,

    roundId: round.id,

    bet

  };

  /* ==========================================
     PERSISTENT PENDING BET JOURNAL
  ========================================== */

  me.timeRacePendingRound = {

    roundKey: entry.roundKey,

    roundId: round.id,

    betId: entry.id,

    bet

  };

  /* ==========================================
     PROTECTED COMMIT + JOURNAL BARRIER
  ========================================== */

  try {

    saveUsers(users, true, true);

  } catch (error) {

    if (
      error.code ===
      "LSP_WRITE_VERSION_CONFLICT"
    ) {

      return socket.emit("time-race-error", {
        message: "STORAGE_CONFLICT"
      });

    }

    timeRacePendingBet = entry;

    console.error(
      "[TIME RACE BET UNCONFIRMED]",
      error.name
    );

    if (!timeRaceResolvePendingBet()) {

      return socket.emit("time-race-error", {
        message: "STORAGE_PENDING"
      });

    }

    if (!entry.committed) {

      return socket.emit("time-race-error", {
        message: "STORAGE_UNAVAILABLE"
      });

    }

    return;

  }

  /* UPDATE RAM ONLY AFTER WALLET COMMIT */

  timeRaceApplyCommittedBet(
    entry,
    users
  );

});




/* ==========================================
   LSP STORAGE ENGINE V1.3A.4F.2
   ATOMIC STOP SETTLEMENT
========================================== */

socket.on("time-race-stop", () => {

  const uid = socket.data.uid;

  if (!uid) return;

  if (!timeRaceRecoverInterruptedRounds()) {

    return socket.emit("time-race-error", {
      message: "STORAGE_PENDING"
    });

  }

  /* VERIFY PENDING STORAGE */

  if (
    timeRacePendingBet ||
    timeRacePendingStop
  ) {

    timeRaceStorageReady();

    return socket.emit("time-race-error", {
      message: "STORAGE_PENDING"
    });

  }

  const round = timeRaceRound;

  /* VALIDATE ROUND STATE */

  if (
    round.crashed ||
    round.currentMultiplier >= round.crashPoint
  ) {
    return;
  }

  const bet = round.bets.find(
    b => b.uid === uid
  );

  if (
    !bet ||
    round.stopped.includes(uid)
  ) {
    return;
  }

  /* LOAD AUTHORITATIVE WALLET */

  let users;

  try {

    if (!fs.existsSync(USERS_FILE)) {

      throw new Error(
        "TIME_RACE_USERS_MISSING"
      );

    }

    users = loadUsers();

  } catch (error) {

    console.error(
      "[TIME RACE STOP LOAD]",
      error.name
    );

    return socket.emit("time-race-error", {
      message: "STORAGE_UNAVAILABLE"
    });

  }

  const me = users[uid];

  if (!me?.profile) return;

  /* ==========================================
     VERIFY ORIGINAL BET COMMIT
  ========================================== */

  const debit = me.timeRaceLastBetCommit;

  if (
    !bet.id ||
    !round.storageKey ||
    debit?.id !== bet.id ||
    debit.roundKey !== round.storageKey ||
    debit.roundId !== round.id ||
    debit.bet !== bet.bet
  ) {

    return socket.emit("time-race-error", {
      message: "STORAGE_CONFLICT"
    });

  }

  /* ==========================================
     DETECT PREVIOUSLY COMMITTED STOP
  ========================================== */

  const last = me.timeRaceLastStopCommit;

  if (
    last &&
    (
      last.roundKey === round.storageKey ||
      last.betId === bet.id
    )
  ) {

    if (
      typeof last.id !== "string" ||
      !last.id ||
      last.roundKey !== round.storageKey ||
      last.roundId !== round.id ||
      last.betId !== bet.id ||
      last.bet !== bet.bet ||
      !Number.isFinite(last.multiplier) ||
      last.multiplier < 1 ||
      !Number.isSafeInteger(last.win) ||
      last.win !== Math.floor(
        bet.bet * last.multiplier
      )
    ) {

      return socket.emit("time-race-error", {
        message: "STORAGE_CONFLICT"
      });

    }

    if (me.timeRacePendingRound !== undefined) {

      return socket.emit("time-race-error", {
        message: "STORAGE_CONFLICT"
      });

    }

    timeRaceApplyCommittedStop({

      ...last,

      uid,

      round

    }, users);

    return;

  }

  /* VERIFY OPEN BET JOURNAL */

  if (
    !timeRaceOpenJournalMatches(
      me,
      round.storageKey,
      round.id,
      bet.id,
      bet.bet
    )
  ) {

    return socket.emit("time-race-error", {
      message: "STORAGE_CONFLICT"
    });

  }

  /* ==========================================
     FREEZE SETTLEMENT VALUES
  ========================================== */

  const multiplier =
    round.currentMultiplier;

  const win = Math.floor(
    bet.bet * multiplier
  );

  const balance = Number(
    me.profile.coins
  );

  if (
    !Number.isSafeInteger(bet.bet) ||
    bet.bet <= 0 ||
    !Number.isFinite(multiplier) ||
    multiplier < 1 ||
    !Number.isSafeInteger(win) ||
    win <= 0 ||
    !Number.isSafeInteger(balance) ||
    balance < 0 ||
    !Number.isSafeInteger(balance + win)
  ) {

    return socket.emit("time-race-error", {
      message: "STORAGE_CONFLICT"
    });

  }

  /* UNIQUE STOP TRANSACTION */

  const entry = {

    id: crypto.randomUUID(),

    uid,

    round,

    roundKey: round.storageKey,

    betId: bet.id,

    bet: bet.bet,

    multiplier,

    win,

    previousId: last?.id ?? null

  };

  /* WALLET CREDIT */

  me.profile.coins = balance + win;

  /* ==========================================
     SAVE WIN HISTORY
  ========================================== */

  me.timeRaceHistory =
    filterTimeRaceHistoryToday(
      me.timeRaceHistory
    );

  me.timeRaceHistory.unshift({

    roundId: round.id,

    ts: Date.now(),

    bet: bet.bet,

    stopMultiplier: multiplier,

    win,

    result: "win"

  });

  me.timeRaceHistory =
    filterTimeRaceHistoryToday(
      me.timeRaceHistory
    );

  /* ==========================================
     PERSIST STOP COMMIT IDENTITY
  ========================================== */

  me.timeRaceLastStopCommit = {

    id: entry.id,

    roundKey: entry.roundKey,

    roundId: round.id,

    betId: entry.betId,

    bet: entry.bet,

    multiplier,

    win

  };

  /* CLOSE PERSISTENT BET JOURNAL */

  delete me.timeRacePendingRound;

  timeRacePendingStop = entry;

  /* ==========================================
     PROTECTED ATOMIC COMMIT
  ========================================== */

  try {

    saveUsers(users, true, true);

    entry.committed = true;

    timeRaceApplyCommittedStop(
      entry,
      users
    );

    timeRacePendingStop = null;

  } catch (error) {

    if (
      error.code ===
        "LSP_WRITE_VERSION_CONFLICT" &&
      !entry.committed
    ) {

      timeRacePendingStop = null;

      return socket.emit("time-race-error", {
        message: "STORAGE_CONFLICT"
      });

    }

    console.error(
      "[TIME RACE STOP UNCONFIRMED]",
      error.name
    );

    if (!timeRaceResolvePendingStop()) {

      return socket.emit("time-race-error", {
        message: "STORAGE_PENDING"
      });

    }

    if (!entry.committed) {

      return socket.emit("time-race-error", {
        message: "STORAGE_UNAVAILABLE"
      });

    }

  }

});

  











  /* ==========================================
     LSP SERVER HARDENING V1.3A.1
     CENTRALIZED SOCKET PRESENCE CLEANUP

     activeUsers cleanup is handled by
     the main socket disconnect handler.
  ========================================== */

});





/* ==========================================
   SECURE SESSION MANAGEMENT
========================================== */

function kickOldSessions(uid, newSocket) {

  const sockets = activeUsers.get(uid);
  if (!sockets) return;

  for (const sid of [...sockets]) {

    // Never disconnect the current socket
    if (sid === newSocket.id) {
      continue;
    }

    const oldSocket = io.sockets.sockets.get(sid);

    // Remove stale socket references
    if (!oldSocket) {
      sockets.delete(sid);
      continue;
    }

    // Same verified login session: allow
    if (
      newSocket.data.sessionId &&
      oldSocket.data.sessionId &&
      newSocket.data.sessionId ===
        oldSocket.data.sessionId
    ) {
      continue;
    }

    oldSocket.emit("force-logout", {
      reason: "logged_in_elsewhere",
      message: "Your account was signed in on another device."
    });

    sockets.delete(sid);
    oldSocket.disconnect(true);
  }
}


function emitToUser(uid, event, data) {
  const sockets = activeUsers.get(uid);
  if (!sockets) return;

  for (const sid of sockets) {
    const s = io.sockets.sockets.get(sid);
    if (s) s.emit(event, data);
  }
}




/* ==========================================
   SECURE SOCKET USER BINDING
========================================== */

function bindSocketToUser(uid, socket) {

  const verifiedUid = socket.data.uid;

  // Only authenticated sockets may bind
  if (
    !socket.data.authenticated ||
    !verifiedUid
  ) {
    socket.emit("auth-error", {
      message: "Authentication required."
    });

    return false;
  }

  // Prevent binding to another account
  if (String(uid) !== String(verifiedUid)) {

    console.warn(
      "[SECURITY] UID mismatch:",
      socket.id
    );

    socket.emit("auth-error", {
      message: "Unauthorized account."
    });

    return false;
  }

  const db = loadUsers();
  const account = db[verifiedUid];

  if (
    !account?.profile ||
    account.profile.accountBlocked
  ) {
    socket.emit("auth-error", {
      message: "Account unavailable."
    });

    return false;
  }


  
// Reject invalid identity
if (!socket.data.sessionId) {
  socket.emit("auth-error", {
    message: "Invalid login session."
  });
  return false;
}

/* ==========================================
   LSP SERVER HARDENING V1.3A.5
   ATOMIC SESSION HANDOVER
========================================== */

if (!socket.connected) {
  return false;
}

let set = activeUsers.get(verifiedUid);

// Already bound.
if (set?.has(socket.id)) {
  return true;
}

// Initialize presence entry.
if (!set) {

  set = new Set();

  activeUsers.set(verifiedUid, set);

}

// Register the new verified socket FIRST.
set.add(socket.id);

// Disconnect older independent sessions AFTER
// the new socket has been registered.
kickOldSessions(verifiedUid, socket);


  socket.data.role =
    account.role ||
    account.profile.role ||
    "user";


  return true;
}




/* ==========================================
   LIVESTREAM PRO - MAINTENANCE SYSTEM
========================================== */

const LSP_MAINTENANCE =
  process.env.LSP_MAINTENANCE === "true";

const LSP_MAINTENANCE_PAGE =
  path.join(__dirname, "public", "maintenance.html");

// Health endpoint for browser recovery checks
app.get("/api/lsp-status", (req, res) => {
  res.set("Cache-Control", "no-store");

  if (LSP_MAINTENANCE) {
    return res.status(503).json({
      ready: false,
      maintenance: true
    });
  }

  return res.status(200).json({
    ready: true,
    maintenance: false
  });
});

// Render HTTP health check
// Only reports success when maintenance is disabled
app.get("/healthz", (req, res) => {
  res.set("Cache-Control", "no-store");

  if (LSP_MAINTENANCE) {
    return res.status(503).send("MAINTENANCE");
  }

  return res.status(200).send("OK");
});

// Block HTTP requests during manual maintenance
app.use((req, res, next) => {
  if (!LSP_MAINTENANCE) return next();

  if (
    req.path === "/maintenance.html" &&
    (req.method === "GET" || req.method === "HEAD")
  ) {
    return res.sendFile(LSP_MAINTENANCE_PAGE);
  }

  res.set("Cache-Control", "no-store");
  res.set("Retry-After", "30");

  const isPageRequest =
    req.method === "GET" &&
    (
      req.accepts(["html", "json"]) === "html" ||
      req.headers["sec-fetch-mode"] === "navigate"
    );

  if (isPageRequest) {
    return res.status(503).sendFile(LSP_MAINTENANCE_PAGE);
  }

  return res.status(503).json({
    ok: false,
    error: "SYSTEM_MAINTENANCE",
    message: "Livestream Pro is temporarily unavailable."
  });
});




// 🔧 Parse JSON body (BẮT BUỘC cho admin API)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));




/* ==========================================
   SPIRIT BEAST - SIGNED SESSION
========================================== */

const SPIRIT_SECRET = process.env.SPIRIT_SESSION_SECRET;


/* ==========================================
   LIVESTREAM PRO - AUTH SECURITY
========================================== */


const lspNativeApiPolicy = require("./lsp-native-api-policy");


const securityAuth = require("./security-auth")
  .createAuth({

    secret: SPIRIT_SECRET,

    loadUsers: () => loadUsers(),

allowedOrigins: [
  ...LSP_ALLOWED_ORIGINS
],

allowScopedWriteOrigin: req =>
    lspNativeCors.isNativeSfuRequest(
        req,
        LSP_NATIVE_SFU_ENABLED
    ) ||
lspNativeAccountPolicy.isScopedWriteRequest(
    req,
    LSP_NATIVE_ACCOUNT_ENABLED
) ||
lspNativeUploadPolicy.isAllowedRequest(
    req,
    LSP_NATIVE_UPLOAD_ENABLED
) ||
lspNativePushPolicy.isAllowedRequest(
    req,
    LSP_NATIVE_PUSH_ENABLED
) ||
lspNativeApiPolicy.isScopedWriteRequest(
    req,
    LSP_NATIVE_API_ENABLED
)

  });

console.log(
  "[SECURITY AUTH] V1.1 HIGH PERFORMANCE enabled"
);


/* ==========================================
   SECURE LOGOUT - ALL DEVICES
========================================== */

app.post(
  "/api/auth/logout-all",

  securityAuth.requireAuth,

  (req, res) => {

    const uid = req.auth.uid;

    try {

      const db = loadUsers();

      const account = db[uid];

      if (!account) {

        return res.status(401).json({
          ok: false,
          error: "AUTH_REQUIRED"
        });

      }

 // Revoke all existing account sessions
securityAuth.revokeAccount(account);

saveUsers(db);

// Remove all push subscriptions
// because all account sessions were revoked
pushSubs.delete(String(uid));
lspRevokeNativePushAccount(String(uid));
lspNativePushChallenge.revokeAccount(String(uid));

      // Disconnect authenticated connections
      for (const client of io.sockets.sockets.values()) {

        if (
          client.data.authenticated === true &&
          client.data.uid === uid
        ) {

          client.emit("auth-error", {
            message: "You have been signed out."
          });

          client.disconnect(true);

        }

      }

      // Remove authentication cookies
      res.clearCookie("lsp_spirit_sid", {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/"
      });

      res.clearCookie("mh_session", {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/"
      });

      return res.json({
        ok: true,
        message: "Signed out successfully."
      });

    } catch (error) {

      console.error(
        "[AUTH LOGOUT]",
        error.message
      );

      return res.status(503).json({
        ok: false,
        error: "LOGOUT_FAILED"
      });

    }

  }
);


/* ==========================================
   PROTECTED USER API ROUTES
========================================== */

app.all([

  "/api/deposit-history",

  "/api/time-race/my-history",

  "/api/inbox",

  "/api/withdraw-history",

  "/api/withdraw-request",

  "/api/me/coin",

  "/api/profile/bank-default",

  "/api/market/order/received",

  "/api/market/order/dispute",

  "/api/market/order/hide",

  "/api/market/order/done",

  "/api/market/order/contact",

  "/api/market/order/cancel",

  "/api/market/product/add",

  "/api/market/product/update",

  "/api/market/product/buy",

  "/api/market/product/delete",

  "/api/market/extend",

  "/api/market/rent"

], securityAuth.requireAuth);


function spiritSign(value) {
  return crypto.createHmac("sha256", SPIRIT_SECRET)
    .update(value).digest("base64url");
}



function spiritCreateSession(uid) {

  if (
    !SPIRIT_SECRET ||
    SPIRIT_SECRET.length < 32
  ) {

    throw new Error(
      "SPIRIT_SESSION_SECRET is missing"
    );

  }

  const users = loadUsers();

  if (!Object.hasOwn(users, uid)) {
    throw new Error("Invalid account");
  }

  const account = users[uid];

  if (
    !account?.profile ||
    account.profile.accountBlocked
  ) {
    throw new Error("Account unavailable");
  }

  const payload = Buffer.from(
    JSON.stringify({

      uid: String(uid),

      exp: Date.now() + 7 * 86400000,

      nonce: crypto
        .randomBytes(16)
        .toString("hex"),

      ver: account.authVersion || "legacy"

    })
  ).toString("base64url");

  return payload + "." + spiritSign(payload);

}



function spiritAuth(req, res, next) {

  return securityAuth.requireAuth(
    req,
    res,
    next
  );

}



/* ==========================================
   VERIFIED TRANSFER IDENTITY
========================================== */

function getVerifiedTransferUid(socket) {

  try {

    const identity =
      securityAuth.getIdentity(
        socket.handshake.headers.cookie
      );

    return identity
      ? identity.uid
      : null;

  } catch {

    return null;

  }

}

/* ==========================================
   LIVESTREAMPRO - VERIFIED SOCKET IDENTITY
   NEVER TRUST CLIENT-SUPPLIED UID
========================================== */

io.use((socket, next) => {
  try {

    // Reset identity before authentication
    socket.data.uid = null;
    socket.data.role = "guest";
    socket.data.profile = null;



    // Signed session identity, never use client deviceId
const rawCookie = String(
  socket.handshake.headers.cookie || ""
);

const sessionCookie = rawCookie
  .split(";")
  .map(s => s.trim())
  .find(s => s.startsWith("lsp_spirit_sid="));

const signedToken = sessionCookie
  ? sessionCookie.slice("lsp_spirit_sid=".length)
  : "";

socket.data.sessionId = null;


    // Identity comes from signed HTTP-only cookie
    const verifiedUid = getVerifiedTransferUid(socket);

    // Allow anonymous connection for public features
    if (!verifiedUid) {
      socket.data.authenticated = false;
      return next();
    }

    const db = loadUsers();
    const account = db[verifiedUid];

    if (
      !account?.profile ||
      account.profile.accountBlocked
    ) {
      socket.data.authenticated = false;
      return next();
    }

    socket.data.uid = String(verifiedUid);


// Only assign after successful session verification
socket.data.sessionId = crypto
  .createHash("sha256")
  .update(signedToken)
  .digest("hex");

    socket.data.role =
      account.role ||
      account.profile.role ||
      "user";

    socket.data.profile = account.profile;
    socket.data.authenticated = true;

    return next();

  } catch (error) {

    console.error(
      "[SOCKET AUTH] Verification failed:",
      error.message
    );

    socket.data.uid = null;
    socket.data.role = "guest";
    socket.data.authenticated = false;

    return next();
  }
});


/* ==========================================
   LSP NATIVE SOCKET SESSION GUARD V1.0
========================================== */

io.use((socket, next) => {

  const origin =
    socket.handshake.headers.origin;

  if (!lspIsNativeSocketOrigin(origin)) {
    return next();
  }

  if (!LSP_NATIVE_SOCKET_ENABLED) {
    return next(
      new Error("NATIVE_SOCKET_DISABLED")
    );
  }

  if (
    socket.data.authenticated !== true ||
    !socket.data.uid ||
    !socket.data.sessionId
  ) {
    return next(
      new Error("AUTH_REQUIRED")
    );
  }

  return next();
});


/* ==========================================
   LSP SERVER HARDENING V1.0A.2
   SOCKET OBJECT PAYLOAD GUARD
========================================== */

const LSP_SOCKET_OBJECT_EVENTS = new Set([

  "dtp-bet",
  "topup-transferred",
  "lp-gift-post",
  "transfer-preview",
  "coin-transfer",
  "clear-my-messages",
  "revoke-message",
  "user-block",
  "user-unblock",
  "friend-request",
  "friend-respond",
  "friend-cancel",
  "friend-remove",

  "lp-like-reply",
  "lp-reply-child",
  "lp-like-comment",
  "lp-delete",
  "lp-edit-post",
  "lp-like",
  "lp-comment",
  "lp-reply",
  "lp-delete-comment",
  "lp-delete-reply",
  "lp-delete-reply-child",
  "lp-like-reply-child",

  "private-message",
  "lsp-group-chat:request",
  "chat-message-like",
  "msg-seen",
  "auth-ping",
  "host-profile-update",
  "profile-update",
  "viewer-join",
  "viewer-mini-mode",
  "live-start",
  "live-stop",
  "join-room"

]);


/* VALIDATE OBJECT PAYLOAD */

function lspIsSocketObjectPayload(payload) {

  return (

    payload !== null &&

    typeof payload === "object" &&

    Object.prototype.toString.call(payload)
      === "[object Object]"

  );

}


/* ==========================================
   LSP SERVER HARDENING V1.2A
   SOCIAL SOCKET PAYLOAD & EXCEPTION GUARD
========================================== */

const LSP_SOCIAL_SCHEMA = Object.freeze({
  "lp-request-feed": [],
  "lp-request-my-posts": [],
  "lp-post": ["post"],
  "lp-edit-post": ["postId", "uid", "post"],
  "lp-delete": ["postId", "uid"],
  "lp-like": ["postId", "uid"],
  "lp-comment": ["postId", "uid", "comment"],
  "lp-like-comment": ["postId", "uid", "index"],
  "lp-delete-comment": ["postId", "uid", "index"],

  "lp-reply": [
    "postId", "uid", "commentIndex", "comment"
  ],

  "lp-like-reply": [
    "postId", "uid", "commentIndex", "replyId"
  ],

  "lp-delete-reply": [
    "postId", "uid", "commentIndex", "replyId"
  ],

  "lp-reply-child": [
    "postId", "uid", "commentIndex",
    "replyId", "comment"
  ],

  "lp-like-reply-child": [
    "postId", "uid", "commentIndex",
    "replyId", "childId"
  ],

  "lp-delete-reply-child": [
    "postId", "uid", "commentIndex",
    "replyId", "childId"
  ],

  "lp-gift-post": [
    "postId", "fromUid", "toUid",
    "giftId", "coin"
  ]
});


/* VALIDATE SOCIAL IDENTIFIERS */

function lspSocialId(value) {

  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= 256 &&
    value === value.trim() &&
    !/[\x00-\x1F\x7F]/.test(value);

}


/* VALIDATE MEDIA REFERENCES */

function lspSocialMedia(value) {

  return typeof value === "string" &&
    value.length <= 4096 &&
    value === value.trim() &&
    !/[\x00-\x20\x7F"'<>\\]/.test(value) &&
    (
      value === "" ||
      /^https?:\/\//i.test(value) ||
      /^\/(?!\/)/.test(value)
    );

}


/* FIELD-LEVEL PAYLOAD VALIDATION */

function lspSocialPayloadError(
  socket,
  event,
  body
) {

  if (
    !Object.hasOwn(LSP_SOCIAL_SCHEMA, event)
  ) {
    return "INVALID_SOCIAL_EVENT";
  }

  // Existing feed requests have no payload.

  if (
  event === "lp-request-feed" ||
  event === "lp-request-my-posts"
) {

    return body === undefined || body === null
      ? null
      : "INVALID_SOCIAL_PAYLOAD";

  }


  if (!lspIsSocketObjectPayload(body)) {
    return "INVALID_SOCIAL_PAYLOAD";
  }



  /* SOCIAL POST REQUEST ID V1.0 */

if (
  event === "lp-post" &&
  body.clientRequestId !== undefined
) {

  if (
    typeof body.clientRequestId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      body.clientRequestId
    )
  ) {

    return "INVALID_POST_REQUEST_ID";

  }

}



  /* ===== OPTIONAL COMMENT ID V1.7 ===== */

  if (
    body.commentId !== undefined &&
    !lspSocialId(body.commentId)
  ) {

    return "INVALID_COMMENT_ID";

  }

  const actor = socket.data.uid;

  if (
    socket.data.authenticated !== true ||
    !lspSocialId(actor)
  ) {
    return "AUTH_REQUIRED";
  }

  if (
    body.uid !== undefined &&
    body.uid !== actor
  ) {
    return "SOCIAL_ACTOR_MISMATCH";
  }


  for (
    const field of LSP_SOCIAL_SCHEMA[event]
  ) {

    /* POST CONTENT */

    if (field === "post") {

      if (

        (
          body.text !== undefined &&
          typeof body.text !== "string"
        ) ||

        (
          body.images !== undefined &&
          (
            !Array.isArray(body.images) ||
            body.images.length > 50 ||
            !body.images.every(lspSocialMedia)
          )
        ) ||

        (
          body.video !== undefined &&
          !lspSocialMedia(body.video)
        )

      ) {

        return "INVALID_SOCIAL_PAYLOAD";

      }

    }


    /* COMMENT & REPLY CONTENT */

    else if (field === "comment") {

      if (

        typeof body.text !== "string" ||

        !body.text.trim() ||

        (
          body.name !== undefined &&
          (
            typeof body.name !== "string" ||
            body.name.length > 256
          )
        ) ||

        (
          body.avatar !== undefined &&
          !lspSocialMedia(body.avatar)
        )

      ) {

        return "INVALID_SOCIAL_PAYLOAD";

      }

    }


    /* COMMENT INDEX */

    else if (
      field === "index" ||
      field === "commentIndex"
    ) {

      if (
        !Number.isSafeInteger(body[field]) ||
        body[field] < 0
      ) {

        return "INVALID_SOCIAL_INDEX";

      }

    }


    /* GIFT AMOUNT */

    else if (field === "coin") {

      if (
        lspMarketInputInt(body.coin, 1) === null
      ) {

        return "INVALID_SOCIAL_AMOUNT";

      }

    }


    /* IDENTIFIERS */

    else if (!lspSocialId(body[field])) {

      return "INVALID_SOCIAL_PAYLOAD";

    }

  }


  if (
    event === "lp-gift-post" &&
    body.fromUid !== actor
  ) {

    return "SOCIAL_ACTOR_MISMATCH";

  }

  return null;

}


/* SAFE ERROR RESPONSE */

function lspSocialReject(
  socket,
  event,
  error,
  ack
) {

  const result = {

    ok: false,
    event,
    error

  };

  try {

    if (typeof ack === "function") {

      ack(result);

    } else {

      socket.emit(
        "lp-action-error",
        result
      );

    }

  } catch {

    // A failed notification must not
    // escape the handler.

  }

}


/* SAFE SOCIAL EVENT REGISTRATION */

function lspSocialOn(
  socket,
  event,
  handler
) {

  if (
    !Object.hasOwn(LSP_SOCIAL_SCHEMA, event)
  ) {

    throw new Error(
      "INVALID_SOCIAL_HANDLER"
    );

  }

  socket.on(event, async (payload, ack) => {

    if (
      event === "lp-request-feed" &&
      typeof payload === "function"
    ) {

      ack = payload;
      payload = undefined;

    }

    try {

      const error = lspSocialPayloadError(
        socket,
        event,
        payload
      );

      if (error) {

        return lspSocialReject(
          socket,
          event,
          error,
          ack
        );

      }


      // Catch synchronous exceptions
      // and rejected promises.

     await handler(payload, ack);

} catch (error) {

  lspSocialRestoreCommitted();

  console.error(
    "[LSP SOCIAL V1.2A]",
    event,
    error?.name
  );

      lspSocialReject(
        socket,
        event,
        "SOCIAL_ACTION_UNCONFIRMED",
        ack
      );

    }

  });

}


/* ==========================================
   LIVESTREAM PRO V1.2F4
   SOCKET PACKET ERROR DIAGNOSTICS
========================================== */

const LSP_SOCKET_PACKET_CODES = new Set([

  "INVALID_SOCKET_PAYLOAD",

  "INVALID_EVENT",

  "SOCKET_EVENT_LIMIT",

  "SOCKET_AUTH_LIMIT",

  "ADMIN_LOGIN_LIMIT",

  "FINANCIAL_EVENT_LIMIT",

  "GAME_EVENT_LIMIT",

  "SESSION_EXPIRED"

]);

const lspSocketPacketCounts = new Map();


function lspRecordSocketPacketError(error) {

  const code = LSP_SOCKET_PACKET_CODES.has(
    error?.message
  )

    ? error.message

    : "UNKNOWN_PACKET_ERROR";


  const count =
    (lspSocketPacketCounts.get(code) || 0) + 1;

  lspSocketPacketCounts.set(code, count);


  // Chỉ ghi cảnh báo đầu tiên của mỗi loại
  // trong một chu kỳ thống kê.

  if (
    count === 1 &&
    code !== "INVALID_SOCKET_PAYLOAD"
  ) {

    console.warn(

      "[LSP SOCKET PACKET]",

      { code }

    );

  }

}


function lspFlushSocketPacketErrors() {

  if (!lspSocketPacketCounts.size) return;

  const byCode = Object.fromEntries(
    lspSocketPacketCounts
  );

  lspSocketPacketCounts.clear();

  console.warn(

    "[LSP SOCKET PACKET SUMMARY]",

    {

      windowSec: 60,

      byCode

    }

  );

}


setInterval(

  lspFlushSocketPacketErrors,

  60000

).unref();


/* INSTALL SOCKET PACKET PROTECTION */

io.use((socket, next) => {

socket.on("error", (error) => {

  lspRecordSocketPacketError(error);

});

  socket.use((packet, done) => {

    const event = packet[0];

// Social events use the V1.2A field-level guard.

if (Object.hasOwn(LSP_SOCIAL_SCHEMA, event)) {

  return done();

}

    // Preserve existing events outside the guard.

    if (!LSP_SOCKET_OBJECT_EVENTS.has(event)) {

      return done();

    }


    // Valid object payload.

    if (lspIsSocketObjectPayload(packet[1])) {

      return done();

    }


    // Reject invalid payload safely.

    const ack = packet[packet.length - 1];

    if (typeof ack === "function") {

      ack({

        ok: false,

        error: "INVALID_SOCKET_PAYLOAD"

      });

    }


    return done(
      new Error("INVALID_SOCKET_PAYLOAD")
    );

  });

  next();

});


/* ==========================================
   SOCKET SESSION LIFECYCLE PROTECTION
========================================== */

io.on("connection", socket => {

  if (!socket.data.authenticated) {
    return;
  }

  const session =
    securityAuth.verifySession(
      socket.handshake.headers.cookie
    );

  if (!session) {

    socket.disconnect(true);
    return;

  }

  // Automatically disconnect expired sessions
  const expiresIn =
    session.expiresAt - Date.now();

  if (expiresIn <= 0) {

    socket.disconnect(true);
    return;

  }

  const expiryTimer = setTimeout(() => {

    socket.emit("auth-error", {
      message: "Session expired. Please sign in again."
    });

    socket.disconnect(true);

  }, Math.min(expiresIn, 2147483647));

  expiryTimer.unref();

  socket.once("disconnect", () => {

    clearTimeout(expiryTimer);

  });

  socket.use((packet, next) => {

    if (
      lspDeletionTombstones.has(String(socket.data.uid || "")) ||
      !securityAuth.getSocketIdentity(socket)
    ) {

      securityIDS.record(

  "SESSION_INVALID",

  lspIDSClientIp(socket.request),

  "SOCKET"

);

      const ack = packet[packet.length - 1];

      if (typeof ack === "function") {

        ack({
          ok: false,
          error: "SESSION_EXPIRED"
        });

      }

      socket.emit("auth-error", {

        message:
          "Session invalid. Please sign in again."

      });

      next(new Error("SESSION_EXPIRED"));

      socket.disconnect(true);

      return;

    }

    next();

  });

});


/* ============================================
   LSP MAIN ADMIN - PASSWORD SESSION
   Không yêu cầu người truy cập đăng nhập UID
============================================ */

const LSP_ADMIN_COOKIE = "lsp_admin_sid";
const LSP_ADMIN_TTL = 8 * 60 * 60 * 1000;
const lspAdminSessions = new Map();
const lspAdminAttempts = new Map();



function getLspAdminActorUid() {
  const users = loadUsers();

  const selected =
    String(process.env.LSP_ADMIN_ACTOR_UID || "").trim();

  if (selected) {
    return users[selected]?.role === "admin"
      ? selected
      : null;
  }

  // Tự lấy nếu hệ thống chỉ có một admin
  const admins = Object.keys(users).filter(
    uid => users[uid]?.role === "admin"
  );

  return admins.length === 1 ? admins[0] : null;
}

function lspAdminPasswordValid(password) {
  const expected = process.env.LSP_ADMIN_PASSWORD;

  if (
    typeof expected !== "string" ||
    !expected ||
    typeof password !== "string" ||
    !password ||
    password.length > 256
  ) {
    return false;
  }

  const a = crypto
    .createHash("sha256")
    .update(password, "utf8")
    .digest();

  const b = crypto
    .createHash("sha256")
    .update(expected, "utf8")
    .digest();

  return crypto.timingSafeEqual(a, b);
}

function lspAdminTokenHash(token) {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
}

function getLspAdminSession(req) {
  const cookies = String(req.headers.cookie || "");

  const match = cookies.match(
    /(?:^|;\s*)lsp_admin_sid=([a-f0-9]{64})(?:;|$)/
  );

  if (!match) return null;

  const key = lspAdminTokenHash(match[1]);
  const session = lspAdminSessions.get(key);

  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    lspAdminSessions.delete(key);
    return null;
  }

  return {
    key,
    session
  };
}

function setLspAdminCookie(req, res, token, maxAge) {
  const https =
    req.secure ||
    String(req.headers["x-forwarded-proto"] || "")
      .split(",")[0].trim() === "https";

  const cookie = [
    `${LSP_ADMIN_COOKIE}=${token}`,
    "HttpOnly",
    "SameSite=Strict",
    "Path=/api/admin",
    `Max-Age=${maxAge}`,
    ...(https ? ["Secure"] : [])
  ].join("; ");

  res.setHeader("Set-Cookie", cookie);
}

function lspAdminSameOrigin(req) {
  const origin = req.get("origin");

  if (!origin) return true;

  try {
    return new URL(origin).host === req.get("host");
  } catch {
    return false;
  }
}






// ĐĂNG NHẬP BẰNG MẬT KHẨU
app.post("/api/admin/auth/login", (req, res) => {
  if (!lspAdminSameOrigin(req)) {
    return res.status(403).json({
      ok: false,
      error: "INVALID_ORIGIN"
    });
  }

  const ip = req.ip || req.socket.remoteAddress;
  const now = Date.now();

  let attempt = lspAdminAttempts.get(ip);

  if (!attempt || now > attempt.resetAt) {
    attempt = {
      failures: 0,
      resetAt: now + 15 * 60 * 1000
    };
  }

  if (attempt.failures >= 8) {
    return res.status(429).json({
      ok: false,
      error: "TOO_MANY_ATTEMPTS",
      message: "Please try again after the time limit expires."
    });
  }

  const actorUid = getLspAdminActorUid();

  if (!actorUid) {
    return res.status(503).json({
      ok: false,
      error: "ADMIN_NOT_CONFIGURED",
      message: "The internal admin account has not been configured."
    });
  }

  if (!lspAdminPasswordValid(req.body?.password)) {
    attempt.failures += 1;
    lspAdminAttempts.set(ip, attempt);

    return res.status(401).json({
      ok: false,
      error: "INVALID_PASSWORD",
      message: "Incorrect admin password."
    });
  }

  lspAdminAttempts.delete(ip);

  // Dọn phiên đã hết hạn
  for (const [key, value] of lspAdminSessions) {
    if (value.expiresAt <= now) {
      lspAdminSessions.delete(key);
    }
  }

  // Giới hạn số phiên tồn tại trong bộ nhớ
  if (lspAdminSessions.size >= 100) {
    const oldestKey = lspAdminSessions.keys().next().value;
    if (oldestKey) lspAdminSessions.delete(oldestKey);
  }

  const token = crypto.randomBytes(32).toString("hex");

  lspAdminSessions.set(lspAdminTokenHash(token), {
    actorUid,
    expiresAt: now + LSP_ADMIN_TTL
  });

  setLspAdminCookie(
    req,
    res,
    token,
    Math.floor(LSP_ADMIN_TTL / 1000)
  );

  res.json({
    ok: true,
    actorUid
  });
});



/* ==========================================
   KIỂM TRA TRẠNG THÁI PHIÊN ADMIN
========================================== */

app.get("/api/admin/auth/status", (req, res) => {
  res.set("Cache-Control", "no-store");

  const auth = getLspAdminSession(req);
  const actorUid = getLspAdminActorUid();

  const authenticated = Boolean(
    auth &&
    actorUid &&
    auth.session.actorUid === actorUid
  );

  return res.status(200).json({
    ok: authenticated,
    authenticated,
    ...(authenticated ? { actorUid } : {})
  });
});



// ĐĂNG XUẤT
app.post("/api/admin/auth/logout", (req, res) => {
  if (!lspAdminSameOrigin(req)) {
    return res.status(403).json({ ok: false });
  }

  const auth = getLspAdminSession(req);

  if (auth) {
    lspAdminSessions.delete(auth.key);
  }

  setLspAdminCookie(req, res, "", 0);

  res.json({ ok: true });
});



// BẢO VỆ TOÀN BỘ API /api/admin/*
app.use("/api/admin", (req, res, next) => {
  if (!lspAdminSameOrigin(req)) {
    return res.status(403).json({
      ok: false,
      error: "INVALID_ORIGIN"
    });
  }

  const auth = getLspAdminSession(req);
  const actorUid = getLspAdminActorUid();

  if (
    !auth ||
    !actorUid ||
    auth.session.actorUid !== actorUid
  ) {
    return res.status(401).json({
      ok: false,
      error: "ADMIN_AUTH_REQUIRED"
    });
  }

  // UID được gán từ server, không tin UID gửi từ client
  req.headers["x-uid"] = actorUid;

  if (req.body && typeof req.body === "object") {
    req.body.adminUid = actorUid;
  }

  req.lspAdminActorUid = actorUid;

  next();
});



/* ==========================================
   ADMIN - AUTH SECURITY STATISTICS
========================================== */

app.get(
  "/api/admin/security-auth/stats",
  (req, res) => {

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.json({

      ok: true,

      ...securityAuth.getStats()

    });

  }
);


/* ==========================================
   ADMIN - TRANSACTION SECURITY MONITOR
========================================== */

app.get(

  "/api/admin/security-transaction/stats",

  (req, res) => {

    if (!req.lspAdminActorUid) {

      return res.status(403).json({

        ok: false,

        error: "ADMIN_AUTH_REQUIRED"

      });

    }

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.json({

      ok: true,

      ...securityTransaction.getStats()

    });

  }

);





/* ==========================================
   ADMIN - DATABASE SECURITY MONITOR
========================================== */

app.get(

  "/api/admin/security-database/stats",

  async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {


    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    if (!req.lspAdminActorUid) {

      return res.status(403).json({

        ok: false,

        error: "ADMIN_AUTH_REQUIRED"

      });

    }

    try {

      const stats =
        await securityDatabase.getStats();

      return res.json({

        ok: true,

        ...stats

      });

    } catch (error) {

      console.error(

        "[DATABASE MONITOR]",

        error.message

      );

      return res.status(503).json({

        ok: false,

        error: "DATABASE_STATS_UNAVAILABLE"

      });

    }

  
  } finally { lspDeletionAsyncInFlight--; }
}

);



/* ==========================================
   ADMIN - MANUAL DATABASE BACKUP
========================================== */

app.post(

  "/api/admin/security-database/backup",

  async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {


    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    if (!req.lspAdminActorUid) {

      return res.status(403).json({

        ok: false,

        error: "ADMIN_AUTH_REQUIRED"

      });

    }

    if (!isLspAllowedOrigin(req.headers.origin)) {

      return res.status(403).json({

        ok: false,

        error: "INVALID_ORIGIN"

      });

    }

    try {

      const result =
        await securityDatabase.createBackup(
          "manual"
        );

      if (!result.ok) {

        const status = [

          "BACKUP_BUSY",

          "BACKUP_RATE_LIMIT"

        ].includes(result.error)

          ? 429

          : 503;

        return res.status(status)
          .json(result);

      }

      console.log(

        "[ADMIN DATABASE BACKUP]",

        req.lspAdminActorUid

      );

      return res.json(result);

    } catch (error) {

      console.error(

        "[ADMIN DATABASE BACKUP]",

        error.message

      );

      return res.status(503).json({

        ok: false,

        error: "BACKUP_FAILED"

      });

    }

  
  } finally { lspDeletionAsyncInFlight--; }
}

);


/* ==========================================
   ADMIN - INTRUSION DETECTION MONITOR
========================================== */

app.get(

  "/api/admin/security-ids/stats",

  (req, res) => {

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    if (!req.lspAdminActorUid) {

      return res.status(403).json({

        ok: false,

        error: "ADMIN_AUTH_REQUIRED"

      });

    }

    try {

      return res.json({

        ok: true,

        ...securityIDS.getStats()

      });

    } catch (error) {

      console.error(

        "[IDS MONITOR]",

        error.message

      );

      return res.status(503).json({

        ok: false,

        error: "IDS_UNAVAILABLE"

      });

    }

  }

);



/* ==========================================
   ADMIN - SECURITY OPERATIONS CENTER V2.0
========================================== */

app.get(

  "/api/admin/security-center/stats",

  (req, res) => {

    res.setHeader(

      "Cache-Control",

      "no-store"

    );

    if (!req.lspAdminActorUid) {

      return res.status(403).json({

        ok: false,

        error: "ADMIN_AUTH_REQUIRED"

      });

    }

    try {

      return res.json({

        ok: true,

        ...securityMonitor.getStats()

      });

    } catch {

      return res.status(503).json({

        ok: false,

        error: "SOC_UNAVAILABLE"

      });

    }

  }

);



/* ==========================================
   ADMIN - FIREWALL MONITORING
========================================== */

app.get(
  "/api/admin/firewall/status",
  (req, res) => {

    res.set("Cache-Control", "no-store");

    return res.json({
      ok: true,
      status: "ACTIVE",
      firewall: securityFirewall.getStats(),
      memory: {
        rss: Math.round(
          process.memoryUsage().rss / 1048576
        ),
        heapUsed: Math.round(
          process.memoryUsage().heapUsed / 1048576
        )
      }
    });

  }
);




/* ==========================================
   LIVESTREAM PRO - GUEST MODE DISABLED
========================================== */

const LSP_GUEST_MODE_ENABLED = false;

app.get([

  "/lobby",
  "/lobby.html",
  "/social.html",
  "/profile.html",
  "/friends.html",
  "/messages.html",
  "/viewer.html",
  "/broadcast-sfu.html",
  "/virtual-room.html"

], (req, res, next) => {

  if (LSP_GUEST_MODE_ENABLED) {
    return next();
  }

  const identity = securityAuth.getIdentity(
    req.headers.cookie || ""
  );

  if (!identity?.uid) {

    res.setHeader("Cache-Control", "no-store");

    return res.redirect(302, "/login.html");

  }

  return next();

});



/* ==========================================
   LEGACY VIEWER REDIRECT TO LIVEKIT SFU
========================================== */

app.get("/viewer.html", (req, res) => {

  const roomId = String(
    req.query.room || req.query.roomId || ""
  ).trim();

  if (!/^[0-9]{1,15}$/.test(roomId)) {
    return res.redirect(302, "/lobby.html");
  }

  return res.redirect(
    302,
    "/broadcast-sfu.html?room=" +
      encodeURIComponent(roomId)
  );

});


// ==========================================
// LEGACY POSTER REDIRECT
// ==========================================

app.get(["/poster", "/poster.html"], (req, res) => {
  return res.redirect(301, "/social.html");
});


/* ==========================================
   PRIVATE DATA FIREWALL
========================================== */

app.use("/data", (req, res) => {

  return res.status(403).json({
    ok: false,
    error: "ACCESS_DENIED"
  });

});




/* ==========================================
   PRIVATE ROOM - SHARED LINK PROTECTION
========================================== */

app.get("/broadcast-sfu.html", (req, res, next) => {

  res.set("Cache-Control", "no-store");

  if (req.query.mode !== "viewer") {

    return next();

  }

  const roomId = normRoomId(req.query.room);

  const room = rooms.get(roomId);

  if (!room || !room.passwordHash) {

    return next();

  }


  /* READ CURRENT HTTP SESSION COOKIE */

  const sessionCookie = String(
    req.headers.cookie || ""
  )
    .split(";")
    .map(value => value.trim())
    .find(value =>
      value.startsWith("lsp_spirit_sid=")
    );


  const rawSession = sessionCookie

    ? sessionCookie.slice(
        "lsp_spirit_sid=".length
      )

    : "";


  const sessionId = rawSession

    ? crypto
        .createHash("sha256")
        .update(rawSession)
        .digest("hex")

    : null;


  /* Existing password authorization */

  if (
    sessionId &&
    room.privateAccess?.has(sessionId)
  ) {

    return next();

  }


  return res.redirect(

    302,

    "/lobby.html?unlockRoom=" +
      encodeURIComponent(roomId)

  );

});



/* ==========================================
   ANDROID RELEASE DISTRIBUTION V1.0B.10.5
========================================== */

app.get("/api/download/android", (req, res) => {

  res.setHeader("Cache-Control", "no-store");

  res.setHeader(
    "X-Content-Type-Options",
    "nosniff"
  );

  return res.json(
    lspAndroidRelease.getReleaseMetadata()
  );

});

app.head("/api/download/android/apk", (req, res) => {

  res.setHeader("Cache-Control", "no-store");

  return res.status(405).end();

});

let lspAndroidActiveDownloads = 0;

const LSP_ANDROID_MAX_DOWNLOADS = 3;

app.get("/api/download/android/apk", async (req, res) => {

  res.setHeader("Cache-Control", "no-store");

  if (!lspAndroidRelease.isEnabled()) {

    return res.status(404).json({
      ok: false,
      code: "RELEASE_NOT_AVAILABLE"
    });

  }

  if (
    lspAndroidActiveDownloads >=
    LSP_ANDROID_MAX_DOWNLOADS
  ) {

    res.setHeader("Retry-After", "10");

    return res.status(503).json({
      ok: false,
      code: "DOWNLOAD_BUSY"
    });

  }

  lspAndroidActiveDownloads++;

  let released = false;

  function releaseDownloadSlot() {

    if (released) return;

    released = true;

    lspAndroidActiveDownloads = Math.max(
      0,
      lspAndroidActiveDownloads - 1
    );

    res.removeListener(
      "finish",
      releaseDownloadSlot
    );

    res.removeListener(
      "close",
      releaseDownloadSlot
    );

  }

  res.once("finish", releaseDownloadSlot);
  res.once("close", releaseDownloadSlot);

  res.setTimeout(120000, () => {
    res.destroy();
  });

  try {

    await lspAndroidRelease.downloadAPK(req, res);

  } catch {

    if (!res.headersSent && !res.destroyed) {

      return res.status(503).json({
        ok: false,
        code: "RELEASE_TEMPORARILY_UNAVAILABLE"
      });

    }

    if (!res.destroyed) {
      res.destroy();
    }

  }

});

/* END ANDROID RELEASE DISTRIBUTION */

app.use(express.static(path.join(__dirname, "public")));




/* ==========================================
   LSP ADMIN FINANCIAL RECEIPT ENGINE V1
========================================== */

const LSP_ADMIN_FINANCIAL_TTL = 7 * 86400000;
const LSP_ADMIN_FINANCIAL_MAX = 2000;

function lspAdminFinancialPrepare(
  req, db, operation, uid, amount, note = ""
) {
  const actor = req.lspAdminActorUid;
  const requestId = req.body?.requestId;
  const now = Date.now();

  const fail = (status, error) => ({
    ok: false, status, error
  });

  if (
    typeof actor !== "string" ||
    !Object.hasOwn(db, actor) ||
    db[actor]?.role !== "admin" ||
    db[actor]?.profile?.blocked
  ) {
    return fail(403, "NOT_ADMIN");
  }

  if (
    typeof requestId !== "string" ||
    !/^\d{13}\.[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(requestId)
  ) {
    return fail(400, "INVALID_REQUEST_ID");
  }

  const issuedAt = Number(requestId.slice(0, 13));

  if (
    issuedAt > now + 300000 ||
    now - issuedAt >= LSP_ADMIN_FINANCIAL_TTL
  ) {
    return fail(409, "REQUEST_EXPIRED");
  }

  if (
    !["deposit", "topup", "withdraw"].includes(operation) ||
    typeof uid !== "string" ||
    !uid ||
uid.length > 128 ||
!Number.isSafeInteger(amount) ||
amount <= 0 ||
amount > 1000000000 ||
securityTransaction.parseAmount(amount, uid) !== amount ||
    typeof note !== "string" ||
    Buffer.byteLength(note, "utf8") > 2048
  ) {
    return fail(400, "INVALID_TRANSACTION");
  }

/* LSP ADMIN FINANCIAL ACTOR BINDING V1 */

if (req.body?.expectedActorUid !== actor) {
  return fail(403, "ADMIN_ACTOR_MISMATCH");
}

const account = db[actor];

const stored = account.lspAdminFinancialReceipts;

  if (
    stored !== undefined &&
    (
      !stored ||
      typeof stored !== "object" ||
      Array.isArray(stored)
    )
  ) {
    return fail(409, "INVALID_RECEIPT_STORAGE");
  }

  const receipts = Object.create(null);

  for (const [id, receipt] of Object.entries(stored || {})) {
    if (
      !receipt ||
      typeof receipt !== "object" ||
      !Number.isSafeInteger(receipt.createdAt) ||
      receipt.createdAt <= 0 ||
      typeof receipt.hash !== "string" ||
      !/^[a-f0-9]{64}$/.test(receipt.hash) ||
!receipt.result ||
receipt.result.requestId !== id ||
!(
  (
    receipt.result.ok === true &&
    receipt.result.committed === true
  ) ||
  (
    receipt.result.ok === false &&
    receipt.result.committed === false &&
    receipt.result.rejected === true &&
    receipt.result.final === true &&
    typeof receipt.result.error === "string"
  )
)
    ) {
      return fail(409, "INVALID_RECEIPT_STORAGE");
    }

    const timestamp = Number(id.slice(0, 13));

    if (!Number.isSafeInteger(timestamp)) {
      return fail(409, "INVALID_RECEIPT_STORAGE");
    }

    if (now - timestamp < LSP_ADMIN_FINANCIAL_TTL) {
      receipts[id] = receipt;
    }
  }

  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify([
      actor, operation, uid, amount, note
    ]))
    .digest("hex");

  if (Object.hasOwn(receipts, requestId)) {
    const previous = receipts[requestId];

    if (previous.hash !== hash) {
      return fail(409, "REQUEST_ID_CONFLICT");
    }

    return {
      ok: true,
      duplicate: true,
      result: {
        ...previous.result,
        duplicate: true
      }
    };
  }

  if (
    Object.keys(receipts).length >=
    LSP_ADMIN_FINANCIAL_MAX
  ) {
    return fail(429, "RECEIPT_CAPACITY_REACHED");
  }

return {
  ok: true,
  duplicate: false,

  /* LSP ADMIN FINANCIAL DURABLE REJECTION V1 */

  reject(error) {
    const response = {
      ok: false,
      success: false,
      committed: false,
      rejected: true,
      final: true,
      duplicate: false,
      requestId,
      uid,
      actorUid: actor,
      error
    };

    receipts[requestId] = {
      hash,
      createdAt: now,
      result: response
    };

    account.lspAdminFinancialReceipts = receipts;

    return response;
  },

  commit(result) {
      const response = {
        ...result,
        ok: true,
        success: true,
committed: true,
duplicate: false,
actorUid: actor,
requestId
      };

      receipts[requestId] = {
        hash,
        createdAt: now,
        result: response
      };

      account.lspAdminFinancialReceipts = receipts;

      return response;
    }
  };
}



/* LSP ADMIN FINANCIAL REJECTION COMMIT V1 */

function lspAdminFinancialReject(
  res, db, receipt, error
) {
  let result;

  try {
    result = receipt.reject(error);

    saveUsers(db, true);

  } catch (err) {
    console.error(
      "[ADMIN FINANCIAL REJECTION SAVE]",
      err.name
    );

    return res.status(503).json({
      ok: false,
      error: "TRANSACTION_UNCONFIRMED",
      message: "Retry using the same request ID."
    });
  }

  return res.json(result);
}



app.post("/api/admin/deposit",(req,res)=>{

const { username, amount } = req.body || {};

const uid =
  typeof username === "string"
    ? username.trim()
    : "";

const add =
  securityTransaction.parseAmount(amount, uid);

const users = loadUsers();

const receipt = lspAdminFinancialPrepare(
  req, users, "deposit", uid, add
);

if (!receipt.ok) {
  return res.status(receipt.status).json({
    ok: false,
    success: false,
    error: receipt.error,
    message: receipt.error
  });
}

if (receipt.duplicate) {
  return res.json(receipt.result);
}

const user = Object.hasOwn(users, uid)
  ? users[uid]
  : null;

if (!user?.profile) {
  return lspAdminFinancialReject(
    res, users, receipt, "USER_NOT_FOUND"
  );
}

const current =
  securityTransaction.parseBalance(
    user.profile.coins, uid
  );

const deposited =
  securityTransaction.parseBalance(
    user.profile.coinDeposit, uid
  );

if (
  current === null ||
  deposited === null ||
  !securityTransaction.canCredit(current, add, uid) ||
  !securityTransaction.canCredit(deposited, add, uid)
) {
return lspAdminFinancialReject(
  res, users, receipt, "INVALID_BALANCE"
);
}

user.profile.coins = current + add;
user.profile.coinDeposit = deposited + add;

const depositTodayStart = getTodayStartTsVN();
const depositTodayEnd = depositTodayStart + 86400000;

user.profile.depositLogs = (
  Array.isArray(user.profile.depositLogs)
    ? user.profile.depositLogs
    : []
).filter(item => {
  const ts = Number(item?.time);

  return Number.isFinite(ts) &&
    ts >= depositTodayStart &&
    ts < depositTodayEnd;
});

user.profile.depositLogs.unshift({
  amount: add,
  time: Date.now(),
  type: "deposit"
});



/* ==========================================
   STORAGE ENGINE V1.3A.4D.2
   ADMIN DEPOSIT WRITE PROTECTION
========================================== */

const committedResult = receipt.commit({
  uid,
  coins: user.profile.coins,
  message: "Successfully added " + add + " diamonds"
});

try {

  saveUsers(users, true);

} catch (error) {

  if (
    error.code === "LSP_WRITE_VERSION_CONFLICT"
  ) {

    const stale =
      error.kind === "stale";

    return res.status(stale ? 409 : 503).json({

      success: false,

      error: stale
        ? "ACCOUNT_STATE_CHANGED"
        : "STORAGE_UNAVAILABLE",

      message:
        "Deposit not saved. Please try again."

    });

  }

  console.error(
    "[ADMIN DEPOSIT SAVE]",
    error.name
  );

  return res.status(503).json({

    success: false,

    error: "TRANSACTION_UNCONFIRMED",

    message:
      "Check the balance and deposit history before retrying."

  });

}

// Notification must not invalidate
// an already committed wallet update.

try {

  emitCoinUpdate(user.profile.uid);

} catch (error) {

  console.error(
    "[ADMIN DEPOSIT NOTIFY]",
    error.name
  );

}

return res.json(committedResult);

})




app.post("/api/admin/time-race/override", (req, res) => {

  const uid = req.headers["x-uid"];
  const { crashPoint } = req.body;

  if (!uid) 
    return res.status(401).json({ ok:false });

  const cp = Number(crashPoint);

  if (!cp || cp < 1)
    return res.json({ ok:false, message:"INVALID_CRASH" });

  if (!timeRaceRound || timeRaceRound.crashed)
    return res.json({ ok:false, message:"ROUND_ENDED" });

  // ✅ Override trực tiếp
  timeRaceRound.crashPoint = Number(cp.toFixed(2));
  timeRaceRound.overridden = true;

  console.log("💣 OVERRIDE CRASH:", cp);

  io.emit("admin-time-race-secret-update", {
    roundId: timeRaceRound.id,
    crashPoint: timeRaceRound.crashPoint,
    betEndAt: timeRaceRound.betEndAt,
    endAt: timeRaceRound.endAt,
    crashed: timeRaceRound.crashed,
    overridden: true
  });

  return res.json({ ok:true });
});




app.post("/api/admin/dtp-override", express.json(), (req,res)=>{

const { winner } = req.body;

if(!["dragon","tiger","phoenix"].includes(winner)){
  return res.json({ ok:false });
}

// 🔥 ghi đè kết quả round hiện tại
dtpRound.secretResult = winner;

console.log("ADMIN OVERRIDE:", winner);

res.json({
  ok:true,
  round: dtpRound.id,
  winner
});

});







app.get("/admin-time-race.html",(req,res)=>{
  res.sendFile(
    path.join(__dirname,"public/admin-time-race.html")
  );
});



app.get("/api/deposit-history",(req,res)=>{

  res.set("Cache-Control", "no-store");

  const uid = req.auth?.uid;

  if (!uid) {

    return res.status(401).json({
      ok: false,
      error: "AUTH_REQUIRED"
    });
  }
  const users = loadUsers();
  const user = users[uid];

  if(!user) return res.json({history:[]});

  
const todayStart = getTodayStartTsVN();
const todayEnd = todayStart + 86400000;

const history = Array.isArray(user.profile?.depositLogs)
  ? user.profile.depositLogs.filter(item => {

      const ts = Number(item?.time);

      return (
        Number.isFinite(ts) &&
        ts >= todayStart &&
        ts < todayEnd
      );

    })
  : [];

return res.json({ history });


});





/* ==========================================
   ADMIN - MEMBER ACCOUNT OVERVIEW
   Trả dữ liệu nhân vật cho phiên Admin
========================================== */

app.get("/api/admin/deposit-user-info", (req, res) => {

  res.set("Cache-Control", "no-store");

  const uid = String(req.query.uid || "").trim();

  if (!uid || uid.length > 100) {
    return res.status(400).json({
      ok: false,
      error: "INVALID_UID"
    });
  }

  const users = loadUsers();

  // Tra cứu đúng UID trong users.json.
  const account = users[uid];

  if (!account || !account.profile) {
    return res.status(404).json({
      ok: false,
      error: "MEMBER_NOT_FOUND"
    });
  }

  const p = account.profile;

  const safeNumber = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };

  return res.json({
    ok: true,

    user: {
      uid: uid,
      name: p.name || uid,
      avatar: p.avatar || "/avatar-default.png",

      level: safeNumber(p.level, 1),
      exp: safeNumber(p.exp),

      coinDeposit: safeNumber(p.coinDeposit),
      coinSent: safeNumber(p.coinSent),
      coinReceived: safeNumber(p.coinReceived),

      coins: safeNumber(p.coins)
    }
  });

});




app.get("/api/user-info",(req,res)=>{

const q = String(req.query.uid || "").toLowerCase()

const users = loadUsers()

let found = null

for(const uid in users){

const u = users[uid]

if(
uid.toLowerCase() === q ||
u.profile?.name?.toLowerCase() === q
){
found = u
break
}

}

if(!found){
return res.json({
success:false
})
}

res.json({
success:true,
user:{
uid: found.profile.uid,
name: found.profile.name,
avatar: found.profile.avatar,
coins: found.profile.coins
}
})

})



app.get("/api/wheel8-round",(req,res)=>{

res.json({
roundId: wheel8Round.id
})

})




app.get("/api/time-race/my-history",(req,res)=>{

  const uid = req.headers["x-uid"];
  if(!uid) return res.json([]);

  const users = loadUsers();
  const me = users[uid];

  res.json(
  filterTimeRaceHistoryToday(
    me?.timeRaceHistory
  )
);
});



app.get("/api/admin/dtp-bets",(req,res)=>{

const users = loadUsers();

const map = {};

dtpRound.bets.forEach(b=>{

  if(!map[b.uid]){
    map[b.uid] = {
      name: users[b.uid]?.profile?.name || "Player",
      dragon:0,
      tiger:0,
      phoenix:0
    };
  }

  map[b.uid][b.side] += b.bet;

});

// gộp theo user
const list = Object.values(map).map(p=>({

  name: p.name,
  dragon: p.dragon,
  tiger: p.tiger,
  phoenix: p.phoenix,
  total: p.dragon + p.tiger + p.phoenix

}));

// 🔥 tính pool toàn phòng
const pool = {
  dragon:0,
  tiger:0,
  phoenix:0
};

dtpRound.bets.forEach(b=>{
  pool[b.side] += b.bet;
});

// trả dữ liệu
res.json({
  round: dtpRound.id,
  bets: list,
  pool: pool   // 🔥 THÊM DÒNG NÀY
});

});





// Admin DTP ===//
app.get("/api/admin/dtp-secret",(req,res)=>{

res.json({
round: dtpRound.id,
secret: dtpRound.secretResult,
endAt: dtpRound.endAt
});

});


// ================================
// 🧠 HEALTH – GET DATA
// ================================
app.get(
  "/api/health/:uid",
  securityAuth.requireAuth,
  securityAuth.requireSelf,
  (req, res) => {
  const uid = req.auth.uid;

if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {

  return res.status(400).json({
    ok: false,
    error: "INVALID_UID"
  });

}

  if (!uid) {
    return res.status(400).json({ ok: false, error: "NO_UID" });
  }

  const file = path.join(HEALTH_DIR, `${uid}.json`);

  if (!fs.existsSync(file)) {
    return res.json({
      ok: true,
      healthData: {}
    });
  }

  try {
    const raw = fs.readFileSync(file, "utf8");
    const json = raw ? JSON.parse(raw) : {};
    return res.json({
      ok: true,
      healthData: json.healthData || {}
    });
  } catch (e) {
    console.error("❌ Load health failed:", e);
    return res.status(500).json({
      ok: false,
      error: "READ_HEALTH_FAILED"
    });
  }
});






// ================================
// 🧠 HEALTH – SAVE DATA
// ================================
app.post(
  "/api/health/:uid",
  securityAuth.requireAuth,
  securityAuth.requireSelf,
  (req, res) => {
  const uid = req.auth.uid;

if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {

  return res.status(400).json({
    ok: false,
    error: "INVALID_UID"
  });

}
  const healthData = req.body;

  if (!uid) {
    return res.status(400).json({ ok: false, error: "NO_UID" });
  }

  if (!healthData || typeof healthData !== "object") {
    return res.status(400).json({
      ok: false,
      error: "INVALID_DATA"
    });
  }

  const file = path.join(HEALTH_DIR, `${uid}.json`);

  try {
    fs.writeFileSync(
      file,
      JSON.stringify(
        {
          uid,
          healthData,
          updatedAt: Date.now()
        },
        null,
        2
      )
    );

    return res.json({ ok: true });
  } catch (e) {
    console.error("❌ Save health failed:", e);
    return res.status(500).json({
      ok: false,
      error: "SAVE_HEALTH_FAILED"
    });
  }
});







/* ==========================================
   LSP HARDENING V1.0E.3
   VERIFIED INBOX API IDENTITY
========================================== */

app.get("/api/inbox", (req, res) => {

  const uid = req.auth?.uid;

  if (!uid) {

    return res.status(403).json({
      error: "no_auth"
    });

  }


  res.setHeader(
    "Cache-Control",
    "no-store"
  );


  const list = lspInboxList(uid);


  return res.json({

    ok: true,

    list

  });

});


/* ==========================================
   LIVESTREAM PRO SERVER HARDENING V1.0B
   HTTP ROUTE LIFECYCLE PROTECTION
   REGISTER ONCE AT SERVER STARTUP
========================================== */




app.get(
  "/api/friends/:uid",
  securityAuth.requireAuth,
  securityAuth.requireSelf,

  (req, res) => {
  const uid = req.auth.uid;
  const db = loadUsersReadOnly();
  const me = db[uid];
  if (!me) return res.json({ friends: [], requests: [] });

  const friends = (me.profile.friends || []).map(fid => {
    const u = db[fid];
    if (!u) return null;
    return {
      uid: fid,
      name: u.profile.name,
      avatar: normalizeAvatar(u.profile.avatar),
      level: u.profile.level || 1,
      verified: !!u.profile.verified
    };
  }).filter(Boolean);

  const requests = (me.profile.friendRequests || []).map(fid => {
    const u = db[fid];
    if (!u) return null;
    return {
      uid: fid,
      name: u.profile.name,
      avatar: u.profile.avatar,
      level: u.profile.level || 1
    };
  }).filter(Boolean);

  /* ==========================================
   OUTGOING FRIEND REQUESTS - FOLLOW STATUS
========================================== */

const sentRequests = Object.keys(db).filter(targetUid => {

  if (String(targetUid) === String(uid)) {
    return false;
  }

  const incoming = db[targetUid]?.profile?.friendRequests;

  if (!Array.isArray(incoming)) {
    return false;
  }

  return incoming.some(
    senderUid => String(senderUid) === String(uid)
  );

});

const blocked = Array.isArray(me.profile.blockedUsers)
  ? me.profile.blockedUsers.map(String)
  : [];

res.setHeader("Cache-Control", "no-store");

res.json({
  friends,
  requests,
  sentRequests,
  blocked
});
});


app.get(
  "/api/blocked/:uid",
  securityAuth.requireAuth,
  securityAuth.requireSelf,
  (req, res) => {
  const uid = req.auth.uid;
  const db = loadUsers();
  const me = db[uid];
  if (!me) return res.json({ blocked: [] });

const blocked = (me.profile.blockedUsers || []).map(bid => {

    const u = db[bid];
    if (!u) return null;
    return {
      uid: bid,
      name: u.profile.name,
      avatar: normalizeAvatar(u.profile.avatar),
      level: u.profile.level || 1,
      verified: !!u.profile.verified
    };
  }).filter(Boolean);

  res.json({ blocked });
});







/* ==========================================
   WITHDRAWAL HISTORY - 30 DAYS
   LIVESTREAM PRO
========================================== */

const WITHDRAW_HISTORY_DAYS = 30;

const WITHDRAW_HISTORY_TTL =
  WITHDRAW_HISTORY_DAYS * 24 * 60 * 60 * 1000;

app.get("/api/withdraw-history", (req, res) => {

  const uid = req.auth?.uid;

  if (!uid) {
    return res.status(401).json({
      ok: false,
      error: "AUTH_REQUIRED"
    });
  }

  const users = loadUsers();

  if (!Object.hasOwn(users, uid)) {
    return res.status(401).json({
      ok: false,
      error: "INVALID_ACCOUNT"
    });
  }

  res.setHeader("Cache-Control", "no-store");

  const now = Date.now();
  const cutoff = now - WITHDRAW_HISTORY_TTL;

  const mine = loadWithdraws()

    .filter(item => {

      if (!item || item.uid !== uid) {
        return false;
      }

      const status = String(
        item.status || "pending"
      ).toLowerCase();

      // Always retain unfinished transactions
      if (
        status === "pending" ||
        status === "processing"
      ) {
        return true;
      }

      // Retain completed transactions for 30 days
      const timestamp = Number(
        item.handledAt || item.createdAt || 0
      );

      return (
        Number.isFinite(timestamp) &&
        timestamp >= cutoff
      );

    })

    // Newest transactions first
    .sort((a, b) =>
      Number(b.createdAt || 0) -
      Number(a.createdAt || 0)
    );

  return res.json({
    ok: true,
    retentionDays: WITHDRAW_HISTORY_DAYS,
    serverTime: now,
    total: mine.length,
    list: mine
  });

});





/* ==========================================
   LSP SERVER HARDENING V1.1C.3
   MARKET ORDER SETTLEMENT & ESCROW
========================================== */

const LSP_MARKET_SETTLEMENT_RULES = Object.freeze({

  done: {
    from: "buyer_received",
    to: "done",
    credit: "seller"
  },

  cancel: {
    from: "pending",
    to: "cancelled",
    credit: "buyer"
  },

  approve: {
    from: "dispute",
    to: "done",
    credit: "seller"
  },

  refund: {
    from: "dispute",
    to: "refunded",
    credit: "buyer"
  }

});


/* ==========================================
   SAFE ORDER LOOKUP
========================================== */

function lspMarketFindSettlementOrder(
  market,
  orderId
) {

  let result = null;

  for (
    const [boothId, booth] of Object.entries(market)
  ) {

    if (booth === null) continue;

    if (
      !lspMarketObjectRecord(booth) ||
      (
        booth.orders !== undefined &&
        !Array.isArray(booth.orders)
      )
    ) {
      throw new Error("MARKET_ORDERS_INVALID");
    }

    for (const order of booth.orders || []) {

      if (!lspMarketObjectRecord(order)) {
        throw new Error("MARKET_ORDER_INVALID");
      }

      if (order.id !== orderId) continue;

      if (result) {
        throw new Error(
          "MARKET_DUPLICATE_ORDER_ID"
        );
      }

      result = {
        boothId,
        booth,
        order
      };
    }
  }

  return result;
}


/* ==========================================
   VALIDATE & APPLY SETTLEMENT
========================================== */

function lspMarketApplySettlement(
  users,
  booth,
  order,
  action
) {

  const rule =
    LSP_MARKET_SETTLEMENT_RULES[action];

  const fail = error => ({
    ok: false,
    error
  });

  // Validate original order arithmetic.

  if (
    !rule ||
    typeof order.buyerUid !== "string" ||
    !order.buyerUid ||
    typeof booth.ownerUid !== "string" ||
    !booth.ownerUid ||
    !lspMarketStoredInt(order.qty, 1) ||
    !lspMarketStoredInt(order.price, 1) ||
    !lspMarketStoredInt(order.totalPrice, 1) ||
    order.price * order.qty !== order.totalPrice
  ) {
    return fail("INVALID_ORDER_AMOUNT");
  }

  const amount = order.totalPrice;

  const marker = order.lspSettlement;

  // Persistent settlement idempotency.

  if (marker !== undefined) {

    if (
      marker?.action === action &&
      marker.amount === amount &&
      lspMarketStoredInt(marker.ts, 1) &&
      order.status === rule.to &&
      order.escrow === 0
    ) {
      return {
        ok: true,
        replayed: true
      };
    }

    return fail("SETTLEMENT_ALREADY_FINAL");
  }

  // Validate order state transition.

  if (order.status !== rule.from) {

    if (action === "done") {
      return fail("WAIT_BUYER");
    }

    if (action === "cancel") {

      return fail(
        order.status === "contacted"
          ? "ORDER_CONTACTED"
          : "CANNOT_CANCEL"
      );
    }

    return fail("NOT_DISPUTE");
  }

  // Never fall back to totalPrice
  // when the escrow is missing or empty.

  if (
    !lspMarketStoredInt(order.escrow, 1) ||
    order.escrow !== amount
  ) {
    return fail("INVALID_ESCROW");
  }

  const uid = rule.credit === "seller"
    ? booth.ownerUid
    : order.buyerUid;

  const profile = Object.hasOwn(users, uid)
    ? users[uid]?.profile
    : null;

  if (!profile) {
    return fail("SETTLEMENT_ACCOUNT_MISSING");
  }

  // Validate stock restoration.

  let product = null;
  let newStock;

  if (action === "cancel") {

    if (
      typeof order.productId !== "string" ||
      !order.productId ||
      (
        booth.products !== undefined &&
        !Array.isArray(booth.products)
      )
    ) {
      return fail("INVALID_PRODUCT");
    }

    const matches = (booth.products || [])
      .filter(p => p?.id === order.productId);

    if (matches.length > 1) {
      return fail("DUPLICATE_PRODUCT_ID");
    }

    product = matches[0] || null;

    if (product) {

      newStock = product.stock + order.qty;

      if (
        !lspMarketStoredInt(product.stock) ||
        !lspMarketStoredInt(newStock)
      ) {
        return fail("INVALID_STOCK");
      }
    }
  }

  // Seller settlement.

  if (rule.credit === "seller") {

    const received =
      profile.coinReceived === undefined
        ? 0
        : profile.coinReceived;

    if (
      !lspMarketStoredInt(received) ||
      !lspMarketStoredInt(received + amount)
    ) {
      return fail("INVALID_SELLER_WALLET");
    }

    profile.coinReceived = received + amount;

  } else {

    // Buyer refund.

    const coins = profile.coins;
    const sent = profile.coinSent;

    if (
      !lspMarketStoredInt(coins) ||
      !lspMarketStoredInt(coins + amount) ||
      !lspMarketStoredInt(sent, amount)
    ) {
      return fail("INVALID_BUYER_WALLET");
    }

    profile.coins = coins + amount;
    profile.coinSent = sent - amount;
  }

  // Restore stock only for cancellation.

  if (product) {
    product.stock = newStock;
  }

  // Apply final order state.

  const now = Date.now();

  order.status = rule.to;
  order.escrow = 0;

  order.lspSettlement = {
    action,
    amount,
    ts: now
  };

  if (
    action === "done" ||
    action === "approve"
  ) {
    order.doneAt = now;
  }

  if (action === "approve") {

    order.adminApproved = true;
    order.adminApprovedAt = now;
  }

  if (action === "cancel") {
    order.cancelledAt = now;
  }

  if (action === "refund") {
    order.refundedAt = now;
  }

  return {
    ok: true,
    uid
  };
}


/* ==========================================
   PRIVATE SETTLEMENT NOTIFICATIONS
========================================== */

function lspMarketEmitSettlement(
  boothId,
  booth,
  order,
  action,
  actorUid,
  users
) {

lspMarketEmitOrderUpdate(
  boothId,
  booth,
  order
);

  emitCoinUpdate(order.buyerUid, users);
  emitCoinUpdate(booth.ownerUid, users);

  const notices = action === "approve"

    ? [
        [
          order.buyerUid,
          "Dispute resolved",
          "An admin has approved the order.",
          "dispute-approved"
        ],
        [
          booth.ownerUid,
          "Order approved",
          "An admin has approved your order.",
          "dispute-approved"
        ]
      ]

    : action === "done"

      ? [
          [
            order.buyerUid,
            "Order completed",
            "Your order has been completed.",
            "order-done"
          ]
        ]

      : action === "cancel"

        ? [
            [
              booth.ownerUid,
              "Order canceled",
              "The buyer has canceled the order.",
              "order-cancel"
            ]
          ]

        : [
            [
              order.buyerUid,
              "Order refunded",
              "Your payment has been refunded.",
              "order-refunded"
            ]
          ];

  for (
    const [uid, title, body, tag] of notices
  ) {

    const sockets = activeUsers.get(uid);

    if (sockets) {

      for (const sid of sockets) {

        io.to(sid).emit("system-notify", {
          type: tag,
          boothId,
          text: body,
          ts: Date.now()
        });
      }
    }

    sendPushToUser(uid, {
      title,
      body,
      tag
    });
  }
}


/* ==========================================
   SECURE MARKET SETTLEMENT HANDLER
========================================== */

function lspMarketSettle(req, res, action) {

  const fail = (error, status = 400) =>
    res.status(status).json({
      ok: false,
      error
    });

  const adminAction =
    action === "approve" ||
    action === "refund";

  const actorUid = adminAction
    ? req.lspAdminActorUid
    : req.auth?.uid;

  if (!actorUid) {
    return fail("NOT_LOGIN", 401);
  }

  const orderId = req.body?.orderId;

  if (
    typeof orderId !== "string" ||
    !orderId ||
    orderId.length > 128
  ) {
    return fail("INVALID_ORDER_ID");
  }

  let users;
  let market;
  let result;

  try {

    users = loadUsers();

    const actor = Object.hasOwn(users, actorUid)
      ? users[actorUid]
      : null;

    if (
      !actor ||
      actor.profile?.accountBlocked ||
      (
        adminAction &&
        actor.role !== "admin"
      )
    ) {
      return fail("NO_PERMISSION", 403);
    }

    market = loadMarket();

    result = lspMarketFindSettlementOrder(
      market,
      orderId
    );

    if (!result) {
      return fail("ORDER_NOT_FOUND", 404);
    }

    const { booth, order } = result;

    if (
      !adminAction &&
      actorUid !== (
        action === "cancel"
          ? order.buyerUid
          : booth.ownerUid
      )
    ) {
      return fail("NO_PERMISSION", 403);
    }

    const settled = lspMarketApplySettlement(
      users,
      booth,
      order,
      action
    );

    if (!settled.ok) {
      return fail(settled.error, 409);
    }

    if (settled.replayed) {

      return res.json({
        ok: true,
        replayed: true
      });
    }

    // Crash-safe Market transaction.

    lspMarketCommit(
      users,
      market,
      settled.uid
    );

  } catch (error) {

    console.error(
      "[MARKET SETTLEMENT]",
      error.message
    );

    return fail(
      "MARKET_SETTLEMENT_UNAVAILABLE",
      503
    );
  }

  // Notification errors must not invalidate
  // a successfully committed transaction.

  try {

    lspMarketEmitSettlement(
      result.boothId,
      result.booth,
      result.order,
      action,
      actorUid,
      users
    );

  } catch (error) {

    console.error(
      "[MARKET SETTLEMENT NOTIFY]",
      error.message
    );
  }

  return res.json({
    ok: true
  });
}


app.post("/api/admin/market/approve-dispute", (req, res) => {

  return lspMarketSettle(req, res, "approve");

});

app.get("/api/admin/market/disputes", (req,res)=>{
res.setHeader(
  "Cache-Control",
  "private, no-store"
);

const adminUid = req.lspAdminActorUid;

const users = loadUsers();

if (
  !adminUid ||
  !Object.hasOwn(users, adminUid) ||
  users[adminUid].role !== "admin" ||
  users[adminUid].profile?.accountBlocked
) {

  return res.status(403).json({

    ok: false,

    error: "not_admin"

  });
}

  const market = loadMarket();
  const list = [];

  for(const [boothId, booth] of Object.entries(market)){
    (booth?.orders || []).forEach(o=>{
      if(o.status === "dispute"){
        list.push({
          boothId,
          boothName: booth.name,
          ownerUid: booth.ownerUid,
          order: o
        });
      }
    });
  }

  res.json({ ok:true, list });
});




// ===== ADMIN LIST USERS =====
app.get("/api/admin/users", (req, res) => {
  const adminUid = req.headers["x-uid"];
  if (!adminUid) return res.status(403).json({ error: "no_auth" });

  const db = loadUsers();
  const admin = db[adminUid];

  if (!admin || admin.role !== "admin") {
    return res.status(403).json({ error: "not_admin" });
  }

  const users = Object.values(db).map(u => ({
    uid: u.profile?.uid,
    name: u.profile?.name || "",
    coins: u.profile?.coins || 0,
    level: u.profile?.level || 1,
    exp: u.profile?.exp || 0,
    coinSent: u.profile?.coinSent || 0,
    coinReceived: u.profile?.coinReceived || 0,
    role: u.role || "user",
    blocked: !!u.profile?.accountBlocked


  }));

  res.json({ ok: true, users });
});

// ===== ADMIN: LIVE ROOMS =====
app.get("/api/admin/live-rooms", (req, res) => {
  const adminUid = req.headers["x-uid"];
  if (!adminUid) return res.status(403).json({ error: "no_auth" });

  const db = loadUsers();
  const admin = db[adminUid];

  if (!admin || admin.role !== "admin") {
    return res.status(403).json({ error: "not_admin" });
  }

  res.json({
    ok: true,
    rooms: getLobbyList(),
    ts: Date.now()
  });
});



/* ==========================================
   LSP SERVER HARDENING V1.1E
   MARKET PERMISSION & DATA PRIVACY
========================================== */

function lspMarketText(value) {

  return typeof value === "string"
    ? value
    : "";
}


function lspMarketViewInt(value) {

  return Number.isSafeInteger(value) &&
    value >= 0
      ? value
      : 0;
}


/* ==========================================
   VERIFIED MARKET VIEWER
========================================== */

function lspMarketViewer(req) {

  const identity = securityAuth.getIdentity(
    req.headers.cookie || ""
  );

  const uid = identity?.uid;

  if (
    typeof uid !== "string" ||
    !uid
  ) {
    return null;
  }

  const users = loadUsers();

  const account = Object.hasOwn(users, uid)
    ? users[uid]
    : null;

  if (
    !account?.profile ||
    account.profile.accountBlocked
  ) {
    return null;
  }

  return {
    uid,
    isAdmin: account.role === "admin"
  };
}


/* ==========================================
   PUBLIC BOOTH VIEW
========================================== */

function lspMarketPublicBooth(
  boothId,
  booth
) {

  if (!lspMarketObjectRecord(booth)) {
    return null;
  }

  return {

    boothId: String(boothId),

    ownerUid: lspMarketText(
      booth.ownerUid
    ),

    name: lspMarketText(
      booth.name
    ),

    logo: lspMarketText(
      booth.logo
    ),

    expireAt: lspMarketViewInt(
      booth.expireAt
    ),

    locked: Boolean(
      booth.locked
    ),

    trial: booth.trial === true,

    marketState:
      lspMarketExpiryState(booth)

  };
}


/* ==========================================
   PUBLIC PRODUCT VIEW
========================================== */

function lspMarketProductView(product) {

  if (!lspMarketObjectRecord(product)) {
    return null;
  }

  const image = lspMarketText(
    product.image
  );

  const images = Array.isArray(product.images)

    ? product.images.filter(
        v => typeof v === "string" && v
      )

    : [];

  return {

    id: lspMarketText(product.id),

    name: lspMarketText(product.name),

    desc: lspMarketText(product.desc),

    price: lspMarketViewInt(product.price),

    stock: lspMarketViewInt(product.stock),

    image,

    images: images.length
      ? images
      : (image ? [image] : [])

  };
}


/* ==========================================
   PRIVATE ORDER VIEW
========================================== */

function lspMarketOrderView(
  booth,
  order,
  uid
) {

  if (
    !lspMarketObjectRecord(booth) ||
    !lspMarketObjectRecord(order) ||
    typeof uid !== "string" ||
    !uid
  ) {
    return null;
  }

  const seller = uid === booth.ownerUid;

  const buyer = uid === order.buyerUid;

  if (!seller && !buyer) {
    return null;
  }

  const view = {

    id: lspMarketText(order.id),

    productId: lspMarketText(
      order.productId
    ),

    productName: lspMarketText(
      order.productName
    ),

    buyerUid: lspMarketText(
      order.buyerUid
    ),

    price: lspMarketViewInt(
      order.price
    ),

    qty: lspMarketViewInt(
      order.qty
    ),

    totalPrice: lspMarketViewInt(
      order.totalPrice
    ),

    status: lspMarketText(
      order.status
    ),

    createdAt: lspMarketViewInt(
      order.createdAt
    ),

    contactedAt: lspMarketViewInt(
      order.contactedAt
    ),

    receivedAt: lspMarketViewInt(
      order.receivedAt
    ),

    doneAt: lspMarketViewInt(
      order.doneAt
    ),

    cancelledAt: lspMarketViewInt(
      order.cancelledAt
    ),

    refundedAt: lspMarketViewInt(
      order.refundedAt
    ),

    adminApproved:
      order.adminApproved === true,

    hiddenByBuyer:
      order.hiddenByBuyer === true,

    hiddenBySeller:
      order.hiddenBySeller === true

  };

  // Shipping data belongs to the seller.

  if (seller) {

    const info = order.buyerInfo || {};

    view.buyerInfo = {

      name: lspMarketText(info.name),

      phone: lspMarketText(info.phone),

      address: lspMarketText(info.address),

      note: lspMarketText(info.note)

    };
  }

  return view;
}


/* ==========================================
   VERIFIED PRIVATE ORDER SOCKET
========================================== */

function lspMarketEmitOrderUpdate(
  boothId,
  booth,
  order
) {

  const recipients = new Set([

    booth.ownerUid,

    order.buyerUid

  ]);

  for (const uid of recipients) {

    const view = lspMarketOrderView(
      booth,
      order,
      uid
    );

    if (!view) continue;

    for (
      const sid of activeUsers.get(uid) || []
    ) {

      try {

        const target =
          io.sockets.sockets.get(sid);

        if (
          !target?.connected ||

          target.data.authenticated !== true ||

          target.data.uid !== uid ||

          securityAuth.getSocketIdentity(
            target
          )?.uid !== uid ||

          lspDeletionTombstones.has(uid)
        ) {
          continue;
        }

        target.emit("order-updated", {

          boothId: String(boothId),

          order: view

        });

      } catch (error) {

        console.error(
          "[MARKET ORDER NOTIFY] FAILED"
        );

      }
    }
  }
}



/* ==========================================
   SECURE PUBLIC MARKET API
========================================== */

app.get("/api/market", (req, res) => {

  res.setHeader(
    "Cache-Control",
    "private, no-store"
  );

  try {

    cleanupExpiredBooths();

    const market = loadMarket();

    const view = Object.create(null);

    for (
      const [id, booth] of Object.entries(market)
    ) {

      view[id] = lspMarketPublicBooth(
        id,
        booth
      );

    }

    return res.json({

      ok: true,

      market: view

    });

  } catch (error) {

    console.error(
      "[MARKET PUBLIC] FAILED"
    );

    return res.status(503).json({

      ok: false,

      error: "market_unavailable"

    });
  }

});


app.post("/api/market/order/received", (req,res)=>{
  const uid = req.auth?.uid;
  const { orderId } = req.body || {};
  if(!uid) return res.json({ ok:false, error:"NOT_LOGIN" });

  const market = loadMarket();
  let found, booth, boothId;

  for(const [id,b] of Object.entries(market)){
    if (!b) continue;
    const o = (b.orders || []).find(x=>x.id===orderId);
    if(o){
      found = o;
      booth = b;
      boothId = id;
      break;
    }
  }

  if(!found) return res.json({ ok:false, error:"ORDER_NOT_FOUND" });
  if(found.buyerUid !== uid)
    return res.json({ ok:false, error:"NO_PERMISSION" });

  if(found.status !== "contacted"){
    return res.json({
      ok:false,
      error:"INVALID_STATUS",
      message:"You can confirm only after the seller has contacted the buyer."
    });
  }


  found.status = "buyer_received";
  found.receivedAt = Date.now();

  saveMarket(market);

lspMarketEmitOrderUpdate(
  boothId,
  booth,
  found
);


// =========================
// 🔔 NOTIFY SELLER: BUYER ĐÃ NHẬN HÀNG
// =========================
const notifyText =
  `The buyer has confirmed receipt of: ${found.productName} ×${found.qty}`;

// 1️⃣ REALTIME (nếu seller đang online)
const sockets = activeUsers.get(booth.ownerUid);
if (sockets) {
  for (const sid of sockets) {
    io.to(sid).emit("system-notify", {
      type: "order-received",
      boothId,
      orderId: found.id,
      text: notifyText,
      ts: Date.now()
    });
  }
}

// 2️⃣ PUSH NOTIFICATION (offline / tab khác)
sendPushToUser(booth.ownerUid, {
  title: "The buyer has received the order",
  body: notifyText,
  tag: "order-received"
});

  res.json({ ok:true });
});



/* ==========================================
   LSP SERVER HARDENING V1.1F.2C
   PRIVATE DISPUTE EVIDENCE VALIDATION
========================================== */

function lspEvidenceId(value) {

  return typeof value === "string" &&

    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);

}


function lspEvidenceMime(value) {

  return LSP_IMAGE_TYPES.has(value) ||
    LSP_VIDEO_TYPES.has(value);

}


function lspEvidenceOrderId(value) {

  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= 128;

}


function lspEvidenceKey(uid, orderId, id) {

  const scope = crypto.createHash("sha256")

    .update(JSON.stringify([uid, orderId]))

    .digest("hex");

  return "disputes/" + scope + "/" + id;

}


function lspEvidenceSign(
  uid,
  orderId,
  id,
  mime
) {

  if (
    !SPIRIT_SECRET ||
    SPIRIT_SECRET.length < 32
  ) {

    throw new Error(
      "EVIDENCE_SECRET_UNAVAILABLE"
    );

  }

  return crypto.createHmac(
    "sha256",
    SPIRIT_SECRET
  )

    .update(JSON.stringify([

      "lsp-private-evidence-v1",

      uid,
      orderId,
      id,
      mime

    ]))

    .digest("hex");

}


function lspEvidenceValidate(
  uid,
  orderId,
  list
) {

  if (
    !Array.isArray(list) ||
    list.length > 5
  ) {
    return null;
  }

  const seen = new Set();

  const result = [];

  for (const item of list) {

    if (

      !item ||

      !lspEvidenceId(item.id) ||

      !lspEvidenceMime(item.mime) ||

      typeof item.receipt !== "string" ||

      !/^[a-f0-9]{64}$/.test(item.receipt) ||

      seen.has(item.id)

    ) {
      return null;
    }

    const expected = lspEvidenceSign(

      uid,
      orderId,
      item.id,
      item.mime

    );

    if (!crypto.timingSafeEqual(

      Buffer.from(expected, "hex"),

      Buffer.from(item.receipt, "hex")

    )) {
      return null;
    }

    seen.add(item.id);

    result.push({

      id: item.id,

      mime: item.mime,

      type: LSP_VIDEO_TYPES.has(item.mime)
        ? "video"
        : "image"

    });

  }

  return result;

}



app.post("/api/market/order/dispute", (req, res) => {

  const uid = req.auth?.uid;

  const {
    orderId,
    reason,
    evidences = []
  } = req.body || {};

  const fail = (error, status = 400) =>

    res.status(status).json({
      ok: false,
      error
    });

  if (!uid) {

    return fail("NOT_LOGIN", 401);

  }

  if (

    !lspEvidenceOrderId(orderId) ||

    typeof reason !== "string" ||

    !reason.trim() ||

    reason.trim().length > 1000

  ) {

    return fail("INVALID_DISPUTE");

  }

  const market = loadMarket();

  const found = lspMarketFindSettlementOrder(
    market,
    orderId
  );

  if (

    !found ||

    found.order.buyerUid !== uid

  ) {

    return fail("ORDER_NOT_FOUND", 404);

  }

  const {
    order,
    booth,
    boothId
  } = found;

  if (![
    "contacted",
    "buyer_received"
  ].includes(order.status)) {

    return fail("INVALID_ORDER_STATUS", 409);

  }

  const verified = lspEvidenceValidate(

    uid,

    orderId,

    evidences

  );

  if (verified === null) {

    return fail("INVALID_EVIDENCE");

  }

  order.status = "dispute";

  order.dispute = {

    reason: reason.trim(),

    evidences: verified,

    ts: Date.now()

  };

  saveMarket(market);

  lspMarketEmitOrderUpdate(

    boothId,

    booth,

    order

  );

  void sendPushToUser(booth.ownerUid, {

    title: "Order disputed",

    body: order.productName + " ×" + order.qty,

    tag: "order-dispute"

  }).catch(() => {});

  res.json({
    ok: true
  });

});


app.post("/api/admin/market/refund", (req, res) => {

  return lspMarketSettle(req, res, "refund");

});

app.post("/api/market/order/hide", (req, res) => {
  const uid = req.auth?.uid;
  const { orderId, role } = req.body || {};
  // role = "buyer" | "seller"

  if (!uid) return res.json({ ok: false, error: "NOT_LOGIN" });

  if (
  role !== "buyer" &&
  role !== "seller"
) {

  return res.status(400).json({

    ok: false,

    error: "INVALID_ROLE"

  });
}

  const market = loadMarket();
  let order, booth, boothId;

  // ✅ PHẢI LẤY boothId TỪ KEY
  for (const [id, b] of Object.entries(market)) {
    if (!b) continue;
    const o = (b.orders || []).find(x => x.id === orderId);
    if (o) {
      order = o;
      booth = b;
      boothId = id; // 🔥 CHÍNH LÀ CHỖ NÀY
      break;
    }
  }

  if (!order) return res.json({ ok:false, error:"ORDER_NOT_FOUND" });

// 🔒 CHỈ CHO XOÁ KHI ĐƠN ĐÃ HOÀN TẤT HOẶC ĐÃ HUỶ
if (!lspMarketOrderIsClosed(order)) {

  return res.json({
    ok: false,
    error: "ORDER_NOT_ALLOWED",
    message: "Order history can only be deleted after the order is completed or canceled."
  });
}




  if (role === "buyer") {
    if (order.buyerUid !== uid)
      return res.json({ ok:false, error:"NO_PERMISSION" });
    order.hiddenByBuyer = true;
  }

  if (role === "seller") {
    if (booth.ownerUid !== uid)
      return res.json({ ok:false, error:"NO_PERMISSION" });
    order.hiddenBySeller = true;
  }

  saveMarket(market);

  // 🔄 realtime update ĐÚNG boothId
lspMarketEmitOrderUpdate(
  boothId,
  booth,
  order
);

  res.json({ ok:true });
});


/* ==========================================
   PRIVATE DISPUTE EVIDENCE UPLOAD
========================================== */


/* ===== NATIVE MARKET UPLOAD SECURITY ===== */

function lspNativeMarketUploadGuard(req, res, next) {

  if (
    req.headers.origin !==
    lspNativeUploadPolicy.NATIVE_ORIGIN
  ) {
    return next();
  }

  if (
    !lspNativeUploadPolicy.isAllowedRequest(
      req,
      LSP_NATIVE_UPLOAD_ENABLED
    )
  ) {
    return res.status(403).json({
      ok: false,
      error: "NATIVE_UPLOAD_DENIED"
    });
  }

  if (!req.auth?.uid) {
    return res.status(401).json({
      ok: false,
      error: "AUTH_REQUIRED"
    });
  }

  const uploadError =
    lspNativeUploadPolicy.validateFile(
      req.path,
      req.file
    );

  if (uploadError) {
    return res.status(
      uploadError === "FILE_TOO_LARGE"
        ? 413
        : 400
    ).json({
      ok: false,
      error: uploadError
    });
  }

  const fields = Object.keys(req.body || {});

  if (req.path === "/api/upload-dispute-media") {

    if (
      fields.length !== 1 ||
      fields[0] !== "orderId" ||
      typeof req.body.orderId !== "string" ||
      !lspEvidenceOrderId(req.body.orderId)
    ) {
      return res.status(400).json({
        ok: false,
        error: "INVALID_EVIDENCE"
      });
    }

  } else if (fields.length !== 0) {

    return res.status(400).json({
      ok: false,
      error: "INVALID_UPLOAD_FIELD"
    });
  }

  return next();
}


app.post("/api/upload-dispute-media",

  spiritAuth,

  postMediaUpload.single("file"),

  lspNativeMarketUploadGuard,

  async (req, res) => {

    lspDeletionAsyncInFlight++;

    try {

      const uid = req.auth?.uid;

      const orderId = req.body?.orderId;

      const file = req.file;

      if (!uid) {

        return res.status(401).json({
          ok: false
        });

      }

      if (

        !lspEvidenceOrderId(orderId) ||

        !file?.buffer?.length ||

        !lspEvidenceMime(file.mimetype)

      ) {

        return res.status(400).json({

          ok: false,

          error: "INVALID_EVIDENCE"

        });

      }

      const found =
        lspMarketFindSettlementOrder(

          loadMarket(),

          orderId

        );

      if (

        !found ||

        found.order.buyerUid !== uid

      ) {

        return res.status(404).json({

          ok: false,

          error: "ORDER_NOT_FOUND"

        });

      }

      if (![

        "contacted",

        "buyer_received"

      ].includes(found.order.status)) {

        return res.status(409).json({

          ok: false,

          error: "INVALID_ORDER_STATUS"

        });

      }

      const id = crypto.randomUUID();

      const mime = file.mimetype;

      const receipt = lspEvidenceSign(

        uid,

        orderId,

        id,

        mime

      );

      await uploadPrivateDispute(

        file.buffer,

        lspEvidenceKey(uid, orderId, id),

        mime

      );

      res.json({

        ok: true,

        evidence: {

          id,

          mime,

          receipt

        }

      });

    } catch (error) {

      console.error(
        "[MARKET EVIDENCE] Upload failed"
      );

      res.status(503).json({

        ok: false,

        error: "EVIDENCE_UPLOAD_FAILED"

      });

    } finally {

      lspDeletionAsyncInFlight--;

    }

  }

);



/* ==========================================
   ADMIN PRIVATE EVIDENCE ACCESS
========================================== */

app.get("/api/admin/market/evidence/:id",

  async (req, res) => {

    res.setHeader(
      "Cache-Control",
      "private, no-store"
    );

    res.setHeader(
      "X-Content-Type-Options",
      "nosniff"
    );

    res.setHeader(
      "Cross-Origin-Resource-Policy",
      "same-origin"
    );

    try {

      const uid = req.lspAdminActorUid;

      const users = loadUsers();

      if (

        !uid ||

        !Object.hasOwn(users, uid) ||

        users[uid].role !== "admin" ||

        !users[uid].profile ||

        users[uid].profile.accountBlocked

      ) {

        return res.sendStatus(403);

      }

      const id = req.params.id;

      const orderId = req.query.orderId;

      if (

        !lspEvidenceId(id) ||

        !lspEvidenceOrderId(orderId)

      ) {

        return res.sendStatus(400);

      }

      const found =
        lspMarketFindSettlementOrder(

          loadMarket(),

          orderId

        );

      const list =
        found?.order?.dispute?.evidences;

      const item = Array.isArray(list)

        ? list.find(e =>
          e?.id === id &&
          lspEvidenceMime(e.mime)
        )

        : null;

      if (

        !found ||

        found.order.status !== "dispute" ||

        !item

      ) {

        return res.sendStatus(404);

      }

      const range = req.get("range");

      if (

        range &&

        !/^bytes=(?:[0-9]{1,15}-[0-9]{0,15}|-[0-9]{1,15})$/.test(range)

      ) {

        return res.sendStatus(416);

      }

      const media = await readPrivateDispute(

        lspEvidenceKey(

          found.order.buyerUid,

          orderId,

          id

        ),

        range

      );

      if (

        !media.Body ||

        media.ContentType !== item.mime ||

        !Number.isSafeInteger(
          media.ContentLength
        ) ||

        media.ContentLength < 0 ||

        media.ContentLength >
          30 * 1024 * 1024

      ) {

        media.Body?.destroy?.();

        return res.sendStatus(502);

      }

      res.setHeader(
        "Content-Type",
        item.mime
      );

      res.setHeader(
        "Content-Length",
        media.ContentLength
      );

      res.setHeader(
        "Accept-Ranges",
        "bytes"
      );

      res.setHeader(
        "Content-Disposition",
        "inline"
      );

      if (media.ContentRange) {

        res.setHeader(

          "Content-Range",

          media.ContentRange

        );

        res.status(206);

      }

      await require(
        "node:stream/promises"
      ).pipeline(media.Body, res);

    } catch (error) {

      if (
        res.headersSent ||
        res.destroyed
      ) {

        if (!res.destroyed) {
          res.destroy();
        }

        return;

      }

      const status =
        error?.$metadata?.httpStatusCode;

      res.sendStatus(

        status === 404
          ? 404

          : status === 416
            ? 416

            : 503

      );

    }

  }

);



app.post("/api/market/order/done", (req, res) => {

  return lspMarketSettle(req, res, "done");

});



app.post("/api/market/order/contact", (req, res) => {
  const uid = req.auth?.uid;
  const { orderId } = req.body || {};

  if (!uid) return res.json({ ok:false, error:"NOT_LOGIN" });

  const market = loadMarket();
  let found, booth, boothId;

  for (const [id, b] of Object.entries(market)) {
    if (!b) continue;
    const o = (b.orders || []).find(x => x.id === orderId);
    if (o) {
found = o;
booth = b;
boothId = id;
break;
    }
  }

  if (!found) return res.json({ ok:false, error:"ORDER_NOT_FOUND" });

  // 🔒 chỉ chủ gian
  if (booth.ownerUid !== uid)
    return res.json({ ok:false, error:"NO_PERMISSION" });

  // 🔒 chỉ khi pending
  if (found.status !== "pending") {
    return res.json({
      ok:false,
      error:"INVALID_STATUS",
      message:"This order cannot be confirmed."
    });
  }

  // ✅ cập nhật trạng thái
  found.status = "contacted";
  found.contactedAt = Date.now();

  saveMarket(market);

  // 🔄 realtime update booth
lspMarketEmitOrderUpdate(
  boothId,
  booth,
  found
);


  // 🔔 notify buyer
  const notifyText = `The seller has contacted the buyer about: ${found.productName}`;

  const sockets = activeUsers.get(found.buyerUid);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("system-notify", {
        type: "order-contacted",
        boothId,
        text: notifyText,
        ts: Date.now()
      });
    }
  }

  sendPushToUser(found.buyerUid, {
    title: "Order contact confirmed",
    body: notifyText,
    tag: "order-contacted"
  });

  res.json({ ok:true });
});



app.post("/api/market/order/cancel", (req, res) => {

  return lspMarketSettle(req, res, "cancel");

});



app.post("/api/upload-product-image",
  spiritAuth,
  postMediaUpload.single("image"),
  lspNativeMarketUploadGuard,
  async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {


  if (!req.file)
    return res.status(400).json({ error: "No file" });

  const safeName = req.file.originalname
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_");

  const key = `products/${Date.now()}_${safeName}`;

  const url = await uploadToR2(
    req.file.buffer,
    key,
    req.file.mimetype
  );

  res.json({ url });

  } finally { lspDeletionAsyncInFlight--; }
});



/* ==========================================
   LSP SERVER HARDENING V1.1A
   MARKET INPUT & WALLET VALIDATION
========================================== */

const LSP_MARKET_FIXED_PRICES = Object.freeze({
  7: 1000,
  30: 3500,
  90: 9000
});

const LSP_MARKET_DAY_MS = 86400000;


function lspMarketInputInt(value, min = 0) {

  if (
    typeof value === "string" &&
    /^(0|[1-9][0-9]*)$/.test(value)
  ) {
    value = Number(value);
  }

  return Number.isSafeInteger(value) && value >= min
    ? value
    : null;
}


function lspMarketObject(value) {

  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}


function lspMarketStoredInt(value, min = 0) {

  return Number.isSafeInteger(value) && value >= min;
}


function lspMarketWalletError(profile, cost) {

  if (
    !profile ||
    !lspMarketStoredInt(profile.coins) ||
    !lspMarketStoredInt(
      profile.coinSent === undefined ? 0 : profile.coinSent
    ) ||
    !lspMarketStoredInt(cost, 1) ||
    !Number.isSafeInteger((profile.coinSent ?? 0) + cost)
  ) {
    return "invalid_wallet";
  }

  return profile.coins < cost
    ? "not_enough_coin"
    : null;
}


function lspMarketInputGuard(req, res, next) {

  const fail = (error, status = 400) =>
    res.status(status).json({
      ok: false,
      error
    });

  const uid = req.auth?.uid;

  if (!uid) return fail("no_auth", 401);

  // Only use identity verified by server middleware.
  req.headers["x-uid"] = uid;

  const body = req.body;

  if (!lspMarketObject(body)) {
    return fail("missing");
  }

  const boothNumber = lspMarketInputInt(
    body.boothId,
    1
  );

  if (boothNumber === null) {
    return fail("invalid_booth");
  }

  const action = req.path
    .replace(/\/+$/, "")
    .toLowerCase();

  try {

    /* ======================================
       RENT & EXTEND PROTECTION
    ====================================== */

    if (
      action === "/api/market/rent" ||
      action === "/api/market/extend"
    ) {

      const days = lspMarketInputInt(body.days, 1);
      const quoted = lspMarketInputInt(body.price, 0);

      const isRent = action === "/api/market/rent";
      const isTrial = isRent && body.trial === true;

      if (days === null || days > 180) {
        return fail("invalid_days");
      }

      if (
        body.trial !== undefined &&
        typeof body.trial !== "boolean"
      ) {
        return fail("invalid_trial");
      }

      if (!isRent && body.trial === true) {
        return fail("invalid_trial");
      }

      const market = loadMarket();

      if (
        isRent &&
        boothNumber > Math.max(
          12,
          Object.keys(market).length
        )
      ) {
        return fail("invalid_booth");
      }

      let cost;

      if (isTrial) {

        if (days !== 30 || quoted !== 0) {
          return fail("invalid_trial");
        }

        cost = 0;

      } else {

        const fixed = LSP_MARKET_FIXED_PRICES[days];
        const custom = days * 150;

        // Client quote selects a valid server-defined tariff.

        if (
          fixed !== undefined &&
          quoted === fixed
        ) {

          cost = fixed;

        } else if (
          isRent &&
          quoted === custom
        ) {

          cost = custom;

        } else {

          return fail("invalid_price");

        }
      }

      if (!isRent) {

        const booth = market[boothNumber];

        if (!booth) {
          return fail("booth_not_found", 404);
        }

        if (booth.ownerUid !== uid) {
          return fail("not_owner", 403);
        }

        if (
          !lspMarketStoredInt(booth.expireAt, 1) ||
          !Number.isSafeInteger(
            Math.max(booth.expireAt, Date.now()) +
            days * LSP_MARKET_DAY_MS
          )
        ) {
          return fail("invalid_expiry");
        }

      }

      if (!isTrial) {

        const error = lspMarketWalletError(
          loadUsers()[uid]?.profile,
          cost
        );

        if (error) return fail(error);

      }

      body.days = days;
      body.price = cost;

      return next();
    }


    /* ======================================
       PRODUCT ADD & UPDATE PROTECTION
    ====================================== */

    if (
      action === "/api/market/product/add" ||
      action === "/api/market/product/update"
    ) {

      if (!lspMarketObject(body.product)) {
        return fail("invalid_product");
      }

      const product = body.product;

      const isAdd =
        action === "/api/market/product/add";

      let previous;

      if (!isAdd) {

        if (
          typeof body.productId !== "string" ||
          !body.productId.trim()
        ) {
          return fail("invalid_product");
        }

        const booth = loadMarket()[boothNumber];

        if (!booth) {
          return fail("booth_not_found", 404);
        }

        if (booth.ownerUid !== uid) {
          return fail("not_owner", 403);
        }

        previous = (booth.products || []).find(
          item => item?.id === body.productId
        );

        if (!previous) {
          return fail("product_not_found", 404);
        }

      }

      const price = lspMarketInputInt(
        isAdd || product.price !== undefined
          ? product.price : previous.price,
        1
      );

      const stock = lspMarketInputInt(
        isAdd || product.stock !== undefined
          ? product.stock : previous.stock,
        0
      );

      if (price === null) {
        return fail("invalid_price");
      }

      if (stock === null) {
        return fail("invalid_stock");
      }

      product.price = price;
      product.stock = stock;

      return next();
    }


    /* ======================================
       PRODUCT PURCHASE PROTECTION
    ====================================== */

    if (action === "/api/market/product/buy") {

      if (
        !lspMarketObject(body.buyerInfo) ||
        typeof body.productId !== "string" ||
        !body.productId.trim()
      ) {
        return fail("invalid_product");
      }

      const qty = lspMarketInputInt(
        body.buyerInfo.qty === undefined
          ? 1 : body.buyerInfo.qty,
        1
      );

      if (qty === null) {
        return fail("invalid_qty");
      }

      const booth = loadMarket()[boothNumber];

      if (!booth) {
        return fail("booth_not_found", 404);
      }

      const product = (booth.products || []).find(
        item => item?.id === body.productId
      );

      if (!product) {
        return fail("product_not_found", 404);
      }

      if (!lspMarketStoredInt(product.price, 1)) {
        return fail("invalid_price");
      }

      if (!lspMarketStoredInt(product.stock)) {
        return fail("invalid_stock");
      }

      if (qty > product.stock) {
        return fail("out_of_stock");
      }

      const total = product.price * qty;

      if (!lspMarketStoredInt(total, 1)) {
        return fail("invalid_total");
      }

      const error = lspMarketWalletError(
        loadUsers()[uid]?.profile,
        total
      );

      if (error) return fail(error);

      body.buyerInfo.qty = qty;

      return next();
    }

    return fail("invalid_market_route", 404);

  } catch (error) {

    console.error(
      "[MARKET V1.1A]",
      error.message
    );

    return fail("market_unavailable", 503);
  }
}



/* ==========================================
   LSP SERVER HARDENING V1.1C.2
   MARKET REQUEST IDEMPOTENCY
========================================== */

const LSP_MARKET_RECEIPT_TTL = 7 * 86400000;
const LSP_MARKET_RECEIPT_MAX = 1000;

const LSP_MARKET_REQUEST_PATTERN =
  /^(\d{13})\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;


function lspMarketReceipts(account) {

  const receipts = account.lspMarketReceipts;

  if (receipts === undefined) return {};

  if (!lspMarketObjectRecord(receipts)) {
    throw new Error("MARKET_RECEIPTS_INVALID");
  }

  return receipts;
}


function lspMarketRequestGuard(req, res, next) {

  const fail = (error, status = 400) =>
    res.status(status).json({ ok: false, error });

  const uid = req.auth?.uid;

  if (!uid) return fail("no_auth", 401);

  if (req.headers["x-market-actor"] !== uid) {
    return fail("market_actor_mismatch", 403);
  }

  const id = req.headers["x-market-request-id"];

  const match = typeof id === "string"
    ? LSP_MARKET_REQUEST_PATTERN.exec(id)
    : null;

  if (!match) {
    return fail("market_request_id_required");
  }

  const now = Date.now();
  const ts = Number(match[1]);

  if (
    ts > now + 300000 ||
    now - ts >= LSP_MARKET_RECEIPT_TTL
  ) {
    return fail("market_request_expired", 409);
  }

  if (!lspMarketObjectRecord(req.body)) {
    return fail("missing");
  }

  try {

    const account = loadUsers()[uid];

    if (!account?.profile) {
      return fail("no_auth", 401);
    }

    const route = req.path
      .replace(/\/+$/, "")
      .toLowerCase();

    const hash = lspMarketHash({
      route,
      body: req.body
    });

    const receipts =
      lspMarketReceipts(account);

    if (Object.hasOwn(receipts, id)) {

      const old = receipts[id];

      if (!old || old.hash !== hash) {
        return fail(
          "market_request_conflict",
          409
        );
      }

      return res.json({
        ok: true,
        replayed: true,
        marketRequestId: id,
        marketCommitted: true
      });
    }

    const liveCount = Object.keys(receipts)
      .filter(key => {

        const m =
          LSP_MARKET_REQUEST_PATTERN.exec(key);

        if (!m) {
          throw new Error(
            "MARKET_RECEIPT_KEY_INVALID"
          );
        }

        return now - Number(m[1])
          < LSP_MARKET_RECEIPT_TTL;

      }).length;

    if (
      liveCount >= LSP_MARKET_RECEIPT_MAX
    ) {
      return fail(
        "market_receipt_limit",
        429
      );
    }

    const request = {
      id,
      uid,
      hash,
      committed: false
    };

    req.lspMarketRequest = request;

    const originalJson = res.json.bind(res);

    res.json = function(body) {

      if (lspMarketObjectRecord(body)) {

        if (
          request.committed &&
          body.ok === true
        ) {

          body = {
            ...body,
            marketRequestId: id,
            marketCommitted: true
          };

        } else if (
          !request.committed &&
          res.statusCode < 500 &&
          body.ok !== true &&
          typeof body.error === "string"
        ) {

          body = {
            ...body,
            marketRequestId: id,
            marketCommitted: false
          };
        }
      }

      return originalJson(body);
    };

  } catch (error) {

    console.error(
      "[MARKET REQUEST]",
      error.message
    );

    return fail("market_unavailable", 503);
  }

  return next();
}


/* ==========================================
   ATOMIC MARKET REQUEST RECEIPT
========================================== */

function lspMarketCommitRequest(
  req,
  users,
  market,
  uid
) {

  const request = req.lspMarketRequest;

  if (
    !request ||
    request.uid !== uid ||
    request.committed
  ) {
    throw new Error("MARKET_REQUEST_INVALID");
  }

  const account = users[uid];

  const old = lspMarketReceipts(account);

  if (Object.hasOwn(old, request.id)) {
    throw new Error(
      "MARKET_REQUEST_ALREADY_COMMITTED"
    );
  }

  const now = Date.now();
  const receipts = {};

  for (
    const [id, receipt] of Object.entries(old)
  ) {

    const match =
      LSP_MARKET_REQUEST_PATTERN.exec(id);

    if (!match) {
      throw new Error(
        "MARKET_RECEIPT_KEY_INVALID"
      );
    }

    if (
      now - Number(match[1])
        < LSP_MARKET_RECEIPT_TTL
    ) {
      receipts[id] = receipt;
    }
  }

  if (
    Object.keys(receipts).length >=
    LSP_MARKET_RECEIPT_MAX
  ) {
    throw new Error("MARKET_RECEIPT_LIMIT");
  }

  receipts[request.id] = {
    hash: request.hash
  };

  account.lspMarketReceipts = receipts;

  lspMarketCommit(users, market, uid);

  request.committed = true;
}


/* ==========================================
   REGISTER MARKET REQUEST GUARD
========================================== */

app.post([
  "/api/market/product/buy",
  "/api/market/rent",
  "/api/market/extend"
], lspMarketRequestGuard);



/* ==========================================
   REGISTER MARKET INPUT GUARD
========================================== */

app.post([
  "/api/market/product/add",
  "/api/market/product/update",
  "/api/market/product/buy",
  "/api/market/rent",
  "/api/market/extend"
], lspMarketInputGuard);



// ===== ADD PRODUCT TO BOOTH =====
app.post("/api/market/product/add", (req, res) => {
  const uid = req.headers["x-uid"];
  const { boothId, product } = req.body || {};

  if (!uid || !boothId || !product)
    return res.status(400).json({ error: "missing" });

  // 🔒 booth bị khoá thì chặn
  if (blockIfBoothLockedById(boothId, uid)) {
    return res.status(403).json({ error: "booth_locked" });
  }

  const users = loadUsers();
  const me = users[uid];
  if (!me || !me.profile)
    return res.status(403).json({ error: "no_auth" });

  const market = loadMarket();
  const booth = market[boothId];

  if (!booth)
    return res.status(404).json({ error: "booth_not_found" });

  if (booth.ownerUid !== uid)
    return res.status(403).json({ error: "not_owner" });

  // ✅ đảm bảo có mảng products
  booth.products ||= [];

const images =
  Array.isArray(product.images) && product.images.length
    ? product.images
    : (product.image ? [product.image] : []);

const newProduct = {
  id: "p_" + Date.now(),
  name: String(product.name || "").trim(),
  price: Number(product.price || 0),

  image: images[0] || "",   // ảnh đại diện
  images: images,           // ✅ LƯU TẤT CẢ ẢNH

  desc: product.desc || "",
  stock: Number(product.stock || 0),
  createdAt: Date.now()
};


  booth.products.unshift(newProduct);

  saveMarket(market);
  emitMarketUpdate("product-add", boothId);

  res.json({
    ok: true,
    product: newProduct
  });
});


// ===== UPDATE PRODUCT =====
app.post("/api/market/product/update", (req, res) => {
  const uid = req.headers["x-uid"];
  const { boothId, productId, product } = req.body || {};

  if (!uid || !boothId || !productId || !product)
    return res.status(400).json({ error: "missing" });

  if (blockIfBoothLockedById(boothId, uid))
    return res.status(403).json({ error: "booth_locked" });

  const market = loadMarket();
  const booth = market[boothId];
  if (!booth) return res.status(404).json({ error: "booth_not_found" });

  if (booth.ownerUid !== uid)
    return res.status(403).json({ error: "not_owner" });

  const p = (booth.products || []).find(x => x.id === productId);
  if (!p) return res.status(404).json({ error: "product_not_found" });

  // ✏️ update fields
  p.name  = String(product.name || p.name).trim();
  p.price = Number(product.price ?? p.price);
  p.desc  = product.desc ?? p.desc;
  p.stock = Number(product.stock ?? p.stock);

  // 🖼️ update gallery nếu có gửi lên
if (Array.isArray(product.images) && product.images.length) {
  p.images = product.images;
  p.image  = product.images[0];
}


  saveMarket(market);
  emitMarketUpdate("product-update", boothId);

  res.json({ ok: true });
});


// ===== BUY PRODUCT =====
// ===== BUY PRODUCT =====
// ===== BUY PRODUCT (FIXED) =====
app.post("/api/market/product/buy", (req, res) => {
  const buyerUid = req.headers["x-uid"];
  const { boothId, productId, buyerInfo } = req.body || {};

  if (!buyerUid || !boothId || !productId || !buyerInfo)
    return res.status(400).json({ error: "missing" });

  const qty = Math.max(1, Number(buyerInfo.qty || 1));

  const users = loadUsers();
  const buyer = users[buyerUid];
  if (!buyer || !buyer.profile)
    return res.status(403).json({ error: "no_auth" });

  const market = loadMarket();

  const booth = market[boothId];
  if (!booth)
    return res.status(404).json({ error: "booth_not_found" });

  // 🔒 BOOTH BỊ KHOÁ → KHÔNG CHO MUA
if (blockIfBoothLockedById(boothId, buyerUid)) {
  return res.status(403).json({
    ok: false,
    error: "booth_locked"
  });
}


  const product = (booth.products || []).find(p => p.id === productId);
  if (!product)
    return res.status(404).json({ error: "product_not_found" });

  if (product.stock < qty)
    return res.json({ ok: false, error: "out_of_stock" });

  const price = Number(product.price || 0);
  const totalPrice = price * qty;
  const buyerCoins = Number(buyer.profile.coins || 0);

  if (buyerCoins < totalPrice)
    return res.json({ ok: false, error: "not_enough_coin" });

  // 💎 TRỪ COIN NGƯỜI MUA
  buyer.profile.coins -= totalPrice;
  buyer.profile.coinSent =
    (buyer.profile.coinSent || 0) + totalPrice;


  // 📦 TRỪ STOCK
  product.stock -= qty;

  // 🧾 LƯU ĐƠN HÀNG
  booth.orders ||= [];
  booth.orders.unshift({
    id: "o_" + crypto.randomUUID(),
    productId,
    productName: product.name,
    price,
    qty,
    totalPrice,
    buyerUid,
    buyerInfo,
    status: "pending", // pending | contacted | done
    escrow: totalPrice,
    createdAt: Date.now()
  });

lspMarketCommitRequest(req, users, market, buyerUid);

  emitMarketUpdate("product-buy", boothId);
  emitCoinUpdate(buyerUid);
  emitCoinUpdate(booth.ownerUid);

  // 🔔 INBOX CHO CHỦ SHOP
  if (!userInbox.has(booth.ownerUid))
    userInbox.set(booth.ownerUid, []);

  userInbox.get(booth.ownerUid).unshift({
    type: "market-order",
    boothId,
    text: `New order: ${product.name} ×${qty}`,
    time: Date.now(),
    read: false
  });

  saveInbox(Object.fromEntries(userInbox));



// ===============================
// 🔔 REALTIME + PUSH NOTIFY CHỦ GIAN
// ===============================
const notifyText = `New order: ${product.name} ×${qty}`;

// 1️⃣ REALTIME NẾU CHỦ GIAN ĐANG ONLINE
const sockets = activeUsers.get(booth.ownerUid);
if (sockets) {
  for (const sid of sockets) {
    io.to(sid).emit("system-notify", {
      type: "market-order",
      boothId,
      productId,
      text: notifyText,
      ts: Date.now()
    });
  }
}

// 2️⃣ PUSH NOTIFICATION (KHI OFFLINE / TAB KHÁC)
sendPushToUser(booth.ownerUid, {
  title: "New order",
  body: `${product.name} ×${qty} — ${totalPrice.toLocaleString()} 💎`,
  tag: "market-order"
});



  res.json({ ok: true });



  
});




app.get("/api/me/coin", (req, res) => {
  const uid = req.headers["x-uid"];
  if (!uid) return res.json({ ok:false });

  const users = loadUsers();
  const me = users[uid];
  if (!me || !me.profile) return res.json({ ok:false });

  res.json({
    ok: true,
    coins: Number(me.profile.coins) || 0
  });
});




// ===== DELETE PRODUCT =====
app.post("/api/market/product/delete", (req, res) => {
  const uid = req.headers["x-uid"];
  const { boothId, productId } = req.body || {};

  if (!uid || !boothId || !productId)
    return res.status(400).json({ error: "missing" });

  if (blockIfBoothLockedById(boothId, uid))
    return res.status(403).json({ error: "booth_locked" });

  const market = loadMarket();
  const booth = market[boothId];
  if (!booth) return res.status(404).json({ error: "booth_not_found" });

  if (booth.ownerUid !== uid)
    return res.status(403).json({ error: "not_owner" });

  booth.products = (booth.products || []).filter(p => p.id !== productId);

  saveMarket(market);
  emitMarketUpdate("product-delete", boothId);

  res.json({ ok: true });
});


app.post("/api/market/extend", (req, res) => {
  const uid = req.headers["x-uid"];
  const { boothId, days, price } = req.body || {};

  if (!uid || !boothId || !days || !price)
    return res.status(400).json({ error: "missing" });

  const users = loadUsers();
  const user = users[uid];
  if (!user || !user.profile)
    return res.status(403).json({ error: "no_auth" });

  if ((user.profile.coins || 0) < price)
    return res.status(400).json({ error: "not_enough_coin" });

  const market = loadMarket();
  const booth = market[boothId];

  if (!booth)
    return res.status(404).json({ error: "booth_not_found" });

  if (booth.ownerUid !== uid)
    return res.status(403).json({ error: "not_owner" });

// 🔒 BOOTH BỊ KHOÁ → KHÔNG CHO GIA HẠN
if (
  blockIfBoothLockedById(boothId, uid, true)
) {
  return res.status(403).json({
    error: "booth_locked"
  });
}


  
  // ➕ GIA HẠN
  booth.expireAt = Math.max(booth.expireAt, Date.now())
    + days * 24 * 60 * 60 * 1000;

  // ➖ TRỪ COIN
  user.profile.coins -= price;
  user.profile.coinSent = (user.profile.coinSent || 0) + price;

lspMarketCommitRequest(req, users, market, uid);

  emitCoinUpdate(uid);
  emitMarketUpdate("extend", boothId);

  res.json({
    ok: true,
    expireAt: booth.expireAt,
    coins: user.profile.coins
  });
});



/* ==========================================
   MARKET BOOTH ACCESS CONTROL
========================================== */

app.get("/api/market/booth/:id", (req, res) => {

  res.setHeader(
    "Cache-Control",
    "private, no-store"
  );

  const boothId = lspMarketInputInt(
    req.params.id,
    1
  );

  if (boothId === null) {

    return res.status(400).json({

      ok: false,

      error: "invalid_booth"

    });
  }

  try {

    const viewer = lspMarketViewer(req);

    const market = loadMarket();

    const booth = market[boothId];

    if (!lspMarketObjectRecord(booth)) {

      return res.status(404).json({

        ok: false,

        message: "Booth not found"

      });
    }

    // Preserve Admin booth lock.

    if (booth.locked && !viewer?.isAdmin) {

      return res.status(403).json({

        ok: false,

        locked: true,

        message:
          "This booth has been locked by an admin"

      });
    }

    const view = lspMarketPublicBooth(
      boothId,
      booth
    );

    // Public product information.

    view.products = (

      Array.isArray(booth.products)
        ? booth.products
        : []

    )
      .map(lspMarketProductView)
      .filter(Boolean);

    // Only orders belonging to the viewer.

    view.orders = (

      Array.isArray(booth.orders)
        ? booth.orders
        : []

    )
      .map(order =>

        lspMarketOrderView(
          booth,
          order,
          viewer?.uid
        )

      )
      .filter(Boolean);

    return res.json({

      ok: true,

      booth: view

    });

  } catch (error) {

    console.error(
      "[MARKET DETAIL] FAILED"
    );

    return res.status(503).json({

      ok: false,

      error: "market_unavailable"

    });
  }

});


app.post("/api/admin/market/lock", (req,res)=>{
  const uid = req.headers["x-uid"];
  const { boothId, lock } = req.body || {};

  const users = loadUsers();
  if(!users[uid] || users[uid].role !== "admin")
    return res.status(403).json({ error:"no_permission" });

  const market = loadMarket();
  if(!market[boothId])
    return res.status(404).json({ error:"not_found" });


  market[boothId].locked = !!lock;
  saveMarket(market);

  emitMarketUpdate(lock ? "lock" : "unlock", boothId); // 🔥 REALTIME


// 🚨 KICK REALTIME TOÀN BỘ USER ĐANG TRONG BOOTH
io.emit("booth-force-locked", {
  boothId,
  locked: !!lock,
  ts: Date.now()
});




// 🔔 NOTIFY CHỦ GIAN
const booth = market[boothId];
const ownerUid = booth.ownerUid;

if (ownerUid) {
  const msg = lock
    ? `🔒 Your booth #${boothId} has been locked by an admin`
    : `🔓 Your booth #${boothId} has been unlocked by an admin`;

  // 1️⃣ LƯU INBOX (offline vẫn thấy)
  if (!userInbox.has(ownerUid)) userInbox.set(ownerUid, []);
  userInbox.get(ownerUid).unshift({
    type: "market-booth",
    boothId,
    action: lock ? "lock" : "unlock",
    text: msg,
    time: Date.now(),
    read: false
  });
  saveInbox(Object.fromEntries(userInbox));

  // 2️⃣ REALTIME NẾU ONLINE
  const sockets = activeUsers.get(ownerUid);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("system-notify", {
        type: "market-booth",
        boothId,
        action: lock ? "lock" : "unlock",
        text: msg
      });
    }
  }

  // 3️⃣ PUSH NOTIFICATION (KHI OFFLINE)
  sendPushToUser(ownerUid, {
    title: lock ? "Booth locked" : "Booth unlocked",
    body: msg,
    tag: "market-booth"
  });
}






  res.json({ ok:true });


});


/* ==========================================
   SAFE ADMIN MARKET REVOKE
========================================== */

app.post("/api/admin/market/revoke", (req, res) => {

  const uid = req.lspAdminActorUid;

  if (!uid) {

    return res.status(401).json({
      ok: false,
      error: "no_auth"
    });
  }

  const boothId = lspMarketInputInt(
    req.body?.boothId,
    1
  );

  if (boothId === null) {

    return res.status(400).json({
      ok: false,
      error: "invalid_booth"
    });
  }

  const users = loadUsers();

  const admin = Object.hasOwn(users, uid)
    ? users[uid]
    : null;

  if (
    admin?.role !== "admin" ||
    admin.profile?.accountBlocked
  ) {

    return res.status(403).json({
      ok: false,
      error: "no_permission"
    });
  }

  const market = loadMarket();
  const booth = market[boothId];

  if (!booth) {

    return res.status(404).json({
      ok: false,
      error: "not_found"
    });
  }

  // Prevent deletion of unsettled escrow.

  if (!lspMarketCanReleaseBooth(booth)) {

    return res.status(409).json({
      ok: false,
      error: "BOOTH_HAS_UNSETTLED_ORDERS"
    });
  }

  market[boothId] = null;

  saveMarket(market);

  try {

    emitMarketUpdate("revoke", boothId);

  } catch (error) {

    console.error(
      "[MARKET REVOKE NOTIFY]",
      error.message
    );
  }

  return res.json({
    ok: true
  });
});


app.post("/api/market/rent", (req,res)=>{
  const uid = req.headers["x-uid"];
  const { boothId, days, price, trial } = req.body || {};

  if(!uid || !boothId || !days)
    return res.status(400).json({ error:"missing" });

  const db = loadUsers();
  const user = db[uid];
  if(!user || !user.profile)
    return res.status(403).json({ error:"no_auth" });

  const market = loadMarket();

  // 🔒 MỖI USER CHỈ ĐƯỢC 1 GIAN
  const alreadyHaveBooth = Object.values(market).some(
    b => b && b.ownerUid === uid
  );
  if (alreadyHaveBooth) {
    return res.status(400).json({ error: "already_have_booth" });
  }

  if(market[boothId])
    return res.status(400).json({ error:"already_rented" });

  // =================================================
  // 🎁 TRIAL MODE – DÙNG THỬ MIỄN PHÍ 30 NGÀY
  // =================================================
  if(trial === true){

    if(user.profile.hasUsedTrial){
      return res.status(400).json({ error:"trial_used" });
    }

    market[boothId] = {
      boothId,
      ownerUid: uid,
      name: user.profile.name,
      logo: user.profile.avatar,
      expireAt: Date.now() + 30*24*60*60*1000,
      locked: false,
      trial: true,
      products: []
    };

user.profile.hasUsedTrial = true;

lspMarketCommitRequest(req, db, market, uid);

    emitMarketUpdate("rent", boothId);

    return res.json({
      ok: true,
      trial: true,
      booth: market[boothId]
    });
  }

  // =================================================
  // 💎 RENT THƯỜNG – TRỪ COIN
  // =================================================
/* LSP MARKET RENT STRICT BALANCE V1 */

const cost = securityTransaction.parseAmount(price, uid);

if (cost === null) {
  return res.status(400).json({
    error: "invalid_price"
  });
}

const coins = securityTransaction.parseBalance(
  user.profile.coins,
  uid
);

const sent = securityTransaction.parseBalance(
  user.profile.coinSent,
  uid
);

if (
  coins === null ||
  sent === null ||
  !securityTransaction.canCredit(sent, cost, uid)
) {
  return res.status(409).json({
    error: "INVALID_WALLET_BALANCE"
  });
}

if (!securityTransaction.canDebit(coins, cost, uid)) {
  return res.status(400).json({
    error: "not_enough_coin"
  });
}

user.profile.coins = coins - cost;
user.profile.coinSent = sent + cost;

  market[boothId] = {
    boothId,
    ownerUid: uid,
    name: user.profile.name,
    logo: user.profile.avatar,
    expireAt: Date.now() + days*24*60*60*1000,
    locked: false,
    products: []
  };

lspMarketCommitRequest(req, db, market, uid);

emitCoinUpdate(uid);
emitMarketUpdate("rent", boothId);

  res.json({
    ok:true,
    booth: market[boothId],
    coins: user.profile.coins
  });
});




// ===== ADMIN DELETE COMMENT / REPLY =====
app.post("/api/admin/delete-comment", (req, res) => {
  const { adminUid, postId, commentId, replyId, reason } = req.body || {};

  if (!adminUid || !postId || !commentId) {
    return res.status(400).json({ error: "missing" });
  }

  const db = loadUsers();
  const admin = db[adminUid];

  if (!admin || admin.role !== "admin") {
    return res.status(403).json({ error: "not_admin" });
  }

  const post = lpPosts.find(p => p.id === postId);
  if (!post || !Array.isArray(post.comments)) {
    return res.status(404).json({ error: "post_not_found" });
  }

  const cmt = post.comments.find(c => c.id === commentId);
  if (!cmt) {
    return res.status(404).json({ error: "comment_not_found" });
  }

  // 🔹 XOÁ REPLY
  if (replyId) {
    const idx = (cmt.replies || []).findIndex(r => r.id === replyId);
    if (idx === -1) {
      return res.status(404).json({ error: "reply_not_found" });
    }

    const reply = cmt.replies[idx];
cmt.replies.splice(idx, 1);

if (!saveSocial()) {

  return res.status(503).json({

    ok: false,
    error: "SOCIAL_SAVE_FAILED"

  });

}

    // 🔔 inbox user bị xoá reply
    if (reply.uid) {
      userInbox.set(reply.uid, userInbox.get(reply.uid) || []);
      userInbox.get(reply.uid).unshift({
        type: "reply-deleted",
        text: `Your reply was deleted by an admin${reason ? `\nReason: ${reason}` : ""}`,
        time: Date.now(),
        read: false
      });
      saveInbox(Object.fromEntries(userInbox));
    }

   
emitPrivateSocialEvent(
  "social-update",
  post,
  {
    type: "reply-deleted",
    postId,
    commentId,
    replyId
  }
);


    return res.json({ ok: true });
  }

  // 🔸 XOÁ COMMENT
  const idx = post.comments.findIndex(c => c.id === commentId);
  const removed = post.comments[idx];
post.comments.splice(idx, 1);

if (!saveSocial()) {

  return res.status(503).json({

    ok: false,
    error: "SOCIAL_SAVE_FAILED"

  });

}

  // 🔔 inbox user bị xoá comment
  if (removed.uid) {
    userInbox.set(removed.uid, userInbox.get(removed.uid) || []);
    userInbox.get(removed.uid).unshift({
      type: "comment-deleted",
      text: `Your comment was deleted by an admin${reason ? `\nReason: ${reason}` : ""}`,
      time: Date.now(),
      read: false
    });
    saveInbox(Object.fromEntries(userInbox));
  }


emitPrivateSocialEvent(
  "social-update",
  post,
  {
    type: "comment-deleted",
    postId,
    commentId
  }
);


  res.json({ ok: true });
});


/* ==========================================
   ADMIN SOCIAL - SECURE DELETE POST
========================================== */

function handleAdminDeletePost(req, res) {

  const adminUid = req.lspAdminActorUid;

  const postId = String(
    req.body?.postId || ""
  ).trim();

  const reason = String(
    req.body?.reason || ""
  ).trim().slice(0, 500);

  if (!adminUid) {
    return res.status(401).json({
      ok: false,
      error: "ADMIN_AUTH_REQUIRED"
    });
  }

  const db = loadUsers();
  const admin = db[adminUid];

  // SECURITY - VERIFY ADMIN ROLE
  if (
    !admin ||
    admin.role !== "admin" ||
    admin.profile?.accountBlocked
  ) {
    return res.status(403).json({
      ok: false,
      error: "ADMIN_PERMISSION_REQUIRED"
    });
  }

  if (!postId) {
    return res.status(400).json({
      ok: false,
      error: "MISSING_POST_ID"
    });
  }

  const idx = lpPosts.findIndex(
    p => String(p.id) === postId
  );

  if (idx === -1) {
    return res.status(404).json({
      ok: false,
      error: "POST_NOT_FOUND"
    });
  }

  const post = lpPosts[idx];

  // DELETE POST
  lpPosts.splice(idx, 1);

if (!saveSocial()) {

  return res.status(503).json({
    ok: false,
    error: "SOCIAL_SAVE_FAILED"
  });

}

  console.log("[SOCIAL ADMIN] Post deleted", {
    adminUid,
    postId,
    ownerUid: post.uid,
    reason,
    timestamp: Date.now()
  });

  // NOTIFY POST OWNER
  const ownerUid = post.uid;

  if (ownerUid) {

    try {

      if (!userInbox.has(ownerUid)) {
        userInbox.set(ownerUid, []);
      }

      userInbox.get(ownerUid).unshift({
        type: "post-deleted",

        text:
          "Your post was deleted by an admin" +
          (reason ? `\nReason: ${reason}` : ""),

        time: Date.now(),
        read: false
      });

      saveInbox(
        Object.fromEntries(userInbox)
      );

    } catch (error) {

      console.error(
        "[SOCIAL ADMIN] Notification failed:",
        error.message
      );

    }

  }

  // REALTIME UPDATE
  emitPrivateSocialEvent(
    "social-update",
    post,
    {
      type: "post-deleted",
      postId
    }
  );

  return res.json({
    ok: true,
    postId
  });

}


/* ==========================================
   ADMIN CENTER - DELETE POST
========================================== */

app.post(
  "/api/admin/delete-post",
  handleAdminDeletePost
);


/* ==========================================
   SOCIAL PAGE - AUTHENTICATED ADMIN
========================================== */

app.post(
  "/api/social/admin/delete-post",

  securityAuth.requireAuth,

  (req, res) => {

    if (!lspAdminSameOrigin(req)) {

      return res.status(403).json({
        ok: false,
        error: "INVALID_ORIGIN"
      });

    }

    req.lspAdminActorUid = req.auth.uid;

    return handleAdminDeletePost(req, res);

  }
);

app.post("/api/admin/close-room", (req, res) => {
  const { adminUid, roomId, reason } = req.body || {};

  if(!adminUid || !roomId){
    return res.status(400).json({ error: "missing" });
  }

  const db = loadUsers();
  const admin = db[adminUid];

  if(!admin || admin.role !== "admin"){
    return res.status(403).json({ error: "not_admin" });
  }

  const rid = String(roomId).trim().toLowerCase();
  const room = rooms.get(rid);

  if(!room || !room.broadcasterId){
    return res.status(404).json({ error: "room_not_live" });
  }

  // 🚨 ĐÓNG ROOM
  closeRoom(rid, "admin_closed");

  // 🔔 notify host nếu có
  if(room.hostProfile?.uid){
    const uid = room.hostProfile.uid;

    // realtime
    const sockets = activeUsers.get(uid);
    if(sockets){
      for(const sid of sockets){
        io.to(sid).emit("system-notify", {
title: "🚫 Livestream room closed",
body: reason || "Your livestream room was closed by an admin",
        });
      }
    }

    // push offline
    sendPushToUser(uid, {
      title: "🚫 Phòng live bị đóng",
      body: reason || "Phòng live của bạn đã bị Admin đóng",
      tag: "admin-close-room"
    });
  }

  res.json({ ok:true });
});



// ===== ADMIN LOCK / UNLOCK USER =====
app.post("/api/admin/lock-user", (req, res) => {

const body = req.body || {};
const { adminUid, targetUid, lock, reason } = body;




  if (!adminUid || !targetUid) {
    return res.status(400).json({ error: "missing" });
  }

  const db = loadUsers();
  const admin = db[adminUid];
  const user = db[targetUid];

  if (!admin || admin.role !== "admin") {
    return res.status(403).json({ error: "not_admin" });
  }

  if (!user || !user.profile) {
    return res.status(404).json({ error: "user_not_found" });
  }

  // 🚫 KHÔNG CHO KHOÁ ADMIN
if (user.role === "admin" || targetUid === adminUid) {
  return res.status(403).json({ error: "cannot_lock_admin" });
}



/* ==========================================
   PROTECT ACCOUNT PENDING DELETION
========================================== */

if (

  !lock &&

  readAccountDeleteRequest(
    String(targetUid)
  )?.stage === "ready"

) {

  return res.status(409).json({

    ok: false,

    error: "DELETION_READY",

    message:
      "Account is pending permanent deletion."

  });

}



  user.profile.accountBlocked = !!lock;

  user.profile.blockedAt = lock ? Date.now() : null;

// 🧾 LOG LÝ DO KHOÁ / MỞ KHOÁ
user.profile.blockLogs ||= [];
user.profile.blockLogs.unshift({
  by: adminUid,
  action: lock ? "lock" : "unlock",
  reason: reason || "",
  ts: Date.now()
});




  saveUsers(db);

// 🔔 PUSH NOTIFY KHI KHOÁ USER
if (lock) {
const msg = reason
  ? `Your account has been locked.\nReason: ${reason}`
  : "Your account has been locked. Please contact support.";

  // 1️⃣ realtime nếu online
  const sockets = activeUsers.get(targetUid);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("system-notify", {
        type: "blocked",
        text: msg
      });
    }
  }

  // 2️⃣ push notification (offline)
  sendPushToUser(targetUid, {
    title: "Account locked",
    body: msg,
    tag: "account-blocked"
  });
}


// 🔓 PUSH NOTIFY KHI MỞ KHOÁ USER
if (!lock) {
const msg = reason
  ? `🔓 Your account has been unlocked.\nNote: ${reason}`
  : "🔓 Your account has been unlocked. You can use the service again.";

  // 1️⃣ realtime nếu online
  const sockets = activeUsers.get(targetUid);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("system-notify", {
        type: "unblocked",
        text: msg
      });
    }
  }

  // 2️⃣ push notification (offline)
  sendPushToUser(targetUid, {
    title: "Account unlocked",
    body: msg,
    tag: "account-unblocked"
  });
}



  res.json({
    ok: true,
    uid: targetUid,
    blocked: user.profile.blocked
  });
});



/* ==========================================
   R2 MEDIA UPLOAD V3.1
   VERIFIED MEDIA OWNER
========================================== */

function lspOwnedMediaHandler(kind) {

  return async (req, res) => {

    lspDeletionAsyncInFlight++;

    try {

      const uid = String(

        req.auth?.uid ||

        req.spiritUid ||

        ""

      );


      const account =
        uid && loadUsers()[uid];


      /* VERIFY ACCOUNT */

      if (

        !account?.profile ||

        account.profile.accountBlocked ||

        lspDeletionTombstones.has(uid)

      ) {

        return res.status(403).json({

          error: "ACCOUNT_UNAVAILABLE"

        });

      }


      /* VERIFY FILE */

      if (!req.file) {

        return res.status(400).json({

          error: "NO_FILE"

        });

      }


      /* NATIVE UPLOAD SECURITY V1.0 */

      if (
        req.headers.origin ===
        lspNativeUploadPolicy.NATIVE_ORIGIN
      ) {

        if (
          !lspNativeUploadPolicy.isAllowedRequest(
            req,
            LSP_NATIVE_UPLOAD_ENABLED
          )
        ) {

          return res.status(403).json({
            error: "NATIVE_UPLOAD_DENIED"
          });
        }

        if (
          !req.auth?.uid ||
          req.auth.uid !== uid
        ) {

          return res.status(403).json({
            error: "ACCESS_DENIED"
          });
        }

        const uploadError =
          lspNativeUploadPolicy.validateFile(
            req.path,
            req.file
          );

        if (uploadError) {

          return res.status(
            uploadError === "FILE_TOO_LARGE"
              ? 413
              : 400
          ).json({
            error: uploadError
          });
        }
      }

      /* UPLOAD WITH OWNER METADATA */

      const url = await r2MediaCleanup.upload(

        uid,

        kind,

        req.file

      );


      return res.json({ url });


    } catch (e) {

      console.error(

        "[R2 MEDIA] Upload failed:",

        e.name

      );


      return res.status(

        e.message === "INVALID_MEDIA_TYPE"

          ? 400

          : 503

      ).json({

        error: "MEDIA_UPLOAD_FAILED"

      });


    } finally {

      lspDeletionAsyncInFlight--;

    }

  };

}


/* ==========================================
   CHAT IMAGE
========================================== */

app.post(

  "/api/upload-chat-image",

  spiritAuth,

  chatUpload.single("image"),

  lspOwnedMediaHandler("chat-image")

);


/* ==========================================
   CHAT VIDEO
========================================== */

app.post(

  "/api/upload-chat-video",

  spiritAuth,

  chatUpload.single("video"),

  lspOwnedMediaHandler("chat-video")

);


/* ==========================================
   HOME REDIRECT
========================================== */

app.get("/", (_, res) => {

  res.redirect("/social.html");

});


/* ==========================================
   AVATAR
========================================== */

app.post(

  "/api/upload-avatar",

  spiritAuth,

  avatarCoverUpload.single("avatar"),

  lspOwnedMediaHandler("avatar")

);


/* ==========================================
   COVER
========================================== */

app.post(

  "/api/upload-cover",

  spiritAuth,

  avatarCoverUpload.single("cover"),

  lspOwnedMediaHandler("cover")

);


/* ==========================================
   POST IMAGE
========================================== */

app.post(

  "/api/upload-post-image",

  spiritAuth,

  postMediaUpload.single("image"),

  lspOwnedMediaHandler("post-image")

);


/* ==========================================
   POST VIDEO
========================================== */

app.post(

  "/api/upload-post-video",

  spiritAuth,

  postMediaUpload.single("video"),

  lspOwnedMediaHandler("post-video")

);



/* ==========================================
   LIVESTREAM PRO - CONVERT DIAMONDS
   RECEIVED WALLET -> GAME WALLET
   25% CONVERSION FEE
========================================== */

const DIAMOND_CONVERT_RATE = 75;
const DIAMOND_CONVERT_MAX = 1000000000;

function diamondConvertResult(amount) {

  const received = Math.floor(
    amount * DIAMOND_CONVERT_RATE / 100
  );

  return {
    received,
    fee: amount - received
  };
}

function diamondConvertIsValidNumber(value) {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= DIAMOND_CONVERT_MAX
  );
}

/* ==========================================
   READ ACTUAL WALLET BALANCES
========================================== */

app.get(
  "/api/diamonds/convert/state",
  spiritAuth,
  (req, res) => {

    res.set("Cache-Control", "no-store");

    const db = loadUsers();
    const user = db[req.spiritUid];

    if (!user?.profile) {
      return res.status(404).json({
        ok: false,
        message: "Account not found."
      });
    }

/* LSP CONVERSION STATE STRICT BALANCE V1 */
const walletDiamonds =
  securityTransaction.parseBalance(
    user.profile.coinReceived,
    req.spiritUid
  );

const gameDiamonds =
  securityTransaction.parseBalance(
    user.profile.coins,
    req.spiritUid
  );

if (
  walletDiamonds === null ||
  gameDiamonds === null
) {
  return res.status(409).json({
    ok: false,
    message: "Invalid wallet balance."
  });
}

    return res.json({
      ok: true,
      walletDiamonds,
      gameDiamonds,
      conversionRate: DIAMOND_CONVERT_RATE,
      feePercent: 25
    });
  }
);

/* ==========================================
   CONVERT WALLET DIAMONDS
========================================== */

app.post(
  "/api/diamonds/convert",
  spiritAuth,
  async (req, res) => {
  let releaseFinancialLock = null;

  lspDeletionAsyncInFlight++;
  try {


    res.set("Cache-Control", "no-store");




/* ==========================================
   DIAMOND CONVERSION - DOMAIN SECURITY
========================================== */

const requestOrigin = req.get("origin") || "";

const nativeDiamondConversion =
  lspNativeApiPolicy.isScopedWriteRequest(
    req,
    LSP_NATIVE_API_ENABLED
  );

if (
  !isLspAllowedOrigin(requestOrigin) &&
  !nativeDiamondConversion
) {

  console.warn("[DIAMOND CONVERT] Origin rejected", {
    origin: requestOrigin || "(missing)",
    allowedOrigins: [...LSP_ALLOWED_ORIGINS]
  });

  return res.status(403).json({
    ok: false,
    message: "Invalid request origin."
  });

}


    const uid = req.spiritUid;

    const amount = req.body?.amount;
const requestId = String(
  req.body?.requestId || ""
).toLowerCase();

    const securityCode = req.body?.securityCode;

    if (!diamondConvertIsValidNumber(amount)) {
      return res.status(400).json({
        ok: false,
        message: "Invalid conversion amount."
      });
    }

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        .test(requestId)
    ) {
      return res.status(400).json({
        ok: false,
        message: "Invalid transaction ID."
      });
    }

    if (
      typeof securityCode !== "string" ||
      !securityCode ||
      securityCode.length > 128
    ) {
      return res.status(400).json({
        ok: false,
        message: "Security code required."
      });
    }

    releaseFinancialLock =
      securityTransaction.acquireFinancialLock(uid);

    if (!releaseFinancialLock) {
      return res.status(429).json({
        ok: false,
        error: "TRANSACTION_BUSY",
        message: "Another financial transaction is in progress."
      });
    }

    try {

      // Step 1: Read the current account.
      let db = loadUsers();
      let user = db[uid];

      if (!user?.profile) {
        return res.status(404).json({
          ok: false,
          message: "Account not found."
        });
      }

      if (typeof user.securityCode !== "string") {
        return res.status(403).json({
          ok: false,
          message: "Security code not configured."
        });
      }

      const originalHash = user.securityCode;

      // Step 2: Verify security code.
const verification =
  await securityTransaction.verifySecurityCode(

    uid,

    securityCode,

    originalHash,

    (code, hash) =>
      bcrypt.compare(code, hash)

  );

if (!verification.ok) {


  if (
  verification.error === "INVALID_SECURITY_CODE"
) {

  securityIDS.record(

    "TRANSACTION_AUTH_FAILED",

    lspIDSClientIp(req)

  );

}

  if (verification.retryAfter) {

    res.setHeader(
      "Retry-After",
      String(verification.retryAfter)
    );

  }

  return res.status(

    [
      "SECURITY_CODE_LOCKED",
      "TRANSACTION_BUSY",
      "SECURITY_BUSY"
    ].includes(verification.error)
      ? 429
      : 403

  ).json({

    ok: false,

    error: verification.error,

    message: "Transaction verification failed."

  });

}

const currentIdentity =
  securityAuth.getIdentity(
    req.headers.cookie
  );

if (
  !currentIdentity ||
  currentIdentity.uid !== uid ||
  currentIdentity.sessionId !== req.auth.sessionId
) {

  return res.status(401).json({

    ok: false,

    error: "SESSION_EXPIRED"

  });

}

      // Step 3: Reload data after bcrypt await.
      // This prevents using a stale balance.
      db = loadUsers();
      user = db[uid];

      if (
        !user?.profile ||
        user.profile.accountBlocked ||
        user.securityCode !== originalHash
      ) {
        return res.status(409).json({
          ok: false,
          message: "Account state changed."
        });
      }

const profile = user.profile;

/* LSP CONVERSION STRICT BALANCE V1 */
const walletDiamonds =
  securityTransaction.parseBalance(
    profile.coinReceived,
    uid
  );

const gameDiamonds =
  securityTransaction.parseBalance(
    profile.coins,
    uid
  );

if (
  walletDiamonds === null ||
  gameDiamonds === null
) {
  return res.status(409).json({
    ok: false,
    message: "Invalid wallet data."
  });
}

const history = Array.isArray(
  profile.diamondConversionHistory
)


        ? profile.diamondConversionHistory
        : [];

      // Step 4: Idempotency.
const previous = history.find(
  item =>
    typeof item?.id === "string" &&
    item.id.toLowerCase() === requestId
);

      if (previous) {

        if (previous.amount !== amount) {
          return res.status(409).json({
            ok: false,
            message: "Transaction ID already used."
          });
        }


        securityTransaction.record(
  "duplicateRequests",
  uid
);


return res.json({
  ok: true,
  duplicate: true,
  requestId,
  received: previous.received,
          fee: previous.fee,
walletDiamonds,
gameDiamonds
        });
      }



/* LSP CONVERSION STRICT DEBIT V1 */
if (
  !securityTransaction.canDebit(
    walletDiamonds,
    amount,
    uid
  )
) {
  return res.status(400).json({
    ok: false,
    message: "Insufficient wallet diamonds."
  });
}

const result = diamondConvertResult(amount);

/* LSP CONVERSION STRICT CREDIT V1 */
if (
  !securityTransaction.canCredit(
    gameDiamonds,
    result.received,
    uid
  )
) {
  return res.status(400).json({
    ok: false,
    message: "Conversion amount not supported."
  });
}

      // Step 5: Update both wallets together.
      profile.coinReceived =
        walletDiamonds - amount;

      profile.coins =
        gameDiamonds + result.received;

      profile.diamondConversionHistory = [
        {
          id: requestId,
          amount,
          fee: result.fee,
          received: result.received,
          createdAt: Date.now(),
          type: "wallet_to_game"
        },
        ...history
      ];

/* ==========================================
   STORAGE ENGINE V1.3A.4A
   DIAMOND CONVERSION WRITE PROTECTION
========================================== */

saveUsers(db, true);

      securityTransaction.record("successfulTransactions", uid);


      // Step 7: Notify the user's clients.
      emitCoinUpdate(uid);

return res.json({
  ok: true,
  requestId,
  received: result.received,
  fee: result.fee,
  walletDiamonds: profile.coinReceived,
  gameDiamonds: profile.coins
});
} catch (error) {

  /* ==========================================
     STORAGE ENGINE V1.3A.4A
     WALLET WRITE CONFLICT HANDLER
  ========================================== */

  if (
    error.code === "LSP_WRITE_VERSION_CONFLICT"
  ) {

    const stale = error.kind === "stale";

    return res.status(stale ? 409 : 503).json({

      ok: false,

      error: stale
        ? "ACCOUNT_STATE_CHANGED"
        : "STORAGE_UNAVAILABLE",

      message: stale
        ? "Account state changed. Please retry using the same transaction ID."
        : "Wallet temporarily unavailable. Please retry using the same transaction ID."

    });

  }

  securityTransaction.record(
    "storageErrors",
    uid
  );

  console.error(
    "[DIAMOND CONVERSION]",
    error.message
  );

  return res.status(500).json({
    ok: false,
    message: "Conversion could not be confirmed."
  });

}

  
  } finally {

    if (releaseFinancialLock) {
      releaseFinancialLock();
    }

    lspDeletionAsyncInFlight--;

  }
}
);

/* ==========================================
   SECURE WITHDRAWAL REQUEST V1.0
========================================== */

app.post("/api/withdraw-request", async (req, res) => {
  let releaseFinancialLock = null;

  lspDeletionAsyncInFlight++;
  try {


  const uid = req.auth?.uid;

  if (!uid) {

    return res.status(401).json({
      ok: false,
      error: "AUTH_REQUIRED"
    });

  }

  const {
    amount,
    bank,
    securityCode,
    requestId
  } = req.body || {};

  const amt =
    securityTransaction.parseAmount(
      amount,
      uid
    );

if (amt === null || amt < 5000) {

  return res.status(400).json({
    ok: false,
    error: "invalid_amount"
  });

}
  if (
    !securityTransaction.isValidRequestId(
      requestId
    )
  ) {

    return res.status(400).json({
      ok: false,
      error: "INVALID_TRANSACTION_ID"
    });

  }

if (
  typeof bank !== "string" ||
  !bank.trim() ||
  Buffer.byteLength(bank, "utf8") > 512 ||
  /[\x00-\x1F\x7F]/.test(bank)
) {

  return res.status(400).json({

    ok: false,

    error: "INVALID_BANK"

  });

}

  releaseFinancialLock =
    securityTransaction.acquireFinancialLock(uid);

  if (!releaseFinancialLock) {
    return res.status(429).json({
      ok: false,
      error: "TRANSACTION_BUSY",
      message: "Another financial transaction is in progress."
    });
  }

  try {

    let db = loadUsers();

    let user = db[uid];

    if (
      !user?.profile ||
      user.profile.accountBlocked
    ) {

      return res.status(403).json({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });

    }

    const originalHash =
      user.securityCode;

    /* VERIFY SECURITY CODE */

    const verification =
      await securityTransaction.verifySecurityCode(

        uid,

        securityCode,

        originalHash,

        (code, hash) =>
          bcrypt.compare(code, hash)

      );

    if (!verification.ok) {

if (
  verification.error === "INVALID_SECURITY_CODE"
) {

  securityIDS.record(

    "TRANSACTION_AUTH_FAILED",

    lspIDSClientIp(req)

  );

}


      if (verification.retryAfter) {

        res.setHeader(
          "Retry-After",
          String(verification.retryAfter)
        );

      }

      return res.status(

        [
          "SECURITY_CODE_LOCKED",
          "TRANSACTION_BUSY",
          "SECURITY_BUSY"
        ].includes(verification.error)
          ? 429
          : 403

      ).json({
        ok: false,
        error: verification.error
      });

    }

    /* RECHECK SESSION AFTER AWAIT */

    const identity =
      securityAuth.getIdentity(
        req.headers.cookie
      );

    if (
      !identity ||
      identity.uid !== uid ||
      identity.sessionId !== req.auth.sessionId
    ) {

      return res.status(401).json({
        ok: false,
        error: "SESSION_EXPIRED"
      });

    }

    /* RELOAD CURRENT DATABASE */

    db = loadUsers();

    user = db[uid];

    if (
      !user?.profile ||
      user.profile.accountBlocked ||
      user.securityCode !== originalHash
    ) {

      return res.status(409).json({
        ok: false,
        error: "ACCOUNT_STATE_CHANGED"
      });

    }

    const profile = user.profile;

    const transactionId =
      uid + "_" + requestId.toLowerCase();



/* LSP WITHDRAW HOLD CONTAINER GUARD V1 */

if (profile.withdrawHold === undefined) {
  profile.withdrawHold = [];
}


    const list = loadWithdraws();

    /* LSP WITHDRAW UNIFIED INTEGRITY GUARD V1 */

    const recoveryRequired = () =>
      res.status(409).json({
        ok: false,
        error: "WITHDRAWAL_RECOVERY_REQUIRED",
        message:
          "A previous withdrawal requires reconciliation."
      });

    const validWithdrawStatuses = new Set([
      "pending",
      "processing",
      "approved",
      "rejected"
    ]);

    const withdrawalIndex = new Map();

    if (!Array.isArray(list)) {
      return recoveryRequired();
    }

    for (const item of list) {

      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item) ||
        typeof item.id !== "string" ||
        !item.id ||
        withdrawalIndex.has(item.id)
      ) {
        return recoveryRequired();
      }

      withdrawalIndex.set(item.id, item);

    }

/* LSP WITHDRAW LEGACY RETRY V1 */

let resolvedHolds;

try {
  resolvedHolds = lspResolveWithdrawalHolds(
    uid,
    profile.withdrawHold,
    withdrawalIndex
  );
} catch {
  return recoveryRequired();
}

for (const hold of resolvedHolds) {

  if (
    !Number.isSafeInteger(hold.amount) ||
    hold.amount <= 0
  ) {
    return recoveryRequired();
  }

      const item = withdrawalIndex.get(hold.id);

      if (
        !item ||
        item.uid !== uid ||
        item.amount !== hold.amount ||
        !validWithdrawStatuses.has(item.status)
      ) {
        return recoveryRequired();
      }

      if (hold.request !== undefined) {

        const request = hold.request;

        if (
          !request ||
          typeof request !== "object" ||
          Array.isArray(request) ||
          request.id !== hold.id ||
          request.uid !== uid ||
          request.amount !== hold.amount ||
          JSON.stringify(request.bank) !==
            JSON.stringify(item.bank)
        ) {
          return recoveryRequired();
        }

      }

    }

    /* DUPLICATE TRANSACTION PROTECTION */
const previousHold =
  resolvedHolds.find(
    item => item.id === transactionId
  );
    const previousRequest =
      list.find(
        item => item.id === transactionId
      );

    /* LSP WITHDRAW RETRY FAIL CLOSED V1 */

    if (previousHold || previousRequest) {



      if (!previousRequest || !previousHold) {

        return recoveryRequired();

      }

      if (
        previousRequest.uid !== uid ||
        previousHold.amount !== previousRequest.amount ||
        ![
          "pending",
          "processing",
          "approved",
          "rejected"
        ].includes(previousRequest.status)
      ) {

        return recoveryRequired();

      }

      if (previousHold.request !== undefined) {

        const heldRequest = previousHold.request;

        if (
          !heldRequest ||
          heldRequest.id !== transactionId ||
          heldRequest.uid !== uid ||
          heldRequest.amount !== previousRequest.amount ||
          JSON.stringify(heldRequest.bank) !==
            JSON.stringify(previousRequest.bank)
        ) {

          return recoveryRequired();

        }

      }

      if (
        previousRequest.amount !== amt ||
        JSON.stringify(previousRequest.bank) !==
          JSON.stringify(bank)
      ) {

        return res.status(409).json({
          ok: false,
          error: "TRANSACTION_ID_ALREADY_USED"
        });

      }

      securityTransaction.record(
        "duplicateRequests",
        uid
      );

      return res.json({
        ok: true,
        duplicate: true,
        id: transactionId,
        status: previousRequest.status
      });

    }



    /* ==========================================
   PENDING WITHDRAWAL PROTECTION
========================================== */

const hasPendingWithdrawal = list.some(
  item =>

    item?.uid === uid &&

    ["pending", "processing"].includes(
      String(item.status || "pending")
        .toLowerCase()
    )
);

if (hasPendingWithdrawal) {

  return res.status(409).json({

    ok: false,

    error: "WITHDRAWAL_ALREADY_PENDING",

    message:
      "You already have a pending withdrawal request."

  });

}




    /* BALANCE PROTECTION */

    const balance =
      securityTransaction.parseBalance(
        profile.coinReceived,
        uid
      );

    if (balance === null) {

      return res.status(409).json({
        ok: false,
        error: "INVALID_WALLET_BALANCE"
      });

    }

    if (balance < amt) {

      return res.status(400).json({
        ok: false,
        error: "not_enough_received"
      });

    }

    const now = Date.now();

    const request = {

      id: transactionId,

      uid,

      name: profile.name,

      amount: amt,

      bank,

      status: "pending",

      createdAt: now

    };

    /* SAVE DEBIT AND RECOVERY RECORD TOGETHER */

    profile.coinReceived = balance - amt;

    profile.withdrawHold.unshift({

      id: transactionId,

      amount: amt,

      ts: now,

      status: "pending",

      request

    });

/* ==========================================
   STORAGE ENGINE V1.3A.4C
   WITHDRAWAL WALLET PROTECTION
========================================== */

saveUsers(db, true);

    /* SAVE WITHDRAWAL REQUEST */

    list.unshift(request);

    saveWithdraws(list);

    securityTransaction.record(
      "successfulTransactions",
      uid
    );

    /* NOTIFICATIONS */

    try {

      emitWithdrawUpdate();

      emitCoinUpdate(uid);

      if (!userInbox.has(uid)) {
        userInbox.set(uid, []);
      }

      userInbox.get(uid).unshift({

        type: "withdraw-request",

        text:
          `Withdrawal request submitted for ${amt.toLocaleString()} 💎`,

        time: now,

        read: false

      });

      saveInbox(
        Object.fromEntries(userInbox)
      );

    } catch (error) {

      console.error(
        "[WITHDRAW NOTIFICATION]",
        error.message
      );

    }

    return res.json({

      ok: true,

      id: transactionId,

      status: "pending"

    });

} catch (error) {

    /* ==========================================
       STORAGE ENGINE V1.3A.4C
       WITHDRAWAL CONFLICT HANDLER
    ========================================== */

    if (
      error.code === "LSP_WRITE_VERSION_CONFLICT"
    ) {

      const stale =
        error.kind === "stale";

      return res.status(
        stale ? 409 : 503
      ).json({

        ok: false,

        error: stale
          ? "ACCOUNT_STATE_CHANGED"
          : "STORAGE_UNAVAILABLE",

        message:
          "Withdrawal not saved. Please retry using the same transaction ID."

      });

    }

    securityTransaction.record(
      "storageErrors",
      uid
    );

    console.error(
      "[SECURE WITHDRAW]",
      error.message
    );

    return res.status(503).json({

      ok: false,

      error: "TRANSACTION_UNCONFIRMED",

      message:
        "Retry using the same transaction ID."

    });

  }


  } finally {

    if (releaseFinancialLock) {
      releaseFinancialLock();
    }

    lspDeletionAsyncInFlight--;

  }
});


/* ==========================================
   ADMIN - DIAMOND TRANSFER APPROVAL
========================================== */



/* ==========================================
   DIAMOND TRANSFER - AUTO APPROVAL SETTINGS
========================================== */

const TRANSFER_AUTO_FILE = path.join(
  "/opt/render/project/data",
  "transfer_auto_settings.json"
);

const TRANSFER_AUTO_DELAY = 60 * 1000;

function loadTransferAutoSettings() {
  try {
    if (!fs.existsSync(TRANSFER_AUTO_FILE)) {
      return { enabled: false };
    }

    const data = JSON.parse(
      fs.readFileSync(TRANSFER_AUTO_FILE, "utf8")
    );

    return {
      enabled: data.enabled === true
    };
  } catch (err) {
    console.error("[TRANSFER AUTO LOAD]", err);
    return { enabled: false };
  }
}

let transferAutoSettings = loadTransferAutoSettings();

function saveTransferAutoSettings(settings) {
  const tempFile = TRANSFER_AUTO_FILE + ".tmp";

  fs.writeFileSync(
    tempFile,
    JSON.stringify(settings, null, 2)
  );

  fs.renameSync(tempFile, TRANSFER_AUTO_FILE);
}

/* ==========================================
   ADMIN - READ AUTO APPROVAL CONFIG
========================================== */

app.get("/api/admin/transfer-auto", (req, res) => {
  if (!req.lspAdminActorUid) {
    return res.status(403).json({
      ok: false,
      error: "NOT_ADMIN"
    });
  }

  res.set("Cache-Control", "no-store");

  res.json({
    ok: true,
    enabled: transferAutoSettings.enabled,
    delaySeconds: 60
  });
});

/* ==========================================
   ADMIN - UPDATE AUTO APPROVAL CONFIG
========================================== */

app.post("/api/admin/transfer-auto", (req, res) => {
  if (!req.lspAdminActorUid) {
    return res.status(403).json({
      ok: false,
      error: "NOT_ADMIN"
    });
  }

  const enabled = req.body?.enabled;

  if (typeof enabled !== "boolean") {
    return res.status(400).json({
      ok: false,
      error: "INVALID_SETTING"
    });
  }

  const nextSettings = { enabled };

  try {
    saveTransferAutoSettings(nextSettings);
  } catch (err) {
    console.error("[TRANSFER AUTO SAVE]", err);

    return res.status(500).json({
      ok: false,
      error: "SAVE_FAILED"
    });
  }

  transferAutoSettings = nextSettings;

  io.emit("diamond-transfer-auto-update", {
    enabled,
    delaySeconds: 60,
    ts: Date.now()
  });

  res.json({
    ok: true,
    enabled,
    delaySeconds: 60
  });
});



// Lấy danh sách yêu cầu chuyển
app.get("/api/admin/transfer-requests", (req, res) => {

  if (!req.lspAdminActorUid) {
    return res.status(403).json({
      ok: false,
      error: "NOT_ADMIN"
    });
  }

  const users = loadUsers();
  const list = [];

  for (const [uid, user] of Object.entries(users)) {
    if (!Array.isArray(user?.transferRequests)) continue;

    for (const item of user.transferRequests) {
      list.push({
        ...item,
        fromUid: uid
      });
    }
  }

  list.sort(
    (a, b) => Number(b.createdAt) - Number(a.createdAt)
  );

  res.json({
    ok: true,
    list
  });
});


// Shared handler: manual approval and automatic approval
function handleDiamondTransferAction(req, res) {

  const adminUid = req.lspAdminActorUid;

  if (!adminUid) {
    return res.status(403).json({
      ok: false,
      error: "NOT_ADMIN"
    });
  }

  const { id, action } = req.body || {};

  if (
    typeof id !== "string" ||
    !["approve", "reject"].includes(action)
  ) {
    return res.status(400).json({
      ok: false,
      error: "INVALID_REQUEST"
    });
  }

  const users = loadUsers();

  let request = null;
  let sender = null;

  // Tìm yêu cầu theo ID
  for (const user of Object.values(users)) {

    if (!Array.isArray(user?.transferRequests)) continue;

    const found = user.transferRequests.find(
      item => item.id === id
    );

    if (found) {
      request = found;
      sender = user;
      break;
    }
  }

  if (!request || !sender?.profile) {
    return res.status(404).json({
      ok: false,
      error: "REQUEST_NOT_FOUND"
    });
  }

  if (request.status !== "pending") {
    return res.status(409).json({
      ok: false,
      error: "ALREADY_PROCESSED"
    });
  }

const recipient = Object.hasOwn(users, request.toUid)
  ? users[request.toUid]
  : null;

/* LSP TRANSFER SETTLEMENT STRICT AMOUNT V1 */

const amount = request.amount;

if (
  !Number.isSafeInteger(amount) ||
  amount <= 0 ||
  amount > 1000000000
) {
    return res.status(400).json({
      ok: false,
      error: "INVALID_AMOUNT"
    });
  }

  const now = Date.now();

  if (action === "approve") {

    if (
      !recipient?.profile ||
      recipient.profile.accountBlocked
    ) {
      return res.status(400).json({
        ok: false,
        error: "RECIPIENT_UNAVAILABLE"
      });
    }

/* LSP TRANSFER SETTLEMENT STRICT CREDIT V1 */

const current = securityTransaction.parseBalance(
  recipient.profile.coins,
  request.toUid
);

const sent = securityTransaction.parseBalance(
  sender.profile.coinSent,
  request.fromUid
);

if (
  current === null ||
  !securityTransaction.canCredit(
    current, amount, request.toUid
  )
) {
  return res.status(409).json({
    ok: false,
    error: "INVALID_RECIPIENT_BALANCE"
  });
}

if (
  sent === null ||
  !securityTransaction.canCredit(
    sent, amount, request.fromUid
  )
) {
  return res.status(409).json({
    ok: false,
    error: "INVALID_SENDER_BALANCE"
  });
}

recipient.profile.coins = current + amount;
sender.profile.coinSent = sent + amount;

    sender.transferHistory ||= [];
    recipient.transferHistory ||= [];

    sender.transferHistory.unshift({
      id,
      type: "send",
      uid: request.toUid,
      name: request.toName,
      avatar: recipient.profile.avatar || "",
      amount,
      status: "approved",
      time: now
    });

    recipient.transferHistory.unshift({
      id,
      type: "receive",
      uid: request.fromUid,
      name: request.fromName,
      avatar: sender.profile.avatar || "",
      amount,
      status: "approved",
      time: now
    });

    
const todayStart = getTodayStartTsVN();
const todayEnd = todayStart + 86400000;

sender.transferHistory =
  sender.transferHistory
    .filter(t => {
      const time = Number(t.time || t.createdAt || 0);

      return time >= todayStart && time < todayEnd;
    })
    .slice(0, 50);

recipient.transferHistory =
  recipient.transferHistory
    .filter(t => {
      const time = Number(t.time || t.createdAt || 0);

      return time >= todayStart && time < todayEnd;
    })
    .slice(0, 50);

    request.status = "approved";

  } else {

    // Từ chối - hoàn trả kim cương bị tạm giữ
/* LSP TRANSFER SETTLEMENT STRICT REFUND V1 */

const current = securityTransaction.parseBalance(
  sender.profile.coins,
  request.fromUid
);

if (
  current === null ||
  !securityTransaction.canCredit(
    current, amount, request.fromUid
  )
) {
      return res.status(400).json({
        ok: false,
        error: "INVALID_SENDER_BALANCE"
      });
    }

    sender.profile.coins = current + amount;

    request.status = "rejected";
  }

  request.processedAt = now;
  request.processedBy = adminUid;

/* ==========================================
   STORAGE ENGINE V1.3A.4B
   DIAMOND TRANSFER SETTLEMENT PROTECTION
========================================== */

try {

  saveUsers(users, true);

} catch (err) {

  if (
    err.code === "LSP_WRITE_VERSION_CONFLICT"
  ) {

    const stale =
      err.kind === "stale";

    return res.status(
      stale ? 409 : 503
    ).json({

      ok: false,

      error: stale
        ? "ACCOUNT_STATE_CHANGED"
        : "STORAGE_UNAVAILABLE"

    });

  }

  console.error(
    "[TRANSFER APPROVAL SAVE]",
    err
  );

  return res.status(500).json({

    ok: false,
    error: "SAVE_FAILED"

  });

}

try {

  emitCoinUpdate(request.fromUid);

  if (action === "approve") {
    emitCoinUpdate(request.toUid);
  }

  // Cập nhật danh sách admin
  io.emit("diamond-transfer-update", {
    ts: now
  });

  // Thông báo tới người gửi
  emitToUser(request.fromUid, "notify", {
    type: action === "approve" ? "good" : "bad",
    message: action === "approve"
      ? "Your diamond transfer has been approved."
      : "Transfer rejected. Your diamonds have been refunded."
  });

  // Chỉ thông báo người nhận khi đã duyệt
  if (action === "approve") {
    emitToUser(request.toUid, "notify", {
      type: "good",
      message: `You received ${amount} diamonds from ${request.fromName}`
    });
  }

} catch (error) {
  console.error(
    "[TRANSFER SETTLEMENT NOTIFY]",
    error.name
  );
}

return res.json({
  ok: true,
  status: request.status
});
}

app.post(
  "/api/admin/transfer-action",
  handleDiamondTransferAction
);


/* ==========================================
   DIAMOND TRANSFER - AUTO APPROVAL ENGINE
========================================== */

let transferAutoProcessing = false;

function runTransferAutoApproval() {
  if (!transferAutoSettings.enabled) return;
  if (transferAutoProcessing) return;

transferAutoProcessing = true;

try {
  const users = loadUsersReadOnly();
    const now = Date.now();
    const expired = [];

    // Find pending requests older than 60 seconds
    for (const user of Object.values(users)) {
      if (!Array.isArray(user?.transferRequests)) {
        continue;
      }

      for (const request of user.transferRequests) {
        if (request.status !== "pending") continue;

        const createdAt = Number(request.createdAt);

        if (
          !Number.isFinite(createdAt) ||
          createdAt <= 0 ||
          createdAt > now
        ) {
          continue;
        }

        if (
          now - createdAt >= TRANSFER_AUTO_DELAY &&
          typeof request.id === "string"
        ) {
          expired.push({
            id: request.id,
            createdAt
          });
        }
      }
    }

    // Process oldest requests first
    expired.sort(
      (a, b) => a.createdAt - b.createdAt
    );

    for (const item of expired) {
      if (!transferAutoSettings.enabled) break;

      let result = null;
      let statusCode = 200;

      const internalResponse = {
        status(code) {
          statusCode = code;
          return this;
        },

        json(data) {
          result = data;
          return this;
        }
      };

      try {
        handleDiamondTransferAction(
          {
            lspAdminActorUid: "SYSTEM_AUTO",
            body: {
              id: item.id,
              action: "approve"
            }
          },
          internalResponse
        );

        if (result?.ok && result.status === "approved") {
          console.log(
            "[TRANSFER AUTO APPROVED]",
            item.id
          );
        } else if (
          statusCode !== 409 &&
          statusCode !== 404
        ) {
          console.warn(
            "[TRANSFER AUTO FAILED]",
            item.id,
            result?.error || statusCode
          );
        }
      } catch (err) {
        console.error(
          "[TRANSFER AUTO ERROR]",
          item.id,
          err
        );
      }
    }
  } catch (err) {
    console.error("[TRANSFER AUTO SCAN]", err);
  } finally {
    transferAutoProcessing = false;
  }
}

// Check every 5 seconds.
// Each request becomes eligible after 60 seconds.
setInterval(runTransferAutoApproval, 5000);

// Recover overdue pending requests after restart.
setTimeout(runTransferAutoApproval, 5000);




app.get("/api/admin/withdraw-requests", (req, res) => {
  const adminUid = req.headers["x-uid"];
  if (!adminUid) return res.status(403).json({ error: "no_auth" });

  const db = loadUsers();
  const admin = db[adminUid];
  if (!admin || admin.role !== "admin") {
    return res.status(403).json({ error: "not_admin" });
  }

  const list = loadWithdraws();
  res.json({ ok: true, list });
});


/* ==========================================
   ADMIN WITHDRAWAL STATUS + NOTES
   Pending / Processing / Approved / Rejected
========================================== */

app.post("/api/admin/withdraw-action", (req, res) => {
  const adminUid = req.lspAdminActorUid;

  const { withdrawId, id, action, note } = req.body || {};
  const wid = String(withdrawId || id || "");

  const allowedActions = [
    "processing",
    "note",
    "approve",
    "reject"
  ];

  if (!wid || !allowedActions.includes(action)) {
    return res.status(400).json({
      ok: false,
      error: "invalid_request"
    });
  }

  // Xác thực Admin từ session phía server
  if (!adminUid) {
    return res.status(403).json({
      ok: false,
      error: "not_admin"
    });
  }

  if (typeof note !== "string" || note.length > 1000) {
    return res.status(400).json({
      ok: false,
      error: "invalid_note"
    });
  }

  const db = loadUsers();
  const list = loadWithdraws();

  const reqItem = list.find(
    x => String(x.id) === wid
  );

  if (!reqItem) {
    return res.status(404).json({
      ok: false,
      error: "withdraw_not_found"
    });
  }

  const status = reqItem.status || "pending";

  // Không cho thay đổi giao dịch đã kết thúc
  if (["approved", "rejected"].includes(status)) {
    return res.status(400).json({
      ok: false,
      error: "already_processed"
    });
  }

  const user = db[reqItem.uid];

  if (!user?.profile) {
    return res.status(404).json({
      ok: false,
      error: "user_not_found"
    });
  }

  const amount = Number(reqItem.amount);

 if (!Number.isSafeInteger(amount) || amount <= 0) {
    return res.status(400).json({
      ok: false,
      error: "invalid_withdraw_amount"
    });
  }

  const customNote = note.trim();

  const defaultNotes = {
    pending: "Your withdrawal request is awaiting review.",
    processing: "Your withdrawal is being processed.",
    approved: "Your withdrawal has been approved.",
    rejected: "Your withdrawal request was rejected."
  };

  const now = Date.now();


/* ==========================================
   REFUND IDEMPOTENCY PROTECTION
========================================== */

user.withdrawRefundRecords ||= [];

const existingRefund =
  user.withdrawRefundRecords.find(
    item => item.id === wid
  );

if (existingRefund && action !== "reject") {

  return res.status(409).json({

    ok: false,

    error: "REFUND_ALREADY_COMMITTED"

  });

}


  // Chỉ cập nhật ghi chú, không thay đổi trạng thái
  if (action === "note") {
    reqItem.note = customNote || defaultNotes[status];
    reqItem.noteUpdatedAt = now;
    reqItem.noteUpdatedBy = adminUid;

    saveWithdraws(list);
    emitWithdrawUpdate();

    return res.json({
      ok: true,
      status: reqItem.status,
      note: reqItem.note
    });
  }

  // Chuyển sang đang xử lý
  if (action === "processing") {
    reqItem.status = "processing";
    reqItem.note = customNote || defaultNotes.processing;
    reqItem.processingAt ||= now;
    reqItem.noteUpdatedAt = now;
    reqItem.noteUpdatedBy = adminUid;

    saveWithdraws(list);
    emitWithdrawUpdate();

    return res.json({
      ok: true,
      status: "processing",
      note: reqItem.note
    });
  }


  // Từ chối: hoàn lại số kim cương đã giữ
 if (action === "reject") {

  try {

    if (existingRefund) {

      if (existingRefund.amount !== amount) {

        return res.status(409).json({
          ok: false,
          error: "REFUND_AMOUNT_MISMATCH"
        });

      }

      securityTransaction.record(
        "duplicateRequests",
        reqItem.uid
      );

    } else {

      const balance =
        securityTransaction.parseBalance(
          user.profile.coinReceived,
          reqItem.uid
        );

      if (

        balance === null ||

        !securityTransaction.canCredit(
          balance,
          amount,
          reqItem.uid
        )

      ) {

        return res.status(409).json({
          ok: false,
          error: "INVALID_REFUND_BALANCE"
        });

      }

      user.profile.coinReceived =
        balance + amount;

      user.withdrawRefundRecords.unshift({

        id: wid,

        amount,

        adminUid,

        createdAt: now

      });

/* ==========================================
   STORAGE ENGINE V1.3A.4C
   WITHDRAWAL REFUND PROTECTION
========================================== */

saveUsers(db, true);

    }

    reqItem.status = "rejected";

    reqItem.note =
      customNote || defaultNotes.rejected;

    reqItem.handledBy = adminUid;

    reqItem.handledAt = now;

    saveWithdraws(list);

    if (!existingRefund) {

      securityTransaction.record(
        "successfulTransactions",
        reqItem.uid
      );

    }

    emitCoinUpdate(reqItem.uid);

    emitWithdrawUpdate();

    return res.json({

      ok: true,

      status: "rejected",

      note: reqItem.note

    });

} catch (error) {

    /* ==========================================
       STORAGE ENGINE V1.3A.4C
       REFUND CONFLICT HANDLER
    ========================================== */

    if (
      error.code === "LSP_WRITE_VERSION_CONFLICT"
    ) {

      const stale =
        error.kind === "stale";

      return res.status(
        stale ? 409 : 503
      ).json({

        ok: false,

        error: stale
          ? "ACCOUNT_STATE_CHANGED"
          : "STORAGE_UNAVAILABLE"

      });

    }

    securityTransaction.record(
      "storageErrors",
      reqItem.uid
    );

    console.error(
      "[WITHDRAW REFUND]",
      error.message
    );

    return res.status(503).json({

      ok: false,

      error: "REFUND_UNCONFIRMED"

    });

  }

}




  // Phê duyệt: không trừ kim cương thêm lần nữa
  if (action === "approve") {
    reqItem.status = "approved";
    reqItem.note = customNote || defaultNotes.approved;
    reqItem.handledBy = adminUid;
    reqItem.handledAt = now;

    saveWithdraws(list);
    emitWithdrawUpdate();

    return res.json({
      ok: true,
      status: "approved",
      note: reqItem.note
    });
  }
});



app.post("/api/profile/bank-default", (req, res) => {
  const uid = req.headers["x-uid"];
  const { name, account, owner } = req.body || {};

  if (!uid || !name || !account || !owner) {
    return res.status(400).json({ error: "missing" });
  }

  const db = loadUsers();
  const user = db[uid];
  if (!user || !user.profile) {
    return res.status(404).json({ error: "user_not_found" });
  }

  user.profile.bankDefault = {
    name,
    account,
    owner
  };

  saveUsers(db);
  res.json({ ok: true });
});

app.get("/api/profile/bank-default", (req, res) => {
  res.set("Cache-Control", "no-store");

  const uid = req.auth?.uid;

  if (!uid) {
    return res.status(401).json({
      ok: false,
      error: "AUTH_REQUIRED"
    });
  }

  const db = loadUsers();
  const user = db[uid];
  if (!user || !user.profile) {
    return res.json({ ok: true, bank: null });
  }

  res.json({
    ok: true,
    bank: user.profile.bankDefault || null
  });
});


const rooms = new Map();


/* ==========================================
   LIVESTREAM PRO
   AUTO ROOM ID GENERATOR V1.0
========================================== */

const AUTO_ROOM_ID_TTL = 5 * 60 * 1000;

const autoRoomReservations = new Map();

/* CLEAN EXPIRED RESERVATIONS */

function cleanupAutoRoomReservations() {

  const now = Date.now();

  for (const [roomId, reservation]
    of autoRoomReservations) {

    if (reservation.expiresAt <= now) {

      autoRoomReservations.delete(roomId);

    }

  }

}

/* GENERATE UNIQUE 6-DIGIT ROOM ID */

function generateAutoRoomId(uid) {

  cleanupAutoRoomReservations();

  uid = String(uid);

  // Reuse an existing reservation for the same user

  for (const [roomId, reservation]
    of autoRoomReservations) {

    if (
      reservation.uid === uid &&
      !rooms.has(roomId)
    ) {

      reservation.expiresAt =
        Date.now() + AUTO_ROOM_ID_TTL;

      return roomId;

    }

  }

  // Generate a new unique Room ID

  for (let attempt = 0; attempt < 200; attempt++) {

    const roomId = String(
      crypto.randomInt(100000, 1000000)
    );

    if (rooms.has(roomId)) continue;

    if (autoRoomReservations.has(roomId)) continue;

    autoRoomReservations.set(roomId, {

      uid,

      createdAt: Date.now(),

      expiresAt:
        Date.now() + AUTO_ROOM_ID_TTL

    });

    return roomId;

  }

  return null;

}

/* VERIFY ROOM RESERVATION */

function verifyAutoRoomId(roomId, uid) {

  cleanupAutoRoomReservations();

  const reservation =
    autoRoomReservations.get(String(roomId));

  return !!(

    reservation &&

    reservation.uid === String(uid) &&

    reservation.expiresAt > Date.now()

  );

}

/* AUTOMATIC CLEANUP */

setInterval(
  cleanupAutoRoomReservations,
  60000
).unref();


/* ==========================================
   SFU VOICE CHAT - SERVER STATE
========================================== */

const SFU_VOICE_MAX = 3;

const sfuVoiceRooms = new Map();


/* ==========================================
   SFU PK VOICE LOCK V1.0
========================================== */

const sfuPkVoiceStarting = new Set();

const sfuVoiceGrantTasks = new Map();


function isSfuPkVoiceLocked(roomId) {

  const id = normRoomId(roomId);

  return (
    pkMatches.has(id) ||
    sfuPkVoiceStarting.has(id)
  );

}


/* Track microphone permission operations */

async function setSfuVoicePermission(
  roomId,
  uid,
  enabled
) {

  const id = normRoomId(roomId);

  if (
    enabled &&
    isSfuPkVoiceLocked(id)
  ) {
    throw new Error("VOICE_DISABLED_DURING_PK");
  }

  if (!enabled) {
    return setSfuVoicePermissionRaw(
      id,
      uid,
      false
    );
  }

  if (!sfuVoiceGrantTasks.has(id)) {
    sfuVoiceGrantTasks.set(id, new Set());
  }

  const tasks = sfuVoiceGrantTasks.get(id);

  const task = setSfuVoicePermissionRaw(
    id,
    uid,
    true
  );

  tasks.add(task);

  try {

    await task;

  } finally {

    tasks.delete(task);

    if (!tasks.size) {
      sfuVoiceGrantTasks.delete(id);
    }

  }

}


/* Revoke all viewer microphone permissions */

async function disableSfuVoiceForPk(roomId) {

  const id = normRoomId(roomId);

  const state = getSfuVoiceRoom(id);

  const room = rooms.get(id);

  if (!room) {
    throw new Error("LIVE_ROOM_NOT_FOUND");
  }


  /* CANCEL PENDING REQUESTS */

  for (const uid of state.pending.keys()) {

    const viewer =
      room.viewerProfiles?.get(uid);

    if (viewer?.socketId) {

      io.to(viewer.socketId).emit(
        "sfu:voice:declined"
      );

    }

  }

  state.pending.clear();

  emitSfuVoiceState(id);


  /* WAIT FOR IN-FLIGHT MICROPHONE GRANTS */

  const pendingTasks =
    sfuVoiceGrantTasks.get(id);

  if (pendingTasks?.size) {

    await Promise.allSettled(
      [...pendingTasks]
    );

  }


  /* CHECK ACTUAL LIVEKIT PARTICIPANTS */

  const service = pkRoomServiceClient();

  if (!service) {
    throw new Error("LIVEKIT_NOT_CONFIGURED");
  }

  const participants =
    await service.listParticipants(
      `lsp_${id}`
    );


  /* ONLY VIEWERS - NEVER HOSTS */

  const viewers = participants.filter(
    participant =>
      participant.identity.startsWith("viewer_")
  );


  /* REVOKE LIVEKIT PUBLISH PERMISSIONS */

  const results = await Promise.allSettled(

    viewers.map(async participant => {

      const uid =
        participant.identity.slice(7);

      await setSfuVoicePermission(
        id,
        uid,
        false
      );

      state.speakers.delete(uid);

      const viewer =
        room.viewerProfiles?.get(uid);

      if (viewer?.socketId) {

        io.to(viewer.socketId).emit(
          "sfu:voice:revoked"
        );

      }

    })

  );

  emitSfuVoiceState(id);


  /* FAIL CLOSED IF REVOCATION FAILED */

  if (
    results.some(
      result => result.status === "rejected"
    )
  ) {

    throw new Error(
      "PK_VOICE_REVOCATION_FAILED"
    );

  }


  /* CLEAR REMAINING STALE SPEAKERS */

  state.speakers.clear();

  emitSfuVoiceState(id);

}



function getSfuVoiceRoom(roomId) {
  const id = normRoomId(roomId);

  if (!sfuVoiceRooms.has(id)) {
    sfuVoiceRooms.set(id, {
      pending: new Map(),
      speakers: new Map()
    });
  }

  return sfuVoiceRooms.get(id);
}

function sfuVoiceSummary(roomId) {
  const state = getSfuVoiceRoom(roomId);

  return {
    maxSpeakers: SFU_VOICE_MAX,
    pending: [...state.pending.values()],
    speakers: [...state.speakers.values()]
  };
}

function emitSfuVoiceState(roomId) {
  const id = normRoomId(roomId);
  const room = rooms.get(id);

  if (!room) return;

  const state = sfuVoiceSummary(id);

  // Chỉ host nhận danh sách yêu cầu đang chờ.
  if (room.broadcasterId) {
    io.to(room.broadcasterId).emit(
      "sfu:voice:host-state",
      state
    );
  }

  // Cả phòng nhận danh sách người đang nói.
  io.to(id).emit("sfu:voice:room-state", {
    speakers: state.speakers,
    maxSpeakers: state.maxSpeakers
  });
}

/* ==========================================
   SFU VOICE STABILITY V1.1
   IDEMPOTENT PERMISSION REVOCATION
========================================== */

async function setSfuVoicePermissionRaw(
  roomId,
  uid,
  enabled
) {

  lspDeletionAsyncInFlight++;

  try {

    const service = pkRoomServiceClient();

    if (!service) {
      throw new Error("LIVEKIT_NOT_CONFIGURED");
    }

    const id = normRoomId(roomId);

    try {

      await service.updateParticipant(
        `lsp_${id}`,
        `viewer_${uid}`,
        undefined,
        {
          canPublish: Boolean(enabled),
          canSubscribe: true,
          canPublishData: false,

          canPublishSources: enabled
            ? [TrackSource.MICROPHONE]
            : []
        }
      );

    } catch (error) {

      /* PARTICIPANT ALREADY DISCONNECTED */

      const participantMissing =
        Number(error?.status) === 404 &&
        error?.code === "not_found" &&
        /participant does not exist/i.test(
          String(error?.message || "")
        );

      /* ONLY IGNORE MISSING PARTICIPANT
         WHEN REVOKING PERMISSION */

      if (enabled === false && participantMissing) {

        return;

      }

      /* PRESERVE ALL OTHER ERRORS */

      throw error;

    }

  } finally {

    lspDeletionAsyncInFlight--;

  }

}

function clearSfuVoiceRoom(roomId) {
  const id = normRoomId(roomId);

  sfuVoiceRooms.delete(id);

  io.to(id).emit("sfu:voice:ended");
}



/* ==========================================
   LIVESTREAMPRO - PK BATTLE ENGINE
========================================== */

const PK_DURATION = 180000; // 3 minutes
const PK_INVITE_TTL = 60000;
const PK_REMATCH_TTL = 60000; // 60 seconds

const pkMatches = new Map();
const pkInvites = new Map();



/* ==========================================
   SFU PK - PRODUCTION HELPERS
========================================== */

// Create LiveKit server management client.
function pkRoomServiceClient() {
  if (!SFU_URL || !SFU_KEY || !SFU_SECRET) {
    return null;
  }

  const url = SFU_URL
    .replace(/^ws:/, "http:")
    .replace(/^wss:/, "https:");

  return new RoomServiceClient(
    url,
    SFU_KEY,
    SFU_SECRET
  );
}

// Remove expired or invalid invitations.
function pkPruneInvites() {
  const now = Date.now();

  for (const [id, invite] of pkInvites) {
    if (
      invite.expiresAt <= now ||
      !pkHost(invite.fromRoom, invite.fromSocket) ||
      !pkHost(invite.targetRoom, invite.targetSocket)
    ) {
      pkInvites.delete(id);
    }
  }
}

// Cancel invitations involving a room.
function pkClearInvitesFor(roomId) {
  for (const [id, invite] of pkInvites) {

    if (
      invite.fromRoom !== roomId &&
      invite.targetRoom !== roomId
    ) continue;

    pkInvites.delete(id);

    io.to(invite.fromSocket)
      .emit("sfu:pk:cancelled");

    io.to(invite.targetSocket)
      .emit("sfu:pk:cancelled");
  }
}

// Automatically expire invitations.
const pkInviteSweep = setInterval(() => {

  const expired = [...pkInvites.values()].filter(
    invite =>
      invite.expiresAt <= Date.now() ||
      !pkHost(invite.fromRoom, invite.fromSocket) ||
      !pkHost(invite.targetRoom, invite.targetSocket)
  );

  for (const invite of expired) {
    pkClearInvitesFor(invite.targetRoom);
  }

}, 5000);

pkInviteSweep.unref?.();

// Disconnect PK-only LiveKit viewers.
async function pkRevokePeerParticipants(match) {
  lspDeletionAsyncInFlight++;
  try {


  const client = pkRoomServiceClient();

  if (!client) return;

  const participants = [
    ...(match.peerParticipants?.values() || [])
  ];

  const tasks = participants.map(
    async ({ peerRoom, identity }) => {
  lspDeletionAsyncInFlight++;
  try {

      try {
        await client.removeParticipant(
          `lsp_${peerRoom}`,
          identity
        );
      } catch (error) {
        console.warn(
          "[PK REMOVE PARTICIPANT]",
          error.message
        );
      }
    
  } finally { lspDeletionAsyncInFlight--; }
}
  );

  await Promise.allSettled(tasks);

  } finally { lspDeletionAsyncInFlight--; }
}





function pkHost(roomId, socketId) {
  const id = normRoomId(roomId);
  const room = rooms.get(id);

  // Private rooms cannot participate in PK.

if (room?.passwordHash) {

  return null;

}


  const host = room?.broadcasterId
    ? io.sockets.sockets.get(room.broadcasterId)
    : null;

  if (
    !room?.liveStartTs ||
    !room.streamReady ||
    room.mediaMode !== "sfu" ||
    !host?.connected ||
    host.id !== socketId ||
    host.data.authenticated !== true ||
    String(host.data.uid) !== String(room.ownerUid) ||
    host.data.roomId !== id
  ) return null;

  return { id, room, host };
}



/* ==========================================
   PK - SERVER AUTHORITATIVE CLOCK
========================================== */

function pkPublicState(match) {

  return {
    id: match.id,

    rooms: [...match.rooms],
    names: [...match.names],
    avatars: [...(match.avatars || ["", ""])],
    scores: [...match.scores],

    endAt: match.endAt,

    serverNow: Date.now(),

    phase: match.phase,
    round: match.round,
    winnerRoom: match.winnerRoom
  };

}


function pkBroadcast(match, event, data) {
  for (const id of match.rooms) {
    io.to(id).emit(event, data);
  }
}



/* ==========================================
   PK - FINISH ROUND, KEEP CONNECTION
========================================== */

function pkCompleteRound(match) {

  if (!match) return;

  if (pkMatches.get(match.rooms[0]) !== match) {
    return;
  }

  // Prevent multiple round-end events.
  if (match.phase !== "playing") return;

  clearTimeout(match.timer);
  match.timer = null;

  match.phase = "finished";

  const [a, b] = match.scores;

  match.winnerRoom =
    a === b
      ? null
      : match.rooms[a > b ? 0 : 1];

  // Only the round finishes.
  // The PK connection and shared chat remain active.
  pkBroadcast(
    match,
    "sfu:pk:round-ended",
    pkPublicState(match)
  );
}


/* ==========================================
   PK - START NEXT ROUND
========================================== */

function pkStartNextRound(match) {

  if (!match) return false;

  if (pkMatches.get(match.rooms[0]) !== match) {
    return false;
  }

  if (match.phase !== "finished") {
    return false;
  }

  clearTimeout(match.timer);

  if (match.rematchInvite?.timer) {
    clearTimeout(match.rematchInvite.timer);
  }

  match.rematchInvite = null;

  match.round += 1;
  match.phase = "playing";

  // Reset only PK round points.
  // Never reset wallet or gift statistics.
  match.scores = [0, 0];

  match.winnerRoom = null;
  match.endAt = Date.now() + PK_DURATION;

  match.timer = setTimeout(() => {
    pkCompleteRound(match);
  }, PK_DURATION);

  // Both rooms enter the next round.
  pkBroadcast(
    match,
    "sfu:pk:rematch-started",
    pkPublicState(match)
  );

  return true;
}


/* ==========================================
   SFU STABILITY V1.0D - PK LIFECYCLE SAFETY
========================================== */

function pkFinish(match, reason = "timeout") {

  if (!match || match.ending) return false;


  /* VALIDATE MATCH OWNERSHIP */

  const ownedRooms = match.rooms.filter(

    id => pkMatches.get(id) === match

  );

  if (!ownedRooms.length) return false;


  /* PREVENT DUPLICATE SETTLEMENT */

  match.ending = true;


  /* CANCEL ROUND TIMER */

  clearTimeout(match.timer);

  match.timer = null;


  /* CANCEL REMATCH TIMER */

  if (match.rematchInvite?.timer) {

    clearTimeout(match.rematchInvite.timer);

  }

  match.rematchInvite = null;


  /* PRESERVE EXISTING SCORE RULES */

  const [a, b] = match.scores;

  const winnerRoom =

    a === b
      ? null
      : match.rooms[a > b ? 0 : 1];


  const result = {

    ...pkPublicState(match),

    reason,

    winnerRoom

  };


  /* REMOVE AUTHORITATIVE PK STATE FIRST */

  for (const id of ownedRooms) {

    if (pkMatches.get(id) === match) {

      pkMatches.delete(id);

    }

  }


  /* CANCEL OUTSTANDING INVITATIONS */

  for (const id of ownedRooms) {

    pkClearInvitesFor(id);

  }


  /* NOTIFY BOTH ROOMS */

  for (const id of ownedRooms) {

    io.to(id).emit(

      "sfu:pk:ended",

      result

    );

  }


  /* REVOKE ONLY THIS MATCH'S PK MEDIA */

  void pkRevokePeerParticipants(match)
    .catch(error => {

      console.error(

        "[SFU PK CLEANUP]",

        error

      );

    });


  return true;

}


/* ==========================================
   CENTRALIZED PK ROOM CLEANUP
========================================== */

function pkEndForRoom(roomId, reason) {

  const id = normRoomId(roomId);

  if (!id) return false;


  const match = pkMatches.get(id);


  const ended = match

    ? pkFinish(match, reason)

    : false;


  // Cancel pending invitations even
  // when no active PK match exists.

  pkClearInvitesFor(id);


  return ended;

}


function pkRecordGift(roomId, amount) {

  const match = pkMatches.get(roomId);

  if (!match) return;

  // Round finished: stay connected but stop scoring.
  if (match.phase !== "playing") {
    return;
  }

  if (Date.now() >= match.endAt) {
    pkCompleteRound(match);
    return;
  }

  const index = match.rooms.indexOf(roomId);

  if (index < 0) return;

  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0
  ) {
    return;
  }

  if (
    match.scores[index] >
    Number.MAX_SAFE_INTEGER - amount
  ) {
    return;
  }

  match.scores[index] += amount;

  pkBroadcast(
    match,
    "sfu:pk:score",
    pkPublicState(match)
  );
}




// ===== LIVESTREAM PRO SOCIAL =====
/* ==========================================
   SOCIAL COMMITTED RAM SNAPSHOT V1.2B
========================================== */

const LSP_SOCIAL_POST_TEXT_MAX = 5000;

const lpPosts = loadSocial();

let lspSocialCommittedJson =
  JSON.stringify(lpPosts);



/* ==========================================
   LSP V1.2C1 - SOCIAL GIFT TRANSACTION ENGINE
========================================== */

const LSP_SOCIAL_GIFT_FILE = path.join(
  path.dirname(SOCIAL_FILE),
  "social_gift_tx_pending.json"
);

const LSP_SOCIAL_GIFT_PRICES = Object.freeze({
  rose: 10,
  beer: 20,
  cake: 50,
  diamond: 100,
  rocket: 200,
  crown: 500,
  car: 1000,
  castle: 2000,
  sword: 5000,
  phoenix: 10000,
  dragon: 20000
});

const LSP_SOCIAL_GIFT_TTL = 7 * 86400000;
const LSP_SOCIAL_GIFT_MAX = 1000;

function lspSocialGiftRequestTime(id) {

  if (
    typeof id !== "string" ||
    !/^\d{13}:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)
  ) {
    return null;
  }

  return Number(id.slice(0, 13));
}

function lspSocialGiftReceiptMap(account) {

  const map = account.lspSocialGiftReceipts;

  if (map === undefined) return {};

  if (!lspMarketObjectRecord(map)) {
    throw new Error("SOCIAL_GIFT_RECEIPTS_INVALID");
  }

  return map;
}

function lspSocialGiftClearJournal() {

  fs.unlinkSync(LSP_SOCIAL_GIFT_FILE);

  const fd = fs.openSync(
    path.dirname(LSP_SOCIAL_GIFT_FILE),
    "r"
  );

  try {
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function lspSocialGiftRecoverPending() {

  const tx = lspMarketReadJson(
    LSP_SOCIAL_GIFT_FILE,
    null
  );

  if (tx === null) return;

  if (
    tx.version !== 1 ||
    !lspSocialId(tx.uid) ||
    lspSocialGiftRequestTime(tx.requestId) === null ||
    !lspMarketObjectRecord(tx.receipt) ||
    !Array.isArray(tx.after) ||
    !/^[a-f0-9]{64}$/.test(tx.beforeHash) ||
    lspMarketHash(tx.after) !== tx.afterHash
  ) {
    throw new Error("SOCIAL_GIFT_JOURNAL_INVALID");
  }

  const db = lspMarketReadJson(USERS_FILE);

  const account = Object.hasOwn(db, tx.uid)
    ? db[tx.uid]
    : null;

  if (!account?.profile) {
    throw new Error("SOCIAL_GIFT_ACCOUNT_MISSING");
  }

  const map = lspSocialGiftReceiptMap(account);

  const hasReceipt = Object.hasOwn(
    map,
    tx.requestId
  );

  const currentHash = lspMarketHash(
    loadSocial()
  );

  if (hasReceipt) {

    if (
      lspMarketHash(map[tx.requestId]) !==
      lspMarketHash(tx.receipt)
    ) {
      throw new Error("SOCIAL_GIFT_RECEIPT_CONFLICT");
    }

    if (currentHash !== tx.afterHash) {

      if (currentHash !== tx.beforeHash) {
        throw new Error("SOCIAL_GIFT_SOCIAL_CONFLICT");
      }

      timeRaceSaveJsonAtomic(
        SOCIAL_FILE,
        tx.after
      );
    }

    lspSocialReplaceCommitted(tx.after);

  } else if (currentHash !== tx.beforeHash) {

    throw new Error("SOCIAL_GIFT_WALLET_CONFLICT");
  }

  lspSocialGiftClearJournal();

  console.log(
    "[SOCIAL GIFT TX] RECOVERY_COMPLETE",
    tx.requestId
  );
}

function lspSocialGiftCommit(
  db,
  uid,
  requestId,
  receipt,
  after
) {

  try {

    if (
      lspMarketReadJson(
        LSP_SOCIAL_GIFT_FILE,
        null
      ) !== null
    ) {
      throw new Error("SOCIAL_GIFT_PENDING_JOURNAL");
    }

    const beforeHash = lspMarketHash(
      JSON.parse(lspSocialCommittedJson)
    );

    if (lspMarketHash(loadSocial()) !== beforeHash) {
      throw new Error("SOCIAL_GIFT_STALE_SOCIAL");
    }

    const tx = {
      version: 1,
      uid,
      requestId,
      receipt,
      beforeHash,
      afterHash: lspMarketHash(after),
      after
    };

    // STEP 1 - Durable transaction journal

    timeRaceSaveJsonAtomic(
      LSP_SOCIAL_GIFT_FILE,
      tx
    );

    // STEP 2 - Protected wallet commit

    saveUsers(db, true, true);

    const disk = lspMarketReadJson(USERS_FILE);

    const map = lspSocialGiftReceiptMap(
      disk[uid]
    );

    if (
      !Object.hasOwn(map, requestId) ||
      lspMarketHash(map[requestId]) !==
      lspMarketHash(receipt)
    ) {
      throw new Error("SOCIAL_GIFT_WALLET_UNVERIFIED");
    }

    // STEP 3 - Social commit

    timeRaceSaveJsonAtomic(
      SOCIAL_FILE,
      after
    );

    lspSocialReplaceCommitted(after);

    // STEP 4 - Transaction completed

    lspSocialGiftClearJournal();

  } catch (error) {

    console.error(
      "[SOCIAL GIFT TX] recovery required:",
      error.message
    );

    process.exit(1);

    throw error;
  }
}

function lspSocialGiftApply(
  socket,
  body,
  now = Date.now()
) {

  const fail = error => ({
    ok: false,
    error,
    definitive: true
  });

  const {
    postId,
    toUid,
    fromUid,
    giftId,
    coin,
    requestId
  } = body;

  const uid = socket.data.uid;

  if (
    socket.data.authenticated !== true ||
    uid !== fromUid ||
    uid === toUid ||
    String(uid).startsWith("guest_") ||
    lspDeletionTombstones.has(uid) ||
    lspDeletionTombstones.has(toUid)
  ) {
    return fail("INVALID_ACCOUNT");
  }

  const ts = lspSocialGiftRequestTime(requestId);

  if (ts === null) {
    return fail("INVALID_REQUEST_ID");
  }

  if (ts > now + 300000) {
    return fail("INVALID_REQUEST_TIME");
  }

  const db = loadUsers();

  const from = Object.hasOwn(db, uid)
    ? db[uid]
    : null;

  if (
    !from?.profile ||
    from.profile.accountBlocked
  ) {
    return fail("INVALID_ACCOUNT");
  }

  const map = lspSocialGiftReceiptMap(from);

  const cost = lspMarketInputInt(coin, 1);

  // Idempotent replay

  if (Object.hasOwn(map, requestId)) {

    const old = map[requestId];

    if (
      old.postId !== postId ||
      old.toUid !== toUid ||
      old.giftId !== giftId ||
      old.cost !== cost
    ) {
      return fail("REQUEST_CONFLICT");
    }

    return {
      ok: true,
      replayed: true,
      receipt: old
    };
  }

  if (now - ts >= LSP_SOCIAL_GIFT_TTL) {

    return {
      ok: false,
      error: "REQUEST_EXPIRED",
      definitive: false
    };
  }

  // Server-authoritative gift price

  if (
    !Object.hasOwn(
      LSP_SOCIAL_GIFT_PRICES,
      giftId
    ) ||
    LSP_SOCIAL_GIFT_PRICES[giftId] !== cost
  ) {
    return fail("INVALID_GIFT_PRICE");
  }

  const to = Object.hasOwn(db, toUid)
    ? db[toUid]
    : null;

  const post = getPost(postId);

  if (
    !to?.profile ||
    to.profile.accountBlocked ||
    !post ||
    post.uid !== toUid ||
    !canViewSocialPost(uid, post, db)
  ) {
    return fail("GIFT_TARGET_UNAVAILABLE");
  }

  const active = Object.entries(map)
    .filter(([id]) => {

      const t = lspSocialGiftRequestTime(id);

      if (t === null) {
        throw new Error(
          "SOCIAL_GIFT_RECEIPT_ID_INVALID"
        );
      }

      return now - t < LSP_SOCIAL_GIFT_TTL;
    });

  if (active.length >= LSP_SOCIAL_GIFT_MAX) {
    return fail("GIFT_LIMIT");
  }

  const balance = from.profile.coins;
  const sent = from.profile.coinSent ?? 0;
  const received = to.profile.coinReceived ?? 0;

  const nextTo = lspProfileAdvance(
    to.profile,
    cost
  );

  const nextFrom = lspProfileAdvance(
    from.profile,
    Math.floor(cost * 0.5)
  );

  if (
    !lspMarketStoredInt(balance) ||
    !lspMarketStoredInt(sent) ||
    !lspMarketStoredInt(received) ||
    !Number.isSafeInteger(sent + cost) ||
    !Number.isSafeInteger(received + cost) ||
    !nextTo ||
    !nextFrom
  ) {
    return fail("INVALID_WALLET");
  }

  if (balance < cost) {
    return fail("NOT_ENOUGH_COIN");
  }

  const after = JSON.parse(
    lspSocialCommittedJson
  );

  const nextPost = after.find(
    p => p.id === postId
  );

  if (!nextPost || nextPost.uid !== toUid) {
    return fail("GIFT_TARGET_UNAVAILABLE");
  }

  const gifts = nextPost.gifts === undefined
    ? { total: 0, byUser: {} }
    : nextPost.gifts;

  if (
    !lspMarketObjectRecord(gifts) ||
    !lspMarketObjectRecord(gifts.byUser)
  ) {
    return fail("INVALID_GIFT_HISTORY");
  }

  const prev = Object.hasOwn(
    gifts.byUser,
    uid
  ) ? gifts.byUser[uid] : 0;

  if (
    !lspMarketStoredInt(gifts.total) ||
    !lspMarketStoredInt(prev) ||
    !Number.isSafeInteger(gifts.total + cost) ||
    !Number.isSafeInteger(prev + cost)
  ) {
    return fail("INVALID_GIFT_HISTORY");
  }

  nextPost.gifts = {
    ...gifts,
    total: gifts.total + cost,
    byUser: {
      ...gifts.byUser,
      [uid]: prev + cost
    }
  };

  from.profile.coins = balance - cost;
  from.profile.coinSent = sent + cost;
  to.profile.coinReceived = received + cost;

  Object.assign(from.profile, nextFrom);
  Object.assign(to.profile, nextTo);

  const receipt = {
    postId,
    toUid,
    giftId,
    cost,
    ts: now
  };

  from.lspSocialGiftReceipts =
    Object.fromEntries([
      ...active,
      [requestId, receipt]
    ]);

  lspSocialGiftCommit(
    db,
    uid,
    requestId,
    receipt,
    after
  );

  return {
    ok: true,
    replayed: false,
    receipt,
    db,
    post: getPost(postId)
  };
}




// 🔴🟢 EMIT REALTIME ONLINE / OFFLINE ĐẠI LÝ
function emitAgentStatus(uid, online) {
  if (!uid) return;

  const db = loadUsersReadOnly();
  const acc = db[uid];
  if (!acc) return;

  const roles = acc.roles || [];
const role  = acc.role;

const isAgent =
  role === "agent" ||
  roles.includes("agent");

if (!isAgent) return;


  io.emit("agent-status", {
    uid,
    online,
    ts: Date.now()
  });
}



function getPost(id){
  return lpPosts.find(p=>p.id===id);
}


/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0B
   PERSISTENT STORAGE ENGINE
========================================== */

function lspNotificationValidId(value) {

  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 256 &&
    value === value.trim() &&
    !/[\u0000-\u001F\u007F]/.test(value)
  );

}


/* ===== VALIDATE NOTIFICATION RECORD ===== */

function lspValidateNotificationRecord(item) {

  return Boolean(

    item &&

    typeof item === "object" &&

    !Array.isArray(item) &&

    lspNotificationValidId(item.id) &&

    lspNotificationValidId(item.actorUid) &&

    lspNotificationValidId(item.postId) &&

    SOCIAL_NOTIFICATION_TYPES.has(item.type) &&

    typeof item.key === "string" &&

    item.key.length > 0 &&

    item.key.length <= 4096 &&

    Number.isSafeInteger(item.time) &&

    item.time > 0 &&

    Number.isSafeInteger(item.readAt) &&

    item.readAt >= 0 &&

    (
      item.readAt === 0 ||
      item.readAt >= item.time
    ) &&

    (
      item.targetId === "" ||
      lspNotificationValidId(item.targetId)
    ) &&

    Number.isSafeInteger(item.amount) &&

    item.amount >= 0

  );

}


/* ===== VALIDATE DATABASE ===== */

function lspValidateNotificationDatabase(db) {

  if (

    !db ||

    typeof db !== "object" ||

    Array.isArray(db) ||

    db.version !== 1 ||

    !db.users ||

    typeof db.users !== "object" ||

    Array.isArray(db.users)

  ) {

    throw new Error(
      "SOCIAL_NOTIFICATION_SCHEMA_INVALID"
    );

  }

  for (const [uid, items] of Object.entries(db.users)) {

    if (

      !lspNotificationValidId(uid) ||

      !Array.isArray(items) ||

      items.length > SOCIAL_NOTIFICATION_MAX ||

      !items.every(lspValidateNotificationRecord)

    ) {

      throw new Error(
        "SOCIAL_NOTIFICATION_RECORD_INVALID"
      );

    }

    const ids = new Set();
    const keys = new Set();

    for (const item of items) {

      if (

        ids.has(item.id) ||

        keys.has(item.key)

      ) {

        throw new Error(
          "SOCIAL_NOTIFICATION_DUPLICATE"
        );

      }

      ids.add(item.id);
      keys.add(item.key);

    }

  }

  return true;

}


/* ===== LOAD DATABASE ===== */

function lspLoadSocialNotifications() {

  if (lspSocialNotificationCache !== null) {

    return lspSocialNotificationCache;

  }

  let raw;

  try {

    raw = fs.readFileSync(
      SOCIAL_NOTIFICATION_FILE,
      "utf8"
    );

  } catch (error) {

    if (error.code !== "ENOENT") {

      throw error;

    }

    lspSocialNotificationCache = {

      version: 1,

      users: Object.create(null)

    };

    return lspSocialNotificationCache;

  }

  const db = JSON.parse(raw);

  lspValidateNotificationDatabase(db);

  db.users = Object.assign(
    Object.create(null),
    db.users
  );

  lspSocialNotificationCache = db;

  return lspSocialNotificationCache;

}


/* ===== ATOMIC DATABASE COMMIT ===== */

function lspSaveSocialNotifications(nextDb) {

  lspValidateNotificationDatabase(nextDb);

  try {

    timeRaceSaveJsonAtomic(

      SOCIAL_NOTIFICATION_FILE,

      nextDb

    );

  } catch (error) {

    // Không tiếp tục dùng RAM cache cũ
    // nếu kết quả ghi ổ đĩa chưa xác định.

    lspSocialNotificationCache = null;

    throw error;

  }

  lspSocialNotificationCache = nextDb;

  return true;

}


/* ===== COPY ON WRITE ===== */

function lspCloneSocialNotifications() {

  const current =
    lspLoadSocialNotifications();

  return {

    version: 1,

    users: Object.assign(
      Object.create(null),
      current.users
    )

  };

}


/* ===== RETENTION POLICY ===== */

function lspTrimSocialNotifications(

  items,

  now = Date.now()

) {

  const cutoff =
    now - SOCIAL_NOTIFICATION_TTL;

  return items

    .filter(item => item.time >= cutoff)

    .sort((a, b) => b.time - a.time)

    .slice(0, SOCIAL_NOTIFICATION_MAX);

}


/* ===== READ USER NOTIFICATIONS ===== */

function lspGetSocialNotifications(uid) {

  uid = String(uid || "");

  if (!lspNotificationValidId(uid)) {

    return [];

  }

  const db =
    lspLoadSocialNotifications();

  const items = Object.hasOwn(db.users, uid)

    ? db.users[uid]

    : [];

  return lspTrimSocialNotifications(items)

    .map(item => ({ ...item }));

}


/* ===== UNREAD COUNT ===== */

function lspGetSocialNotificationUnread(uid) {

  return lspGetSocialNotifications(uid)

    .reduce((total, item) => {

      return total + (

        item.readAt === 0 ? 1 : 0

      );

    }, 0);

}


/* ===== STORAGE CLEANUP ===== */

/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0F.2B
   AUTOMATIC STORAGE CLEANUP
========================================== */

function lspCleanupSocialNotifications() {

  const nextDb =
    lspCloneSocialNotifications();

  const users =
    loadUsersReadOnly();

  const now = Date.now();

  const changedUids = new Set();

  let removed = 0;

  let changed = false;

  for (
    const [uid, items]
    of Object.entries(nextDb.users)
  ) {

    /* ===== REMOVE DELETED RECIPIENTS ===== */

    if (

      !Object.hasOwn(users, uid) ||

      lspDeletionTombstones.has(uid)

    ) {

      removed += items.length;

      delete nextDb.users[uid];

      changedUids.add(uid);

      changed = true;

      continue;

    }

    /* ===== REMOVE EXPIRED NOTIFICATIONS ===== */

    const nextItems =
      lspTrimSocialNotifications(items, now)

        .filter(item => {

          if (

            !Object.hasOwn(
              users,
              item.actorUid
            ) ||

            lspDeletionTombstones.has(
              item.actorUid
            )

          ) {

            return false;

          }

          return true;

        });

    const removedCount =
      items.length - nextItems.length;

    removed += removedCount;

    if (removedCount > 0) {

      changedUids.add(uid);

      changed = true;

    }

    if (!nextItems.length) {

      delete nextDb.users[uid];

      changed = true;

    } else {

      nextDb.users[uid] = nextItems;

    }

  }

  /* ===== ATOMIC COMMIT ===== */

  if (changed) {

    lspSaveSocialNotifications(nextDb);

    for (const uid of changedUids) {

      try {

        lspEmitSocialNotificationChanged(uid);

      } catch (error) {

        console.error(

          "[SOCIAL NOTIFICATION CLEANUP SYNC FAILED]",

          error.name

        );

      }

    }

  }

  return removed;

}


/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0F.2B
   CLEANUP SCHEDULER
========================================== */

const SOCIAL_NOTIFICATION_CLEANUP_INTERVAL =
  60 * 60 * 1000;

let lspSocialNotificationCleanupTimer = null;

function lspRunSocialNotificationCleanup() {

  if (

    lspDeletionRunning ||

    lspDeletionAsyncInFlight !== 0

  ) {

    return;

  }

  try {

    const removed =
      lspCleanupSocialNotifications();

    if (removed > 0) {

      console.log(

        "[SOCIAL NOTIFICATION CLEANUP]",

        {

          removed,

          time: new Date().toISOString()

        }

      );

    }

  } catch (error) {

    console.error(

      "[SOCIAL NOTIFICATION CLEANUP FAILED]",

      error.code || error.name

    );

  }

}


function lspStartSocialNotificationCleanup() {

  if (lspSocialNotificationCleanupTimer) {

    return;

  }

  lspRunSocialNotificationCleanup();

  lspSocialNotificationCleanupTimer =

    setInterval(

      lspRunSocialNotificationCleanup,

      SOCIAL_NOTIFICATION_CLEANUP_INTERVAL

    );

  lspSocialNotificationCleanupTimer.unref();

  console.log(

    "[SOCIAL NOTIFICATION CLEANUP] ACTIVE",

    {

      intervalMinutes: 60,

      retentionDays: 30,

      maxPerUser: SOCIAL_NOTIFICATION_MAX

    }

  );

}

/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0B
   NOTIFICATION CREATION ENGINE
========================================== */

function lspCreateSocialNotifications(

  recipients,

  data

) {

  if (

    !Array.isArray(recipients) ||

    !data ||

    !SOCIAL_NOTIFICATION_TYPES.has(data.type)

  ) {

    return [];

  }

  const actorUid =
    String(data.actorUid || "");

  const postId =
    String(data.postId || "");

  const targetId =
    String(data.targetId || "");

  const amount =
    data.amount ?? 0;

  if (

    !lspNotificationValidId(actorUid) ||

    !lspNotificationValidId(postId) ||

    (
      targetId &&
      !lspNotificationValidId(targetId)
    ) ||

    !Number.isSafeInteger(amount) ||

    amount < 0

  ) {

    return [];

  }


  /* ===== REQUIRE UNIQUE ACTION ID ===== */

  const requiresActionId = new Set([

    "post-comment",

    "comment-reply",

    "reply-child",

    "post-gift"

  ]);

  const actionId =
    String(data.actionId || "");

  if (

    requiresActionId.has(data.type) &&

    !lspNotificationValidId(actionId)

  ) {

    return [];

  }


  /* ===== DEDUPLICATION KEY ===== */

  const key = JSON.stringify([

    data.type,

    actorUid,

    postId,

    targetId,

    actionId

  ]);

  if (key.length > 4096) {

    return [];

  }


  /* ===== ACCOUNT VALIDATION ===== */

  const users =
    loadUsersReadOnly();

if (

  !Object.hasOwn(users, actorUid) ||

  !users[actorUid]?.profile ||

  users[actorUid].profile.accountBlocked ||

  lspDeletionTombstones.has(actorUid)

) {

  return [];

}

  const post =
    getPost(postId);

  if (!post) {

    return [];

  }


  /* ===== PREPARE BATCH ===== */

  const nextDb =
    lspCloneSocialNotifications();

  const now = Date.now();

  const created = [];

  const uniqueRecipients = new Set(

    recipients.map(uid => String(uid || ""))

  );


  for (const uid of uniqueRecipients) {

    // Không gửi thông báo cho chính mình.

if (

  !lspNotificationValidId(uid) ||

  uid === actorUid ||

  !Object.hasOwn(users, uid) ||

  !users[uid]?.profile ||

  users[uid].profile.accountBlocked ||

  lspDeletionTombstones.has(uid)

) {

  continue;

}


    /* ===== BLOCKED USER PROTECTION ===== */

    const receiverBlocked =
      users[uid]?.profile?.blockedUsers;

    const actorBlocked =
      users[actorUid]?.profile?.blockedUsers;

    if (

      (
        Array.isArray(receiverBlocked) &&
        receiverBlocked.map(String)
          .includes(actorUid)
      ) ||

      (
        Array.isArray(actorBlocked) &&
        actorBlocked.map(String)
          .includes(uid)
      )

    ) {

      continue;

    }


    /* ===== POST VISIBILITY ===== */

    if (

      !canViewSocialPost(uid, post, users)

    ) {

      continue;

    }


    /* ===== USER NOTIFICATION LIST ===== */

    const previous = Object.hasOwn(

      nextDb.users,

      uid

    )

      ? nextDb.users[uid]

      : [];

    const items =
      lspTrimSocialNotifications(previous, now);


    /* ===== DUPLICATE PROTECTION ===== */

    if (

      items.some(item => item.key === key)

    ) {

      continue;

    }


    /* ===== CREATE NOTIFICATION ===== */

    const item = {

      id: crypto.randomUUID(),

      key,

      type: data.type,

      actorUid,

      postId,

      targetId,

      amount,

      time: now,

      readAt: 0

    };

    nextDb.users[uid] =

      lspTrimSocialNotifications(

        [item, ...items],

        now

      );

    created.push({

      uid,

      notification: { ...item }

    });

  }


  /* ===== ONE ATOMIC WRITE PER BATCH ===== */

  if (created.length > 0) {

    lspSaveSocialNotifications(nextDb);

  }

  return created;

}


/* ===== SINGLE RECIPIENT HELPER ===== */

function lspCreateSocialNotification(uid, data) {

  const result =

    lspCreateSocialNotifications(

      [uid],

      data

    );

  return result[0] || null;

}


/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0E.1
   AUTHENTICATED REALTIME DISPATCH
========================================== */

function lspEmitSocialNotificationChanged(uid) {

  uid = String(uid || "");

  if (!lspNotificationValidId(uid)) {
    return 0;
  }

  try {

    const users = loadUsersReadOnly();

    if (
      !Object.hasOwn(users, uid) ||
      !users[uid]?.profile ||
      users[uid].profile.accountBlocked ||
      lspDeletionTombstones.has(uid)
    ) {
      return 0;
    }

    const sockets = lspInboxSockets(uid);

    if (!sockets.length) {
      return 0;
    }

    let delivered = 0;

    for (const target of sockets) {

      if (
        !target.connected ||
        target.data.authenticated !== true ||
        String(target.data.uid) !== uid
      ) {
        continue;
      }

      target.emit(
        "lp-notification-changed"
      );

      delivered++;

    }

    return delivered;

  } catch (error) {

    console.warn(
      "[SOCIAL NOTIFICATION REALTIME FAILED]",
      error.code || error.name
    );

    return 0;

  }

}


/* ===== BATCH REALTIME DISPATCH ===== */

function lspEmitCreatedSocialNotifications(created) {

  if (!Array.isArray(created) || !created.length) {
    return 0;
  }

  const recipients = new Set();

  for (const entry of created) {

    const uid = String(entry?.uid || "");

    if (lspNotificationValidId(uid)) {

      recipients.add(uid);

    }

  }

  let delivered = 0;

  for (const uid of recipients) {

    delivered +=
      lspEmitSocialNotificationChanged(uid);

  }

  return delivered;

}



/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0C
   SAFE NOTIFICATION DISPATCH
========================================== */

function lspDispatchSocialNotifications(
  recipients,
  data
) {

  let created;

  try {

    created = lspCreateSocialNotifications(
      recipients,
      data
    );

  } catch (error) {

    console.error(
      "[SOCIAL NOTIFICATION DISPATCH FAILED]",
      {
        type: data?.type || "unknown",
        error: error.code || error.name
      }
    );

    return [];

  }


  /* ==========================================
     V1.0E.1 - REALTIME AFTER PERSISTENT COMMIT
  ========================================== */

  if (Array.isArray(created) && created.length) {

    try {

      lspEmitCreatedSocialNotifications(
        created
      );

    } catch (error) {

      console.warn(
        "[SOCIAL NOTIFICATION REALTIME FAILED]",
        error.code || error.name
      );

    }

  }

  return created;

}


/* ===== SINGLE RECIPIENT DISPATCH ===== */

function lspDispatchSocialNotification(
  uid,
  data
) {

  return lspDispatchSocialNotifications(
    [uid],
    data
  );

}


/* ===== NEW POST NOTIFICATION ===== */

function lspNotifyNewSocialPost(post) {

  try {

    if (!post?.id || !post?.uid) {

      return [];

    }

    const users = loadUsersReadOnly();

    const recipients = Object.keys(users)
      .filter(uid => {

        if (uid === String(post.uid)) {

          return false;

        }

        return canViewSocialPost(
          uid,
          post,
          users
        );

      });

    return lspDispatchSocialNotifications(
      recipients,
      {
        type: "new-post",
        actorUid: String(post.uid),
        postId: String(post.id)
      }
    );

  } catch (error) {

    console.error(
      "[SOCIAL NEW POST NOTIFICATION FAILED]",
      error.code || error.name
    );

    return [];

  }

}



/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0B
   READ STATE ENGINE
========================================== */

function lspMarkSocialNotificationRead(

  uid,

  notificationId

) {

  uid = String(uid || "");

  notificationId =
    String(notificationId || "");

  if (

    !lspNotificationValidId(uid) ||

    !lspNotificationValidId(notificationId)

  ) {

    return false;

  }

  const nextDb =
    lspCloneSocialNotifications();

  if (

    !Object.hasOwn(nextDb.users, uid)

  ) {

    return false;

  }

  const items =

    lspTrimSocialNotifications(

      nextDb.users[uid]

    );

  const index = items.findIndex(

    item => item.id === notificationId

  );

  if (index < 0) {

    return false;

  }

  if (items[index].readAt > 0) {

    return true;

  }

  items[index] = {

    ...items[index],

    readAt: Math.max(

      Date.now(),

      items[index].time

    )

  };

  nextDb.users[uid] = items;

  lspSaveSocialNotifications(nextDb);

  return true;

}


/* ===== MARK ALL AS READ ===== */

function lspMarkAllSocialNotificationsRead(uid) {

  uid = String(uid || "");

  if (!lspNotificationValidId(uid)) {

    return 0;

  }

  const nextDb =
    lspCloneSocialNotifications();

  if (

    !Object.hasOwn(nextDb.users, uid)

  ) {

    return 0;

  }

  const now = Date.now();

  let changed = 0;

  nextDb.users[uid] =

    lspTrimSocialNotifications(

      nextDb.users[uid]

    ).map(item => {

      if (item.readAt > 0) {

        return item;

      }

      changed++;

      return {

        ...item,

        readAt: Math.max(now, item.time)

      };

    });

  if (changed > 0) {

    lspSaveSocialNotifications(nextDb);

  }

  return changed;

}



/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0E.2
   AUTHENTICATED READ ACCESS
========================================== */

function lspNotificationAccountAllowed(users, uid) {

  return (

    lspNotificationValidId(uid) &&

    Object.hasOwn(users, uid) &&

    Boolean(users[uid]?.profile) &&

    !users[uid].profile.accountBlocked &&

    !lspDeletionTombstones.has(uid)

  );

}


/* ===== AUTHENTICATED SOCKET ACCOUNT ===== */

function lspNotificationSocketUid(socket, users) {

  if (

    !socket.connected ||

    socket.data.authenticated !== true

  ) {

    return "";

  }

  const uid = String(socket.data.uid || "");

  return lspNotificationAccountAllowed(users, uid)

    ? uid

    : "";

}


/* ===== BLOCK RELATION CHECK ===== */

function lspNotificationUsersBlocked(users, a, b) {

  const blockedA =
    users[a]?.profile?.blockedUsers;

  const blockedB =
    users[b]?.profile?.blockedUsers;

  return (

    (
      Array.isArray(blockedA) &&
      blockedA.map(String).includes(b)
    ) ||

    (
      Array.isArray(blockedB) &&
      blockedB.map(String).includes(a)
    )

  );

}


/* ===== NOTIFICATION VISIBILITY ===== */


/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0G.5A.3
   NOTIFICATION REFERENCE INTEGRITY
========================================== */

function lspNotificationReferenceValid(
  item,
  post
) {

  if (!item || !post) return false;

  if (String(post.id) !== item.postId) {
    return false;
  }

  switch (item.type) {

    case "new-post":
    case "post-like":
    case "post-gift":
      return true;

  }

  if (
    !lspNotificationValidId(item.targetId)
  ) {
    return false;
  }

  let actionId = "";

  if (
    item.type === "comment-reply" ||
    item.type === "reply-child"
  ) {

    try {

      const parts = JSON.parse(item.key);

      if (
        !Array.isArray(parts) ||
        parts.length !== 5 ||
        parts[0] !== item.type ||
        parts[1] !== item.actorUid ||
        parts[2] !== item.postId ||
        parts[3] !== item.targetId ||
        !lspNotificationValidId(parts[4])
      ) {
        return false;
      }

      actionId = parts[4];

    } catch {
      return false;
    }

  }

  const comments = Array.isArray(post.comments)
    ? post.comments
    : [];

  for (const comment of comments) {

    if (!comment) continue;

    const commentId = String(comment.id || "");

    const replies = Array.isArray(comment.replies)
      ? comment.replies
      : [];

    if (commentId === item.targetId) {

      if (item.type === "post-comment") {

        return comment.uid === item.actorUid;

      }

      if (item.type === "comment-like") {

        return true;

      }

      if (item.type === "comment-reply") {

        return replies.some(reply =>
          reply &&
          String(reply.id || "") === actionId &&
          reply.uid === item.actorUid
        );

      }

    }

    for (const reply of replies) {

      if (!reply) continue;

      const replyId = String(reply.id || "");

      const children = Array.isArray(reply.replies)
        ? reply.replies
        : [];

      if (replyId === item.targetId) {

        if (item.type === "reply-like") {

          return true;

        }

        if (item.type === "reply-child") {

          return children.some(child =>
            child &&
            String(child.id || "") === actionId &&
            child.uid === item.actorUid
          );

        }

      }

      if (item.type === "reply-child-like") {

        if (
          children.some(child =>
            child &&
            String(child.id || "") === item.targetId
          )
        ) {
          return true;
        }

      }

    }

  }

  return false;

}

function lspCanReadSocialNotification(
  uid,
  item,
  users
) {

  if (!lspValidateNotificationRecord(item)) {

    return false;

  }

  const actorUid = item.actorUid;

  if (

    !lspNotificationAccountAllowed(users, uid) ||

    !lspNotificationAccountAllowed(users, actorUid) ||

    uid === actorUid ||

    lspNotificationUsersBlocked(
      users,
      uid,
      actorUid
    )

  ) {

    return false;

  }

  const post = getPost(item.postId);

  if (
    !post ||
    !lspNotificationReferenceValid(item, post)
  ) {

    return false;

  }

  const ownerUid = String(post.uid || "");

  if (

    !lspNotificationAccountAllowed(
      users,
      ownerUid
    ) ||

    lspNotificationUsersBlocked(
      users,
      uid,
      ownerUid
    )

  ) {

    return false;

  }

  return canViewSocialPost(
    uid,
    post,
    users
  );

}


/* ===== SAFE CLIENT SNAPSHOT ===== */

function lspBuildSocialNotificationSnapshot(
  uid,
  users
) {

  if (!lspNotificationAccountAllowed(users, uid)) {

    throw new Error(
      "NOTIFICATION_ACCESS_DENIED"
    );

  }

  const items = lspGetSocialNotifications(uid)

    .filter(item =>

      lspCanReadSocialNotification(
        uid,
        item,
        users
      )

    )

    .map(item => {

      const actor =
        users[item.actorUid].profile;

      return {

        id: item.id,

        type: item.type,

        actorUid: item.actorUid,

        actorName: String(
          actor.name || "User"
        ).slice(0, 256),

        actorAvatar: normalizeAvatar(
          actor.avatar
        ),

        postId: item.postId,

        targetId: item.targetId,

        amount: item.amount,

        time: item.time,

        readAt: item.readAt

      };

    });

  const unread = items.reduce(

    (total, item) =>

      total + (item.readAt === 0 ? 1 : 0),

    0

  );

  return {

    ok: true,

    items,

    unread,

    total: items.length,

    serverTime: Date.now()

  };

}


/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0E.2
   PROTECTED SOCKET REQUEST ENGINE
========================================== */

function lspRegisterSocialNotificationSocket(socket) {

const events = [

  "lp-notification-request",

  "lp-notification-read",

  "lp-notification-read-all",

  "lp-notification-open"

];

  const rate = new Map();

  for (const event of events) {

    socket.on(event, (payload, ack) => {

      // Chỉ chấp nhận request có ACK.

      if (typeof ack !== "function") {

        return;

      }

      const reject = error =>

        lspSocialReject(
          socket,
          event,
          error,
          ack
        );

      try {

        /* ===== PAYLOAD VALIDATION ===== */

        if (

          !payload ||

          typeof payload !== "object" ||

          Array.isArray(payload)

        ) {

          return reject(
            "INVALID_NOTIFICATION_PAYLOAD"
          );

        }

        const keys = Object.keys(payload);

        if (

  event === "lp-notification-read" ||

  event === "lp-notification-open"

) {

          if (

            keys.length !== 1 ||

            keys[0] !== "notificationId" ||

            !lspNotificationValidId(
              payload.notificationId
            )

          ) {

            return reject(
              "INVALID_NOTIFICATION_ID"
            );

          }

        } else if (keys.length !== 0) {

          return reject(
            "INVALID_NOTIFICATION_PAYLOAD"
          );

        }


        /* ===== AUTHENTICATION ===== */

        if (

          socket.data.authenticated !== true ||

          !socket.connected

        ) {

          return reject("AUTH_REQUIRED");

        }


        /* ===== RATE LIMIT ===== */

        const now = Date.now();

        let bucket = rate.get(event);

        if (

          !bucket ||

          now - bucket.start >= 10000

        ) {

          bucket = {

            start: now,

            count: 0

          };

          rate.set(event, bucket);

        }

        bucket.count++;

        const limit =

          event === "lp-notification-read-all"

            ? 5

            : 30;

        if (bucket.count > limit) {

          return reject(
            "NOTIFICATION_RATE_LIMIT"
          );

        }


        /* ===== VERIFIED ACCOUNT ===== */

        const users = loadUsersReadOnly();

        const uid = lspNotificationSocketUid(
          socket,
          users
        );

        if (!uid) {

          return reject("AUTH_REQUIRED");

        }


        /* ==================================
           REQUEST NOTIFICATIONS
        ================================== */

        if (

          event === "lp-notification-request"

        ) {

          return ack(

            lspBuildSocialNotificationSnapshot(
              uid,
              users
            )

          );

        }



        /* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0F.1
   PROTECTED POST NAVIGATION
========================================== */

if (event === "lp-notification-open") {

  const item = lspGetSocialNotifications(uid)

    .find(row =>

      row.id === payload.notificationId

    );

  if (

    !item ||

    !lspCanReadSocialNotification(
      uid,
      item,
      users
    )

  ) {

    return reject(
      "NOTIFICATION_NOT_FOUND"
    );

  }


  /* ===== RESOLVE POST FROM SERVER ===== */

  const post = getPost(item.postId);

  if (!post) {

    return reject(
      "NOTIFICATION_NOT_FOUND"
    );

  }


  /* ===== RESOLVE COMMENT / REPLY ===== */

  let targetId = "";

/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0F.2A
   EXACT ACTION TARGET RESOLUTION
========================================== */

let requestedTarget = String(
  item.targetId || ""
);

if (
  item.type === "comment-reply" ||
  item.type === "reply-child"
) {

  try {

    const parts = JSON.parse(item.key);

    if (

      Array.isArray(parts) &&

      parts.length === 5 &&

      parts[0] === item.type &&

      parts[1] === item.actorUid &&

      parts[2] === item.postId &&

      parts[3] === item.targetId &&

      lspNotificationValidId(parts[4])

    ) {

      requestedTarget = parts[4];

    }

  } catch {

    // Giữ targetId ban đầu nếu key không hợp lệ.

  }

}

  if (requestedTarget) {

    const comments = Array.isArray(post.comments)

      ? post.comments

      : [];

    for (const comment of comments) {

      if (
        String(comment.id || "") === requestedTarget
      ) {

        targetId = requestedTarget;

        break;

      }

      const replies = Array.isArray(comment.replies)

        ? comment.replies

        : [];

      for (const reply of replies) {

        if (
          String(reply.id || "") === requestedTarget
        ) {

          targetId = requestedTarget;

          break;

        }

const children = Array.isArray(reply.replies)

  ? reply.replies

  : [];

        if (

          children.some(child =>

            String(child.id || "") === requestedTarget

          )

        ) {

          targetId = requestedTarget;

          break;

        }

      }

      if (targetId) break;

    }

  }


  /* ===== PERSIST READ STATE ===== */

  const changed = item.readAt === 0;

  const success = lspMarkSocialNotificationRead(

    uid,

    item.id

  );

  if (!success) {

    return reject(
      "NOTIFICATION_NOT_FOUND"
    );

  }

  if (changed) {

    lspEmitSocialNotificationChanged(uid);

  }


  /* ===== RETURN AUTHORIZED POST ===== */

  return ack({

    ...lspBuildSocialNotificationSnapshot(
      uid,
      users
    ),

    navigation: {

      notificationId: item.id,

      postId: String(post.id),

      targetId,

      post: JSON.parse(JSON.stringify(post))

    }

  });

}


        /* ==================================
           MARK SINGLE NOTIFICATION AS READ
        ================================== */

        if (

          event === "lp-notification-read"

        ) {

          const item =

            lspGetSocialNotifications(uid)

              .find(row =>

                row.id === payload.notificationId

              );

          if (

            !item ||

            !lspCanReadSocialNotification(
              uid,
              item,
              users
            )

          ) {

            return reject(
              "NOTIFICATION_NOT_FOUND"
            );

          }

          const changed = item.readAt === 0;

          const success =

            lspMarkSocialNotificationRead(

              uid,

              item.id

            );

          if (!success) {

            return reject(
              "NOTIFICATION_NOT_FOUND"
            );

          }

          if (changed) {

            lspEmitSocialNotificationChanged(
              uid
            );

          }

          return ack(

            lspBuildSocialNotificationSnapshot(
              uid,
              users
            )

          );

        }


        /* ==================================
           MARK ALL NOTIFICATIONS AS READ
        ================================== */

        if (

          event === "lp-notification-read-all"

        ) {

          const changed =

            lspMarkAllSocialNotificationsRead(
              uid
            );

          if (changed > 0) {

            lspEmitSocialNotificationChanged(
              uid
            );

          }

          return ack({

            ...lspBuildSocialNotificationSnapshot(
              uid,
              users
            ),

            changed

          });

        }

      } catch (error) {

        console.error(

          "[SOCIAL NOTIFICATION REQUEST FAILED]",

          {

            event,

            error: error.code || error.name

          }

        );

        return reject(
          "NOTIFICATION_ACTION_UNCONFIRMED"
        );

      }

    });

  }

}




/* ==========================================
   LIVESTREAM PRO
   SOCIAL POST - FRIENDS + FOLLOW
========================================== */

function canViewSocialPost(viewerUid, post, db) {

  if (!viewerUid || !post?.uid) return false;

  const viewerId = String(viewerUid);
  const ownerId = String(post.uid);

  const viewer = db[viewerId];
  const owner = db[ownerId];

  if (!viewer || !owner) return false;

  // Chủ bài luôn được xem
  if (viewerId === ownerId) return true;

  // Admin được quản lý tất cả bài đăng
  if (viewer.role === "admin") return true;

  // Bài đăng Admin công khai
  if (owner.role === "admin") return true;

  // Kiểm tra chặn người dùng
  const viewerBlocked = Array.isArray(
    viewer.profile?.blockedUsers
  )
    ? viewer.profile.blockedUsers.map(String)
    : [];

  const ownerBlocked = Array.isArray(
    owner.profile?.blockedUsers
  )
    ? owner.profile.blockedUsers.map(String)
    : [];

  if (
    viewerBlocked.includes(ownerId) ||
    ownerBlocked.includes(viewerId)
  ) {
    return false;
  }

  // Danh sách bạn bè
  const viewerFriends = Array.isArray(
    viewer.profile?.friends
  )
    ? viewer.profile.friends.map(String)
    : [];

  const ownerFriends = Array.isArray(
    owner.profile?.friends
  )
    ? owner.profile.friends.map(String)
    : [];

  // Đã kết bạn hai chiều
  const isFriend =
    viewerFriends.includes(ownerId) &&
    ownerFriends.includes(viewerId);

  if (isFriend) return true;

  // Người xem đã Follow chủ bài
  const incomingRequests = Array.isArray(
    owner.profile?.friendRequests
  )
    ? owner.profile.friendRequests.map(String)
    : [];

  const isFollowing =
    incomingRequests.includes(viewerId);

  return isFollowing;

}

function getVisibleSocialPosts(uid, db = loadUsers()) {
  return lpPosts
    .filter(post => canViewSocialPost(uid, post, db))
    .slice(0, 50);
}

function emitSocialPostToAllowedUsers(event, post, payload) {
  const db = loadUsers();

  for (const client of io.sockets.sockets.values()) {
    if (!client.data.uid) continue;

    if (canViewSocialPost(client.data.uid, post, db)) {
      client.emit(event, payload);
    }
  }
}

function refreshSocialFeedForUser(uid) {
  const db = loadUsers();

  for (const client of io.sockets.sockets.values()) {
    if (String(client.data.uid || "") === String(uid)) {
      client.emit("lp-init", getVisibleSocialPosts(uid, db));
    }
  }
}



/* ==========================================
   SOCIAL - CHECK INTERACTION PERMISSION
========================================== */

function canInteractSocialPost(socket, post) {
  const uid = String(socket.data.uid || "");

  if (!uid || !post) return false;

  const db = loadUsers();

  return canViewSocialPost(uid, post, db);
}

/* ==========================================
   SOCIAL - SEND PRIVATE REALTIME EVENTS
========================================== */

function emitPrivateSocialEvent(event, post, data) {
  if (!post) return;

  emitSocialPostToAllowedUsers(
    event,
    post,
    data
  );
}




function getActiveUserList(){
  const list = [];

for (const [uid, sockets] of activeUsers.entries()) {
  for (const socketId of sockets) {
    const s = io.sockets.sockets.get(socketId);
    if (!s) continue;



    if(!s) continue;

    const profile = s.data.profile || {};

    const displayName =
      profile.name ||
      profile.displayName ||
      "Player";

    list.push({
      socketId,
      uid,
      name: displayName,

avatar: normalizeAvatar(profile.avatar),


      level: Number(profile.level || 1),
      role: s.data.role || "user",
      roomId: s.data.roomId || null
    });
  }
}
  return list;
}




function emitActiveUsers(){
  io.emit("active-users", {
    users: getActiveUserList(),
    online: Array.from(activeUsers.keys()),
    ts: Date.now()
  });
}


function emitAllUsers(){

  const db = loadUsersReadOnly();
  const list = [];

  for(const uid in db){
    const acc = db[uid];
    const p = acc.profile || {};

    list.push({
      uid,
      name: p.name || uid,
      avatar: normalizeAvatar(p.avatar) || "",
      cover: normalizeCover(p.cover),
      level: p.level || 1,
      role: acc.role || "user" ,  // 🔥 QUAN TRỌNG
      roles: acc.roles || []   // 🔥 THÊM DÒNG NÀY
    });
  }

  io.emit("all-users", list);
}




function pushNotify(uid, payload){
  if(!uid || lspDeletionTombstones.has(String(uid))) return;
  if(!userInbox.has(uid)) userInbox.set(uid, []);
  userInbox.get(uid).unshift({
    ...payload,
    ts: Date.now(),
    read:false
  });
}



const USERS_FILE = path.join("/opt/render/project/data", "users.json");

// MARKET TRANSACTION STARTUP RECOVERY
lspMarketRecoverPending();

// V1.2C1 - SOCIAL GIFT STARTUP RECOVERY
lspSocialGiftRecoverPending();




/* ==========================================
   LIVESTREAM PRO
   SOCIAL REWARD V2.0
   5 LIKES = 50 DIAMONDS
   10 LIKES = 100 DIAMONDS
   DAILY ACCOUNT LIMIT = 100
========================================== */

const DAILY_SOCIAL_REWARD = 100;
const SOCIAL_REWARD_STEP = 50;
const SOCIAL_REWARD_LIKE_STEP = 5;

function getSocialMissionDay(ts = Date.now()) {

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(ts));

}

function rewardDailySocialPost(user, post) {

  const rejected = reason => ({
    rewarded: false,
    reason
  });

  if (!user?.profile || !post?.id || !post?.uid) {
    return rejected("INVALID_ACCOUNT_OR_POST");
  }

  const profile = user.profile;
  const day = getSocialMissionDay();

  const postTime = Number(post.time);

  if (
    !Number.isFinite(postTime) ||
    postTime <= 0 ||
    postTime > Date.now() ||
    getSocialMissionDay(postTime) !== day
  ) {
    return rejected("POST_NOT_CREATED_TODAY");
  }

  // Chỉ tính UID khác nhau, không tính chủ bài.
  const validLikes = new Set(
    (Array.isArray(post.likes) ? post.likes : [])
      .filter(uid =>
        typeof uid === "string" &&
        uid.trim() &&
        uid !== String(post.uid)
      )
  ).size;

  const targetReward = Math.min(
    DAILY_SOCIAL_REWARD,
    Math.floor(
      validLikes / SOCIAL_REWARD_LIKE_STEP
    ) * SOCIAL_REWARD_STEP
  );

  if (targetReward === 0) {
    return rejected("INSUFFICIENT_LIKES");
  }

  const existing =
    profile.dailyMissions?.socialPost;

  const sameDay = existing?.day === day;

/* LSP SOCIAL REWARD STRICT HISTORY V1 */
const dailyReward = sameDay
  ? existing.reward
  : 0;

  if (
    !Number.isSafeInteger(dailyReward) ||
    dailyReward < 0 ||
    dailyReward > DAILY_SOCIAL_REWARD ||
    dailyReward % SOCIAL_REWARD_STEP !== 0
  ) {
    return rejected("INVALID_REWARD_STATE");
  }

  if (dailyReward >= DAILY_SOCIAL_REWARD) {
    return rejected("DAILY_LIMIT_REACHED");
  }

  const previousPosts = sameDay
    ? existing.posts ?? {}
    : {};

  if (
    !previousPosts ||
    typeof previousPosts !== "object" ||
    Array.isArray(previousPosts)
  ) {
    return rejected("INVALID_POST_REWARD_STATE");
  }

  const postId = String(post.id);

  const previousReward = Object.hasOwn(
    previousPosts,
    postId
  )
? previousPosts[postId]
: 0;

  if (
    !Number.isSafeInteger(previousReward) ||
    previousReward < 0 ||
    previousReward > dailyReward ||
    previousReward % SOCIAL_REWARD_STEP !== 0
  ) {
    return rejected("INVALID_POST_REWARD");
  }

  const pendingReward = Math.max(
    0,
    targetReward - previousReward
  );

  const remainingReward =
    DAILY_SOCIAL_REWARD - dailyReward;

  const amount = Math.min(
    pendingReward,
    remainingReward
  );

  if (amount <= 0) {
    return rejected("ALREADY_REWARDED");
  }

/* LSP SOCIAL REWARD STRICT BALANCE V1 */
const balance =
  securityTransaction.parseBalance(
    profile.coins
  );

if (
  balance === null ||
  !securityTransaction.canCredit(
    balance,
    amount
  )
) {
  return rejected("INVALID_BALANCE");
}

  if (
    !profile.dailyMissions ||
    typeof profile.dailyMissions !== "object" ||
    Array.isArray(profile.dailyMissions)
  ) {
    profile.dailyMissions = {};
  }

  // Số dư và lịch sử thưởng được lưu cùng nhau.
  profile.coins = balance + amount;

  profile.dailyMissions.socialPost = {
    version: 2,
    day,
    postId,
    reward: dailyReward + amount,

    posts: {
      ...previousPosts,
      [postId]: previousReward + amount
    },

    completedAt: new Date().toISOString()
  };

  return {
    rewarded: true,
    amount,
    balance: profile.coins,
    day,
    postId,
    validLikes,
    dailyReward: dailyReward + amount,
    remainingReward: remainingReward - amount
  };

}



/* ==========================================
   STORAGE AUDIT - USER READ
========================================== */

/* ==========================================
   STORAGE ENGINE V1.3A.1
   VERSION TRACKED READ
========================================== */

function loadUsers() {

  return lspStorageAudit.measure(

    "read",

    () => lspWriteVersion.read(

      USERS_FILE,

      lspLoadUsersRaw

    )

  );

}
/* ==========================================
   LSP STORAGE ENGINE V1.2A
   READ-ONLY USER ACCESS
========================================== */

function loadUsersReadOnly() {

  return lspUsersCache.read(
    USERS_FILE,
    loadUsers
  );

}

function lspLoadUsersRaw() {

  if (!fs.existsSync(USERS_FILE)) return {};

  const db = JSON.parse(
    fs.readFileSync(USERS_FILE, "utf8")
  );

  // Đồng bộ avatar mặc định của tài khoản cũ
  for (const user of Object.values(db)) {

    if (!user?.profile) continue;

    const avatar = user.profile.avatar;

    if (
      !avatar ||
      (
        typeof avatar === "string" &&
        avatar.startsWith(LEGACY_DEFAULT_AVATAR)
      )
    ) {
      user.profile.avatar = DEFAULT_AVATAR;
    }

  }

  return db;
}




/* ==========================================
   STORAGE AUDIT - USER WRITE
========================================== */




/* ==========================================
   LIVESTREAM PRO STORAGE ENGINE V1.3A.2
   SELECTIVE WRITE VERSION PROTECTION
========================================== */

function saveUsers(
  db,
  requireFresh = false,
  journalBarrier = false
) {

  // Reject immutable RAM snapshots.

  if (lspUsersCache.isSnapshot(db)) {

    throw new Error(
      "READ_ONLY_SNAPSHOT_WRITE_REJECTED"
    );

  }

  // Invalidate before any write attempt.

  lspUsersCache.invalidate();

  try {

    return lspStorageAudit.measure(

      "write",

      value => lspWriteVersion.write(

        USERS_FILE,

        value,

        lspSaveUsersRaw,

        requireFresh,

        journalBarrier

      ),

      db

    );

  } finally {

    // Invalidate even if the write fails
    // or the version guard rejects it.

    lspUsersCache.invalidate();

  }

}


function lspSaveUsersRaw(db) {
  lspDeletionGuardUserSave(db);

  const tempFile =
    USERS_FILE + "." + crypto.randomUUID() + ".tmp";

  let fd;

  /* LSP FINANCIAL POST-RENAME GUARD V1 */
  let renamed = false;

  try {

    fd = fs.openSync(tempFile, "wx", 0o600);

    fs.writeFileSync(
      fd,
      JSON.stringify(db, null, 2),
      "utf8"
    );

    fs.fsyncSync(fd);
    fs.closeSync(fd);

    fd = undefined;

      fs.renameSync(tempFile, USERS_FILE);

    renamed = true;
    const parent = fs.openSync(path.dirname(USERS_FILE), "r");
    try { fs.fsyncSync(parent); } finally { fs.closeSync(parent); }

    // Synchronize authentication state after saving
try {

  securityAuth.syncAccounts(db);

} catch (error) {

  securityAuth.invalidateCache();

  console.error(
    "[AUTH CACHE] Synchronization failed:",
    error.message
  );

}


  } catch (error) {

    if (renamed) {

      console.error(
        "[WALLET STORAGE] Post-rename commit state uncertain; stopping"
      );

      process.exit(1);

    }

    throw error;

  } finally {

    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {}
    }

    try {
      fs.unlinkSync(tempFile);
    } catch {}

  }

}


/* ==========================================
   LINKED LIVE - ATOMIC WALLET SAVE
========================================== */

function saveLinkedGiftUsers(db) {
  return saveUsers(db);
}


/* ==========================================
   DIAMOND TRANSFER - DAILY CLEANUP
   Reset at 00:00 Vietnam time
========================================== */

function cleanupDailyTransferHistory() {

  const todayStart = getTodayStartTsVN();
  const todayEnd = todayStart + 86400000;

  let removed = 0;
  let changed = false;

  try {

    const users = loadUsers();

    for (const user of Object.values(users)) {

      if (!user || typeof user !== "object") {
        continue;
      }


/* ==========================================
   TIME RACE - DAILY HISTORY CLEANUP
========================================== */

if (Array.isArray(user.timeRaceHistory)) {

  const before = user.timeRaceHistory.length;

  user.timeRaceHistory =
    filterTimeRaceHistoryToday(
      user.timeRaceHistory
    );

  const deleted =
    before - user.timeRaceHistory.length;

  if (deleted > 0) {
    removed += deleted;
    changed = true;
  }

}


/* ==========================================
   DTP - DAILY HISTORY CLEANUP
========================================== */

if (Array.isArray(user.dtpHistory)) {

  const before = user.dtpHistory.length;

  user.dtpHistory = user.dtpHistory.filter(r => {

    const ts = Number(r?.ts);

    return (
      Number.isFinite(ts) &&
      ts >= todayStart &&
      ts < todayEnd
    );

  }).slice(0, 30);

  const deleted =
    before - user.dtpHistory.length;

  if (deleted > 0) {

    removed += deleted;
    changed = true;

  }

}




/* ==========================================
   DEPOSIT HISTORY - DAILY CLEANUP
========================================== */

if (
  user.profile &&
  Array.isArray(user.profile.depositLogs)
) {

  const oldCount =
    user.profile.depositLogs.length;

  user.profile.depositLogs =
    user.profile.depositLogs.filter(item => {

      const ts = Number(item?.time);

      return (
        Number.isFinite(ts) &&
        ts >= todayStart &&
        ts < todayEnd
      );

    });

  const removedCount =
    oldCount - user.profile.depositLogs.length;

  if (removedCount > 0) {
    removed += removedCount;
    changed = true;
  }

}



      // 1. Clean completed transfer history
      if (Array.isArray(user.transferHistory)) {

        const before = user.transferHistory.length;

        user.transferHistory =
          user.transferHistory.filter(t => {

            const ts = Number(
              t.time || t.createdAt || 0
            );

            return (
              Number.isFinite(ts) &&
              ts >= todayStart &&
              ts < todayEnd
            );

          }).slice(0, 50);

        if (before !== user.transferHistory.length) {
          removed += before - user.transferHistory.length;
          changed = true;
        }
      }

      // 2. Clean processed requests only
      if (Array.isArray(user.transferRequests)) {

        const before = user.transferRequests.length;

        user.transferRequests =
          user.transferRequests.filter(r => {

            // NEVER delete pending transfers
            if (r.status === "pending") {
              return true;
            }

            // Preserve unknown states for safety
            if (
              r.status !== "approved" &&
              r.status !== "rejected"
            ) {
              return true;
            }

            const ts = Number(
              r.processedAt || r.createdAt || 0
            );

            return (
              Number.isFinite(ts) &&
              ts >= todayStart &&
              ts < todayEnd
            );

          });

        if (before !== user.transferRequests.length) {
          removed += before - user.transferRequests.length;
          changed = true;
        }
      }
    }

    // Avoid unnecessary disk writes
    if (changed) {
      saveUsers(users);
    }

    console.log(
      `[TRANSFER CLEANUP] Removed ${removed} old records`
    );

  } catch (error) {

    console.error(
      "[TRANSFER CLEANUP ERROR]",
      error
    );

  }
}

// Run when the server starts
cleanupDailyTransferHistory();

// Schedule cleanup for every Vietnam midnight
function scheduleTransferCleanup() {

  const nextMidnight =
    getTodayStartTsVN() + 86400000;

  const delay = Math.max(
    1000,
    nextMidnight - Date.now() + 1000
  );

  setTimeout(() => {

    cleanupDailyTransferHistory();
    scheduleTransferCleanup();

  }, delay);
}

scheduleTransferCleanup();



/* =========================================
   BỔ SUNG ĐẠI LÝ NẠP KIM CƯƠNG
   LIVESTREAM PRO
========================================= */

const NEW_TOPUP_AGENTS = [

  // ĐẠI LÝ THỨ 2
  {
    uid: "Agent_TopUp_1",
    bank: {
      name: "Vietcombank",
      account: "1017495554",
      owner: "Nguyễn Phương Vũ",
      qr: "/images/topup/qr-phuong-vu.png"
    }
  },

  // ĐẠI LÝ THỨ 3
  {
    uid: "Agent_TopUp_2",
    bank: {
      name: "Techcombank",
      account: "2888388888",
      owner: "Hoàng Kim Hiệp",
      qr: "/images/topup/qr-hoang-hiep.png"
    }
  },

  // ĐẠI LÝ THỨ 4
    {
    uid: "KimDogCat",
    bank: {
      name: "Techcombank",
      account: "9919891995",
      owner: "Nguyễn Vinh Luân",
      qr: "/images/topup/qr-kimdogcat.png"
    }
  },

    // ĐẠI LÝ THỨ 5
    {
    uid: "Thao9999",
    bank: {
      name: "BIDV",
      account: "8886770506",
      owner: "Phan Thị Thảo",
      qr: "/images/topup/qr-phanthithao.png"
    }
  }


];

/* ĐĂNG KÝ ĐẠI LÝ VÀO USERS.JSON */

function registerTopupAgents() {

  const db = loadUsers();
  let changed = false;

  for (const item of NEW_TOPUP_AGENTS) {

    const uid = String(item.uid || "").trim();
    const bank = item.bank || {};

    // Không dùng thông tin mẫu chưa được thay
    if (
      !uid ||
      uid.startsWith("UID_DAI_LY_") ||
      !bank.name ||
      bank.name.startsWith("TEN_NGAN_HANG_") ||
      !bank.account ||
      bank.account.startsWith("SO_TAI_KHOAN_") ||
      !bank.owner ||
      bank.owner.startsWith("TEN_CHU_TAI_KHOAN_")
    ) {
      console.warn("[TOPUP] Thông tin đại lý chưa hợp lệ:", uid);
      continue;
    }

    // Đại lý phải là tài khoản đã tồn tại
    const acc = db[uid];

    if (!acc || !acc.profile) {
      console.warn("[TOPUP] Không tìm thấy tài khoản:", uid);
      continue;
    }

    // Giữ nguyên quyền hiện tại, bổ sung quyền agent
    if (!Array.isArray(acc.roles)) {
      acc.roles = [];
    }

    if (!acc.roles.includes("agent")) {
      acc.roles.push("agent");
      changed = true;
    }

    // Giữ lại thông tin ngân hàng đã có
    if (!acc.profile.bank) {
      acc.profile.bank = {};
      changed = true;
    }


// Bổ sung thông tin ngân hàng còn thiếu
for (const key of ["name", "account", "owner"]) {
  const value = String(bank[key] || "").trim();

  if (!acc.profile.bank[key] && value) {
    acc.profile.bank[key] = value;
    changed = true;
  }
}

// Cập nhật đường dẫn QR theo cấu hình mới
const newQr = String(bank.qr || "").trim();

if (newQr && acc.profile.bank.qr !== newQr) {
  acc.profile.bank.qr = newQr;
  changed = true;
}
  }

  if (changed) {
    saveUsers(db);
  }
}

registerTopupAgents();



function emitWithdrawUpdate() {
  io.emit("withdraw-update", {
    ts: Date.now()
  });
}



function emitMarketUpdate(action, boothId){
  io.emit("market-update", {
    action,      // "lock" | "unlock" | "revoke" | "rent" | "extend"
    boothId,
    ts: Date.now()
  });
}



/* ==========================================
   LSP STORAGE ENGINE V1.1C
   REALTIME WALLET SYNC
   OFFLINE READ ELIMINATION
========================================== */

function emitCoinUpdate(uid, committedUsers) {

  if (!uid) return;

  // Không có người nhận thì không cần đọc dữ liệu.

  const sockets = activeUsers.get(uid);

  if (!sockets || sockets.size === 0) {
    return;
  }

  // Ưu tiên dữ liệu vừa được lưu thành công.

/* STORAGE V1.2B - WALLET READ CACHE */

const db = committedUsers === undefined
  ? loadUsersReadOnly()
  : committedUsers;

  const profile = db[uid]?.profile;

  if (!profile) return;

/* LSP REALTIME WALLET STRICT BALANCE V1 */

const coins = securityTransaction.parseBalance(profile.coins);
const coinSent = securityTransaction.parseBalance(profile.coinSent);
const coinReceived = securityTransaction.parseBalance(profile.coinReceived);
const coinDeposit = securityTransaction.parseBalance(profile.coinDeposit);

if (
  coins === null ||
  coinSent === null ||
  coinReceived === null ||
  coinDeposit === null
) {
  console.warn("[WALLET] Invalid balance; update suppressed.");
  return;
}

const payload = {
  coins,
  coinSent,
  coinReceived,
  coinDeposit,

    level: Math.floor(
      Number(profile.level || 1)
    ),

    exp: Math.floor(
      Number(profile.exp || 0)
    )

  };

  for (const sid of sockets) {

    io.to(sid).emit(
      "coin-update",
      payload
    );

  }

}




webpush.setVapidDetails(
  "https://livestreampro.tv",
  process.env.VAPID_PUBLIC,
  process.env.VAPID_PRIVATE
);

// uid -> Set<subscription>
const pushSubs = new Map();

/* NATIVE PUSH STORE V1.0 */

const {
    createNativePushStore
} = require("./lsp-native-push-store");

/* NATIVE PUSH PERSISTENCE V1.0B.11.5C.5C */

const {
    createNativePushPersistence
} = require("./lsp-native-push-persistence");

const LSP_NATIVE_PUSH_PERSISTENCE_ENABLED =
    process.env.LSP_NATIVE_PUSH_PERSISTENCE_ENABLED === "true";

const LSP_NATIVE_PUSH_FILE = path.join(
    "/opt/render/project/data",
    "native_push_devices.json"
);

let lspNativePushPersistence = null;


function lspInitializeNativePushStore() {

    try {

if (LSP_NATIVE_PUSH_PERSISTENCE_ENABLED) {

    lspNativePushPersistence =
        createNativePushPersistence(
            LSP_NATIVE_PUSH_FILE
        );

    lspNativePushPersistence.startRuntime();
}

const store = createNativePushStore({

    persistence: lspNativePushPersistence

});

        console.log(
            "[NATIVE PUSH] STORE_READY",
            "PERSISTENCE=" +
                LSP_NATIVE_PUSH_PERSISTENCE_ENABLED,
            "DEVICES=" + store.size()
        );

        return store;

    } catch {

        console.error(
            "[NATIVE PUSH] STORE_RECOVERY_FAILED"
        );

        const unavailable = () => ({
            ok: false,
            code: "STORAGE_UNAVAILABLE"
        });

        // Never fall back to an active RAM store
        // after persistent recovery failure.

        return Object.freeze({
            version: "UNAVAILABLE",
            bind: unavailable,
            unbind: unavailable,
            list: () => [],
            isCurrent: () => false,
            removeIfCurrent: () => false,
            revokeAccount: () => {
                throw new Error(
                    "PUSH_STORAGE_UNAVAILABLE"
                );
            },
            cleanupExpired: () => 0,
            size: () => 0,
            isHealthy: () => false,
sealForShutdown: () => false
        });
    }
}

const lspNativePushStore =
    lspInitializeNativePushStore();

function lspRevokeNativePushAccount(uid) {

    try {

        return lspNativePushStore.revokeAccount(
            String(uid)
        );

    } catch {

        console.error(
            "[NATIVE PUSH] ACCOUNT_REVOCATION_FAILED"
        );

        return 0;
    }
}

/* NATIVE PUSH VERIFICATION ENGINE V1.0 */

const {
    createNativePushEngine
} = require("./lsp-native-push-engine");

const {
    createNativePushChallenge
} = require("./lsp-native-push-challenge");

const {
    createNativePushApi
} = require("./lsp-native-push-api");

const lspNativePushEngine =
    createNativePushEngine({
        enabled: LSP_NATIVE_PUSH_ENABLED
    });

const lspNativePushChallenge =
    createNativePushChallenge();

const lspNativePushApi =
    createNativePushApi({

        enabled: LSP_NATIVE_PUSH_ENABLED,

        store: lspNativePushStore,

        engine: lspNativePushEngine,

        challenge: lspNativePushChallenge,

        verifySession(req) {

            try {

                const identity =
                    securityAuth.getIdentity(
                        req.headers.cookie
                    );

const session = securityAuth.verifySession(
    req.headers.cookie
);

if (
    !identity ||
    !session ||
    !req.auth ||
    identity.uid !== req.auth.uid ||
    identity.sessionId !== req.auth.sessionId ||
    session.uid !== identity.uid ||
    session.sessionId !== identity.sessionId ||
    !Number.isSafeInteger(identity.expiresAt) ||
    identity.expiresAt <= Date.now()
) {
    return false;
}

req.auth = Object.freeze({
    ...req.auth,
    sessionVersion: session.sessionVersion || "legacy"
});

return true;

            } catch {

                return false;
            }
        }
    });



// ===== ADMIN TOPUP COIN =====
app.post("/api/admin/topup", (req, res) => {
  const adminUid = req.lspAdminActorUid;

const {
  targetUid,
  amount,
  note
} = req.body || {};

  if (!adminUid || !targetUid || !amount) {
    return res.status(400).json({ error: "missing" });
  }

const db = loadUsers();

const user = Object.hasOwn(db, targetUid)
  ? db[targetUid]
  : null;

const add =
  securityTransaction.parseAmount(
    amount,
    targetUid
  );


  const receipt = lspAdminFinancialPrepare(
  req,
  db,
  "topup",
  targetUid,
  add,
  note ?? ""
);

if (!receipt.ok) {
  return res.status(receipt.status).json({
    ok: false,
    error: receipt.error
  });
}

if (receipt.duplicate) {
  return res.json(receipt.result);
}

if (!user?.profile) {
  return lspAdminFinancialReject(
    res, db, receipt, "USER_NOT_FOUND"
  );
}


const current =
  securityTransaction.parseBalance(
    user.profile.coins,
    targetUid
  );

const deposited =
  securityTransaction.parseBalance(
    user.profile.coinDeposit,
    targetUid
  );



if (
  current === null ||
  deposited === null ||
  !securityTransaction.canCredit(
    current,
    add,
    targetUid
  ) ||
  !securityTransaction.canCredit(
    deposited,
    add,
    targetUid
  )
) {

return lspAdminFinancialReject(
  res, db, receipt, "INVALID_BALANCE"
);

}

user.profile.coins = current + add;

user.profile.coinDeposit =
  deposited + add;
  

const depositTodayStart = getTodayStartTsVN();
const depositTodayEnd = depositTodayStart + 86400000;

user.profile.depositLogs = (
  Array.isArray(user.profile.depositLogs)
    ? user.profile.depositLogs
    : []
).filter(item => {
  const ts = Number(item?.time);

  return Number.isFinite(ts) &&
    ts >= depositTodayStart &&
    ts < depositTodayEnd;
});

user.profile.depositLogs.unshift({
  amount: add,
  time: Date.now(),
  by: adminUid,
  note: note || ""
});




  // 🧾 log (optional nhưng nên có)
  user.profile.adminLogs ||= [];
  user.profile.adminLogs.unshift({
    type: "topup",
    by: adminUid,
    amount: add,
    note: note || "",
    ts: Date.now()
  });

/* ==========================================
   STORAGE ENGINE V1.3A.4D.2
   ADMIN TOPUP WRITE PROTECTION
========================================== */

const committedResult = receipt.commit({
  uid: targetUid,
  coins: user.profile.coins
});

try {

  saveUsers(db, true);

} catch (error) {

  if (
    error.code === "LSP_WRITE_VERSION_CONFLICT"
  ) {

    const stale =
      error.kind === "stale";

    return res.status(stale ? 409 : 503).json({

      ok: false,

      error: stale
        ? "ACCOUNT_STATE_CHANGED"
        : "STORAGE_UNAVAILABLE",

      message:
        "Topup not saved. Please try again."

    });

  }

  console.error(
    "[ADMIN TOPUP SAVE]",
    error.name
  );

  return res.status(503).json({

    ok: false,

    error: "TRANSACTION_UNCONFIRMED",

    message:
      "Check the balance and deposit history before retrying."

  });

}

/* ==========================================
   POST-COMMIT NOTIFICATION PROTECTION
========================================== */

try {

  securityTransaction.record(
    "successfulTransactions",
    targetUid
  );

  // 🔁 realtime sync
  emitCoinUpdate(targetUid);


// 🔔 THÔNG BÁO USER KHI ĐƯỢC NẠP COIN
const notifyText =
  `You have received ${add.toLocaleString()} coins` +
  (note ? `\nNote: ${note}` : "");

// 1️⃣ LƯU INBOX (xem lại được)
if (!userInbox.has(targetUid)) userInbox.set(targetUid, []);
userInbox.get(targetUid).unshift({
  type: "topup",
  from: adminUid,
  text: notifyText,
  amount: add,
  time: Date.now(),
  read: false
});
saveInbox(Object.fromEntries(userInbox));

// 2️⃣ REALTIME NẾU USER ĐANG ONLINE
const sockets = activeUsers.get(targetUid);
if (sockets) {
  for (const sid of sockets) {
    io.to(sid).emit("system-notify", {
      type: "topup",
      text: notifyText,
      amount: add
    });
  }
}

// 3️⃣ PUSH NOTIFICATION (KHI OFFLINE)
sendPushToUser(targetUid, {

  title: "Coins added successfully",

  body: `You have received ${add.toLocaleString()} coins`,

  tag: "admin-topup"

}).catch(error => {

  console.error(
    "[ADMIN TOPUP PUSH]",
    error.name
  );

});

} catch (error) {

  console.error(
    "[ADMIN TOPUP NOTIFY]",
    error.name
  );

}


return res.json(committedResult);
});

// ===== ADMIN WITHDRAW COIN =====
app.post("/api/admin/withdraw", (req, res) => {
  const adminUid = req.lspAdminActorUid;

const {
  targetUid,
  amount,
  note
} = req.body || {};

  if (!adminUid || !targetUid || !amount) {
    return res.status(400).json({ error: "missing" });
  }

const db = loadUsers();

const user = Object.hasOwn(db, targetUid)
  ? db[targetUid]
  : null;

const sub =
  securityTransaction.parseAmount(
    amount,
    targetUid
  );


  const receipt = lspAdminFinancialPrepare(
  req,
  db,
  "withdraw",
  targetUid,
  sub,
  note ?? ""
);

if (!receipt.ok) {
  return res.status(receipt.status).json({
    ok: false,
    error: receipt.error
  });
}

if (receipt.duplicate) {
  return res.json(receipt.result);
}

if (!user?.profile) {
  return lspAdminFinancialReject(
    res, db, receipt, "USER_NOT_FOUND"
  );
}


const cur =
  securityTransaction.parseBalance(
    user.profile.coins,
    targetUid
  );

if (cur === null) {
  return lspAdminFinancialReject(
    res, db, receipt, "INVALID_BALANCE"
  );
}

if (cur < sub) {
  return lspAdminFinancialReject(
    res, db, receipt, "INSUFFICIENT_BALANCE"
  );
}

if (
  !securityTransaction.canDebit(
    cur, sub, targetUid
  )
) {
  return lspAdminFinancialReject(
    res, db, receipt, "INVALID_TRANSACTION"
  );
}

// ➖ TRỪ COIN (không cho âm)
user.profile.coins = cur - sub;

// 🧾 LOG ADMIN
user.profile.adminLogs ||= [];
user.profile.adminLogs.unshift({
  type: "withdraw",
  by: adminUid,
  amount: sub,
  note: note || "",
  before: cur,
  after: user.profile.coins,
  ts: Date.now()
});

const committedResult = receipt.commit({
  uid: targetUid,
  coins: user.profile.coins
});

try {
  saveUsers(db, true);
} catch (error) {

  console.error(
    "[ADMIN WITHDRAW SAVE]",
    error.name
  );

  return res.status(503).json({
    ok: false,
    error: "TRANSACTION_UNCONFIRMED",
    message: "Retry using the same request ID."
  });
}

try {

securityTransaction.record(


  "successfulTransactions",
  targetUid
);

  // 🔁 realtime sync
  emitCoinUpdate(targetUid);

const notifyText =
  `➖ ${sub.toLocaleString()} coins have been deducted` +
  (note ? `\nReason: ${note}` : "");

  // 1️⃣ inbox
  if (!userInbox.has(targetUid)) userInbox.set(targetUid, []);
  userInbox.get(targetUid).unshift({
    type: "withdraw",
    from: adminUid,
    text: notifyText,
    amount: sub,
    time: Date.now(),
    read: false
  });
  saveInbox(Object.fromEntries(userInbox));

  // 2️⃣ realtime nếu online
  const sockets = activeUsers.get(targetUid);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("system-notify", {
        type: "withdraw",
        text: notifyText,
        amount: sub
      });
    }
  }

  // 3️⃣ push offline
sendPushToUser(targetUid, {
  title: "➖ Coins deducted",
  body: `Your account has been charged ${sub.toLocaleString()} coins`,
  tag: "admin-withdraw"
});

} catch (error) {
  console.error(
    "[ADMIN WITHDRAW NOTIFY]",
    error.name
  );
}

return res.json(committedResult);
});


/* ==========================================
   LIVESTREAM PRO
   DEVICE REGISTRATION PROTECTION V1.0
========================================== */

const LSP_REG_DEVICE_SECRET =
  process.env.LSP_REG_DEVICE_SECRET || "";

const LSP_REG_COOKIE =
  "__Host-lsp_reg_device";

// Tối đa tài khoản trên mỗi mã thiết bị
const LSP_REG_MAX = 2;

// Tối đa tài khoản trên mỗi IP trong 24h
const LSP_REG_IP_MAX = 6;

const LSP_REG_DAY = 86400000;

const LSP_REG_FILE = path.join(
  path.dirname(USERS_FILE),
  "lsp-registration-devices.json"
);


/* ==========================================
   DEVICE HASH
========================================== */

function lspRegHash(value) {

  if (LSP_REG_DEVICE_SECRET.length < 32) {
    throw new Error("REG_DEVICE_SECRET_MISSING");
  }

  return crypto
    .createHmac("sha256", LSP_REG_DEVICE_SECRET)
    .update(value)
    .digest("hex");
}


/* ==========================================
   VERIFY SIGNED DEVICE COOKIE
========================================== */

function lspRegToken(req) {

  const match = String(
    req.headers.cookie || ""
  ).match(
    /(?:^|;\s*)__Host-lsp_reg_device=([a-f0-9]{64})\.([a-f0-9]{64})(?:;|$)/
  );

  if (!match) return null;

  const expected = lspRegHash(
    "cookie:" + match[1]
  );

  if (
    !crypto.timingSafeEqual(
      Buffer.from(match[2], "hex"),
      Buffer.from(expected, "hex")
    )
  ) {
    return null;
  }

  return match[1];
}


/* ==========================================
   REGISTRATION DEVICE CONTEXT
========================================== */

function lspRegContext(req) {

  const id = lspRegToken(req);

  if (!id) return null;

  // Sử dụng IP đã xác thực qua Cloudflare
  const ip = lspIDSClientIp(req);

  return {

    device: lspRegHash("device:" + id),

    ipHash: ip
      ? lspRegHash("ip:" + ip)
      : null

  };

}


/* ==========================================
   LOAD REGISTRATION DATABASE
========================================== */




/* ==========================================
   LSP STORAGE INTEGRITY V1.0D.3
   REGISTRATION RESERVATION RECOVERY
========================================== */

function lspRegLoad() {

  let rows;


  /* LOAD REGISTRATION DATABASE */

  try {

    rows = JSON.parse(

      fs.readFileSync(
        LSP_REG_FILE,
        "utf8"
      )

    );

  } catch (error) {

    if (error.code === "ENOENT") {

      return [];

    }

    throw error;

  }


  /* VALIDATE LEGACY AND PENDING RECORDS */

  const hashPattern = /^[a-f0-9]{64}$/;

  const idPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  const uidPattern =
    /^[a-zA-Z0-9_]{6,256}$/;


  if (

    !Array.isArray(rows) ||

    rows.some(row =>

      !row ||

      typeof row !== "object" ||

      Array.isArray(row) ||

      typeof row.device !== "string" ||

      !hashPattern.test(row.device) ||

      !Number.isSafeInteger(row.at) ||

      row.at <= 0 ||

      !(

        row.ipHash === null ||

        (

          typeof row.ipHash === "string" &&

          hashPattern.test(row.ipHash)

        )

      ) ||

      !(

        row.state === undefined ||

        (

          row.state === "pending" &&

          typeof row.uid === "string" &&

          uidPattern.test(row.uid) &&

          row.uid !== "__proto__" &&

          typeof row.registrationId === "string" &&

          idPattern.test(row.registrationId)

        )

      )

    )

  ) {

    throw new Error(
      "REG_DEVICE_STORE_INVALID"
    );

  }


  /* FIND INCOMPLETE REGISTRATIONS */

  const pending = rows.filter(

    row => row.state === "pending"

  );


  if (!pending.length) {

    return rows;

  }


  /* REJECT AMBIGUOUS PENDING RECORDS */

  if (

    new Set(
      pending.map(row => row.uid)
    ).size !== pending.length ||

    new Set(
      pending.map(row => row.registrationId)
    ).size !== pending.length

  ) {

    throw new Error(
      "REG_PENDING_DUPLICATE"
    );

  }


  /* ======================================
     READ AUTHORITATIVE ACCOUNT STORAGE

     Never release a reservation based on
     missing or corrupted users.json.
  ====================================== */

  const users = JSON.parse(

    fs.readFileSync(
      USERS_FILE,
      "utf8"
    )

  );


  if (

    !users ||

    typeof users !== "object" ||

    Array.isArray(users) ||

    Object.values(users).some(account =>

      !account ||

      typeof account !== "object" ||

      !account.profile ||

      typeof account.profile !== "object"

    )

  ) {

    throw new Error(
      "REG_RECOVERY_USERS_INVALID"
    );

  }


  /* RECONCILE PENDING RESERVATIONS */

  const recovered = [];


  for (const row of rows) {


    // Preserve all existing committed records.

    if (row.state !== "pending") {

      recovered.push(row);

      continue;

    }


    const account = Object.hasOwn(
      users,
      row.uid
    )

      ? users[row.uid]

      : null;


    /* VERIFY ACCOUNT TRANSACTION ID */

    if (

      account &&

      (

        account.registrationId !== row.registrationId ||

        account.profile?.uid !== row.uid

      )

    ) {

      throw new Error(

        "REG_RECOVERY_ACCOUNT_CONFLICT"

      );

    }


    /* COMMITTED OR CONSERVATIVELY RETAINED SLOT */

    if (

      account ||

      lspDeletionTombstones.has(row.uid) ||

      readAccountDeleteRequest(row.uid)

    ) {

      recovered.push({

        device: row.device,

        ipHash: row.ipHash,

        at: row.at

      });

    }


    // If account never committed and has no
    // deletion evidence, release its reservation.

  }


  /* ACCOUNT DIRECTORY DURABILITY BARRIER */

  const dir = fs.openSync(

    path.dirname(USERS_FILE),

    "r"

  );


  try {

    fs.fsyncSync(dir);

  } finally {

    fs.closeSync(dir);

  }


  /* ATOMICALLY SAVE RECONCILED RECORDS */

  lspRegSave(recovered);

  return recovered;

}

/* ==========================================
   ATOMIC REGISTRATION DATABASE SAVE
========================================== */

function lspRegSave(rows) {

  const tmp =
    LSP_REG_FILE +
    "." +
    crypto.randomUUID() +
    ".tmp";

  let fd;

  try {

    fd = fs.openSync(tmp, "wx", 0o600);

    fs.writeFileSync(
      fd,
      JSON.stringify(rows),
      "utf8"
    );

    fs.fsyncSync(fd);
    fs.closeSync(fd);

    fd = undefined;

    fs.renameSync(tmp, LSP_REG_FILE);

    const dir = fs.openSync(
      path.dirname(LSP_REG_FILE),
      "r"
    );

    try {
      fs.fsyncSync(dir);
    } finally {
      fs.closeSync(dir);
    }

  } finally {

    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {}
    }

    try {
      fs.unlinkSync(tmp);
    } catch {}

  }

}


/* ==========================================
   DEVICE & NETWORK REGISTRATION LIMIT
========================================== */

function lspRegLimit(rows, ctx, now) {

  const deviceCount = rows.filter(
    row => row.device === ctx.device
  ).length;

  if (deviceCount >= LSP_REG_MAX) {
    return "DEVICE_ACCOUNT_LIMIT";
  }

  const networkCount = rows.filter(
    row =>
      ctx.ipHash &&
      row.ipHash === ctx.ipHash &&
      row.at > now - LSP_REG_DAY
  ).length;

  if (
    ctx.ipHash &&
    networkCount >= LSP_REG_IP_MAX
  ) {
    return "NETWORK_REGISTRATION_LIMIT";
  }

  return null;

}


/* ==========================================
   ISSUE SECURE DEVICE COOKIE
========================================== */

app.post("/api/register-device", (req, res) => {

  res.set("Cache-Control", "no-store");

if (
    !isLspAllowedOrigin(req.get("origin")) &&
    !lspNativeAccountPolicy.isRegistrationRequest(
        req,
        LSP_NATIVE_ACCOUNT_ENABLED
    )
) {
    return res.status(403).json({
      error: "invalid"
    });
  }

  try {

    const id =
      lspRegToken(req) ||
      crypto.randomBytes(32).toString("hex");

    const token =
      id + "." + lspRegHash("cookie:" + id);

    res.cookie(LSP_REG_COOKIE, token, {

      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",

      maxAge: 365 * LSP_REG_DAY

    });

    return res.json({
      ok: true
    });

  } catch (err) {

    console.error(
      "[REG DEVICE]",
      err.message
    );

    return res.status(503).json({
      error: "REGISTRATION_UNAVAILABLE"
    });

  }

});


/* ==========================================
   SECURE ACCOUNT REGISTRATION V2.0
========================================== */

app.post("/api/register", async (req, res) => {

  lspDeletionAsyncInFlight++;

  res.set("Cache-Control", "no-store");

  try {

    /* ================================
       01. VERIFY REQUEST ORIGIN
    ================================ */

   if (
    !isLspAllowedOrigin(req.get("origin")) &&
    !lspNativeAccountPolicy.isRegistrationRequest(
        req,
        LSP_NATIVE_ACCOUNT_ENABLED
    )
) {

      return res.status(403).json({
        error: "invalid"
      });

    }


    /* ================================
       02. VERIFY DEVICE
    ================================ */

    const ctx = lspRegContext(req);

    if (!ctx) {

      return res.status(403).json({
        error: "DEVICE_REQUIRED"
      });

    }


    /* ================================
       03. VALIDATE REGISTRATION
    ================================ */

    const {
      username,
      password,
      securityCode
    } = req.body || {};

    if (!username || !password || !securityCode) {

      return res.status(400).json({
        error: "missing"
      });

    }

if (
  typeof username !== "string" ||
  !/^[a-zA-Z0-9_]{6,256}$/.test(username) ||
  username === "__proto__" ||
  typeof password !== "string" ||
  typeof securityCode !== "string"
) {

  return res.status(400).json({
    error: "invalid"
  });

}

/* ==========================================
   SECURITY CODE NUMERIC VALIDATION V1.0
========================================== */

if (
  securityCode.length < 6 ||
  securityCode.length > 72 ||
  /[^0-9]/.test(securityCode)
) {

  return res.status(400).json({
    error: "INVALID_SECURITY_CODE"
  });

}


    /* ================================
       04. EARLY DEVICE LIMIT CHECK
    ================================ */

    let limit = lspRegLimit(
      lspRegLoad(),
      ctx,
      Date.now()
    );

    if (limit) {

      return res.status(429).json({
        error: limit
      });

    }


    /* ================================
       05. PREVENT DUPLICATE ACCOUNT
    ================================ */

if (
  Object.hasOwn(loadUsers(), username) ||
  readAccountDeleteRequest(username) ||
  lspDeletionTombstones.has(username)
) {

      return res.json({
        error: "exists"
      });

    }


    /* ================================
       06. PASSWORD SECURITY
    ================================ */

    const hash =
      await bcrypt.hash(password, 10);

    const secHash =
      await bcrypt.hash(securityCode, 10);


    /* ================================
       07. RELOAD ACCOUNT DATABASE
    ================================ */

    const db = loadUsers();

if (
  Object.hasOwn(db, username) ||
  readAccountDeleteRequest(username) ||
  lspDeletionTombstones.has(username)
) {

      return res.json({
        error: "exists"
      });

    }


    /* ================================
       08. FINAL DEVICE LIMIT CHECK
       Prevent concurrent registration
    ================================ */

    const now = Date.now();

    const rows = lspRegLoad();

    limit = lspRegLimit(rows, ctx, now);

    if (limit) {

      return res.status(429).json({
        error: limit
      });

    }


    /* ================================
       09. REMOVE EXPIRED IP HASHES
    ================================ */

    for (const row of rows) {

      if (row.at <= now - LSP_REG_DAY) {
        row.ipHash = null;
      }

    }


    /* ================================
       10. RESERVE DEVICE ACCOUNT SLOT
    ================================ */

/* CREATE DURABLE REGISTRATION ID */

const registrationId = crypto.randomUUID();


/* PERSIST PENDING DEVICE RESERVATION */

rows.push({

  device: ctx.device,

  ipHash: ctx.ipHash,

  at: now,

  state: "pending",

  uid: username,

  registrationId

});


lspRegSave(rows);


    /* ================================
       11. CREATE ACCOUNT
    ================================ */

db[username] = {

  registrationId,

  password: hash,

  securityCode: secHash,

      profile: {

        uid: username,

        name: "User",

        avatar: DEFAULT_AVATAR,

        cover: "",

        bio: "",

        coins: 0,

        coinDeposit: 0,

        level: 1,

        exp: 0,

        coinSent: 0,

        coinReceived: 0,

        showTopName: false

      }

    };


    /* ================================
       12. COMMIT ACCOUNT
    ================================ */

/* ==========================================
   LSP STORAGE INTEGRITY V1.0D.4
   DURABLE REGISTRATION COMMIT
========================================== */

/* REQUIRE FRESH ACCOUNT SNAPSHOT */

saveUsers(db, true, true);


/* FINALIZE DEVICE RESERVATION */

try {

  lspRegLoad();

} catch (error) {

  // Account has committed.
  // Reservation is retained for later recovery.

  console.error(

    "[REGISTRATION] Reservation reconciliation pending:",

    error.message

  );

}


return res.json({

  ok: true

});


  } catch (err) {

    console.error(
      "[REGISTRATION]",
      err.message
    );

    return res.status(503).json({
      error: "REGISTRATION_UNAVAILABLE"
    });

  } finally {

    lspDeletionAsyncInFlight--;

  }

});

app.post("/api/prelogin", async (req,res)=>{
  lspDeletionAsyncInFlight++;
  try {

  const { username, password } = req.body;
  const db = loadUsers();

  const acc = db[username];

 if (!acc) {

  securityIDS.record(

    "LOGIN_FAILED",

    lspIDSClientIp(req)

  );

  return res.json({
    ok: false
  });

}



if (acc.profile?.accountBlocked) {
  return res.status(403).json({
    error: "blocked",
    message: "Your account has been locked"
  });
}


  const ok = await bcrypt.compare(String(password), acc.password);

  if (!ok) {

  securityIDS.record(

    "LOGIN_FAILED",

    lspIDSClientIp(req)

  );

  return res.json({
    ok: false
  });

}

  // Đúng user + pass → cho phép nhập mã bảo mật
  res.json({ ok:true });

  } finally { lspDeletionAsyncInFlight--; }
});





/* ==========================================
   MONSTER HUNTER - VERIFIED LOGIN SESSION
========================================== */

const MH_SESSION_SECRET =
  process.env.MH_SESSION_SECRET || "";

const MH_SESSION_COOKIE = "mh_session";

function mhSessionSign(value) {
  return crypto
    .createHmac("sha256", MH_SESSION_SECRET)
    .update(value)
    .digest("hex");
}

function mhIssueSession(res, uid) {
  if (MH_SESSION_SECRET.length < 32) return;

  const payload = Buffer.from(
    JSON.stringify({
      uid: String(uid),
      exp: Date.now() + 7 * 86400000
    })
  ).toString("base64url");

  const token = payload + "." + mhSessionSign(payload);

  res.cookie(MH_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 86400000
  });
}

function mhVerifiedUid(cookieHeader) {
  if (MH_SESSION_SECRET.length < 32) return null;

  try {
    const cookies = String(cookieHeader || "")
      .split(";")
      .map(x => x.trim());

    const entry = cookies.find(x =>
      x.startsWith(MH_SESSION_COOKIE + "=")
    );

    if (!entry) return null;

    const token = entry.slice(
      MH_SESSION_COOKIE.length + 1
    );

    const dot = token.lastIndexOf(".");
    if (dot < 0) return null;

    const payload = token.slice(0, dot);
    const signature = token.slice(dot + 1);
    const expected = mhSessionSign(payload);

    const a = Buffer.from(signature, "hex");
    const b = Buffer.from(expected, "hex");

    if (a.length !== b.length ||
        !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const data = JSON.parse(
      Buffer.from(payload, "base64url")
        .toString("utf8")
    );

    if (!data.uid || Date.now() >= data.exp) {
      return null;
    }

    return String(data.uid);
  } catch {
    return null;
  }
}




app.post("/api/login", async (req,res)=>{
  lspDeletionAsyncInFlight++;
  try {

  const {
    username,
    password,
    securityCode,
    trustedToken
  } = req.body;

  const db = loadUsers();

  const acc = db[username];




 if (!acc) {

  securityIDS.record(

    "LOGIN_FAILED",

    lspIDSClientIp(req)

  );

  return res.json({
    error: "invalid"
  });

}

    // 🚫 USER BỊ KHOÁ → KHÔNG CHO LOGIN
if (acc.profile?.accountBlocked) {

  return res.status(403).json({
    error: "blocked",
    message: "Your account has been locked"
  });
}



 const okPass = await bcrypt.compare(String(password), acc.password);


// ==========================================
// VERIFY SECURITY CODE OR TRUSTED DEVICE
// ==========================================

let okSec = false;

let verifiedBySecurityCode = false;

// 1. Verify the actual security code
if (
  typeof securityCode === "string" &&
  securityCode.length > 0 &&
  typeof acc.securityCode === "string"
) {

  okSec = await bcrypt.compare(
    securityCode,
    acc.securityCode
  );
 verifiedBySecurityCode = okSec;
}

// 2. Verify a previously trusted device
if (
  !okSec &&
  typeof trustedToken === "string" &&
  trustedToken.length >= 32 &&
  acc.trusted &&
  Object.prototype.hasOwnProperty.call(
    acc.trusted,
    trustedToken
  )
) {
  const expiresAt = Number(
    acc.trusted[trustedToken]
  );

  okSec =
    Number.isFinite(expiresAt) &&
    expiresAt > Date.now();
}



if (!okPass || !okSec) {

  securityIDS.record(

    "LOGIN_FAILED",

    lspIDSClientIp(req)

  );

  return res.json({
    error: "invalid"
  });

}

/* ==========================================
   REVALIDATE ACCOUNT BEFORE LOGIN
========================================== */

const latestDb = loadUsers();

const latest = latestDb[username];


if (

  !latest?.profile ||

  latest.profile.accountBlocked ||

  latest.password !== acc.password ||

  latest.securityCode !== acc.securityCode ||

  latest.authVersion !== acc.authVersion

) {

  return res.status(403).json({

    error: "blocked",

    message:
      "Account unavailable. Sign in again."

  });

}


/* ==========================================
   ACCOUNT DELETION CHECK
========================================== */

const deletion =
  readAccountDeleteRequest(username);


if (

  deletion?.stage === "ready" ||

  deletion?.status === "completed"

) {

  return res.status(403).json({

    error: "blocked",

    message:
      "Account deletion is being processed."

  });

}


/* ==========================================
   REVALIDATE TRUSTED TOKEN
========================================== */

if (

  !verifiedBySecurityCode &&

  !(
    Number(
      latest.trusted?.[trustedToken]
    ) > Date.now()
  )

) {

  return res.json({

    error: "invalid"

  });

}


/* ==========================================
   CREATE TRUSTED DEVICE TOKEN
========================================== */

const trusted = crypto
  .randomBytes(24)
  .toString("hex");

latest.trusted ||= {};

latest.trusted[trusted] =

  Date.now() +

  30 * 24 * 60 * 60 * 1000;


saveUsers(latestDb);



if (SPIRIT_SECRET && SPIRIT_SECRET.length >= 32) {
  const spiritSession = spiritCreateSession(username);

  res.setHeader("Set-Cookie",
    `lsp_spirit_sid=${spiritSession}; ` +
    "HttpOnly; Secure; SameSite=Lax; Path=/; " +
    "Max-Age=604800"
  );
}



res.json({
  ok: true,

profile: {

  ...latest.profile,

  cover: normalizeCover(
    latest.profile.cover
  ),

  role: latest.role || "user",

  roles: latest.roles || []

},

  trustedToken: trusted
});


  } finally { lspDeletionAsyncInFlight--; }
});

app.post("/api/check-trusted", (req,res)=>{
  const { username, trustedToken } = req.body;
  const db = loadUsers();
  const acc = db[username];



  if(!acc || !acc.trusted) return res.json({ ok:false });

  const exp = acc.trusted[trustedToken];
  if(!exp || exp < Date.now()){
    delete acc.trusted[trustedToken];
    saveUsers(db);
    return res.json({ ok:false });
  }

  res.json({ ok:true });
});



/* ==========================================
   SECURE PUBLIC / PRIVATE PROFILE
========================================== */

app.get("/api/me/:uid", (req, res) => {

  res.setHeader("Cache-Control", "no-store");

  try {

    const identity =
      securityAuth.getIdentity(
        req.headers.cookie
      );

    const targetUid =
      String(req.params.uid || "");

    const viewerUid =
      identity?.uid || null;

    const db = loadUsers();

    if (!Object.hasOwn(db, targetUid)) {

      return res.status(404).json({
        error: "User not found"
      });

    }

    const target = db[targetUid];

    if (!target?.profile) {

      return res.status(404).json({
        error: "User not found"
      });

    }

    const profile = target.profile;

    /* ======================================
       BLOCK CHECK
    ====================================== */

    if (viewerUid && db[viewerUid]?.profile) {

      const viewer =
        db[viewerUid].profile;

      const blockedByMe =
        (viewer.blockedUsers || [])
          .includes(targetUid);

      const blockedByTarget =
        (profile.blockedUsers || [])
          .includes(viewerUid);

      if (blockedByMe || blockedByTarget) {

        return res.status(403).json({
          error: "blocked"
        });

      }

    }

    /* ======================================
       OWN PROFILE
    ====================================== */

    if (
      identity &&
      identity.uid === targetUid
    ) {

      return res.json({

        profile: {

       ...profile,

cover: normalizeCover(profile.cover),

role: target.role || "user",

          roles: target.roles || []

        }

      });

    }

    /* ======================================
       PUBLIC PROFILE ONLY
    ====================================== */

    return res.json({

      profile: {

        uid: targetUid,

        name: profile.name || "User",

        avatar: profile.avatar || "",

        cover: normalizeCover(profile.cover),

        bio: profile.bio || "",

        level: profile.level || 1,

        verified: Boolean(profile.verified)

      }

    });

  } catch {

    return res.status(503).json({
      error: "PROFILE_UNAVAILABLE"
    });

  }

});




/* ==========================================
   LIVESTREAM PRO - PAYMENT GATEWAY
========================================== */

const CARD_TOPUP_PACKAGES = Object.freeze([
  { id:"p1", amountVnd:10000, diamonds:20 },
  { id:"p2", amountVnd:20000, diamonds:50 },
  { id:"p3", amountVnd:50000, diamonds:130 },
  { id:"p4", amountVnd:100000, diamonds:250 },
  { id:"p5", amountVnd:200000, diamonds:500 },
  { id:"p6", amountVnd:500000, diamonds:1250 },
  { id:"p7", amountVnd:1000000, diamonds:2500 },
  { id:"p8", amountVnd:2000000, diamonds:5000 },
  { id:"p9", amountVnd:5000000, diamonds:12500 },
  { id:"p10", amountVnd:10000000, diamonds:25000 }
]);

const PG_MERCHANT_ID =
  process.env.SEPAY_PG_MERCHANT_ID || "";

const PG_SECRET_KEY =
  process.env.SEPAY_PG_SECRET_KEY || "";

const PG_IPN_SECRET =
  process.env.SEPAY_PG_IPN_SECRET || "";

const PG_MODE =
  process.env.SEPAY_PG_MODE === "production"
    ? "production"
    : "sandbox";

const PG_PUBLIC_URL = LSP_PUBLIC_URL;

const PG_ORDERS_FILE = path.join(
  "/opt/render/project/data",
  "lsp_pg_orders.json"
);

function pgConfigured() {
  return Boolean(
    PG_MERCHANT_ID &&
    PG_SECRET_KEY &&
    PG_IPN_SECRET &&
    /^https:\/\/[^/?#]+$/i.test(PG_PUBLIC_URL)
  );
}

function pgLoadOrders() {
  if (!fs.existsSync(PG_ORDERS_FILE)) return {};

  const data = JSON.parse(
    fs.readFileSync(PG_ORDERS_FILE, "utf8")
  );

  if (!data || Array.isArray(data) ||
      typeof data !== "object") {
    throw new Error("Invalid payment ledger.");
  }

  return data;
}

/* ==========================================
   STORAGE ENGINE V1.3A.4D.1
   PAYMENT WRITE VERSION PROTECTION
========================================== */

/* LSP PAYMENT DURABLE ATOMIC STORAGE V1 */

function pgAtomicSave(filename, data) {

  if (filename === USERS_FILE) {
    return saveUsers(data, true);
  }

  if (filename !== PG_ORDERS_FILE) {
    throw new Error("INVALID_PAYMENT_STORAGE_TARGET");
  }

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new Error("INVALID_PAYMENT_LEDGER");
  }

  const temp =
    filename + "." + crypto.randomUUID() + ".tmp";

  let fd;

  /* LSP FINANCIAL POST-RENAME GUARD V1 */
  let renamed = false;

  try {

    fd = fs.openSync(temp, "wx", 0o600);

    fs.writeFileSync(
      fd,
      JSON.stringify(data, null, 2),
      "utf8"
    );

    fs.fsyncSync(fd);

    fs.closeSync(fd);

    fd = undefined;

    fs.renameSync(temp, filename);

    renamed = true;

    const parent = fs.openSync(
      path.dirname(filename),
      "r"
    );

    try {

      fs.fsyncSync(parent);

    } finally {

      fs.closeSync(parent);

    }

  } catch (error) {

    if (renamed) {

      console.error(
        "[PAYMENT STORAGE] Post-rename durability uncertain; stopping"
      );

      process.exit(1);

    }

    throw error;

  } finally {

    if (fd !== undefined) {

      try {
        fs.closeSync(fd);
      } catch {}

    }

    try {
      fs.unlinkSync(temp);
    } catch {}

  }

}

function pgVerifySecret(actual, expected) {

  const a = Buffer.from(String(actual || ""));
  const b = Buffer.from(String(expected || ""));

  return a.length > 0 &&
    a.length === b.length &&
    crypto.timingSafeEqual(a, b);
}

/* ==========================================
   PAYMENT PACKAGES
========================================== */

app.get("/api/card-topup/packages", (req, res) => {

  res.set("Cache-Control", "no-store");

  res.json({
    ok: true,
    enabled: pgConfigured(),
    packages: CARD_TOPUP_PACKAGES
  });

});

/* ==========================================
   CREATE PAYMENT
========================================== */

const pgCreateAttempts = new Map();

/* ==========================================
   NATIVE PAYMENT CHECKOUT TICKET V1.0
========================================== */

const pgNativeTickets = new Map();

const PG_NATIVE_TICKET_TTL = 120000;
const PG_NATIVE_TICKET_LIMIT = 2000;

function pgNativePruneTickets() {

  const now = Date.now();

  for (const [key, entry] of pgNativeTickets) {

    if (entry.expiresAt <= now) {
      pgNativeTickets.delete(key);
    }

  }
}

function pgNativeTicketHash(ticket) {

  return crypto
    .createHash("sha256")
    .update(ticket)
    .digest("hex");
}

function pgNativeCreateTicket(
  uid,
  invoice,
  checkoutUrl,
  fields
) {

  pgNativePruneTickets();

  const allowed = [
    "https://pay.sepay.vn/v1/init",
    "https://sandbox.pay.sepay.vn/v1/init"
  ];

  if (
    !uid ||
    !/^LSP[A-F0-9]{20}$/.test(invoice) ||
    !allowed.includes(checkoutUrl) ||
    !fields ||
    typeof fields !== "object" ||
    Array.isArray(fields)
  ) {
    throw new Error("INVALID_NATIVE_CHECKOUT");
  }

  if (
    pgNativeTickets.size >= PG_NATIVE_TICKET_LIMIT
  ) {
    throw new Error("NATIVE_CHECKOUT_CAPACITY");
  }

  const ticket =
    crypto.randomBytes(32).toString("hex");

  pgNativeTickets.set(
    pgNativeTicketHash(ticket),
    Object.freeze({
      uid,
      invoice,
      checkoutUrl,
      fields: Object.freeze({ ...fields }),
      expiresAt:
        Date.now() + PG_NATIVE_TICKET_TTL
    })
  );

  return (
    "https://livestreampro.tv" +
    "/api/card-topup/native-checkout?ticket=" +
    ticket
  );
}

function pgNativeConsumeTicket(ticket) {

  if (
    typeof ticket !== "string" ||
    !/^[a-f0-9]{64}$/.test(ticket)
  ) {
    return null;
  }

  const key = pgNativeTicketHash(ticket);
  const entry = pgNativeTickets.get(key);

  if (!entry) return null;

  pgNativeTickets.delete(key);

  if (entry.expiresAt <= Date.now()) {
    return null;
  }

  return entry;
}

function pgNativeEscapeHTML(value) {

  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

app.post(
  "/api/card-topup/create",
  spiritAuth,
  async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {


    res.set("Cache-Control", "no-store");

    if (!pgConfigured()) {
      return res.status(503).json({
        ok: false,
        message: "Payment service unavailable."
      });
    }

/* ==========================================
   PAYMENT - DOMAIN SECURITY
========================================== */

const origin = req.get("origin") || "";

const nativePayment =
  lspNativeApiPolicy.isScopedWriteRequest(
    req,
    LSP_NATIVE_API_ENABLED
  );

if (
  !isLspAllowedOrigin(origin) &&
  !nativePayment
) {

  console.warn("[PAYMENT] Origin rejected", {
    origin: origin || "(missing)"
  });

  return res.status(403).json({
    ok: false,
    message: "Invalid request origin."
  });

}
    const uid = String(req.spiritUid || "");

    const pkg = CARD_TOPUP_PACKAGES.find(
      x => x.id === req.body?.packageId
    );

    const method = String(
      req.body?.paymentMethod || ""
    );


if (
  !uid ||
  !pkg ||
  method !== "CARD"
) {
  return res.status(400).json({
    ok: false,
    message: "Only card payments are supported."
  });
}


    const now = Date.now();

    const attempts = (
      pgCreateAttempts.get(uid) || []
    ).filter(t => now - t < 60000);

    if (attempts.length >= 5) {
      return res.status(429).json({
        ok: false,
        message: "Too many payment attempts."
      });
    }

    attempts.push(now);
    pgCreateAttempts.set(uid, attempts);

    try {

      // Official SDK generates the signed checkout fields.
      const { SePayPgClient } =
        await import("sepay-pg-node");

      const client = new SePayPgClient({
        env: PG_MODE,
        merchant_id: PG_MERCHANT_ID,
        secret_key: PG_SECRET_KEY
      });

      const invoice =
        "LSP" +
        crypto.randomBytes(10)
          .toString("hex")
          .toUpperCase();

      const orders = pgLoadOrders();

      orders[invoice] = {
        uid,
        packageId: pkg.id,
        amountVnd: pkg.amountVnd,
        diamonds: pkg.diamonds,
        method,
        status: "pending",
        createdAt: now
      };

      pgAtomicSave(PG_ORDERS_FILE, orders);

      const returnUrl =
        PG_PUBLIC_URL + "/api/card-topup/return";

      const fields =
        client.checkout.initOneTimePaymentFields({
          operation: "PURCHASE",
          payment_method: method,
          order_invoice_number: invoice,
          order_amount: pkg.amountVnd,
          currency: "VND",
          order_description:
            "Livestream Pro Topup " + invoice,
          customer_id: uid,
          success_url:
            returnUrl + "?result=success&invoice=" + invoice,
          error_url:
            returnUrl + "?result=error&invoice=" + invoice,
          cancel_url:
            returnUrl + "?result=cancel&invoice=" + invoice
        });

const checkoutUrl =
  client.checkout.initCheckoutUrl();

if (nativePayment) {

  const nativeCheckoutUrl =
    pgNativeCreateTicket(
      uid,
      invoice,
      checkoutUrl,
      fields
    );

  return res.json({
    ok: true,
    invoice,
    nativeCheckoutUrl
  });
}

return res.json({
  ok: true,
  invoice,
  checkoutUrl,
  fields
});
    } catch (error) {

      console.error("[PAYMENT CREATE]", error.message);

      return res.status(500).json({
        ok: false,
        message: "Unable to create payment."
      });

    }
  
  } finally { lspDeletionAsyncInFlight--; }
}
);



/* ==========================================
   NATIVE PAYMENT - EXTERNAL CHECKOUT
========================================== */

app.get(
  "/api/card-topup/native-checkout",
  (req, res) => {

    res.set({
      "Cache-Control": "no-store, private",
      "Pragma": "no-cache",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy":
        "default-src 'none'; " +
        "form-action https://pay.sepay.vn " +
        "https://sandbox.pay.sepay.vn; " +
        "base-uri 'none'; " +
        "frame-ancestors 'none'"
    });


    /* Prevent automatic ticket consumption */

if (req.method === "HEAD") {
  return res.status(405).send("");
}

const purpose = [
  req.headers?.["purpose"],
  req.headers?.["sec-purpose"],
  req.headers?.["x-purpose"],
  req.headers?.["x-moz"]
].filter(Boolean).join(" ").toLowerCase();

if (/prefetch|prerender|preview/.test(purpose)) {
  return res.status(403).send(
    "Automatic checkout preview denied."
  );
}


    const entry =
      pgNativeConsumeTicket(req.query.ticket);

    if (!entry) {

      return res.status(410).send(
        "Payment link expired or already used. " +
        "Please return to LivestreamPro."
      );

    }

    try {

      const order =
        pgLoadOrders()[entry.invoice];

      const users = loadUsersReadOnly();

      const account = users[entry.uid];

      if (
        !order ||
        order.uid !== entry.uid ||
        order.status !== "pending" ||
        !account?.profile ||
        account.profile.accountBlocked ||
        lspDeletionTombstones.has(entry.uid)
      ) {

        return res.status(403).send(
          "Payment unavailable."
        );

      }

      const inputs = Object.entries(
        entry.fields
      ).map(([name, value]) => {

        return (
          '<input type="hidden" name="' +
          pgNativeEscapeHTML(name) +
          '" value="' +
          pgNativeEscapeHTML(value) +
          '">'
        );

      }).join("");

      return res.status(200).type("html").send(
        '<!doctype html>' +
        '<html lang="en">' +
        '<head>' +
        '<meta charset="utf-8">' +
        '<meta name="viewport" ' +
        'content="width=device-width,initial-scale=1">' +
        '<title>LivestreamPro Payment</title>' +
        '</head>' +
        '<body>' +
        '<h2>LivestreamPro Secure Payment</h2>' +
        '<p>Invoice: ' +
        pgNativeEscapeHTML(entry.invoice) +
        '</p>' +
        '<p>Amount: ' +
        pgNativeEscapeHTML(order.amountVnd) +
        ' VND</p>' +
        '<form method="POST" action="' +
        pgNativeEscapeHTML(entry.checkoutUrl) +
        '">' +
        inputs +
        '<button type="submit">' +
        'Continue to SePay' +
        '</button>' +
        '</form>' +
        '</body></html>'
      );

    } catch (error) {

      console.warn(
        "[NATIVE PAYMENT CHECKOUT]",
        error.message
      );

      return res.status(503).send(
        "Payment temporarily unavailable."
      );

    }
  }
);


/* ==========================================
   PAYMENT IPN - SEPAY
========================================== */

app.post("/api/card-topup/ipn", (req, res) => {

  res.set("Cache-Control", "no-store");

  if (!pgConfigured()) {
    return res.status(503).json({
      success: false
    });
  }

  if (!pgVerifySecret(
    req.headers["x-secret-key"],
    PG_IPN_SECRET
  )) {
    return res.status(401).json({
      success: false
    });
  }

  const payload = req.body || {};

  if (payload.notification_type !== "ORDER_PAID") {
    return res.json({ success: true });
  }

  const remoteOrder = payload.order || {};
  const txn = payload.transaction || {};

  const invoice = String(
    remoteOrder.order_invoice_number || ""
  );

  if (!/^LSP[A-F0-9]{20}$/.test(invoice)) {
    return res.status(400).json({
      success: false
    });
  }

  try {

    const orders = pgLoadOrders();
    const order = orders[invoice];

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Unknown order."
      });
    }

    const orderAmount = Number(
      remoteOrder.order_amount
    );

    const paidAmount = Number(
      txn.transaction_amount
    );

    const paymentValid =
      remoteOrder.order_status === "CAPTURED" &&
      remoteOrder.order_currency === "VND" &&
      txn.transaction_status === "APPROVED" &&
      txn.transaction_type === "PAYMENT" &&
      txn.transaction_currency === "VND" &&
      Number.isSafeInteger(orderAmount) &&
      Number.isSafeInteger(paidAmount) &&
      orderAmount === order.amountVnd &&
      paidAmount === order.amountVnd &&
      (!txn.payment_method ||
        txn.payment_method === order.method);

    if (!paymentValid) {
      return res.status(422).json({
        success: false,
        message: "Payment validation failed."
      });
    }

    // Sandbox must never credit real wallets.
    if (PG_MODE !== "production") {

      orders[invoice] = {
        ...order,
        status: "sandbox_confirmed",
        confirmedAt: Date.now()
      };

      pgAtomicSave(PG_ORDERS_FILE, orders);

      return res.json({ success: true });
    }

    const users = loadUsers();
    const user = users[order.uid];

    if (!user?.profile) {
      return res.status(409).json({
        success: false,
        message: "User unavailable."
      });
    }

/* LSP PAYMENT RECEIPT VALIDATION V1 */

const rawTransactionId =
  txn.transaction_id ?? txn.id;

const providerTransactionId =
  typeof rawTransactionId === "string"
    ? rawTransactionId
    : Number.isSafeInteger(rawTransactionId) &&
      rawTransactionId > 0
      ? String(rawTransactionId)
      : "";

if (
  !providerTransactionId ||
  providerTransactionId.length > 128 ||
  /[\s\x00-\x1f\x7f]/.test(providerTransactionId)
) {
  return res.status(422).json({
    success: false,
    message: "Invalid provider transaction."
  });
}

const storedReceipts =
  user.profile.creditedPaymentInvoices;

if (
  storedReceipts !== undefined &&
  (
    !storedReceipts ||
    typeof storedReceipts !== "object" ||
    Array.isArray(storedReceipts)
  )
) {
  return res.status(409).json({
    success: false,
    message: "Invalid payment receipt storage."
  });
}

const receipts = storedReceipts ?? {};

const alreadyCredited =
  Object.hasOwn(receipts, invoice);

const previousReceipt = receipts[invoice];

if (
  alreadyCredited &&
  (
    !previousReceipt ||
    typeof previousReceipt !== "object" ||
    Array.isArray(previousReceipt) ||
    !Number.isSafeInteger(previousReceipt.diamonds) ||
    previousReceipt.diamonds <= 0 ||
    previousReceipt.diamonds !== order.diamonds ||
    !Number.isSafeInteger(previousReceipt.at) ||
    previousReceipt.at <= 0 ||
    (
      previousReceipt.providerTransactionId !== undefined &&
      previousReceipt.providerTransactionId !==
        providerTransactionId
    )
  )
) {
  return res.status(409).json({
    success: false,
    message: "Payment receipt conflict."
  });
}

if (
  order.providerTransactionId &&
  order.providerTransactionId !== providerTransactionId
) {
  return res.status(409).json({
    success: false,
    message: "Payment transaction conflict."
  });
}

if (order.status === "paid" && !alreadyCredited) {
  return res.status(409).json({
    success: false,
    message: "Payment reconciliation required."
  });
}

/* LSP PAYMENT PROVIDER REPLAY GUARD V1 */

for (const [otherInvoice, otherOrder] of
  Object.entries(orders)) {

  if (
    otherInvoice !== invoice &&
    otherOrder?.providerTransactionId ===
      providerTransactionId
  ) {
    return res.status(409).json({
      success: false,
      message: "Provider transaction already used."
    });
  }
}

for (const [accountUid, account] of
  Object.entries(users)) {

  const accountReceipts =
    account?.profile?.creditedPaymentInvoices;

  if (accountReceipts === undefined) continue;

  if (
    !accountReceipts ||
    typeof accountReceipts !== "object" ||
    Array.isArray(accountReceipts)
  ) {
    return res.status(409).json({
      success: false,
      message: "Payment ledger reconciliation required."
    });
  }

  for (const [otherInvoice, receipt] of
    Object.entries(accountReceipts)) {

    if (
      otherInvoice === invoice &&
      accountUid === String(order.uid)
    ) {
      continue;
    }

    if (
      otherInvoice === invoice ||
      receipt?.providerTransactionId ===
        providerTransactionId
    ) {
      return res.status(409).json({
        success: false,
        message: "Payment receipt already used."
      });
    }
  }
}

if (!alreadyCredited) {

/* LSP PAYMENT IPN STRICT BALANCE V1 */

const balance = securityTransaction.parseBalance(
  user.profile.coins,
  order.uid
);

const deposit = securityTransaction.parseBalance(
  user.profile.coinDeposit,
  order.uid
);

if (
  balance === null ||
  deposit === null ||
  !securityTransaction.canCredit(
    balance,
    order.diamonds,
    order.uid
  ) ||
  !securityTransaction.canCredit(
    deposit,
    order.diamonds,
    order.uid
  )
) {
  return res.status(409).json({
    success: false,
    message: "Invalid wallet data."
  });
}

      user.profile.coins = balance + order.diamonds;
      user.profile.coinDeposit =
        deposit + order.diamonds;

user.profile.creditedPaymentInvoices = receipts;

receipts[invoice] = {
  diamonds: order.diamonds,
  providerTransactionId,
  at: Date.now()
};

      pgAtomicSave(USERS_FILE, users);
    }

    if (order.status !== "paid") {

      orders[invoice] = {
        ...order,
        status: "paid",
        paidAt: Date.now(),
providerTransactionId
      };

      pgAtomicSave(PG_ORDERS_FILE, orders);
    }

emitCoinUpdate(order.uid, users);

    return res.json({ success: true });

} catch (error) {

    /* ==========================================
       STORAGE ENGINE V1.3A.4D.1
       PAYMENT WRITE CONFLICT HANDLER
    ========================================== */

    if (
      error.code === "LSP_WRITE_VERSION_CONFLICT"
    ) {

      console.warn(
        "[PAYMENT WRITE CONFLICT]",
        error.kind
      );

      return res.status(503).json({

        success: false

      });

    }

    console.error(
      "[PAYMENT IPN]",
      error.message
    );

    return res.status(500).json({

      success: false

    });

}
});

/* ==========================================
   PAYMENT RETURN
========================================== */

app.get("/api/card-topup/return", (req, res) => {

  const result = [
    "success",
    "error",
    "cancel"
  ].includes(req.query.result)
    ? req.query.result
    : "unknown";

  const invoice = /^LSP[A-F0-9]{20}$/.test(
    String(req.query.invoice || "")
  )
    ? String(req.query.invoice)
    : "";

  // The return URL never credits diamonds.
  res.redirect(
    303,
    "/topup.html?payment=" +
      result +
      "&invoice=" +
      encodeURIComponent(invoice)
  );
});

/* ==========================================
   PAYMENT STATUS
========================================== */

app.get(
  "/api/card-topup/status/:id",
  spiritAuth,
  (req, res) => {

    res.set("Cache-Control", "no-store");

    try {

      const invoice = String(req.params.id);
      const order = pgLoadOrders()[invoice];

      if (
        !order ||
        order.uid !== String(req.spiritUid)
      ) {
        return res.status(404).json({
          ok: false,
          message: "Payment order not found."
        });
      }

      const users = loadUsers();

      const credited = Boolean(
        users[order.uid]?.profile
          ?.creditedPaymentInvoices?.[invoice]
      );

      return res.json({
        ok: true,
        invoice,
        status: credited ? "paid" : "pending",
        diamonds: order.diamonds,
        amountVnd: order.amountVnd
      });

    } catch (error) {

      return res.status(500).json({
        ok: false,
        message: "Unable to check payment status."
      });
    }
  }
);




// ===== API: DANH SÁCH ĐẠI LÝ NẠP COIN =====
app.get("/api/topup-agents", (req, res) => {
  const db = loadUsers();
  const list = [];

  for (const uid in db) {
    const acc = db[uid];

const roles = acc.roles || [];
const role  = acc.role;

if (
  !roles.includes("agent") &&
  role !== "agent"
) continue;



    const p = acc.profile || {};
    const bank = p.bank || {};

    list.push({
      uid,
      name: p.name || uid,
      avatar: normalizeAvatar(p.avatar),
      bank: bank.name || "",
      account: bank.account || "",
      owner: bank.owner || "",
      qr: bank.qr || "",
      online: activeUsers.has(uid)

    });
  }

  res.json({
    ok: true,
    agents: list
  });
});



app.get("/api/all-users", (req,res)=>{

  const db = loadUsersReadOnly();
  const list = [];

  for(const uid in db){
    const p = db[uid].profile || {};
    list.push({
      uid,
      name: p.name || uid,
      avatar: normalizeAvatar(p.avatar),
      cover: normalizeCover(p.cover),
      bio: p.bio || "",
      level: p.level || 1,
      role: db[uid].role || "user",
      verified: !!p.verified   // ⭐ thêm
    });
  }

  res.json(list);
});



 // ===== RESET / CHANGE PASSWORD =====


 /* ==========================================
   LIVESTREAM PRO
   CHANGE SECURITY CODE V1.0
========================================== */

app.post(

  "/api/change-security-code",

  securityAuth.requireAuth,

  async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {


    res.set("Cache-Control", "no-store");


    /* ======================================
       DOMAIN SECURITY
    ====================================== */

if (
    !isLspAllowedOrigin(req.get("origin") || "") &&
    !lspNativeAccountPolicy.isScopedWriteRequest(
        req,
        LSP_NATIVE_ACCOUNT_ENABLED
    )
) {

      return res.status(403).json({
        ok: false,
        message: "Invalid request origin."
      });

    }


    // UID FROM VERIFIED SESSION ONLY

    const uid = String(req.auth?.uid || "");

    if (!uid) {

      return res.status(401).json({
        ok: false,
        message: "Please sign in again."
      });

    }


    const {
      currentCode,
      newCode,
      confirmCode
    } = req.body || {};


    /* ======================================
       VALIDATE INPUT
    ====================================== */

if (

  typeof currentCode !== "string" ||

  typeof newCode !== "string" ||

  typeof confirmCode !== "string" ||

  !currentCode ||

  currentCode.length > 128 ||

  newCode.length < 6 ||

  newCode.length > 72 ||

  /[^0-9]/.test(newCode)

) {

      return res.status(400).json({

        ok: false,

        message: "New security code must contain 6 to 72 digits only."

      });

    }


    if (newCode !== confirmCode) {

      return res.status(400).json({

        ok: false,

        message: "Security codes do not match."

      });

    }


    if (currentCode === newCode) {

      return res.status(400).json({

        ok: false,

        message: "Please choose a different security code."

      });

    }


    try {

      /* ====================================
         LOAD ACCOUNT
      ==================================== */

      let db = loadUsers();

      let user = db[uid];


      if (!user?.profile) {

        return res.status(404).json({

          ok: false,

          message: "Account not found."

        });

      }


      if (user.profile.accountBlocked) {

        return res.status(403).json({

          ok: false,

          message: "Account is restricted."

        });

      }


      if (
        typeof user.securityCode !== "string"
      ) {

        return res.status(403).json({

          ok: false,

          message: "Security code is not configured."

        });

      }


      const originalHash = user.securityCode;


      /* ====================================
         VERIFY CURRENT SECURITY CODE
      ==================================== */

      const verification =

        await securityTransaction.verifySecurityCode(

          uid,

          currentCode,

          originalHash,

          (code, hash) =>
            bcrypt.compare(code, hash)

        );


      if (!verification.ok) {

        if (
          verification.error ===
          "INVALID_SECURITY_CODE"
        ) {

          securityIDS.record(

            "TRANSACTION_AUTH_FAILED",

            lspIDSClientIp(req)

          );

        }


        if (verification.retryAfter) {

          res.setHeader(

            "Retry-After",

            String(verification.retryAfter)

          );

        }


        const locked = [

          "SECURITY_CODE_LOCKED",

          "TRANSACTION_BUSY",

          "SECURITY_BUSY"

        ].includes(verification.error);


        return res.status(
          locked ? 429 : 403
        ).json({

          ok: false,

          error: verification.error,

          message: locked

            ? "Too many attempts. Please try again later."

            : "Current security code verification failed."

        });

      }


      /* ====================================
         PREVENT REUSING CURRENT CODE
      ==================================== */

      if (
        await bcrypt.compare(newCode, originalHash)
      ) {

        return res.status(400).json({

          ok: false,

          message: "Please choose a different security code."

        });

      }


      /* ====================================
         HASH NEW SECURITY CODE
      ==================================== */

      const newHash = await bcrypt.hash(
        newCode,
        10
      );


      /* ====================================
         REVALIDATE SESSION
      ==================================== */

      const identity =

        securityAuth.getIdentity(
          req.headers.cookie
        );


      if (

        !identity ||

        identity.uid !== uid ||

        identity.sessionId !== req.auth.sessionId

      ) {

        return res.status(401).json({

          ok: false,

          message: "Session expired. Please sign in again."

        });

      }


      /* ====================================
         RELOAD LATEST ACCOUNT DATA

         Avoid overwriting balances changed
         during asynchronous bcrypt operations.
      ==================================== */

      db = loadUsers();

      user = db[uid];


      if (

        !user?.profile ||

        user.profile.accountBlocked ||

        user.securityCode !== originalHash

      ) {

        return res.status(409).json({

          ok: false,

          message: "Account state changed. Please try again."

        });

      }


      /* ====================================
         UPDATE SECURITY CODE
      ==================================== */

     /* ==========================================
   STORAGE V1.3A.2 - PROTECTED MUTATION
========================================== */

user.securityCode = newHash;

user.securityCodeChangedAt = Date.now();

// Require fresh snapshot when pilot is enabled.

saveUsers(db, true);


      console.log(

        "[ACCOUNT SECURITY] Security code updated:",

        uid

      );


      return res.json({

        ok: true,

        message: "Security code updated successfully."

      });


} catch (error) {

  /* STORAGE V1.3A.2 */

  if (
    error.code === "LSP_WRITE_VERSION_CONFLICT"
  ) {

    return res.status(
      error.kind === "stale" ? 409 : 503
    ).json({

      ok: false,

      error: "ACCOUNT_STATE_CHANGED",

      message:
        "Account state changed. Please try again."

    });

  }

  console.error(

    "[CHANGE SECURITY CODE] Failed",

        error.name

      );


      return res.status(500).json({

        ok: false,

        message: "Unable to update security code."

      });

    }

  
  } finally { lspDeletionAsyncInFlight--; }
}

);


/* ==========================================
   LIVESTREAM PRO
   ACCOUNT DELETION REQUEST V1.0
========================================== */

const ACCOUNT_DELETE_DIR = path.join(

  path.dirname(USERS_FILE),

  "account-deletion-requests"

);

const accountDeleteAttempts = new Map();

const ACCOUNT_DELETE_WINDOW =
  15 * 60 * 1000;


/* ==========================================
   CLEAN EXPIRED ATTEMPTS
========================================== */

setInterval(() => {

  const now = Date.now();

  for (
    const [uid, state]
    of accountDeleteAttempts
  ) {

    if (now >= state.until) {

      accountDeleteAttempts.delete(uid);

    }

  }

}, 60000).unref();


/* ==========================================
   REQUEST FILE PATH
========================================== */

function accountDeletePath(uid) {

  const hash = crypto

    .createHash("sha256")

    .update(String(uid))

    .digest("hex");

  return path.join(
    ACCOUNT_DELETE_DIR,
    hash + ".json"
  );

}


/* ==========================================
   READ REQUEST
========================================== */

function readAccountDeleteRequest(uid) {

  try {

    const item = JSON.parse(

      fs.readFileSync(
        accountDeletePath(uid),
        "utf8"
      )

    );

    if (

      item.uid !== uid ||



     !["pending", "completed"].includes(item.status) ||

      typeof item.requestId !== "string"

    ) {

      throw new Error(
        "Invalid deletion record"
      );

    }

    return item;

  } catch (error) {

    if (error.code === "ENOENT") {

      return null;

    }

    throw error;

  }

}


/* ==========================================
   SAVE REQUEST - ATOMIC WRITE
========================================== */

function persistAccountDeleteRequest(uid) {

  fs.mkdirSync(
    ACCOUNT_DELETE_DIR,
    {
      recursive: true,
      mode: 0o700
    }
  );


  const target =
    accountDeletePath(uid);


  const item = {

    requestId: crypto.randomUUID(),

    uid,

    status: "pending",

    requestedAt: new Date().toISOString()

  };


  const temp =

    target +

    "." +

    crypto.randomUUID() +

    ".tmp";


  let fd;


  try {

    fd = fs.openSync(
      temp,
      "wx",
      0o600
    );

    fs.writeFileSync(
      fd,
      JSON.stringify(item, null, 2),
      "utf8"
    );

    fs.fsyncSync(fd);

    fs.closeSync(fd);

    fd = undefined;


    // Không ghi đè yêu cầu đã tồn tại

    try {

      fs.linkSync(temp, target);

    } catch (error) {

      if (error.code !== "EEXIST") {

        throw error;

      }

      return readAccountDeleteRequest(uid);

    }


    return item;


  } finally {

    if (fd !== undefined) {

      try {
        fs.closeSync(fd);
      } catch {}

    }

    try {
      fs.unlinkSync(temp);
    } catch {}

  }

}


/* ==========================================
   RESPONSE HELPER
========================================== */

function accountDeleteResponse(res, item) {

  return res.json({

    ok: true,

    status: item ? item.status : "none",

    ...(item ? {

      requestId: item.requestId,

      requestedAt: item.requestedAt

    } : {})

  });

}


/* ==========================================
   GET ACCOUNT DELETION STATUS
========================================== */

app.get(

  "/api/account/delete-request",

  securityAuth.requireAuth,

  (req, res) => {

    res.set(
      "Cache-Control",
      "private, no-store"
    );


    try {

      const uid =
        String(req.auth.uid);

      const item =
        readAccountDeleteRequest(uid);

      return accountDeleteResponse(
        res,
        item
      );

    } catch (error) {

      return res.status(503).json({

        ok: false,

        message:
          "Unable to read deletion request."

      });

    }

  }

);


/* ==========================================
   SUBMIT ACCOUNT DELETION REQUEST
========================================== */

app.post(

  "/api/account/delete-request",

  securityAuth.requireAuth,

  async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {



    res.set(
      "Cache-Control",
      "private, no-store"
    );


    const fail = (status, message) => {

      return res.status(status).json({

        ok: false,

        message

      });

    };


    /* ======================================
       VERIFY REQUEST ORIGIN
    ====================================== */

if (
    !isLspAllowedOrigin(req.get("origin") || "") &&
    !lspNativeAccountPolicy.isScopedWriteRequest(
        req,
        LSP_NATIVE_ACCOUNT_ENABLED
    )
) {

      return fail(
        403,
        "Invalid request origin."
      );

    }


    if (!req.is("application/json")) {

      return fail(
        415,
        "Invalid request format."
      );

    }


    /* ======================================
       VERIFIED USER ID
    ====================================== */

    const uid =
      String(req.auth?.uid || "");


    if (!uid) {

      return fail(
        401,
        "Please sign in again."
      );

    }


    const {

      password,

      securityCode,

      confirmation

    } = req.body || {};


    /* ======================================
       VALIDATE INPUT
    ====================================== */

    if (

      typeof password !== "string" ||

      !password ||

      password.length > 256 ||

      typeof securityCode !== "string" ||

      !securityCode ||

      securityCode.length > 128 ||

      confirmation !== "DELETE"

    ) {

      return fail(

        400,

        "Enter your password, security code and DELETE."

      );

    }


    try {


      /* ====================================
         CHECK EXISTING REQUEST
      ==================================== */

      const existing =
        readAccountDeleteRequest(uid);


      if (existing) {

        return accountDeleteResponse(
          res,
          existing
        );

      }


      const users = loadUsers();

      const account = users[uid];


      if (

        !account?.profile ||

        account.profile.accountBlocked ||

        typeof account.password !== "string" ||

        typeof account.securityCode !== "string"

      ) {

        return fail(

          403,

          "Account unavailable. Contact support."

        );

      }


      /* ====================================
         RATE LIMIT
         5 ATTEMPTS / 15 MINUTES
      ==================================== */

      const now = Date.now();

      let attempt =
        accountDeleteAttempts.get(uid);


      if (
        !attempt ||
        now >= attempt.until
      ) {

        attempt = {

          count: 0,

          until:
            now + ACCOUNT_DELETE_WINDOW

        };

      }


      if (attempt.count >= 5) {

        res.set(

          "Retry-After",

          String(
            Math.ceil(
              (attempt.until - now) / 1000
            )
          )

        );

        return fail(

          429,

          "Too many attempts. Try again later."

        );

      }


      if (

        !accountDeleteAttempts.has(uid) &&

        accountDeleteAttempts.size >= 10000

      ) {

        return fail(
          503,
          "Please try again later."
        );

      }


      attempt.count++;

      accountDeleteAttempts.set(
        uid,
        attempt
      );


      /* ====================================
         VERIFY SECURITY CODE
      ==================================== */

      const verified =

        await securityTransaction.verifySecurityCode(

          uid,

          securityCode,

          account.securityCode,

          (value, hash) =>

            bcrypt.compare(value, hash)

        );


      if (!verified.ok) {

        if (verified.retryAfter) {

          res.set(

            "Retry-After",

            String(verified.retryAfter)

          );

        }

        const locked = [

          "SECURITY_CODE_LOCKED",

          "TRANSACTION_BUSY",

          "SECURITY_BUSY"

        ].includes(verified.error);


        return fail(

          locked ? 429 : 403,

          "Security code verification failed."

        );

      }


      /* ====================================
         VERIFY PASSWORD
      ==================================== */

      const validPassword =

        await bcrypt.compare(

          password,

          account.password

        );


      if (!validPassword) {

        return fail(

          403,

          "Incorrect password or security code."

        );

      }


      /* ====================================
         REVALIDATE ACCOUNT & SESSION
      ==================================== */

      const identity =

        securityAuth.getIdentity(
          req.headers.cookie
        );


      const latest = loadUsers()[uid];


      if (

        !identity ||

        identity.uid !== uid ||

        identity.sessionId !== req.auth.sessionId ||

        !latest?.profile ||

        latest.profile.accountBlocked ||

        latest.password !== account.password ||

        latest.securityCode !== account.securityCode

      ) {

        return fail(

          409,

          "Account state changed. Sign in again."

        );

      }


      /* ====================================
         CREATE DELETION REQUEST
      ==================================== */

      const item =

        persistAccountDeleteRequest(uid);


      accountDeleteAttempts.delete(uid);


      console.log(

        "[ACCOUNT DELETION] Request received:",

        item.requestId

      );


      return accountDeleteResponse(
        res,
        item
      );


    } catch (error) {

      console.error(

        "[ACCOUNT DELETION REQUEST]",

        error.name

      );


      return fail(

        503,

        "Unable to submit deletion request. Please try again."

      );

    }

  
  } finally { lspDeletionAsyncInFlight--; }
}

);




/* ==========================================
   ACCOUNT DELETION MANAGER V1.0
   FINANCIAL SAFETY CHECK
========================================== */

function deletionBlockers(
  uid,
  users,
  withdrawals,
  market,
  payments
) {

  const account = users[uid];

  const profile = account?.profile;

  const issues = [];


  if (!profile) {

    return ["Không tìm thấy tài khoản"];

  }



/* ==========================================
   WHEEL8 PERSISTENT JOURNAL PROTECTION
========================================== */

if (
  wheel8RecoveryAttempt?.entries.some(
    entry => entry.uid === uid
  )
) {
  issues.push(
    "Wheel8 đang xác minh hoàn trả"
  );
}

if (account.wheel8PendingHistory !== undefined) {

  issues.push(
    "Lịch sử Wheel8 đang chờ phục hồi"
  );

}


if (account.wheel8PendingRound !== undefined) {

  issues.push(
    "Còn tiền cược Wheel8 chưa quyết toán hoặc hoàn trả"
  );

}


  if (account.dtpPendingRound !== undefined) {

    issues.push(
      "Còn tiền cược DTP chưa quyết toán hoặc hoàn trả"
    );

  }

  if (account.timeRacePendingRound !== undefined) {

    issues.push(
      "Còn tiền cược Time Race chưa quyết toán hoặc hoàn trả"
    );

  }


  // PROTECT ADMIN

  if (
    account.role === "admin" ||
    account.profile?.role === "admin" ||
    account.roles?.includes("admin") ||
    account.role === "agent" ||
    account.roles?.includes("agent")
  ) {
    issues.push("Tài khoản quản trị / đại lý cần xử lý riêng");

  }


  // DIAMOND BALANCES

  for (const [key, label] of [

    ["coins", "Kim cương sử dụng"],

    ["coinReceived", "Ví rút tiền"]

  ]) {

    const value = Number(profile[key] ?? 0);

    if (
      !Number.isSafeInteger(value) ||
      value !== 0
    ) {

      issues.push(label + " chưa về 0");

    }

  }


  // WITHDRAW REQUESTS

  if (

    withdrawals.some(w =>

      w.uid === uid &&

      !["approved", "rejected"]
        .includes(w.status)

    )

  ) {

    issues.push("Rút tiền chưa hoàn tất");

  }


  // WITHDRAW HOLD

  if (

    (profile.withdrawHold || []).some(w =>

      !withdrawals.some(x =>

        x.id === w.id &&

        x.uid === uid &&

        ["approved", "rejected"]
          .includes(x.status)

      )

    )

  ) {

    issues.push(
      "Khoản giữ rút tiền cần đối soát"
    );

  }


  // PENDING TRANSFERS

  if (

    Object.entries(users).some(([owner, u]) =>

      (u?.transferRequests || []).some(t =>

        (
          owner === uid ||
          t.fromUid === uid ||
          t.toUid === uid
        ) &&

        !["approved", "rejected"]
          .includes(t.status)

      )

    )

  ) {

    issues.push(
      "Chuyển kim cương chưa hoàn tất"
    );

  }


  // PAYMENT ORDERS

  if (

    Object.values(payments).some(o =>

      o?.uid === uid &&

      !["paid", "sandbox_confirmed"]
        .includes(o.status)

    )

  ) {

    issues.push(
      "Đơn nạp tiền cần đối soát"
    );

  }


  // MARKET ORDERS

  if (

    Object.values(market).some(b =>

      b &&

      (

        b.ownerUid === uid ||

        (b.orders || []).some(o =>

o?.buyerUid === uid &&

!lspMarketOrderIsClosed(o)

        )

      )

    )

  ) {

    issues.push(
      "Gian hàng hoặc đơn hàng cần xử lý"
    );

  }


  // SPIRIT BEAST

  if ((account.spiritBeasts || []).length) {

    issues.push(
      "Còn linh thú cần xử lý"
    );

  }


  // UNSETTLED REWARDS

/* WHEEL8 DOUBLE COMMIT PROTECTION */

if (

  wheel8PendingDouble.has(uid) ||

  account.wheel8DoubleIntent !== undefined

) {

  issues.push(
    "Thưởng Wheel8 đang xác minh giao dịch"
  );

}


  if (
    account.wheel8DoubleOffer?.status === "pending"
  ) {

    issues.push("Thưởng chưa quyết toán");

  }


  return issues;

}


/* ==========================================
   ACCOUNT DELETION - STORAGE
========================================== */

function deletionManagerRecords() {

  let files;

  try {

    files = fs.readdirSync(
      ACCOUNT_DELETE_DIR
    );

  } catch (error) {

    if (error.code === "ENOENT") {

      return [];

    }

    throw error;

  }


  return files

    .filter(f => /^[a-f0-9]{64}\.json$/.test(f))

    .map(f => {

      const item = JSON.parse(

        fs.readFileSync(

          path.join(
            ACCOUNT_DELETE_DIR,
            f
          ),

          "utf8"

        )

      );


      if (

        typeof item.uid !== "string" ||

        !item.uid ||

        path.basename(
          accountDeletePath(item.uid)
        ) !== f ||

        typeof item.requestId !== "string" ||

        !["pending", "completed"]
          .includes(item.status)

      ) {

        throw new Error(
          "Invalid deletion request"
        );

      }


      return item;

    });

}


/* ==========================================
   ATOMIC UPDATE
========================================== */

function deletionManagerSave(item) {

  const target =
    accountDeletePath(item.uid);

  const temp =

    target +

    "." +

    crypto.randomUUID() +

    ".tmp";


  let fd;


  try {

    fd = fs.openSync(
      temp,
      "wx",
      0o600
    );

    fs.writeFileSync(

      fd,

      JSON.stringify(item, null, 2),

      "utf8"

    );

    fs.fsyncSync(fd);

    fs.closeSync(fd);

    fd = undefined;

    fs.renameSync(temp, target);
    const parent = fs.openSync(path.dirname(target), "r");
    try { fs.fsyncSync(parent); } finally { fs.closeSync(parent); }

  } finally {

    if (fd !== undefined) {

      try {
        fs.closeSync(fd);
      } catch {}

    }

    try {
      fs.unlinkSync(temp);
    } catch {}

  }

}


/* ==========================================
   ADMIN AUTHORIZATION
========================================== */

function deletionManagerAdmin(req, res, next) {

  const uid = req.lspAdminActorUid;

  const actor = uid && loadUsers()[uid];

  res.set(
    "Cache-Control",
    "private, no-store"
  );


  if (

    !actor ||

    actor.role !== "admin" ||

    actor.profile?.accountBlocked

  ) {

    return res.status(403).json({

      ok: false,

      message: "Admin authorization required."

    });

  }

  next();

}


/* ==========================================
   DATA SNAPSHOT
========================================== */

function deletionManagerSnapshot() {

  return {

    users: loadUsers(),

    withdrawals: loadWithdraws(),

    market: loadMarket(),

    payments: pgLoadOrders()

  };

}


/* ==========================================
   CHECK ACTIVE SESSIONS
========================================== */

function deletionManagerIssues(uid, data) {

  const issues = deletionBlockers(

    uid,

    data.users,

    data.withdrawals,

    data.market,

    data.payments

  );


  if (

    [wheel8Round, dtpRound, timeRaceRound]

      .some(r =>

        (r.bets || []).some(
          b => b.uid === uid
        )

      )

  ) {

    issues.push(
      "Còn phiên trò chơi chưa kết thúc"
    );

  }


  if (

    [...rooms.values()].some(r =>

      (r.broadcasterId || r.streamReady) &&

      (
        r.ownerUid === uid ||
        r.hostProfile?.uid === uid
      )

    )

  ) {

    issues.push("Đang phát livestream");

  }


  if (Object.values(VIRTUAL_LIVE_ROOMS).some(r => r.ownerUid === uid)) {
    issues.push("Tài khoản đang được gán cho phòng live liên kết");
  }
  if ([...rooms.values()].some(r => r.ownerUid === uid || r.hostProfile?.uid === uid)) {
    issues.push("Còn phòng live cần đóng");
  }
  return [...new Set(issues)];

}


/* ==========================================
   ADMIN - GET ACCOUNT DELETION REQUESTS
========================================== */

app.get(

  "/api/admin/account-deletions",

  deletionManagerAdmin,

  (req, res) => {

    try {

      const data =
        deletionManagerSnapshot();


      const list = deletionManagerRecords()

        .map(item => {

          const profile =
            data.users[item.uid]?.profile;

          return {

            uid: item.uid,

            requestId: item.requestId,

            requestedAt: item.requestedAt,

            stage:

              item.status === "completed"

                ? "completed"

                : item.stage || "pending",

            name: profile?.name || "",

            coins: profile?.coins ?? null,

            wallet: profile?.coinReceived ?? null,

            blocked: !!profile?.accountBlocked,

            engineState:
  item.engineState || null,
engineMode: item.engineMode || null,
recoveryReady: item.engineState === "purging" && item.coreWriteReady === true && !profile,

engineError:
  item.engineError || null,

mediaCandidates:
  item.mediaCandidates || [],

r2State:
  item.r2State || null,

r2Remaining:
  item.r2Remaining ?? null,

r2Review:
  item.r2Review || [],

r2Error:
  item.r2Error || null,


blockers:

  item.status === "completed" ||
  item.engineState === "local_done" ||
  (item.engineState === "purging" && item.coreWriteReady && !profile)

                ? []

                : deletionManagerIssues(
                    item.uid,
                    data
                  ),

            updatedAt:

              item.updatedAt ||

              item.completedAt ||

              null,

            updatedBy:

              item.updatedBy || null

          };

        })

        .sort((a, b) =>

          String(b.requestedAt)

            .localeCompare(
              String(a.requestedAt)
            )

        );


      return res.json({

        ok: true,

        list

      });


    } catch (error) {

      console.error(

        "[DELETION MANAGER] list",

        error.name

      );


      return res.status(503).json({

        ok: false,

        message:
          "Không đọc được dữ liệu yêu cầu."

      });

    }

  }

);


/* ==========================================
   ADMIN - PROCESS ACCOUNT DELETION
========================================== */

app.post(

  "/api/admin/account-deletions/action",

  deletionManagerAdmin,

  (req, res) => {


    const fail = (status, message) =>

      res.status(status).json({

        ok: false,

        message

      });


    /* ======================================
       ORIGIN CHECK
    ====================================== */

    if (

      !req.is("application/json") ||

      !isLspAllowedOrigin(
        req.get("origin") || ""
      ) ||

      !lspAdminSameOrigin(req)

    ) {

      return fail(
        403,
        "Invalid request origin or format."
      );

    }


    const {

      uid,

      requestId,

      action,

      confirmation

    } = req.body || {};


    /* ======================================
       VALIDATION
    ====================================== */

    if (

      typeof uid !== "string" ||

      !uid ||

      uid.length > 256 ||

      typeof requestId !== "string" ||

      !["review", "prepare"].includes(action)

    ) {

      return fail(
        400,
        "Invalid request."
      );

    }


    try {

      const item =
        readAccountDeleteRequest(uid);


      if (

        !item ||

        item.requestId !== requestId ||

        item.status !== "pending"

      ) {

        return fail(
          409,
          "Yêu cầu không còn hợp lệ."
        );

      }


      const data =
        deletionManagerSnapshot();

      const account = data.users[uid];


      /* ====================================
         PROTECT ADMIN
      ==================================== */

      if (

        !account?.profile ||

        account.role === "admin" ||

        account.roles?.includes("admin") ||

        uid === req.lspAdminActorUid

      ) {

        return fail(
          403,
          "Không thể xử lý tài khoản này."
        );

      }


      if (item.stage === "ready") {

        return fail(
          409,
          "Tài khoản đã được chuẩn bị xóa."
        );

      }


      /* ====================================
         PREPARE ACCOUNT DELETION
      ==================================== */

      if (action === "prepare") {
        if (lspDeletionAsyncInFlight || lspDeletionRunning) {
          return fail(409, "Hệ thống đang xử lý tác vụ. Thử lại để khóa tài khoản.");
        }

        if (
          confirmation !== "LOCK " + uid
        ) {

          return fail(
            400,
            "Mã xác nhận không đúng."
          );

        }


        // Recheck all known blockers

        const blockers =
          deletionManagerIssues(uid, data);


        if (blockers.length) {

          return fail(
            409,
            blockers.join("; ")
          );

        }


        /* ==================================
           LOCK ACCOUNT
        ================================== */

        account.profile.accountBlocked = true;

        account.profile.blockedAt = Date.now();


        // Remove trusted devices

        account.trusted = {};


        // Revoke account sessions

        securityAuth.revokeAccount(account);


        // Save account state

        saveUsers(data.users);


        // Remove in-memory push subscription

        pushSubs.delete(uid);

        // Revoke native Android push bindings

       lspRevokeNativePushAccount(String(uid));
lspNativePushChallenge.revokeAccount(String(uid));


        /* ==================================
           DISCONNECT ALL USER SOCKETS
        ================================== */

        for (

          const client

          of io.sockets.sockets.values()

        ) {

          if (client.data.uid === uid) {

            client.emit("auth-error", {

              message:

                "Account deletion is being processed."

            });

            client.disconnect(true);

          }

        }

      }


      /* ====================================
         SAVE REQUEST STATUS
      ==================================== */

      deletionManagerSave({

        ...item,

        stage:

          action === "prepare"

            ? "ready"

            : "reviewing",

        updatedAt:
          new Date().toISOString(),

        updatedBy:
          req.lspAdminActorUid

      });


      return res.json({

        ok: true

      });


    } catch (error) {

      console.error(

        "[DELETION MANAGER] action",

        error.name

      );


      return fail(

        503,

        "Không hoàn tất được thao tác. " +

        "Tải lại để kiểm tra trạng thái."

      );

    }

  }

);


/* ==========================================
   ACCOUNT DELETION V3 - ONLINE WORKER
========================================== */


/* ==========================================
   LIVESTREAMPRO
   GROUP CHAT ENGINE V1.0
========================================== */

const {
  createGroupChat,
  attachGroupChatSocket
} = require("./lsp-group-chat");

const lspGroupChat = createGroupChat({

  dataDir: lspDeletionDataDir,

  loadUsers: loadUsersReadOnly,

  isDeleted: uid =>
    lspDeletionTombstones.has(uid),

  enabled: () =>
    process.env.LSP_GROUP_CHAT_ENABLED === "true",

  /* ===== V1.8 GROUP MESSAGE PUSH ===== */

  notifyMessage(uid, event) {

    return sendPushToUser(
      uid,
      {
        title: "Livestream Pro",
        body: "You have a new group message.",
        tag: `group-chat-${event.groupId}-${event.seq}`,
        data: {
          type: "group-chat",
          groupId: event.groupId
        },
        url:
          "/messages.html?openGroup=" +
          encodeURIComponent(event.groupId)
      },
      () =>
        lspGroupChat.canDeliverNotification(
          uid,
          event
        )
    );

  },

  publish(uid) {

    for (const sid of activeUsers.get(uid) || []) {

      const client =
        io.sockets.sockets.get(sid);

      if (
        client?.data.authenticated === true &&
        client.data.uid === uid &&
        securityAuth.getSocketIdentity(client)?.uid === uid
      ) {

        client.emit(
          "lsp-group-chat:changed",
          {}
        );

      }

    }

  }

});

io.on("connection", client => {

  attachGroupChatSocket(
    client,
    lspGroupChat,
    s => securityAuth.getSocketIdentity(s)
  );

});



function lspDeletionReadJson(filename, fallback, validate) {
  let value;
  try { value = JSON.parse(fs.readFileSync(filename, "utf8")); }
  catch (e) { if (e.code !== "ENOENT") throw e; value = fallback; }
  if (!validate(value)) throw new Error("Invalid data: " + path.basename(filename));
  return value;
}
function lspDeletionObject(x) {
  return x && typeof x === "object" && !Array.isArray(x);
}
function lspDeletionReadCaches() {
  return {
    social: lspDeletionReadJson(SOCIAL_FILE, [], Array.isArray),
    inbox: lspDeletionReadJson(INBOX_FILE, {}, lspDeletionObject),
    wheel: lspDeletionReadJson(WHEEL8_USER_HISTORY_FILE, {}, lspDeletionObject)
  };
}
/* ==========================================
   ACCOUNT DELETION CACHE SYNCHRONIZATION
   SOCIAL NOTIFICATION CENTER V1.0F.2B
========================================== */


function lspDeletionApplyCache(name, value) {

  if (name === "social") {

    lspSocialReplaceCommitted(value);

  } else if (name === "inbox") {

    userInbox =
      new Map(Object.entries(value));

  } else if (name === "wheel") {

    wheel8UserHistory = value;

  } else if (name === "socialNotifications") {

    /* ===== INVALIDATE UNCERTAIN COMMIT ===== */

    if (value === null) {

      lspSocialNotificationCache = null;

      return;

    }

    /* ===== VALIDATE COMMITTED DATABASE ===== */

    lspValidateNotificationDatabase(value);

    lspSocialNotificationCache = {

      version: 1,

      users: Object.assign(

        Object.create(null),

        value.users

      )

    };

  }

}


function lspRunDeletionQueue() {
  if (lspDeletionRunning || lspDeletionAsyncInFlight !== 0 || !lspDeletionQueue.size) return;
  const uid = lspDeletionQueue.values().next().value;
  lspDeletionRunning = true;
  try {
    const item = readAccountDeleteRequest(uid);
    if (!item || item.status !== "pending" || item.stage !== "ready" ||
        item.engineMode !== "online-v3" || !["queued", "purging"].includes(item.engineState)) {
      lspDeletionQueue.delete(uid);
      return;
    }
    const data = deletionManagerSnapshot();
    const account = data.users[uid];
    const recovery = !account && item.engineState === "purging" && item.coreWriteReady === true;
    if (!recovery) {
      if (!account?.profile?.accountBlocked) throw new Error("Account is not locked");
      const issues = deletionManagerIssues(uid, data);
      if (issues.length) throw new Error(issues.join("; "));
    }
    if ([...io.sockets.sockets.values()].some(s => s.data.uid === uid)) throw new Error("Account still connected");
    // Validate disk data, then pass authoritative RAM snapshots so unsaved inbox
    // notifications and seen flags belonging to other users are preserved.
lspDeletionReadCaches();

/* GROUP CHAT ACCOUNT DELETION V1.0 */

lspGroupChat.purge(uid);

const liveCaches = {
      social: lpPosts,
      inbox: Object.fromEntries(userInbox),
      wheel: wheel8UserHistory
    };
    // No await from final check through commit and RAM refresh.
    function afterCommit() {
      lspDeletionTombstones.add(uid);
      pushSubs.delete(uid);
      lspRevokeNativePushAccount(String(uid));
lspNativePushChallenge.revokeAccount(String(uid));
      activeUsers.delete(uid);
      securityAuth.invalidateCache();
    }
    try {

lspDeletionEngine(

  lspDeletionDataDir,

  deletionBlockers,

  {

    uid,

    readUsers: loadUsers,

    commitUsers: db =>
      saveUsers(db, true),

    validateNotifications:

      lspValidateNotificationDatabase,

    liveCaches,

    onCacheWritten:

      lspDeletionApplyCache,

    afterCommit

  }

);


    } catch (error) {
      // Recover after a partial file write without permitting a deleted UID to return.
      if (!Object.hasOwn(loadUsers(), uid)) afterCommit();
      // Any successfully written cache was already updated via onCacheWritten.
      // Preserve unpersisted changes in the other caches for the next retry.
      throw error;
    }
    const result = readAccountDeleteRequest(uid);
    if (result.engineState !== "local_done") throw new Error("Local cleanup did not complete");
    console.log("[DELETION V3] Local cleanup completed:", result.requestId);
/* ==========================================
   NOTIFICATION PRIVACY REFRESH
   AFTER ACCOUNT DELETION
========================================== */

for (const activeUid of activeUsers.keys()) {

  try {

    lspEmitSocialNotificationChanged(
      activeUid
    );

  } catch (error) {

    console.error(

      "[ACCOUNT DELETION NOTIFICATION SYNC FAILED]",

      error.name

    );

  }

}

  } catch (e) {
    try {
      const latest = readAccountDeleteRequest(uid);
      if (latest?.status === "pending" && latest.engineState !== "local_done") {
        deletionManagerSave({ ...latest,
          engineState: latest.engineState === "purging" ? "purging" : "error",
          engineError: String(e.message).slice(0, 500),
          updatedAt: new Date().toISOString()
        });
      }
    } catch (saveError) { console.error("[DELETION V3] Status save failed", saveError.name); }
    console.error("[DELETION V3] Cleanup paused", e.name);
  } finally {
    lspDeletionQueue.delete(uid);
    lspDeletionRunning = false;
  }
}


/* ==========================================
   ACCOUNT DELETION ENGINE V3.1
   R2 CLEANUP WORKER
========================================== */

let lspR2CleanupBusy = false;


/* ==========================================
   CHECK MEDIA REFERENCES
========================================== */

function lspR2MediaReferenced(key) {

  function contains(text) {

    for (let i = 0; i < 3; i++) {

      if (text.includes(key)) {

        return true;

      }

      text = text.replace(

        /%([a-f0-9]{2})/gi,

        (_, n) =>
          String.fromCharCode(parseInt(n, 16))

      );

    }

    return false;

  }


  /* CHECK CURRENT RAM DATA */

  if (

    contains(JSON.stringify([

      lpPosts,

      Object.fromEntries(userInbox)

    ]))

  ) {

    return true;

  }


  /* CHECK CURRENT DATABASE FILES */

  for (

    const entry of fs.readdirSync(

      lspDeletionDataDir,

      { withFileTypes: true }

    )

  ) {

    if (

      !entry.isFile() ||

      !entry.name.endsWith(".json")

    ) {

      continue;

    }


    const raw = fs.readFileSync(

      path.join(
        lspDeletionDataDir,
        entry.name
      ),

      "utf8"

    );


    if (

      contains(

        JSON.stringify(
          JSON.parse(raw)
        )

      )

    ) {

      return true;

    }

  }


  return false;

}


/* ==========================================
   AUTOMATIC R2 CLEANUP
========================================== */

async function lspRunR2Cleanup() {


  /* PREVENT OVERLAPPING WORKERS */

  if (

    lspR2CleanupBusy ||

    lspDeletionRunning ||

    lspDeletionAsyncInFlight

  ) {

    return;

  }


  lspR2CleanupBusy = true;

  let job;


  try {


    /* FIND ELIGIBLE ACCOUNT */

    job = deletionManagerRecords()

      .filter(r =>

        r.status === "pending" &&

        r.stage === "ready" &&

        r.engineState === "local_done" &&

        r.r2State !== "done" &&

        Number(r.r2NextAt || 0) <= Date.now()

      )

      .sort((a, b) =>

        Number(a.r2NextAt || 0) -

        Number(b.r2NextAt || 0)

      )[0];


    if (!job) return;


    /* CONFIRM ACCOUNT REMOVED */

    if (

      Object.hasOwn(loadUsers(), job.uid) ||

      !lspDeletionTombstones.has(job.uid)

    ) {

      throw new Error("R2_OWNER_NOT_DELETED");

    }


    /* SAVE PROCESSING STATUS */

    deletionManagerSave({

      ...job,

      r2State: "running",

      r2Error: null

    });


    /* PROCESS R2 MEDIA */

    const result = await r2MediaCleanup.cleanup(

      job.uid,

      key => {

        if (

          lspDeletionRunning ||

          lspDeletionAsyncInFlight

        ) {

          throw new Error(
            "R2_REFERENCE_CHECK_BUSY"
          );

        }

        return lspR2MediaReferenced(key);

      }

    );


    /* RELOAD CURRENT REQUEST */

    const latest =
      readAccountDeleteRequest(job.uid);


    if (

      latest?.requestId !== job.requestId ||

      latest.status !== "pending" ||

      latest.engineState !== "local_done"

    ) {

      return;

    }


    /* SAVE R2 RESULT */

    deletionManagerSave({

      ...latest,

      r2State: result.state,

      r2Remaining: result.remaining,

      r2Review: result.review,

      r2Attempts: 0,

      r2Error: null,

      r2NextAt:

        result.state === "review"

          ? Date.now() + 300000

          : result.state === "pending"

            ? Date.now() + 5000

            : 0,

      r2CheckedAt:
        new Date().toISOString()

    });


  } catch (e) {


    console.error(

      "[R2 CLEANUP] Retry:",

      e.name

    );


    /* AUTOMATIC RETRY */

    if (job) {

      try {

        const latest =
          readAccountDeleteRequest(job.uid);


        if (

          latest?.requestId === job.requestId &&

          latest.status === "pending" &&

          latest.engineState === "local_done"

        ) {

          const attempts = Math.min(

            10,

            (Number(latest.r2Attempts) || 0) + 1

          );


          deletionManagerSave({

            ...latest,

            r2State: "retry",

            r2Attempts: attempts,

            r2Error:

              "Chưa thể xác minh hoặc xóa media R2. Kiểm tra cấu hình / kết nối.",

            r2NextAt:

              Date.now() +

              Math.min(

                900000,

                30000 * 2 ** (attempts - 1)

              )

          });

        }


      } catch (saveError) {

        console.error(

          "[R2 CLEANUP] Status save failed:",

          saveError.name

        );

      }

    }


  } finally {

    lspR2CleanupBusy = false;

  }

}


/* ==========================================
   ACCOUNT DELETION ENGINE V3.0
   ADMIN API
========================================== */

app.post(

  "/api/admin/account-deletions/engine",

  deletionManagerAdmin,

  (req, res) => {

    const fail = (status, message) =>
      res.status(status).json({
        ok: false,
        message
      });


    if (
      !req.is("application/json") ||
      !lspAdminSameOrigin(req) ||
      !isLspAllowedOrigin(
        req.get("origin") || ""
      )
    ) {

      return fail(403, "Invalid request origin.");

    }


    const {
      uid,
      requestId,
      action,
      confirmation
    } = req.body || {};


    if (
      typeof uid !== "string" ||
      !uid ||
      uid.length > 256 ||
      typeof requestId !== "string" ||
      !["queue", "complete"].includes(action)
    ) {

      return fail(400, "Invalid request.");

    }


    if (uid === req.lspAdminActorUid) {

      return fail(403, "Protected account.");

    }


    const expected =

      (
        action === "queue"
          ? "DELETE "
          : "COMPLETE "
      ) + uid;


    if (confirmation !== expected) {

      return fail(400, "Mã xác nhận không đúng.");

    }


    try {

      const item =
        readAccountDeleteRequest(uid);


      if (
        !item ||
        item.requestId !== requestId ||
        item.status !== "pending" ||
        item.stage !== "ready"
      ) {

        return fail(
          409,
          "Yêu cầu chưa sẵn sàng."
        );

      }


      const updated = {

        ...item,

        updatedAt:
          new Date().toISOString(),

        updatedBy:
          req.lspAdminActorUid

      };


      /* ====================================
         QUEUE ACCOUNT DELETION
      ==================================== */

      if (action === "queue") {
        if (![undefined, null, "error", "queued", "purging"].includes(item.engineState)) {
          return fail(409, "Yêu cầu đã được xử lý.");
        }
        const data = deletionManagerSnapshot();
        const account = data.users[uid];
        const recovery = !account && item.engineState === "purging" && item.coreWriteReady === true;
        if (!recovery) {
          if (!account?.profile?.accountBlocked || account.role === "admin" ||
              account.profile.role === "admin" || account.roles?.includes("admin")) {
            return fail(409, "Tài khoản chưa khóa hoặc được bảo vệ.");
          }
          const issues = deletionManagerIssues(uid, data);
          if (issues.length) return fail(409, issues.join("; "));
        }
        if ([...io.sockets.sockets.values()].some(s => s.data.uid === uid)) {
          return fail(409, "Tài khoản vẫn còn kết nối.");
        }
        deletionManagerSave({
          ...updated,
          engineMode: "online-v3",
          engineState: item.engineState === "purging" ? "purging" : "queued",
          engineError: null,
          queuedAt: updated.updatedAt
        });
        lspDeletionQueue.add(uid);
        // A synchronous worker can run now, or the interval will pick it up.
        lspRunDeletionQueue();
        const result = readAccountDeleteRequest(uid);
        return res.json({ok: true, engineState: result.engineState, engineError: result.engineError || null});
      }


      /* ====================================
         COMPLETE ACCOUNT DELETION
      ==================================== */

      else {

        if (
          item.engineState !== "local_done" ||
          Object.hasOwn(loadUsers(), uid)
        ) {

          return fail(
            409,
            "Chưa hoàn tất xóa dữ liệu cục bộ."
          );

        }

/* ==========================================
   REQUIRE R2 CLEANUP BEFORE COMPLETION
========================================== */

if (item.r2State !== "done") {

  return fail(

    409,

    "R2 V3.1 chưa dọn xong."

  );

}


const {

  mediaCandidates,

  r2Review,

  r2Error,

  engineError,

  coreWriteReady,

  ...minimal

} = updated;


        deletionManagerSave({

          ...minimal,

          status: "completed",

          stage: "completed",

          engineState: "completed",

          completedAt:
            updated.updatedAt,

          externalReviewAttestedAt:
            updated.updatedAt

        });

      }


      return res.json({
        ok: true
      });


    } catch (e) {

      console.error(
        "[DELETION ENGINE] Admin action failed:",
        e.name
      );

      return fail(
        503,
        "Không thể lưu thao tác. Tải lại và kiểm tra."
      );

    }

  }

);



/* ==========================================
   NATIVE PASSWORD SELF PROTECTION V1.0
========================================== */

function lspNativePasswordGuard(req, res, next) {

    if (
        req.headers.origin !==
        lspNativeAccountPolicy.NATIVE_ORIGIN
    ) {
        return next();
    }

    res.setHeader("Cache-Control", "no-store");

    if (
        !lspNativeAccountPolicy.isAllowedRequest(
            req,
            LSP_NATIVE_ACCOUNT_ENABLED
        )
    ) {
        return res.status(403).json({
            ok: false,
            error: "NATIVE_PASSWORD_DENIED"
        });
    }

    return securityAuth.requireAuth(req, res, () => {

        if (
            !lspNativeAccountPolicy.isSelfPasswordRequest(req)
        ) {
            return res.status(403).json({
                ok: false,
                error: "ACCESS_DENIED"
            });
        }

        return next();
    });
}

app.post(
    "/api/change-password",
    lspNativePasswordGuard,
    async (req,res)=>{
  lspDeletionAsyncInFlight++;
  try {


/* ==========================================
   STORAGE ENGINE V1.3A.2
   PASSWORD MUTATION SNAPSHOT SAFETY
========================================== */

const {
  username,
  securityCode,
  newPassword
} = req.body || {};

if (
  typeof username !== "string" ||
  !username ||
  !securityCode ||
  !newPassword
) {

  return res.json({
    error: "missing"
  });

}


// READ INITIAL ACCOUNT

const initial = loadUsers();

const account = Object.hasOwn(initial, username)
  ? initial[username]
  : null;

if (!account) {

  return res.json({
    error: "notfound"
  });

}


// Preserve credentials for revalidation.

const originalSecurityCode =
  account.securityCode;

const originalPassword =
  account.password;


// VERIFY SECURITY CODE

const ok = await bcrypt.compare(

  String(securityCode),

  originalSecurityCode

);

if (!ok) {

  return res.json({
    error: "invalid"
  });

}


// HASH NEW PASSWORD

const newHash = await bcrypt.hash(

  String(newPassword),

  10

);


// =========================================
// RELOAD LATEST DATA AFTER ALL AWAIT CALLS
// =========================================

const db = loadUsers();

const acc = Object.hasOwn(db, username)
  ? db[username]
  : null;


// Reject if the account was deleted
// or its credentials changed meanwhile.

if (

  !acc ||

  acc.securityCode !== originalSecurityCode ||

  acc.password !== originalPassword ||

  lspDeletionTombstones.has(username)

) {

  return res.status(409).json({

    error: "state_changed"

  });

}


// UPDATE LATEST ACCOUNT ONLY

acc.password = newHash;


// Preserve existing session revocation.

securityAuth.revokeAccount(acc);


/* ==========================================
   STORAGE ENGINE V1.3A.3
   PASSWORD WRITE VERSION PROTECTION
========================================== */

saveUsers(db, true);


/* ==========================================
   NATIVE PUSH PASSWORD REVOCATION V1.0
========================================== */

lspRevokeNativePushAccount(String(username));
lspNativePushChallenge.revokeAccount(String(username));
  // Disconnect existing authenticated sockets
for (const client of io.sockets.sockets.values()) {

  if (
    client.data.uid === username &&
    client.data.authenticated === true
  ) {

    client.emit("auth-error", {
      message:
        "Password changed. Please sign in again."
    });

    client.disconnect(true);

  }

}

res.clearCookie("lsp_spirit_sid", {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/"
});

res.json({ ok:true });

} catch (error) {

  /* ==========================================
     STORAGE ENGINE V1.3A.3
     HANDLE WRITE VERSION CONFLICT
  ========================================== */

  if (
    error.code === "LSP_WRITE_VERSION_CONFLICT"
  ) {

    return res.status(
      error.kind === "stale" ? 409 : 503
    ).json({

      error:
        error.kind === "stale"
          ? "state_changed"
          : "unavailable"

    });

  }

  console.error(
    "[CHANGE PASSWORD] Failed",
    error.name
  );

  return res.status(503).json({
    error: "unavailable"
  });

} finally {

  lspDeletionAsyncInFlight--;

}

});


/* ==========================================
   LIVESTREAM PRO
   SINGLE ACCOUNT PUSH NOTIFICATION V2.0
========================================== */


/* ==========================================
   LSP V1.2F3
   PUSH REGISTRATION DEDUPLICATION
========================================== */

function lspPushBindingFingerprint(sub) {

  if (
    !sub ||
    typeof sub.endpoint !== "string" ||
    !sub.endpoint ||
    typeof sub.keys?.p256dh !== "string" ||
    !sub.keys.p256dh ||
    typeof sub.keys?.auth !== "string" ||
    !sub.keys.auth
  ) {
    return null;
  }

  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify([
        sub.endpoint,
        sub.keys.p256dh,
        sub.keys.auth,
        sub.expirationTime || null
      ]),
      "utf8"
    )
    .digest("hex");
}


function lspPushCurrentBindings(uid) {

  const list = pushSubs.get(uid) || [];

  const counts = new Map(
    list.map(item => [item.endpoint, 0])
  );

  for (const subscriptions of pushSubs.values()) {

    for (const item of subscriptions) {

      if (counts.has(item.endpoint)) {

        counts.set(
          item.endpoint,
          counts.get(item.endpoint) + 1
        );

      }

    }

  }

  return list

    .filter(
      item => counts.get(item.endpoint) === 1
    )

    .map(lspPushBindingFingerprint)

    .filter(Boolean);
}


/* ==========================================
   NATIVE ANDROID PUSH API V1.0
========================================== */

app.post(
    "/api/native-push/register",
    securityAuth.requireAuth,
    lspNativePushApi.register
);

app.post(
    "/api/native-push/unregister",
    securityAuth.requireAuth,
    lspNativePushApi.unregister
);

/* EXISTING WEB PUSH */

app.post(
  "/api/push-subscribe",

  securityAuth.requireAuth,

  (req, res) => {

    // UID lấy từ phiên đăng nhập đã xác thực
    const uid = String(req.auth.uid);

    const { sub } = req.body || {};

    if (
      !sub ||
      typeof sub.endpoint !== "string" ||
      !sub.endpoint.startsWith("https://") ||
      !sub.keys?.p256dh ||
      !sub.keys?.auth
    ) {

      return res.status(400).json({
        ok: false,
        error: "INVALID_SUBSCRIPTION"
      });

    }



    /* ======================================
   IDEMPOTENT PUSH REGISTRATION
====================================== */

const fingerprint =
  lspPushBindingFingerprint(sub);

if (!fingerprint) {

  return res.status(400).json({
    ok: false,
    error: "INVALID_SUBSCRIPTION"
  });

}

if (
  lspPushCurrentBindings(uid)
    .includes(fingerprint)
) {

  return res.json({

    ok: true,

    reused: true

  });

}

    /* ======================================
       REMOVE OLD ACCOUNT BINDINGS
    ====================================== */

    for (const [oldUid, subscriptions] of pushSubs) {

      const filtered = subscriptions.filter(
        item => item.endpoint !== sub.endpoint
      );

      if (filtered.length === 0) {

        pushSubs.delete(oldUid);

      } else {

        pushSubs.set(oldUid, filtered);

      }

    }

    /* ======================================
       BIND CURRENT ACCOUNT
    ====================================== */

    const subscriptions =
      pushSubs.get(uid) || [];

    subscriptions.push({
      endpoint: sub.endpoint,
      expirationTime: sub.expirationTime || null,
      keys: {
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth
      }
    });

    pushSubs.set(uid, subscriptions);

    console.log(
      "[PUSH] Current account registered:",
      uid
    );

    return res.json({
      ok: true
    });

  }
);


/* ==========================================
   PUSH NOTIFICATION - UNREGISTER DEVICE
========================================== */

app.post(
  "/api/push-unsubscribe",

  securityAuth.requireAuth,

  (req, res) => {

    const uid = String(req.auth.uid);

    const { endpoint } = req.body || {};

    if (
      typeof endpoint !== "string" ||
      !endpoint
    ) {

      return res.status(400).json({
        ok: false,
        error: "INVALID_ENDPOINT"
      });

    }

    const subscriptions =
      pushSubs.get(uid) || [];

    const filtered = subscriptions.filter(
      item => item.endpoint !== endpoint
    );

    if (filtered.length === 0) {

      pushSubs.delete(uid);

    } else {

      pushSubs.set(uid, filtered);

    }

    console.log(
      "[PUSH] Device unregistered:",
      uid
    );

    return res.json({
      ok: true
    });

  }
);


/* ==========================================
   PUSH - VERIFY CURRENT ACCOUNT
========================================== */

app.get(

  "/api/push-current-account",

  securityAuth.requireAuth,

  (req, res) => {

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    const uid = String(req.auth.uid);

    return res.json({

      ok: true,

      uid,

      pushBindings:
        lspPushCurrentBindings(uid)

    });

  }

);




lspRestoreLiveState();

setInterval(
  lspLiveStateHeartbeat,
  LSP_LIVE_STATE_HEARTBEAT
).unref();


const START_COINS = 0; // coin mặc định cho mỗi người (demo)
function clampInt(n, min, max){
  n = Number(n);
  if (!Number.isFinite(n)) n = 0;
  n = Math.floor(n);
  return Math.max(min, Math.min(max, n));
}
function safeName(name){
  return String(name || "Anonymous").trim().slice(0, 20);
}
function roomGiftTop(room, limit=5){
  const arr = [];
  try{

   for (const [k,v] of safeMap(room.giftByUser).entries()){
  arr.push({ name: k, coins: v });
}


  }catch{}
  arr.sort((a,b)=>b.coins-a.coins);
  return arr.slice(0, limit);
}
// ===== /GIFT ENGINE =====

function normRoomId(roomId) {
  return String(roomId || "").trim().toLowerCase();
}


function safeMap(m){ return m instanceof Map ? m : new Map(); }
function safeSet(s){ return s instanceof Set ? s : new Set(); }



/* ==========================================
   LIVESTREAM PRO
   PRIVATE LIVE ROOM SECURITY V1.0
========================================== */

function hasPrivateRoomAccess(
  room,
  uid,
  sessionId
) {

  if (!room) return false;

  if (!room.passwordHash) return true;

  if (!uid || !sessionId) return false;

  return (
    room.privateAccess?.get(String(sessionId))
      === String(uid)
  );

}


function canSocketAccessPrivateRoom(room, socket) {

  if (!room) return false;

  if (!room.passwordHash) return true;

  if (socket.data.authenticated !== true) {
    return false;
  }

  return hasPrivateRoomAccess(
    room,
    socket.data.uid,
    socket.data.sessionId
  );

}


function rejectPrivateRoomAccess(socket, roomId) {

  socket.emit("room-error", {

    roomId,

    reason: "room_password_required",

    message:
      "This livestream requires a room password."

  });

}



/* ==========================================
   LSP SERVER HARDENING V1.1B
   PROFILE LEVEL & EXP PROTECTION
========================================== */

function lspProfileDisplayLevel(profile) {

  const level = profile?.level;

  return Number.isSafeInteger(level) && level >= 1
    ? level : 1;
}


/* ==========================================
   SAFE LEVEL PROGRESSION
   Original rule: Level × 100 EXP
========================================== */

function lspProfileAdvance(profile, gain) {

  const level = profile?.level === undefined
    ? 1 : profile.level;

  const exp = profile?.exp === undefined
    ? 0 : profile.exp;

  if (
    !profile ||
    !Number.isSafeInteger(level) || level < 1 ||
    !Number.isSafeInteger(exp) || exp < 0 ||
    !Number.isSafeInteger(gain) || gain < 0
  ) {
    return null;
  }

  const start = BigInt(level);

  const total = BigInt(exp) + BigInt(gain);

  const max = BigInt(Number.MAX_SAFE_INTEGER);

  const cost = k =>
    50n * k * (2n * start + k - 1n);

  let lo = 0n;
  let hi = total / 100n + 1n;

  while (lo + 1n < hi) {

    const mid = (lo + hi) / 2n;

    if (cost(mid) <= total) {
      lo = mid;
    } else {
      hi = mid;
    }

  }

  const nextLevel = start + lo;
  const nextExp = total - cost(lo);

  if (nextLevel > max || nextExp > max) {
    return null;
  }

  return {
    level: Number(nextLevel),
    exp: Number(nextExp)
  };
}



function getRoom(roomId) {
  roomId = normRoomId(roomId);
  if (!rooms.has(roomId)) {

 rooms.set(roomId, {
  broadcasterId: null,
  viewers: new Set(),
  viewerProfiles: new Map(),
  mutedViewers: new Set(),
  kickedViewers: new Set(),
  liveStartTs: null,
  pinnedNote: null,
  hostProfile: null,
  liveTopic: "",
  passwordHash: null,
  privateAccess: new Map(),
  privateAttempts: new Map(),
  giftTotal: 0,
  giftByUser: new Map(),
  releaseTimer: null,
  pendingRelease: false,

});


  }
  return rooms.get(roomId);
}



/* ==========================================
   LIVESTREAM PRO - LIVEKIT SFU TOKEN
========================================== */

const SFU_URL = process.env.LIVEKIT_URL;
const SFU_KEY = process.env.LIVEKIT_API_KEY;
const SFU_SECRET = process.env.LIVEKIT_API_SECRET;

app.post(
  "/api/sfu/token",
  securityAuth.requireAuth,
  async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {

  res.set("Cache-Control", "no-store");

  try {
    const roomId = normRoomId(req.body?.roomId);
    const requestedRole = String(req.body?.role || "");

    if (
      !roomId ||
      roomId.length > 64 ||
      !/^[a-z0-9_.-]+$/.test(roomId)
    ) {
      return res.status(400).json({
        ok: false,
        error: "INVALID_ROOM"
      });
    }

    if (!["host", "viewer"].includes(requestedRole)) {
      return res.status(400).json({
        ok: false,
        error: "INVALID_ROLE"
      });
    }

    if (!SFU_URL || !SFU_KEY || !SFU_SECRET) {
      return res.status(503).json({
        ok: false,
        error: "SFU_NOT_CONFIGURED"
      });
    }

    const room = rooms.get(roomId);

    if (!room) {
      return res.status(404).json({
        ok: false,
        error: "ROOM_NOT_FOUND"
      });
    }

 const uid = req.auth.uid;

 /* SFU - BLOCK TOKEN FOR KICKED VIEWERS */

if (
  requestedRole === "viewer" &&
  room.kickedViewers?.has(
    String(uid)
  )
) {

  return res.status(403).json({

    ok: false,

    error: "VIEWER_KICKED"

  });

}


    const db = loadUsers();
    const account = uid ? db[uid] : null;

if (
  !account?.profile ||
  account.profile.accountBlocked
) {

  return res.status(403).json({
    ok: false,
    error: "ACCOUNT_UNAVAILABLE"
  });

}

const sessionCookie = String(req.headers.cookie || "")
  .split(";")
  .map(s => s.trim())
  .find(s => s.startsWith("lsp_spirit_sid="));

const rawSession = sessionCookie
  ? sessionCookie.slice("lsp_spirit_sid=".length)
  : "";

const requestSessionId = rawSession
  ? crypto.createHash("sha256")
      .update(rawSession)
      .digest("hex")
  : null;




if (requestedRole === "host") {

  if (!uid) {
    return res.status(401).json({
      ok: false,
      error: "LOGIN_REQUIRED"
    });
  }

  const hostSocket = room.broadcasterId
    ? io.sockets.sockets.get(room.broadcasterId)
    : null;


if (
  room.ownerUid !== uid ||
  !hostSocket?.connected ||
  hostSocket.data.authenticated !== true ||
  hostSocket.data.uid !== uid ||
  !requestSessionId ||
  hostSocket.data.sessionId !== requestSessionId ||
  hostSocket.data.roomId !== roomId
) {
  return res.status(403).json({
    ok: false,
    error: "NOT_ROOM_OWNER"
  });
}


  room.mediaMode = "sfu";

} else {

  if (!uid) {
    return res.status(401).json({
      ok: false,
      error: "LOGIN_REQUIRED"
    });
  }

  if (
    room.mediaMode !== "sfu" ||
    !room.broadcasterId ||
    !room.streamReady
  ) {
    return res.status(409).json({
      ok: false,
      error: "STREAM_NOT_READY"
    });
  }

  const viewer = room.viewerProfiles?.get(uid);

  const viewerSocket = viewer?.socketId
    ? io.sockets.sockets.get(viewer.socketId)
    : null;


if (
  !viewerSocket?.connected ||
  viewerSocket.data.authenticated !== true ||
  viewerSocket.data.uid !== uid ||
  !requestSessionId ||
viewerSocket.data.sessionId !== requestSessionId ||
viewerSocket.data.roomId !== roomId ||
!room.viewers.has(viewer.socketId) ||

!canAccessLiveRoomById(
  room,
  uid
) ||

!hasPrivateRoomAccess(
  room,
  uid,
  requestSessionId
)

) {
  return res.status(403).json({
    ok: false,
    error: "VIEWER_NOT_IN_ROOM"
  });
}



}


    const grant = new AccessToken(
      SFU_KEY,
      SFU_SECRET,
      {
        identity: requestedRole === "host"
          ? `host_${uid}`
          : `viewer_${uid}`,
        name: account.profile.name || "Member",
        ttl: "30m"
      }
    );

const approvedSpeaker =

  requestedRole === "viewer" &&

  !isSfuPkVoiceLocked(roomId) &&

  getSfuVoiceRoom(roomId)
    .speakers.has(String(uid));

const canPublish =
  requestedRole === "host" ||
  approvedSpeaker;

grant.addGrant({
  roomJoin: true,
  room: `lsp_${roomId}`,

  canPublish,

  canPublishSources:
    requestedRole === "host"
      ? [
          TrackSource.CAMERA,
          TrackSource.MICROPHONE
        ]
      : approvedSpeaker
        ? [TrackSource.MICROPHONE]
        : [],

  canSubscribe: true,
  canPublishData: false
});

    return res.json({
      ok: true,
      url: SFU_URL,
      token: await grant.toJwt(),
      role: requestedRole,
      roomId
    });

  } catch (err) {
    console.error("[SFU TOKEN]", err);

    return res.status(500).json({
      ok: false,
      error: "SFU_TOKEN_FAILED"
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});



/* ==========================================
   SFU PK - SECURE PEER VIDEO TOKEN
========================================== */

app.post(
  "/api/sfu/pk-token",
  securityAuth.requireAuth,
  async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {



  res.set("Cache-Control", "no-store");

  try {
    const id = normRoomId(req.body?.roomId);
    const socketId = String(req.body?.socketId || "");

if (!SFU_URL || !SFU_KEY || !SFU_SECRET) {
  return res.status(503).json({
    ok: false,
    error: "SFU_NOT_CONFIGURED"
  });
}

    const match = pkMatches.get(id);
    const client = io.sockets.sockets.get(socketId);
    const room = rooms.get(id);

    if (!match || !client?.connected || !room) {
      return res.status(403).json({
        ok: false,
        error: "PK_NOT_AVAILABLE"
      });
    }

    const peerId = match.rooms.find(x => x !== id);

    if (!peerId) {
      return res.status(403).json({
        ok: false,
        error: "PK_EXPIRED"
      });
    }

/* ==========================================
   VERIFIED PK SESSION
========================================== */

const uid = req.auth.uid;
const sessionId = req.auth.sessionId;

if (
  client.data.authenticated !== true ||
  client.data.uid !== uid ||
  client.data.sessionId !== sessionId
) {

  return res.status(403).json({
    ok: false,
    error: "PK_ACCESS_DENIED"
  });

}

    const isHost =
      room.broadcasterId === socketId &&
      String(room.ownerUid) === uid;

    const isViewer =
      room.viewerProfiles?.get(uid)?.socketId === socketId &&
      room.viewers?.has(socketId);

    if (
      !client.data.authenticated ||
      !uid ||
      !sessionId ||
      client.data.sessionId !== sessionId ||
      client.data.roomId !== id ||
      !client.rooms.has(id) ||
      (!isHost && !isViewer)
    ) {
      return res.status(403).json({
        ok: false,
        error: "PK_ACCESS_DENIED"
      });
    }

    const account = loadUsers()[uid];

    if (
      !account?.profile ||
      account.profile.accountBlocked
    ) {
      return res.status(403).json({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });
    }

    const peer = rooms.get(peerId);


/* ==========================================
   SFU STABILITY V1.0G
   PK MEDIA AUTHORIZATION
========================================== */

function canAccessCurrentPkMedia(asHost, users) {

  // Both rooms must belong to the same active PK.

  if (

    !room ||
    !peer ||

    room === peer ||

    rooms.get(id) !== room ||
    rooms.get(peerId) !== peer ||

    pkMatches.get(id) !== match ||
    pkMatches.get(peerId) !== match

  ) {

    return false;

  }


  /* VERIFIED HOST ACCESS */

  if (asHost === true) {

    if (

      room.broadcasterId !== socketId ||

      String(room.ownerUid) !== String(uid)

    ) {

      return false;

    }


    // Accepted PK allows both hosts to receive
    // opponent media without mutual friendship.
    // Blocked accounts and mutual blocking
    // are still rejected.

    return (

      canAccessLiveRoomById(
        room,
        uid,
        users
      ) &&

      canAccessLiveRoomById(
        peer,
        uid,
        users
      )

    );

  }


/* ==========================================
   SFU STABILITY V1.0H - PK VIEWER MEDIA ACCESS
========================================== */

// Viewer must already be authorized
// in one of the two PK rooms.

if (

  room.viewerProfiles?.get(uid)?.socketId
    !== socketId ||

  !room.viewers?.has(socketId) ||

  room.kickedViewers?.has(String(uid)) ||

  peer.kickedViewers?.has(String(uid))

) {

  return false;

}


// Friendship with the opponent host
// is not required during an active PK.

return (

  canAccessLiveRoomById(
    room,
    uid,
    users
  ) &&

  canAccessLiveRoomById(
    peer,
    uid,
    users
  )

);

}


const pkUsers = loadUsers();

if (!canAccessCurrentPkMedia(isHost, pkUsers)) {

  return res.status(403).json({

    ok: false,

error: "PK_ACCESS_DENIED"

  });

}


    if (room.passwordHash || peer?.passwordHash) {

  return res.status(403).json({

    ok: false,

    error: "PRIVATE_ROOM_PK_DISABLED"

  });

}


    const peerHost = peer?.broadcasterId
      ? io.sockets.sockets.get(peer.broadcasterId)
      : null;

    if (
      !peer?.liveStartTs ||
      !peer.streamReady ||
      !peerHost?.connected
    ) {
      return res.status(409).json({
        ok: false,
        error: "PEER_OFFLINE"
      });
    }

const identity = `pk_${match.id}_${socketId}`;

const grant = new AccessToken(
  SFU_KEY,
  SFU_SECRET,
  {
    identity,
    ttl: "30s"
  }
);

    grant.addGrant({
      roomJoin: true,
      room: `lsp_${peerId}`,
      canPublish: false,
      canSubscribe: true,
      canPublishData: false
    });

const token = await grant.toJwt();


/* ==========================================
   SFU V1.0D - PK TOKEN RACE PROTECTION
========================================== */

const stillHost =

  room.broadcasterId === socketId &&

  String(room.ownerUid) === uid;


const stillViewer =

  room.viewerProfiles?.get(uid)?.socketId
    === socketId &&

  room.viewers?.has(socketId);

/* ==========================================
   SFU V1.0G - REVALIDATE PK MEDIA ACCESS
========================================== */

if (

  (!stillHost && !stillViewer) ||

  room.passwordHash ||

  peer?.passwordHash ||

  !canAccessCurrentPkMedia(
    stillHost,
    loadUsers()
  )

) {

  return res.status(403).json({

    ok: false,

    error: "PK_ACCESS_DENIED"

  });

}


if (

  match.ending ||

  pkMatches.get(id) !== match ||

  pkMatches.get(peerId) !== match ||

  rooms.get(id) !== room ||

  rooms.get(peerId) !== peer ||

  !room.liveStartTs ||

  !room.streamReady ||

  !peer.liveStartTs ||

  !peer.streamReady ||

  peer.broadcasterId !== peerHost.id ||

  !peerHost.connected ||

  !client.connected ||

  client.data.authenticated !== true ||

  client.data.uid !== uid ||

  client.data.sessionId !== sessionId ||

  client.data.roomId !== id ||

  !client.rooms.has(id) ||

  (!stillHost && !stillViewer) ||

  room.kickedViewers?.has(String(uid))

) {

  return res.status(409).json({

    ok: false,

    error: "PK_EXPIRED"

  });

}


// Track issued PK participant identities.



match.peerParticipants ||= new Map();

match.peerParticipants.set(identity, {
  peerRoom: peerId,
  identity
});

return res.json({
  ok: true,
  url: SFU_URL,
  token,
  peerRoomId: peerId
});

  } catch (error) {
    console.error("[SFU PK TOKEN]", error);

    return res.status(500).json({
      ok: false,
      error: "PK_TOKEN_FAILED"
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});



/* ==========================================
   SFU - DAILY GIFT SUPPORTERS V1.0
   RESET 00:00 GMT+7
========================================== */

function sfuSupporterKey(hostUid, uid) {

  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify([
        String(hostUid),
        String(uid)
      ])
    )
    .digest("hex");

}

function getSfuDailySupporters(room, profile) {

  const dayTs = getTodayStartTsVN();

  const daily = profile?.sfuDailySupporters;

  const entries =
    daily?.dayTs === dayTs &&
    Array.isArray(daily.entries)
      ? daily.entries
      : [];

  return {

    dayTs,

    supporters: entries.map(item => ({

      key: sfuSupporterKey(
        room.ownerUid,
        item.uid
      ),

      name: String(
        item.name || "Viewer"
      ).slice(0, 50),

      avatar: normalizeAvatar(
        String(item.avatar || "")
      ),

      amount: Number(item.amount) || 0

    })).sort((a, b) => b.amount - a.amount)

  };

}


/* ==========================================
   SFU - AUTOMATIC DAILY RESET
========================================== */

let sfuSupporterDayTs = getTodayStartTsVN();

setInterval(() => {

  const dayTs = getTodayStartTsVN();

  if (dayTs === sfuSupporterDayTs) return;

  sfuSupporterDayTs = dayTs;

  try {

    const db = loadUsers();

    for (const [id, room] of rooms) {

      if (
        !room.liveStartTs ||
        !room.broadcasterId
      ) continue;

      const profile =
        db[room.ownerUid]?.profile;

      io.to(id).emit("sfu:supporters:daily", {

        roomId: id,

        ...getSfuDailySupporters(
          room,
          profile
        )

      });

    }

  } catch (error) {

    console.error(
      "[SFU SUPPORTERS RESET]",
      error
    );

  }

}, 1000).unref();



/* ==========================================
   SFU - ACTIVE VIEWER DIRECTORY
========================================== */

function getSfuActiveViewers(room) {

  if (!room) return [];

  const viewers = [];

  for (const viewer of safeMap(
    room.viewerProfiles
  ).values()) {

    if (
      !viewer ||
      viewer.mini === true ||
      !viewer.socketId
    ) continue;

    const viewerSocket =
      io.sockets.sockets.get(viewer.socketId);

    if (
      !viewerSocket?.connected ||
      !room.viewers.has(viewer.socketId)
    ) continue;

viewers.push({

  key: sfuSupporterKey(
    room.ownerUid,
    viewer.uid
  ),

  name: String(
    viewer.name || "Player"
  ).slice(0, 50),

  avatar: normalizeAvatar(
    String(viewer.avatar || "")
  ),

  commentBlocked:
    room.mutedViewers?.has(
      String(viewer.uid)
    ) || false,

  canModerate:
    viewerSocket.data.authenticated === true &&
    String(viewer.uid) !== String(room.ownerUid)

});
  }

  return viewers;
}



function emitViewerCount(roomId) {

  roomId = normRoomId(roomId);

  const room = rooms.get(roomId);
  if (!room) return;

  const profiles = [
    ...safeMap(room.viewerProfiles).values()
  ];


const activeViewers = getSfuActiveViewers(room);

io.to(roomId).emit("viewer-count", {
  roomId,
  count: activeViewers.length,
  viewers: activeViewers
});


}



/* ==========================================
   LIVESTREAM PRO
   FRIENDS ONLY LIVE SECURITY V1.0
========================================== */
/* ==========================================
   LIVE ROOM ACCESS SECURITY V2.0
   FRIENDS + EXACT ROOM ID
========================================== */

function canAccessLiveRoomById(room, uid, db) {

  if (!room || !uid) return false;

  uid = String(uid);

  const hostUid = String(room.ownerUid || "");

  if (!hostUid) return false;

  const users = db || loadUsers();

  const viewer = users[uid]?.profile;
  const host = users[hostUid]?.profile;

  if (!viewer || !host) return false;

  // Reject blocked accounts
  if (
    viewer.accountBlocked ||
    host.accountBlocked
  ) {
    return false;
  }

  // Host can access own room
  if (uid === hostUid) return true;

  const viewerBlocked =
    (viewer.blockedUsers || []).map(String);

  const hostBlocked =
    (host.blockedUsers || []).map(String);

  // Reject mutual blocking
  if (
    viewerBlocked.includes(hostUid) ||
    hostBlocked.includes(uid)
  ) {
    return false;
  }

  return true;
}




/* ==========================================
   MUTUAL FRIENDSHIP CHECK
========================================== */





function canAccessFriendLiveRoom(room, uid, db) {

  const users = db || loadUsers();

  if (!canAccessLiveRoomById(room, uid, users)) {
    return false;
  }

  uid = String(uid);

  const hostUid = String(room.ownerUid);

  if (uid === hostUid) return true;

  const viewer = users[uid].profile;
  const host = users[hostUid].profile;

  const viewerFriends =
    (viewer.friends || []).map(String);

  const hostFriends =
    (host.friends || []).map(String);

  return (
    viewerFriends.includes(hostUid) &&
    hostFriends.includes(uid)
  );

}


/* ==========================================
   LIVE LOBBY - FRIENDS + FOLLOW ACCESS
========================================== */

function canDiscoverFollowLiveRoom(room, uid, db) {

  const users = db || loadUsers();

  // Giữ nguyên các điều kiện bảo mật
  if (!canAccessLiveRoomById(room, uid, users)) {
    return false;
  }

  uid = String(uid);

  const hostUid = String(room.ownerUid);

  // Chủ phòng luôn nhìn thấy phòng của mình
  if (uid === hostUid) return true;

  // Đã kết bạn
  if (canAccessFriendLiveRoom(room, uid, users)) {
    return true;
  }

  const host = users[hostUid]?.profile;

  // Kiểm tra người xem đã gửi lời mời cho host
  const incomingRequests = Array.isArray(host?.friendRequests)
    ? host.friendRequests.map(String)
    : [];

  // Chỉ cần Follow, không cần host chấp nhận
  return incomingRequests.includes(uid);

}


/* ==========================================
   FILTER LIVE ROOMS
   FRIENDS + EXACT ROOM ID
========================================== */

function getFriendLobbyList(socket, list, db) {

  if (
    socket.data.authenticated !== true ||
    !socket.data.uid
  ) {
    return [];
  }

  const uid = String(socket.data.uid);

  const query = String(
    socket.data.liveLobbyQuery || ""
  ).trim();

  const exactRoomId = /^\d{6}$/.test(query);

  return list.filter(item => {

    const room = rooms.get(item.roomId);

    if (!room) return false;

// Friends and followers can discover live rooms
if (
  canDiscoverFollowLiveRoom(room, uid, db)
) {
  return true;
}



    // Non-friends must know the exact Room ID
    if (
      exactRoomId &&
      String(item.roomId) === query &&
      canAccessLiveRoomById(room, uid, db)
    ) {
      return true;
    }

    return false;

  });

}

/* REJECT UNAUTHORIZED VIEWER */

function rejectFriendLiveAccess(socket) {

  socket.emit("room-error", {

    reason: "access_denied",

    message:
      "You cannot access this livestream."

  });

}



function getLobbyList() {
  const list = [];

  for (const [roomId, room] of rooms.entries()) {


if (

  !room.broadcasterId ||

  !room.liveStartTs ||

  (room.mediaMode === "sfu" && !room.streamReady)

) {

  continue;

}


    // Verify that the host socket is connected.
    const hostSocket = io.sockets.sockets.get(
      room.broadcasterId
    );

    if (
      !hostSocket?.connected ||
      hostSocket.data.roomId !== roomId ||
      hostSocket.data.role !== "broadcaster"
    ) {
      continue;
    }

list.push({
  roomId,

  viewers: safeSet(room.viewers).size,

  liveStartTs: room.liveStartTs,

  host: room.hostProfile || null,

liveTopic:
  room.liveTopic || "Welcome to my live",

isPrivate:
  Boolean(room.passwordHash),

mediaMode: room.mediaMode || "sfu"
});

  }

  list.sort((a, b) =>
    (b.viewers - a.viewers) ||
    (b.liveStartTs - a.liveStartTs)
  );

  return list;
}



/* ==========================================
   FRIENDS ONLY - PERSONALIZED LOBBY UPDATE
========================================== */

function emitLobbyUpdate() {

  const db = loadUsers();

  const list = getLobbyList();

  const ts = Date.now();

  for (const client of io.sockets.sockets.values()) {

    if (!client.connected) continue;

    if (!client.data.liveLobbySubscribed) continue;



client.emit("lobby-update", {

  query: client.data.liveLobbyQuery || "",

  rooms: getFriendLobbyList(
    client,
    list,
    db
  ),

  ts

});

  }

}



/* ==========================================
   SECURE PUSH DELIVERY V2.0
========================================== */

async function sendPushToUser(
  uid,
  payload,
  authorizeDelivery = null
) {
  lspDeletionAsyncInFlight++;

  try {

    uid = String(uid);

    /* ===== V1.8 PUSH DELIVERY AUTHORIZATION ===== */

    const deliveryAllowed = () => {

      if (authorizeDelivery === null) {
        return true;
      }

      try {

        return (
          typeof authorizeDelivery === "function" &&
          authorizeDelivery() === true
        );

      } catch {

        return false;

      }

    };

    if (!deliveryAllowed()) {
      return;
    }

    /* NATIVE FCM DELIVERY V1.0 */

    if (LSP_NATIVE_PUSH_ENABLED === true) {

      try {

        const devices = lspNativePushStore.list(uid);

        for (const device of devices) {

if (!lspNativePushStore.isCurrent(device)) {
  continue;
}

/* FCM ACCOUNT VERSION GUARD V1.0 */

const users = loadUsers();

const account = Object.hasOwn(users, uid)
    ? users[uid]
    : null;

if (
    !account?.profile ||
    account.profile.accountBlocked ||
    (account.authVersion || "legacy") !==
        device.authVersion
) {

    lspNativePushStore.removeIfCurrent(device);

    continue;
}

if (!lspNativePushStore.isCurrent(device)) {
    continue;
}

/* V1.8 GROUP NOTIFICATION REVALIDATION */

if (!deliveryAllowed()) {
    return;
}

const delivery =
  await lspNativePushEngine.send(device.token);

          if (delivery.removeToken === true) {

            lspNativePushStore.removeIfCurrent(device);

          }

        }

      } catch {

        console.warn("[FCM] NATIVE_DELIVERY_FAILED");

      }

    }

    /* EXISTING WEB PUSH DELIVERY */

    const subscriptions = [
      ...(pushSubs.get(uid) || [])
    ];

  for (const sub of subscriptions) {

    // Kiểm tra thiết bị còn thuộc tài khoản này
    const current = pushSubs.get(uid) || [];

    if (!current.includes(sub)) {
      continue;
    }

    /* V1.8 GROUP NOTIFICATION REVALIDATION */

    if (!deliveryAllowed()) {
      return;
    }

    try {

      await webpush.sendNotification(

        sub,

        JSON.stringify({
          ...payload,
          targetUid: uid
        }),

        {
          TTL: 60
        }

      );

    } catch (error) {

      if (
        error.statusCode === 410 ||
        error.statusCode === 404
      ) {

        const latest = pushSubs.get(uid) || [];

        const filtered = latest.filter(
          item => item !== sub
        );

        if (filtered.length === 0) {

          pushSubs.delete(uid);

        } else {

          pushSubs.set(uid, filtered);

        }

      } else {

        console.warn(
          "[PUSH] Delivery failed:",
          error.statusCode || error.message
        );

      }

    }

  }


  } finally { lspDeletionAsyncInFlight--; }
}





function closeRoom(roomId, reason = "host_left") {
  const room = rooms.get(roomId);   // 🔥 LẤY ROOM TRƯỚC
  if (!room) return;


// Cancel any pending room release.
if (room.releaseTimer) {
  clearTimeout(room.releaseTimer);
  room.releaseTimer = null;
}

room.pendingRelease = false;

room.streamReady = false;


/* ==========================================
   SFU V1.0D - CLOSE ROOM PK CLEANUP
========================================== */

pkEndForRoom(

  roomId,

  reason === "host_stop"

    ? "host_stopped"

    : reason

);


clearSfuVoiceRoom(roomId);


  // 🔔 notify host
  if(room.hostProfile?.uid){
    pushNotify(room.hostProfile.uid,{
      type:"system",
      text:"Your livestream room has been closed"
    });
  }

  // 💾 xóa live_state


  // 🚨 báo cho toàn bộ viewer + guest
  io.to(roomId).emit("room-closed", { reason });

  // clear state

room.broadcasterId = null;
room.liveStartTs = null;
room.liveRecoverUntil = null;

/* ==========================================
   SFU LIVE SESSION REPORT V1.0C.8
   SESSION MEMORY CLEANUP
========================================== */

/* SFU SESSION REPORT V1.0H.1D.3
   MALFORMED REPORT CLEANUP PROTECTION */

const closingReport = room.liveSessionReport;

delete room.liveSessionReport;
delete room.liveReportSessionId;
delete room.liveReportStartRequestId;

if (
  closingReport &&
  typeof closingReport === "object"
) {

  closingReport.finalized = true;

  if (closingReport.activeViewers instanceof Map) {

    closingReport.activeViewers.clear();

  }

  if (closingReport.uniqueViewers instanceof Set) {

    closingReport.uniqueViewers.clear();

  }

}

/* SFU SESSION REPORT V1.0H.2B.2D.4F.2A
   CLOSE PERSISTENCE RESULT */

const persistenceConfirmed =
  lspPersistLiveState() === true;

if (!persistenceConfirmed) {

  console.error(
    "[SFU SESSION] CLOSE_PERSISTENCE_FAILED",
    String(roomId)
  );

}

room.viewers.clear();

  safeMap(room.viewerProfiles).clear();


  room.giftTotal = 0;
  room.giftByUser = new Map();

  emitLobbyUpdate();


/* ==========================================
   SFU LIVE SESSION REPORT V1.0D.4C.2
   ROOM DELETION LIFECYCLE PROTECTION
========================================== */

const deletionToken = Symbol("room-close");

room.sfuDeletionToken = deletionToken;

setTimeout(() => {

  if (
    rooms.get(roomId) === room &&
    room.sfuDeletionToken === deletionToken &&
    room.broadcasterId === null &&
    room.liveStartTs === null &&
    room.streamReady === false &&
    room.pendingRelease === false &&
    !room.liveSessionReport &&
    room.viewers.size === 0
  ) {

    rooms.delete(roomId);

  }

}, 1000);

return persistenceConfirmed;

}





/* ==========================================
   TRANSFER SECURITY - ATTEMPT LIMITER
========================================== */

const TRANSFER_SECURITY_LIMIT = 5;
const TRANSFER_SECURITY_LOCK_MS = 15 * 60 * 1000;

const transferSecurityAttempts = new Map();

function isTransferSecurityLocked(uid) {

  const record = transferSecurityAttempts.get(uid);

  if (!record) return false;

  if (record.lockUntil > Date.now()) {
    return true;
  }

  if (record.lockUntil) {
    transferSecurityAttempts.delete(uid);
  }

  return false;
}

function recordTransferSecurityFailure(uid) {

  const now = Date.now();

  let record = transferSecurityAttempts.get(uid);

  if (
    !record ||
    now - record.startedAt > TRANSFER_SECURITY_LOCK_MS
  ) {
    record = {
      attempts: 0,
      startedAt: now,
      lockUntil: 0
    };
  }

  record.attempts++;

  if (record.attempts >= TRANSFER_SECURITY_LIMIT) {
    record.lockUntil = now + TRANSFER_SECURITY_LOCK_MS;
  }

  transferSecurityAttempts.set(uid, record);

  return record.lockUntil > now;
}



io.on("connection", (socket) => {







 // lấy deviceId từ client
  socket.data.deviceId = socket.handshake.auth?.deviceId;

/* ==========================================
   VERIFIED SOCKET REGISTRATION
========================================== */

socket.on("register-user", (uid) => {

  const verifiedUid = socket.data.uid;

  if (!bindSocketToUser(verifiedUid, socket)) {
    return;
  }

  console.log(
    "[SOCKET] USER REGISTER:",
    verifiedUid
  );
});


socket.on("register-admin", (uid) => {

  const verifiedUid = socket.data.uid;

  if (!bindSocketToUser(verifiedUid, socket)) {
    return;
  }

  // This event does not grant admin privileges
  console.log(
    "[SOCKET] VERIFIED REGISTER:",
    verifiedUid
  );
});


socket.on("auth", (data = {}) => {

  const verifiedUid = socket.data.uid;

  if (!bindSocketToUser(verifiedUid, socket)) {
    return;
  }

  // Device ID is not an authentication factor
  socket.data.deviceId =
    data?.deviceId ||
    socket.data.deviceId ||
    null;

});


/* ==========================================
   LSP SERVER HARDENING V1.3A.2
   CENTRALIZED SOCKET DISCONNECT
========================================== */

socket.on("disconnect", () => {

  const uid = socket.data.uid;

  if (!uid) return;

  const set = activeUsers.get(uid);

  if (!set) return;

  // Remove disconnected socket.
  set.delete(socket.id);

  // Remove stale or invalid socket references.
  for (const sid of set) {

    const target = io.sockets.sockets.get(sid);

    if (
      !target ||
      !target.connected ||
      target.data.authenticated !== true ||
      target.data.uid !== uid
    ) {
      set.delete(sid);
    }

  }

  // Other verified sockets are still online.
  if (set.size > 0) return;

  // Last socket disconnected.
  activeUsers.delete(uid);

  try {

    emitAgentStatus(uid, false);

  } catch (error) {

    console.error(
      "[LSP PRESENCE] AGENT_OFFLINE_FAILED",
      error.message
    );

  }

  try {

    emitActiveUsers();

  } catch (error) {

    console.error(
      "[LSP PRESENCE] ACTIVE_USERS_SYNC_FAILED",
      error.message
    );

  }

});




// ================================
// 🔔 USER ĐÃ CHUYỂN KHOẢN (TOPUP)
// ================================


/* ==========================================
   LSP SERVER HARDENING V1.0A.3
   SECURE TOPUP NOTIFICATION
========================================== */

socket.on("topup-transferred", async (payload, ack) => {

  let responded = false;

  const respond = (result) => {

    if (responded) return;

    responded = true;

    if (typeof ack === "function") {
      ack(result);
    }

  };

  lspDeletionAsyncInFlight++;

  try {

    /* ======================================
       01. VALIDATE PAYLOAD
    ====================================== */

    if (!lspIsSocketObjectPayload(payload)) {

      return respond({
        ok: false,
        error: "INVALID_PAYLOAD"
      });

    }


    /* ======================================
       02. VERIFIED SENDER IDENTITY
    ====================================== */

    const identity =
      securityAuth.getSocketIdentity(socket);

    const fromUid = identity?.uid;

    if (

      socket.data.authenticated !== true ||

      typeof fromUid !== "string" ||

      fromUid !== socket.data.uid

    ) {

      return respond({
        ok: false,
        error: "AUTH_REQUIRED"
      });

    }


    /* ======================================
       03. VALIDATE TARGET
    ====================================== */

    const agentUid = payload.agentUid;

    if (

      typeof agentUid !== "string" ||

      !agentUid ||

      agentUid === fromUid ||

      (
        payload.fromUid !== undefined &&
        payload.fromUid !== fromUid
      )

    ) {

      return respond({
        ok: false,
        error: "INVALID_TARGET"
      });

    }


    /* ======================================
       04. LOAD VERIFIED ACCOUNTS
    ====================================== */

    const db = loadUsersReadOnly();

    const sender = Object.hasOwn(db, fromUid)
      ? db[fromUid]
      : null;

    const agent = Object.hasOwn(db, agentUid)
      ? db[agentUid]
      : null;


    /* ======================================
       05. VERIFY SENDER ACCOUNT
    ====================================== */

    if (

      !sender?.profile ||

      sender.profile.accountBlocked ||

      lspDeletionTombstones.has(fromUid)

    ) {

      return respond({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });

    }


    /* ======================================
       06. VERIFY AGENT AUTHORITY
    ====================================== */

    const roles = Array.isArray(agent?.roles)
      ? agent.roles
      : [];

    if (

      !agent?.profile ||

      agent.profile.accountBlocked ||

      lspDeletionTombstones.has(agentUid) ||

      (
        agent.role !== "agent" &&
        !roles.includes("agent")
      )

    ) {

      return respond({
        ok: false,
        error: "AGENT_UNAVAILABLE"
      });

    }


    /* ======================================
       07. SERVER TIMESTAMP + ANTI DUPLICATE
    ====================================== */

    const ts = Date.now();

    const previous = userInbox.get(agentUid);

    const inbox = previous || [];

    const duplicate = inbox.some(item => {

      const age = ts - Number(item?.time);

      return (

        item?.type === "topup-waiting" &&

        item.from === fromUid &&

        age >= 0 &&

        age < 60000

      );

    });


    if (duplicate) {

      return respond({

        ok: true,

        duplicate: true

      });

    }


    /* ======================================
       08. PERSIST NOTIFICATION FIRST
    ====================================== */

    userInbox.set(agentUid, [{

      type: "topup-waiting",

      from: fromUid,

      text:
        `${fromUid} has sent a transfer — please check`,

      time: ts,

      read: false

    }, ...inbox]);


    try {

      saveInbox(
        Object.fromEntries(userInbox)
      );

    } catch (error) {

      // Restore previous in-memory state.

      if (previous === undefined) {

        userInbox.delete(agentUid);

      } else {

        userInbox.set(agentUid, previous);

      }

      throw error;

    }


    /* ======================================
       09. REALTIME AGENT NOTIFICATION
    ====================================== */

    for (
      const sid of activeUsers.get(agentUid) || []
    ) {

      io.to(sid).emit("topup-user-waiting", {

        fromUid,

        time: ts

      });

    }


    /* ======================================
       10. REALTIME ADMIN NOTIFICATION
    ====================================== */

    for (
      const [uid, sockets] of activeUsers.entries()
    ) {

      if (db[uid]?.role !== "admin") continue;

      for (const sid of sockets) {

        io.to(sid).emit("topup-admin-notify", {

          fromUid,

          agentUid,

          time: ts

        });

      }

    }


    respond({
      ok: true
    });


    /* ======================================
       11. SECURE PUSH NOTIFICATION
    ====================================== */

    await sendPushToUser(agentUid, {

      title: "Coin top-up request",

      body: `${fromUid} has sent a transfer`,

      url: "/lsp-admin-128995.html#topup",

      tag: "topup-waiting"

    });


  } catch (error) {

    console.error(

      "[TOPUP NOTIFICATION]",

      error.message

    );

    respond({

      ok: false,

      error: "TOPUP_NOTIFICATION_FAILED"

    });


  } finally {

    lspDeletionAsyncInFlight--;

  }

});


/* ==========================================
   VERIFIED SOCKET LOGIN
========================================== */

socket.on("socket-login", () => {

  const uid = socket.data.uid;

  if (!bindSocketToUser(uid, socket)) {
    return;
  }

  emitAgentStatus(uid, true);
});





/* ==========================================
   LSP V1.2C1 - PROTECTED SOCIAL GIFT
========================================== */

lspSocialOn(socket, "lp-gift-post", async (body, ack) => {

  lspDeletionAsyncInFlight++;

  try {

    const result = lspSocialGiftApply(
      socket,
      body
    );

    const response = result.ok
      ? {
          ok: true,
          requestId: body.requestId,
          replayed: result.replayed,
          receipt: result.receipt
        }
      : {
          ...result,
          requestId: body.requestId
        };

    if (typeof ack === "function") {

      try {
        ack(response);
      } catch {}

    } else {

      socket.emit(
        "lp-gift-result",
        response
      );
    }

    // Do not broadcast a replayed payment.

/* ==========================================
   LSP V1.2C2 - REPLAY WALLET SYNCHRONIZATION
========================================== */

if (!result.ok) {
  return;
}

if (result.replayed) {

  try {

    emitCoinUpdate(body.fromUid);

    emitCoinUpdate(body.toUid);

  } catch (error) {

    console.error(
      "[SOCIAL GIFT REPLAY SYNC]",
      error.name
    );
  }

  return;
}

    const {
      postId,
      toUid,
      fromUid
    } = body;

const {
  db,
  post,
  receipt
} = result;

const cost = receipt.cost;


/* ==========================================
   SOCIAL NOTIFICATION V1.0D
   COMMITTED POST GIFT
========================================== */

if (

  body.requestId &&

  Number.isSafeInteger(cost) &&

  cost > 0 &&

  String(toUid) !== String(fromUid)

) {

  lspDispatchSocialNotification(

    String(toUid),

    {

      type: "post-gift",

      actorUid: String(fromUid),

      postId: String(post.id),

      actionId: String(body.requestId),

      amount: cost

    }

  );

}


try {

  emitPrivateSocialEvent(
        "lp-gift-post",
        post,
        {
          postId,
          total: post.gifts.total,
          fromUid,
          amount: cost
        }
      );

      emitCoinUpdate(fromUid, db);
      emitCoinUpdate(toUid, db);

      const giftText =
        `🎁 ${db[fromUid].profile.name} gifted you ${cost.toLocaleString()} 💎`;

      if (!userInbox.has(toUid)) {
        userInbox.set(toUid, []);
      }

      userInbox.get(toUid).unshift({
        type: "post-gift",
        from: fromUid,
        text: giftText,
        postId,
        amount: cost,
        time: Date.now(),
        read: false
      });

      saveInbox(
        Object.fromEntries(userInbox)
      );

      await sendPushToUser(toUid, {
        title: "You received a gift",
        body: giftText,
        url: `/social.html#post-${postId}`,
        tag: "post-gift"
      });

    } catch (error) {

      console.error(
        "[SOCIAL GIFT NOTIFY]",
        error.name
      );
    }

  } finally {

    lspDeletionAsyncInFlight--;
  }
});



/* ==========================================
   DIAMOND TRANSFER - ADMIN APPROVAL
   PLAYER REQUEST / HOLD BALANCE
========================================== */



/* LSP TRANSFER RECEIPT ENGINE V1 */
const LSP_TRANSFER_RECEIPT_TTL = 7 * 86400000;
const LSP_TRANSFER_RECEIPT_MAX = 1000;

const LSP_TRANSFER_REQUEST_PATTERN =
  /^(\d{13})\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function lspTransferRequestValid(id, now = Date.now()) {
  const match =
    typeof id === "string"
      ? LSP_TRANSFER_REQUEST_PATTERN.exec(id)
      : null;

  if (!match) return false;

  const ts = Number(match[1]);

  return (
    ts <= now + 300000 &&
    now - ts < LSP_TRANSFER_RECEIPT_TTL
  );
}

function lspTransferLiveReceipts(account, now = Date.now()) {
  const stored = account.lspTransferReceipts;

  if (stored === undefined) return Object.create(null);

  if (
    !stored ||
    typeof stored !== "object" ||
    Array.isArray(stored)
  ) {
    throw new Error("TRANSFER_RECEIPTS_INVALID");
  }

  const receipts = Object.create(null);

  for (const [key, value] of Object.entries(stored)) {
    const match = LSP_TRANSFER_REQUEST_PATTERN.exec(key);

    if (
      !match ||
      !value ||
      typeof value.id !== "string" ||
      typeof value.toUid !== "string" ||
      !Number.isSafeInteger(value.amount) ||
      value.amount <= 0
    ) {
      throw new Error("TRANSFER_RECEIPT_INVALID");
    }

    if (
      now - Number(match[1]) <
      LSP_TRANSFER_RECEIPT_TTL
    ) {
      receipts[key] = value;
    }
  }

  return receipts;
}

function lspTransferExactRecipient(users, uid, fromUid) {
  return (
    typeof uid === "string" &&
    uid.length > 0 &&
    uid.length <= 128 &&
    uid !== fromUid &&
    Object.hasOwn(users, uid) &&
    !lspDeletionTombstones.has(uid) &&
    !!users[uid]?.profile &&
    !users[uid].profile.accountBlocked
  );
}



/* LSP TRANSFER RECIPIENT RESOLVER V1 */
function resolveTransferRecipient(users, target, fromUid) {
  if (
    typeof target !== "string" ||
    !target.trim() ||
    target.length > 128
  ) {
    return null;
  }

  target = target.trim();

  let uid = null;

  if (Object.hasOwn(users, target)) {
    uid = target;
  } else {
    const normalized = target.toLowerCase();

    const matches = Object.keys(users).filter(key =>
      typeof users[key]?.profile?.name === "string" &&
      users[key].profile.name.toLowerCase() === normalized
    );

    if (matches.length !== 1) return null;

    uid = matches[0];
  }

  if (
    !uid ||
    uid === fromUid ||
    lspDeletionTombstones.has(uid) ||
    !users[uid]?.profile ||
    users[uid].profile.accountBlocked
  ) {
    return null;
  }

  return uid;
}

socket.on("coin-transfer", async (payload = {}, ack) => {
  lspDeletionAsyncInFlight++;

  let releaseFinancialLock = null;

  try {

  const respond = (data) => {
    if (typeof ack === "function") ack(data);
  };

const initialIdentity =
  securityAuth.getSocketIdentity(socket);

const fromUid = initialIdentity?.uid;

  if (!fromUid) {
    return respond({
      ok: false,
      message: "Authentication required."
    });
  }

const target =
  typeof payload.target === "string" &&
  payload.target.length <= 128
    ? payload.target.trim()
    : "";

 const rawAmount =
  securityTransaction.parseAmount(
    payload.amount,
    fromUid
  );

  if (
    !target ||
    !Number.isSafeInteger(rawAmount) ||
    rawAmount <= 0
  ) {
    return respond({
      ok: false,
      message: "Invalid recipient or diamond amount."
    });
  }

 

const amount = rawAmount;


/* LSP TRANSFER REQUEST CONTRACT V1 */
const hasRequestId =
  Object.hasOwn(payload, "requestId");

const hasRecipientUid =
  Object.hasOwn(payload, "recipientUid");

const modernRequest =
  hasRequestId || hasRecipientUid;

const requestId =
  modernRequest ? payload.requestId : null;


  /* LSP TRANSFER REQUIRED REQUEST ID V1 */
if (!hasRequestId || !hasRecipientUid) {
  return respond({
    ok: false,
    error: "CLIENT_UPDATE_REQUIRED",
    message: "Please update your application before transferring diamonds."
  });
}


if (
  modernRequest &&
  (
    !lspTransferRequestValid(requestId) ||
    typeof payload.recipientUid !== "string" ||
    payload.recipientUid !== target
  )
) {
  return respond({
    ok: false,
    error: "INVALID_TRANSFER_REQUEST",
    message: "Invalid or expired transfer request."
  });
}


const securityCode =
  typeof payload.securityCode === "string"
    ? payload.securityCode
    : "";



if (!securityCode || securityCode.length > 128) {
  return respond({
    ok: false,
    message: "Please enter a valid security code."
  });
}

let users = loadUsers();
let from = users[fromUid];

if (!from?.profile || from.profile.accountBlocked) {
  return respond({
    ok: false,
    message: "Sender account unavailable."
  });
}

if (typeof from.securityCode !== "string") {
  return respond({
    ok: false,
    message:
      "Security code unavailable. Please contact support."
  });
}


/* LSP TRANSFER FINANCIAL LOCK V1 */
releaseFinancialLock =
  securityTransaction.acquireFinancialLock(fromUid);

if (typeof releaseFinancialLock !== "function") {
  return respond({
    ok: false,
    error: "TRANSACTION_BUSY",
    message: "Another transaction is in progress. Please try again."
  });
}



/* LSP TRANSFER PRE-AWAIT RECIPIENT PIN V1 */
const pinnedRecipientUid = modernRequest
  ? payload.recipientUid
  : resolveTransferRecipient(users, target, fromUid);

if (
  !modernRequest &&
  !lspTransferExactRecipient(
    users,
    pinnedRecipientUid,
    fromUid
  )
) {
  return respond({
    ok: false,
    error: "INVALID_RECIPIENT",
    message: "Recipient not found or unavailable."
  });
}


const securityHashAtVerification = from.securityCode;

const verification =
  await securityTransaction.verifySecurityCode(

    fromUid,

    securityCode,

    securityHashAtVerification,

    (code, hash) =>
      bcrypt.compare(code, hash)

  );

if (!verification.ok) {

if (
  verification.error === "INVALID_SECURITY_CODE"
) {

  securityIDS.record(

    "TRANSACTION_AUTH_FAILED",

    lspIDSClientIp(socket.request),

    "SOCKET"

  );

}


  return respond({

    ok: false,

    error: verification.error,

    message:
      verification.error === "SECURITY_CODE_LOCKED"

        ? "Too many failed attempts. Please try again later."

        : "Transaction verification failed."

  });

}

/* RECHECK SOCKET SESSION */

const currentIdentity =
  securityAuth.getSocketIdentity(socket);

if (
  !socket.connected ||
  !currentIdentity ||
  currentIdentity.uid !== fromUid ||
!initialIdentity.sessionId ||
currentIdentity.sessionId !== initialIdentity.sessionId ||
lspDeletionTombstones.has(fromUid)
) {

  return respond({

    ok: false,

    error: "SESSION_EXPIRED",

    message: "Please sign in again."

  });

}

// Reload the latest account data after bcrypt verification.
// This prevents using the balance snapshot taken before await.
users = loadUsers();
from = users[fromUid];


if (from?.securityCode !== securityHashAtVerification) {
  return respond({
    ok: false,
    message: "Security credentials changed. Please try again."
  });
}


if (
  !from?.profile ||
  from.profile.accountBlocked ||
  from.securityCode === undefined
) {
  return respond({
    ok: false,
    message: "Sender account is unavailable."
  });
}



/* LSP TRANSFER PERSISTENT IDEMPOTENCY V1 */
const toUid = pinnedRecipientUid;

let transferReceipts = null;

if (modernRequest) {
  if (!lspTransferRequestValid(requestId)) {
    return respond({
      ok: false,
      error: "TRANSFER_REQUEST_EXPIRED"
    });
  }

  try {
    transferReceipts = lspTransferLiveReceipts(from);
  } catch (error) {
    console.error("[TRANSFER RECEIPTS]", error.message);

    return respond({
      ok: false,
      error: "STORAGE_UNAVAILABLE"
    });
  }

  if (Object.hasOwn(transferReceipts, requestId)) {
    const previous = transferReceipts[requestId];

    if (
      previous.toUid !== toUid ||
      previous.amount !== amount
    ) {
      return respond({
        ok: false,
        error: "TRANSFER_REQUEST_CONFLICT"
      });
    }


    /* LSP TRANSFER REJECTED RECEIPT REPLAY V1 */
if (previous.rejected === true) {
  return respond({
    ok: false,
    committed: false,
    definitive: true,
    requestId,
    error: previous.error,
    message: "Transfer request was rejected."
  });
}


    securityTransaction.record(
      "duplicateRequests",
      fromUid
    );

    return respond({
      ok: true,
      duplicate: true,
      committed: true,
      requestId,
      id: previous.id,
      message: "Transfer request already submitted."
    });
  }

  if (
    Object.keys(transferReceipts).length >=
    LSP_TRANSFER_RECEIPT_MAX
  ) {
    return respond({
      ok: false,
      error: "TRANSFER_RECEIPT_LIMIT"
    });
  }
}

/* LSP TRANSFER TERMINAL REJECTION V1 */
function rejectTransferPermanently(error, message) {
  if (
    !modernRequest ||
    !transferReceipts ||
    Object.hasOwn(transferReceipts, requestId)
  ) {
    return respond({
      ok: false,
      error: "TRANSACTION_UNCONFIRMED"
    });
  }

  transferReceipts[requestId] = {
    id: crypto.randomUUID(),
    toUid,
    amount,
    createdAt: Date.now(),
    rejected: true,
    error
  };

  from.lspTransferReceipts = transferReceipts;

  try {
    saveUsers(users, true);
  } catch {
    return respond({
      ok: false,
      error: "TRANSACTION_UNCONFIRMED"
    });
  }

  return respond({
    ok: false,
    committed: false,
    definitive: true,
    requestId,
    error,
    message
  });
}


/* LSP TRANSFER EXACT RECIPIENT GUARD V1 */
if (
  !lspTransferExactRecipient(users, toUid, fromUid)
) {
  return rejectTransferPermanently(
    "INVALID_RECIPIENT",
    "Recipient not found or unavailable."
  );
}

const to = users[toUid];



/* LSP TRANSFER STRICT BALANCE V1 */
const balance =
  securityTransaction.parseBalance(from.profile.coins);

if (!Number.isSafeInteger(balance)) {
  return respond({
    ok: false,
    error: "STORAGE_UNAVAILABLE"
  });
}

if (!securityTransaction.canDebit(balance, amount)) {
  return rejectTransferPermanently(
    "INSUFFICIENT_BALANCE",
    "Insufficient diamonds."
  );
}

  // Tạo mã giao dịch duy nhất
  const id = crypto.randomUUID();
  const now = Date.now();

  // Trừ khỏi số dư khả dụng để giữ chỗ
  // Chưa cộng kim cương cho người nhận
  from.profile.coins = balance - amount;

  // Danh sách yêu cầu thuộc người gửi
  from.transferRequests ||= [];

  from.transferRequests.unshift({
    id,
    fromUid,
    toUid,
    fromName: String(from.profile.name || fromUid),
    toName: String(to.profile.name || toUid),
    amount,
    status: "pending",
    createdAt: now,
    processedAt: null,
    processedBy: null,
    note: ""
  });

try {

  /* ==========================================
     STORAGE ENGINE V1.3A.4B
     DIAMOND TRANSFER HOLD PROTECTION
  ========================================== */


  /* LSP TRANSFER ATOMIC RECEIPT COMMIT V1 */
if (modernRequest) {
  transferReceipts[requestId] = {
    id,
    toUid,
    amount,
    createdAt: now
  };

  from.lspTransferReceipts = transferReceipts;
}


  saveUsers(users, true);

  securityTransaction.record(
    "successfulTransactions",
    fromUid
  );


} catch (err) {

  /* ==========================================
     STORAGE ENGINE V1.3A.4B
     TRANSFER WRITE CONFLICT HANDLER
  ========================================== */

  if (
    err.code === "LSP_WRITE_VERSION_CONFLICT"
  ) {

    return respond({

      ok: false,

      error: err.kind === "stale"
        ? "ACCOUNT_STATE_CHANGED"
        : "STORAGE_UNAVAILABLE",

      message:
        "Account data changed or unavailable. Transfer not saved. Please try again."

    });

  }

  securityTransaction.record(
    "storageErrors",
    fromUid
  );

  console.error(
    "[TRANSFER REQUEST SAVE]",
    err
  );

  return respond({

    ok: false,

    error: "TRANSACTION_UNCONFIRMED",

    id,

    message:
      "Transfer could not be confirmed. Check your transfer history and balance before sending again."

  });

}
  emitCoinUpdate(fromUid);

respond({
  ok: true,
  id,
  requestId,
  committed: true,
  duplicate: false,
  status: "pending",
  message: "Transfer request submitted for admin approval."
});

  // Gửi tín hiệu cập nhật tới admin dashboard
  io.emit("diamond-transfer-update", {
    ts: now
  });

 } finally {
  try {
    if (typeof releaseFinancialLock === "function") {
      releaseFinancialLock();
    }
  } finally {
    lspDeletionAsyncInFlight--;
  }
}
});


/* LSP TRANSFER PREVIEW SECURITY V2 */
socket.on("transfer-preview", (payload = {}) => {
  const target =
    typeof payload?.target === "string" &&
    payload.target.length <= 128
      ? payload.target.trim()
      : "";

  const previewId =
    typeof payload?.previewId === "string" &&
    payload.previewId.length <= 64
      ? payload.previewId
      : null;

  const respond = data => {
    socket.emit("transfer-preview-result", {
      ...data,
      target,
      previewId
    });
  };

  const identity =
    securityAuth.getSocketIdentity(socket);

  if (
    !identity?.uid ||
    lspDeletionTombstones.has(identity.uid)
  ) {
    return respond({
      ok: false,
      error: "AUTH_REQUIRED"
    });
  }

  const users = loadUsers();

  const uid = resolveTransferRecipient(
    users,
    target,
    identity.uid
  );

  if (!uid) {
    return respond({
      ok: false,
      error: "INVALID_RECIPIENT"
    });
  }

  const u = users[uid];

  respond({
    ok: true,
    uid,
    name: u.profile.name,
    avatar: u.profile.avatar,
    level: u.profile.level
  });
});
/* ==========================================
   DIAMOND HISTORY WITH APPROVAL STATUS
========================================== */

socket.on("coin-transfer-history", () => {

  // Sử dụng hàm xác thực phiên server
  // đã bổ sung cho hệ thống chuyển kim cương
  const uid = getVerifiedTransferUid(socket);

  if (!uid) {
    return socket.emit("coin-transfer-history-result", {
      ok: false,
      history: [],
      error: "Authentication required"
    });
  }

  const users = loadUsers();
  const me = users[uid];

  if (!me) {
    return socket.emit("coin-transfer-history-result", {
      ok: false,
      history: [],
      error: "Account not found"
    });
  }


const todayStart = getTodayStartTsVN();
const todayEnd = todayStart + 86400000;

const history = Array.isArray(me.transferHistory)
  ? me.transferHistory.filter(t => {

      const ts = Number(
        t.time || t.createdAt || 0
      );

      return ts >= todayStart && ts < todayEnd;

    })
  : [];

const requests = Array.isArray(me.transferRequests)
  ? me.transferRequests.filter(r => {

      // Keep unresolved requests visible
      if (r.status === "pending") {
        return true;
      }

      const ts = Number(
        r.processedAt || r.createdAt || 0
      );

      return ts >= todayStart && ts < todayEnd;

    })
  : [];



  // Các bản ghi chuyển cũ có thể không có ID.
  // Mặc định approved vì đã được chuyển trước đây.
  const completed = history.map(t => ({
    ...t,
    status: ["pending", "approved", "rejected"]
      .includes(t.status)
        ? t.status
        : "approved",
    time: Number(t.time || t.createdAt || 0)
  }));

  // Hiển thị cả yêu cầu pending/rejected.
  // Yêu cầu approved đã có trong transferHistory,
  // nên không đưa vào lần thứ hai.
  const requestHistory = requests
    .filter(r =>
      ["pending", "rejected", "approved"]
        .includes(r.status)
    )
    .map(r => ({
      id: r.id,
      type: "send",
      uid: r.toUid,
      name: r.toName || r.toUid,
      avatar: users[r.toUid]?.profile?.avatar || "",
      amount: r.amount,
      status: r.status,
      time: Number(r.processedAt || r.createdAt || 0),
      processedAt: r.processedAt || null,
      note: r.note || ""
    }));

  const ids = new Set(
    completed.filter(t => t.id).map(t => t.id)
  );

  const merged = [
    ...completed,
    ...requestHistory.filter(t => !ids.has(t.id))
  ];

  merged.sort((a, b) => b.time - a.time);

  socket.emit("coin-transfer-history-result", {
    ok: true,
    history: merged
  });
});





socket.on("clear-my-messages", ({ peer }) => {
  const me = socket.data.uid;
  if(!me || !peer) return;

  console.log("🧹 Clear my messages:", me, "→", peer);

  // 1️⃣ XÓA OFFLINE INBOX (CẢ 2 USER)
  [me, peer].forEach(uid => {
    const inbox = userInbox.get(uid);
    if(!inbox) return;

    const filtered = inbox.filter(
      m => !(m.from === me && m.to === peer)
    );

    userInbox.set(uid, filtered);
  });

  saveInbox(Object.fromEntries(userInbox));

  // 2️⃣ REALTIME: báo B để xóa local
  const sockets = activeUsers.get(peer);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("peer-cleared-my-messages", {
        by: me
      });
    }
  }
});





/* ==========================================
   LSP HARDENING V1.0E.4
   SECURE MESSAGE REVOCATION
========================================== */

/* ==========================================
   LIVESTREAM PRO PRIVATE CHAT V2.1
   MESSAGE HEART REACTION ENGINE
========================================== */

socket.on("chat-message-like", (payload, ack) => {

  const respond = result => {
    if (typeof ack === "function") {
      ack(result);
    }
  };

  try {

    const uid = socket.data.uid;

    if (
      socket.data.authenticated !== true ||
      !uid ||
      blockIfLocked(socket)
    ) {
      return respond({
        ok: false,
        error: "UNAUTHORIZED"
      });
    }

    const { peer, msgId, liked } = payload || {};

    if (
      !lspIsSocketObjectPayload(payload) ||
      typeof peer !== "string" ||
      !peer ||
      peer.length > 128 ||
      peer === uid ||
      typeof msgId !== "string" ||
      !msgId ||
      msgId.length > 128 ||
      typeof liked !== "boolean"
    ) {
      return respond({
        ok: false,
        error: "INVALID_PAYLOAD"
      });
    }

    /* ==========================================
       PRIVATE CHAT V2.1C.1
       GLOBAL UID RATE LIMIT
    ========================================== */

    if (!lspChatLikeRateAllow(uid)) {

      return respond({

        ok: false,

        error: "RATE_LIMIT"

      });

    }

    /* ACCOUNT SECURITY */

    const users = loadUsersReadOnly();

    const me = Object.hasOwn(users, uid)
      ? users[uid]
      : null;

    const you = Object.hasOwn(users, peer)
      ? users[peer]
      : null;

    if (
      !me?.profile ||
      !you?.profile ||
      me.profile.accountBlocked ||
      you.profile.accountBlocked ||
      lspDeletionTombstones.has(uid) ||
      lspDeletionTombstones.has(peer)
    ) {
      return respond({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });
    }

    const blocked = (profile, target) =>
      Array.isArray(profile.blockedUsers) &&
      profile.blockedUsers.includes(target);

    if (
      blocked(me.profile, peer) ||
      blocked(you.profile, uid)
    ) {
      return respond({
        ok: false,
        error: "BLOCKED"
      });
    }

    const admin =
      me.role === "admin" ||
      me.profile.role === "admin" ||
      you.role === "admin" ||
      you.profile.role === "admin";

    if (
      !admin &&
      (
        !Array.isArray(me.profile.friends) ||
        !me.profile.friends.includes(peer) ||
        !Array.isArray(you.profile.friends) ||
        !you.profile.friends.includes(uid)
      )
    ) {
      return respond({
        ok: false,
        error: "FRIENDS_ONLY"
      });
    }

    /* FIND EXACT CONVERSATION MESSAGE */

    const matches = lspInboxList(uid).filter(m =>

      lspInboxIsMessage(m) &&

      m.id === msgId &&

      (
        (m.from === uid && m.to === peer) ||
        (m.from === peer && m.to === uid)
      )

    );

    if (matches.length !== 1) {
      return respond({
        ok: false,
        error: "MESSAGE_NOT_FOUND"
      });
    }



       const message = matches[0];

    /* ==========================================
       PRIVATE CHAT V2.1C.2
       REACTION REVISION ENGINE
    ========================================== */

    const copies = [];

    for (const participant of new Set([
      message.from,
      message.to
    ])) {

      const records = lspInboxList(participant)
        .filter(item =>

          item?.id === message.id &&

          item.from === message.from &&

          item.to === message.to

        );

      if (records.length > 1) {

        return respond({
          ok: false,
          error: "MESSAGE_NOT_FOUND"
        });

      }

      copies.push(...records);

    }


    /* REVOCATION ALWAYS WINS */

    if (copies.some(item =>

      item.revoked ||
      item.text === "__REVOKED__"

    )) {

      return respond({
        ok: false,
        error: "MESSAGE_REVOKED"
      });

    }


    /* NORMALIZE LEGACY REVISION */

    const getVersion = item =>

      Number.isSafeInteger(item.likesVersion) &&
      item.likesVersion >= 0

        ? item.likesVersion

        : 0;


    /* FIND MOST RECENT STORED COPY */

    let latest = message;

    for (const item of copies) {

      if (
        getVersion(item) >
        getVersion(latest)
      ) {

        latest = item;

      }

    }

    const currentVersion = getVersion(latest);


    /* NORMALIZE REACTION PARTICIPANTS */

    const normalizeLikes = item =>

      [...new Set(

        Array.isArray(item.likes)

          ? item.likes.filter(id =>

              id === message.from ||
              id === message.to

            )

          : []

      )].sort();


    const previousLikes = normalizeLikes(latest);

    const likes = new Set(previousLikes);


    /* APPLY DESIRED REACTION STATE */

    if (liked) {

      likes.add(uid);

    } else {

      likes.delete(uid);

    }

    const nextLikes = [...likes].sort();


    /* COMPARE REACTION STATES */

    const sameLikes = (a, b) =>

      a.length === b.length &&

      a.every((value, index) =>

        value === b[index]

      );


    const reactionChanged =

      !sameLikes(previousLikes, nextLikes);


    const conflictingRevision = copies.some(item =>

      getVersion(item) === currentVersion &&

      !sameLikes(
        normalizeLikes(item),
        previousLikes
      )

    );


    let nextVersion = currentVersion;

    if (
      reactionChanged ||
      conflictingRevision
    ) {

      if (
        currentVersion >=
        Number.MAX_SAFE_INTEGER
      ) {

        return respond({
          ok: false,
          error: "LIKE_VERSION_EXHAUSTED"
        });

      }

      nextVersion++;

    }


    /* ATOMIC REACTION STORAGE */

    const updates = new Map();

    for (const item of copies) {

      const unchanged =

        Array.isArray(item.likes) &&

        sameLikes(item.likes, nextLikes) &&

        getVersion(item) === nextVersion;

      if (unchanged) {

        continue;

      }

      lspInboxQueueState(

        updates,

        item,

        {

          likes: [...nextLikes],

          likesVersion: nextVersion

        }

      );

    }

    if (updates.size > 0) {

      lspInboxCommitState(updates);

    }

    /* REALTIME DELIVERY */

    const result = {
      ok: true,
      msgId,
      fromUid: message.from,
      toUid: message.to,
      likes: nextLikes,
      likesVersion: nextVersion
    };

    for (const participant of [uid, peer]) {

      for (const target of lspInboxSockets(participant)) {

        target.emit(
          "chat-message-like-update",
          result
        );

      }

    }

    respond(result);

  } catch (error) {

    console.error(
      "[CHAT MESSAGE LIKE]",
      error.message
    );

    respond({
      ok: false,
      error: "LIKE_FAILED"
    });

  }

});



/* ==========================================
   PRIVATE CHAT V2.1C.3B
   SECURE MESSAGE REVOCATION ENGINE
========================================== */

socket.on("revoke-message", (payload, ack) => {

  const respond = result => {

    if (typeof ack === "function") {

      ack(result);

    }

  };

  try {

    const fromUid = socket.data.uid;


    /* AUTHENTICATION */

    if (

      socket.data.authenticated !== true ||

      !fromUid ||

      blockIfLocked(socket)

    ) {

      return respond({
        ok: false,
        error: "UNAUTHORIZED"
      });

    }


    /* PAYLOAD VALIDATION */

    if (!lspIsSocketObjectPayload(payload)) {

      return respond({
        ok: false,
        error: "INVALID_PAYLOAD"
      });

    }

    const { msgId, to } = payload;

    const validMessageId =

      (
        typeof msgId === "string" &&
        msgId.length > 0 &&
        msgId.length <= 128
      ) ||

      (
        Number.isSafeInteger(msgId) &&
        msgId > 0
      );


    if (

      !validMessageId ||

      (
        to !== undefined &&

        (
          typeof to !== "string" ||
          !to ||
          to.length > 128 ||
          to === fromUid
        )
      )

    ) {

      return respond({
        ok: false,
        error: "INVALID_PAYLOAD"
      });

    }


    /* ACCOUNT DELETION GUARD */

    if (lspDeletionTombstones.has(fromUid)) {

      return respond({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });

    }


    /* VERIFY MESSAGE OWNERSHIP */

    const matches = lspInboxList(fromUid)
      .filter(m =>

        lspInboxIsMessage(m) &&

        m.id === msgId &&

        m.from === fromUid &&

        (
          to === undefined ||
          m.to === to
        )

      );


    if (matches.length !== 1) {

      return respond({
        ok: false,
        error: "MESSAGE_NOT_FOUND"
      });

    }


    const message = matches[0];


    /* VERIFY ALL EXISTING COPIES */

    const copies = [];

    for (const participant of new Set([

      message.from,

      message.to

    ])) {

      const records = lspInboxList(participant)
        .filter(item =>

          item?.id === message.id &&

          item.from === message.from &&

          item.to === message.to

        );

      if (records.length > 1) {

        return respond({
          ok: false,
          error: "MESSAGE_NOT_FOUND"
        });

      }

      copies.push(...records);

    }


    /* IDEMPOTENT REVOCATION */

    const updates = new Map();

    for (const item of copies) {

      const unchanged =

        item.revoked === true &&

        item.text === "__REVOKED__" &&

        Array.isArray(item.likes) &&

        item.likes.length === 0 &&

        item.replyTo === null;

      if (unchanged) {

        continue;

      }

      lspInboxQueueState(

        updates,

        item,

        {

          text: "__REVOKED__",

          revoked: true,

          likes: [],

          replyTo: null

        }

      );

    }


    /* PERSIST BEFORE REALTIME DELIVERY */

    if (updates.size > 0) {

      lspInboxCommitState(updates);

    }


    /* PARTICIPANT-ONLY DELIVERY */

    const result = {

      ok: true,

      msgId,

      fromUid,

      toUid: message.to

    };


    for (const uid of new Set([

      fromUid,

      message.to

    ])) {

      for (const target of lspInboxSockets(uid)) {

        target.emit(

          "revoke-message",

          result

        );

      }

    }

    respond(result);


  } catch (error) {

    console.error(

      "[CHAT REVOKE SAVE]",

      error.message

    );

    respond({

      ok: false,

      error: "REVOKE_FAILED"

    });

  }

});

socket.on("user-block", ({ uid }) => {
  const me = socket.data.uid;
  if (!me || !uid || me === uid) return;

  const db = loadUsers();
  const uMe = db[me];
  if (!uMe) return;

uMe.profile.blockedUsers ||= [];

  if (!uMe.profile.blockedUsers.includes(uid)) {
  uMe.profile.blockedUsers.push(uid);
  }

  // 🔥 BLOCK → TỰ HUỶ KẾT BẠN NẾU CÓ
  uMe.profile.friends = (uMe.profile.friends || []).filter(x => x !== uid);

  // Remove incoming follow request
uMe.profile.friendRequests =
  (uMe.profile.friendRequests || [])
    .filter(x => String(x) !== String(uid));

  const uYou = db[uid];
  if (uYou) {
    uYou.profile.friends =
      (uYou.profile.friends || []).filter(x => x !== me);

    // xoá request 2 chiều nếu còn
    uYou.profile.friendRequests =
      (uYou.profile.friendRequests || []).filter(x => x !== me);
  }

saveUsers(db);

// REALTIME - FRIEND STATUS
emitToUser(String(me), "friend-updated", {});
emitToUser(String(uid), "friend-updated", {});

emitLobbyUpdate();
/* =====================================
   REFRESH SOCIAL FEED AFTER BLOCK
===================================== */

refreshSocialFeedForUser(me);
refreshSocialFeedForUser(uid);


  // 🔔 REALTIME: BLOCK (BÁO CHO NGƯỜI BỊ BLOCK)
const sockets = activeUsers.get(uid);
if (sockets) {
  for (const sid of sockets) {
    io.to(sid).emit("user-blocked", {
      by: me
    });
  }
}


  socket.emit("user-blocked", { uid });
});




socket.on("user-unblock", ({ uid }) => {
  const me = socket.data.uid;
  if (!me || !uid) return;

  const db = loadUsers();
  const uMe = db[me];
  if (!uMe) return;

uMe.profile.blockedUsers =
  (uMe.profile.blockedUsers || []).filter(x => x !== uid);


  saveUsers(db);

  emitLobbyUpdate();

  // 🔔 realtime cho chính mình
  socket.emit("user-unblocked", { uid });

  // 🔔 realtime cho người vừa được unblock
  const sockets = activeUsers.get(uid);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("user-unblocked-by", {
        by: me
      });
    }
  }
});




socket.on("friend-request", ({ to }) => {

  
  const from = socket.data.uid;
  if (!from || !to || from === to) return;

  const db = loadUsers();
  const uFrom = db[from];
  const uTo = db[to];
  if (!uFrom || !uTo) return;


// 🚫 BLOCK CHECK
if (
  (uFrom.profile.blockedUsers || []).includes(to) ||
  (uTo.profile.blockedUsers || []).includes(from)
) {
  return;
}

  uFrom.profile.friends ||= [];
  uTo.profile.friends ||= [];
  uTo.profile.friendRequests ||= [];

  // đã là bạn → bỏ qua
  if (uFrom.profile.friends.includes(to)) return;

  // đã gửi rồi → bỏ qua
  if (uTo.profile.friendRequests.includes(from)) return;

uTo.profile.friendRequests.push(from);

saveUsers(db);

// REALTIME - FRIEND NOTIFICATION
emitToUser(String(to), "friend-updated", {});
emitToUser(String(from), "friend-updated", {});

// REALTIME - FOLLOW LIVE ROOM
emitLobbyUpdate();

// REALTIME - FOLLOW SOCIAL POSTS
refreshSocialFeedForUser(from);

  // realtime nếu online
  const sockets = activeUsers.get(to);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("friend-request", {
        from,
        name: uFrom.profile.name,
        avatar: uFrom.profile.avatar
      });
    }
  }
});

socket.on("friend-respond", ({ from, accept }) => {
  const to = socket.data.uid;
  if (!from || !to) return;

  const db = loadUsers();
  const uFrom = db[from];
  const uTo = db[to];
  if (!uFrom || !uTo) return;

  uFrom.profile.friends ||= [];
  uTo.profile.friends ||= [];
  uTo.profile.friendRequests ||= [];

  // xoá request
  uTo.profile.friendRequests =
    uTo.profile.friendRequests.filter(x => x !== from);

  if (accept) {
    if (!uFrom.profile.friends.includes(to))
      uFrom.profile.friends.push(to);

    if (!uTo.profile.friends.includes(from))
      uTo.profile.friends.push(from);
  }

saveUsers(db);
// REALTIME - UPDATE FRIEND BADGES
emitToUser(String(from), "friend-updated", {});
emitToUser(String(to), "friend-updated", {});
// Refresh live lobby
emitLobbyUpdate();

// Refresh social feed
refreshSocialFeedForUser(from);
refreshSocialFeedForUser(to);


  // báo realtime cho người gửi
  const sockets = activeUsers.get(from);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("friend-respond", {
        uid: to,
        accept
      });
    }
  }

// 🔔 REALTIME: ĐÃ LÀ BẠN (BẬT CHAT CHO CẢ 2)
if (accept) {
  const socketsA = activeUsers.get(from); // người gửi lời mời
  const socketsB = activeUsers.get(to);   // người accept

  [socketsA, socketsB].forEach(socks => {
    if (!socks) return;
    for (const sid of socks) {
      io.to(sid).emit("friend-accepted", {
        a: from,
        b: to
      });
    }
  });
}


});


/* ==========================================
   CANCEL FOLLOW REQUEST
========================================== */

socket.on("friend-cancel", ({ uid }) => {

  if (socket.data.authenticated !== true) return;

  const meUid = String(socket.data.uid || "");
  const targetUid = String(uid || "");

  if (!meUid || !targetUid || meUid === targetUid) {
    return;
  }

  const db = loadUsers();

  const me = db[meUid];
  const other = db[targetUid];

  if (!me?.profile || !other?.profile) return;

  // Remove outgoing follow request
  other.profile.friendRequests =
    (other.profile.friendRequests || [])
      .filter(id => String(id) !== meUid);

saveUsers(db);
// REALTIME - REMOVE FRIEND NOTIFICATION
emitToUser(meUid, "friend-updated", {});
emitToUser(targetUid, "friend-updated", {});
// Refresh live lobby
emitLobbyUpdate();

// Refresh social feed
refreshSocialFeedForUser(meUid);

});




socket.on("friend-remove", ({ uid }) => {
  const me = socket.data.uid;
  if (!me || !uid) return;

  const db = loadUsers();
  const uMe = db[me];
  const uYou = db[uid];
  if (!uMe || !uYou) return;

  uMe.profile.friends ||= [];
  uYou.profile.friends ||= [];

  // ❌ xoá 2 chiều
  uMe.profile.friends = uMe.profile.friends.filter(x => x !== uid);
  uYou.profile.friends = uYou.profile.friends.filter(x => x !== me);

saveUsers(db);

// REALTIME - FRIEND STATUS
emitToUser(String(me), "friend-updated", {});
emitToUser(String(uid), "friend-updated", {});

emitLobbyUpdate();

  refreshSocialFeedForUser(me);
refreshSocialFeedForUser(uid);

  // 🔁 realtime nếu người kia online
  const sockets = activeUsers.get(uid);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("friend-removed", { uid: me });
    }
  }

  // báo lại cho người bấm
  socket.emit("friend-removed", { uid });
});


/* ==========================================
   SOCIAL - ADVANCED REPLY ENGINE V1.8
========================================== */

function lspAdvancedReplyAction(
  socket,
  event,
  payload,
  ack
) {

  const reject = error =>
    lspSocialReject(
      socket,
      event,
      error,
      ack
    );

  const {
    postId,
    commentIndex,
    commentId,
    replyId,
    childId,
    uid
  } = payload;

  const actorUid = socket.data.uid;

  const post = getPost(postId);

  if (
    !post ||
    !actorUid ||
    String(uid) !== String(actorUid) ||
    !canInteractSocialPost(socket, post)
  ) {

    return reject("POST_ACCESS_DENIED");

  }

  const c = post.comments?.[commentIndex];

  if (
    !c ||
    !Array.isArray(c.replies) ||
    (
      commentId !== undefined &&
      String(c.id) !== String(commentId)
    )
  ) {

    return reject("COMMENT_CHANGED");

  }

  const replyIndex = c.replies.findIndex(
    r => String(r.id) === String(replyId)
  );

  if (replyIndex < 0) {

    return reject("REPLY_NOT_FOUND");

  }

  const parent = c.replies[replyIndex];

  const isChildAction =
    event === "lp-like-reply-child" ||
    event === "lp-delete-reply-child";

  let target = parent;

  let targetList = c.replies;

  let targetIndex = replyIndex;

  if (isChildAction) {

    if (!Array.isArray(parent.replies)) {

      return reject("REPLY_NOT_FOUND");

    }

    targetIndex = parent.replies.findIndex(
      r => String(r.id) === String(childId)
    );

    if (targetIndex < 0) {

      return reject("REPLY_NOT_FOUND");

    }

    targetList = parent.replies;

    target = targetList[targetIndex];

  }

  const data = {

    postId: post.id,

    commentIndex,

    commentId: c.id,

    replyId: parent.id

  };

  if (isChildAction) {

    data.childId = target.id;

  }


  /* ===== LIKE / UNLIKE ===== */

  if (
    event === "lp-like-reply" ||
    event === "lp-like-reply-child"
  ) {

    if (!Array.isArray(target.likes)) {

      target.likes = [];

    }

    const index = target.likes.findIndex(
      id => String(id) === String(actorUid)
    );

    const liked = index < 0;

    if (liked) {

      target.likes.push(actorUid);

    } else {

      target.likes.splice(index, 1);

    }

    data.likes = target.likes.length;

    data.liked = liked;

    data.actorUid = actorUid;

  }


  /* ===== DELETE REPLY ===== */

  else if (
    event === "lp-delete-reply" ||
    event === "lp-delete-reply-child"
  ) {

    if (
      String(target.uid) !== String(actorUid) &&
      String(post.uid) !== String(actorUid)
    ) {

      return reject("REPLY_ACCESS_DENIED");

    }

    targetList.splice(targetIndex, 1);

  }


  /* ===== REPLY TO REPLY ===== */

  else if (event === "lp-reply-child") {

    const text = String(
      payload.text || ""
    ).trim();

    if (!text || text.length > 200) {

      return reject("INVALID_COMMENT");

    }

    const user = loadUsersReadOnly()[actorUid];

    if (!user?.profile) {

      return reject("ACCOUNT_NOT_FOUND");

    }

    if (!Array.isArray(parent.replies)) {

      parent.replies = [];

    }

    const child = {

      id: crypto.randomUUID(),

      uid: actorUid,

      name: String(
        user.profile.name || "User"
      ).slice(0, 256),

      avatar: normalizeAvatar(
        user.profile.avatar
      ),

      text,

      time: Date.now(),

      likes: [],

      replies: []

    };

    parent.replies.push(child);

    data.child = child;

  }

  else {

    return reject("INVALID_SOCIAL_EVENT");

  }


/* ===== PERSIST BEFORE CONFIRM ===== */

if (!saveSocial()) {

  throw new Error("SOCIAL_SAVE_FAILED");

}

emitPrivateSocialEvent(
  event,
  post,
  data
);


/* ==========================================
   SOCIAL NOTIFICATION V1.0D
   ADVANCED REPLY INTEGRATION
========================================== */

if (

  target?.uid &&

  String(target.uid) !== String(actorUid)

) {

  /* ===== LIKE REPLY LEVEL 1 ===== */

  if (

    event === "lp-like-reply" &&

    data.liked === true &&

    target.id

  ) {

    lspDispatchSocialNotification(

      String(target.uid),

      {

        type: "reply-like",

        actorUid: String(actorUid),

        postId: String(post.id),

        targetId: String(target.id)

      }

    );

  }


  /* ===== REPLY LEVEL 2 ===== */

  else if (

    event === "lp-reply-child" &&

    parent.id &&

    data.child?.id

  ) {

    lspDispatchSocialNotification(

      String(target.uid),

      {

        type: "reply-child",

        actorUid: String(actorUid),

        postId: String(post.id),

        targetId: String(parent.id),

        actionId: String(data.child.id)

      }

    );

  }


  /* ===== LIKE REPLY LEVEL 2 ===== */

  else if (

    event === "lp-like-reply-child" &&

    data.liked === true &&

    target.id

  ) {

    lspDispatchSocialNotification(

      String(target.uid),

      {

        type: "reply-child-like",

        actorUid: String(actorUid),

        postId: String(post.id),

        targetId: String(target.id)

      }

    );

  }

}


if (typeof ack === "function") {

    ack({

      ok: true,

      ...data

    });

  }


  /* ===== PUSH NOTIFICATION ===== */

  const notifyLike =

    (
      event === "lp-like-reply" ||
      event === "lp-like-reply-child"
    ) && data.liked;

  const notifyReply =
    event === "lp-reply-child";

  if (
    (notifyLike || notifyReply) &&
    target.uid &&
    String(target.uid) !== String(actorUid)
  ) {

    lspDeletionAsyncInFlight++;

    Promise.resolve()
      .then(() => sendPushToUser(target.uid, {

        title: notifyLike
          ? "❤️ Reply liked"
          : "💬 New reply",

        body: notifyLike

          ? `${
              socket.data.profile?.name ||
              "Someone"
            } liked your reply`

          : `${
              data.child.name
            }: ${
              data.child.text.slice(0, 60)
            }`,

        url: `/social.html#post-${postId}`

      }))
      .catch(error => {

        console.warn(
          "[ADVANCED REPLY PUSH]",
          error.message
        );

      })
      .finally(() => {

        lspDeletionAsyncInFlight--;

      });

  }

}



lspSocialOn(socket, "lp-like-reply", (payload, ack) => {

  return lspAdvancedReplyAction(
    socket,
    "lp-like-reply",
    payload,
    ack
  );

});




lspSocialOn(socket, "lp-reply-child", (payload, ack) => {

  return lspAdvancedReplyAction(
    socket,
    "lp-reply-child",
    payload,
    ack
  );

});


/* ==========================================
   SOCIAL - COMMENT LIKE V1.7
========================================== */

lspSocialOn(socket, "lp-like-comment", async (
  { postId, index, uid, commentId },
  ack
) => {

  lspDeletionAsyncInFlight++;

  try {

    const reject = error =>
      lspSocialReject(
        socket,
        "lp-like-comment",
        error,
        ack
      );

    const post = getPost(postId);

    if (
      !post ||
      !socket.data.uid ||
      String(uid) !== String(socket.data.uid) ||
      !canInteractSocialPost(socket, post)
    ) {

      return reject("POST_ACCESS_DENIED");

    }

    const c = post.comments?.[index];

    if (
      !c ||
      (
        commentId !== undefined &&
        String(c.id) !== String(commentId)
      )
    ) {

      return reject("COMMENT_CHANGED");

    }

    if (!Array.isArray(c.likes)) {

      c.likes = [];

    }

    const i = c.likes.findIndex(
      id => String(id) === String(uid)
    );

    const liked = i === -1;

    if (liked) {

      c.likes.push(uid);

    } else {

      c.likes.splice(i, 1);

    }

    if (!saveSocial()) {

      throw new Error("SOCIAL_SAVE_FAILED");

    }

emitPrivateSocialEvent(
  "lp-like-comment",
  post,
  {
    postId,
    index,
    commentId: c.id,
    likes: c.likes.length,
    actorUid: uid,
    liked
  }
);


/* ==========================================
   SOCIAL NOTIFICATION V1.0D
   COMMENT LIKE
========================================== */

if (

  liked &&

  c.id &&

  c.uid &&

  String(c.uid) !== String(uid)

) {

  lspDispatchSocialNotification(

    String(c.uid),

    {

      type: "comment-like",

      actorUid: String(uid),

      postId: String(post.id),

      targetId: String(c.id)

    }

  );

}


if (typeof ack === "function") {

      ack({
        ok: true,
        postId,
        commentId: c.id,
        liked,
        likeCount: c.likes.length
      });

    }

    /* ===== PUSH NOTIFICATION ===== */

    if (liked && c.uid && c.uid !== uid) {

      try {

        await sendPushToUser(c.uid, {
          title: "❤️ Comment liked",
          body:
            `${socket.data.profile?.name || "Someone"} liked your comment`,
          url: `/social.html#post-${postId}`
        });

      } catch (error) {

        console.warn(
          "[COMMENT LIKE PUSH]",
          error.message
        );

      }

    }

  } finally {

    lspDeletionAsyncInFlight--;

  }

});


lspSocialOn(socket, "lp-delete", ({ postId, uid }) => {
  const actorUid = socket.data.uid;

  if (!actorUid) return;
  if (String(uid) !== String(actorUid)) return;

  const idx = lpPosts.findIndex(
    p => String(p.id) === String(postId)
  );

  if (idx < 0) return;

  const post = lpPosts[idx];
  const db = loadUsers();

  const isOwner =
    String(post.uid) === String(actorUid);

  const isAdmin =
    db[actorUid]?.role === "admin";

  if (!isOwner && !isAdmin) return;

lpPosts.splice(idx, 1);

if (!saveSocial()) {

  throw new Error(
    "SOCIAL_SAVE_FAILED"
  );

}

// Notify only after the deletion
// has committed successfully.

emitPrivateSocialEvent(
  "lp-delete",
  post,
  { postId }
);
});



  // ===== LIVESTREAM PRO SOCIAL =====


/* ==========================================
   LOAD SOCIAL FEED - FRIENDS ONLY
========================================== */
/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0E.2
   REGISTER NOTIFICATION SOCKET
========================================== */

lspRegisterSocialNotificationSocket(socket);


/* ==========================================
   PROFILE - MY SOCIAL POSTS V1.0
========================================== */

lspSocialOn(socket, "lp-request-my-posts", () => {

  const uid = String(socket.data.uid || "");

  if (!uid) return;

  const db = loadUsersReadOnly();

  if (!Object.hasOwn(db, uid)) return;

  const posts = lpPosts
    .filter(post =>
      String(post.uid) === uid
    )
    .sort((a, b) =>
      Number(b.time || 0) -
      Number(a.time || 0)
    )
    .map(post => ({

      id: post.id,
      uid: post.uid,

      name: db[uid]?.profile?.name || post.name,

      avatar: normalizeAvatar(
        db[uid]?.profile?.avatar || post.avatar
      ),

      text: post.text || "",

      images: Array.isArray(post.images)
        ? post.images.slice(0, 5)
        : post.image
          ? [post.image]
          : [],

      video: post.video || "",

      time: post.time,

      /* ===== LIKE ===== */

      likeCount: Array.isArray(post.likes)
        ? post.likes.length
        : 0,

      likedByMe: Array.isArray(post.likes)
        ? post.likes.some(id => String(id) === uid)
        : false,


      /* ===== COMMENTS ===== */

      commentCount: Array.isArray(post.comments)
        ? post.comments.length
        : 0,

      /* ===== COMMENTS V1.7 ===== */

      comments: Array.isArray(post.comments)
        ? post.comments.map(c => ({

            id: c.id,

            uid: c.uid,

            name:
              db[c.uid]?.profile?.name ||
              c.name ||
              "User",

            avatar: normalizeAvatar(
              db[c.uid]?.profile?.avatar ||
              c.avatar
            ),

            text: String(c.text || ""),

            time: c.time,

            likeCount: Array.isArray(c.likes)
              ? c.likes.length
              : 0,

            likedByMe: Array.isArray(c.likes)
              ? c.likes.some(id => String(id) === uid)
              : false,

/* ===== ADVANCED REPLIES V1.8 ===== */

replies: Array.isArray(c.replies)
  ? c.replies.map(r => ({

      id: r.id,

      uid: r.uid,

      name:
        db[r.uid]?.profile?.name ||
        r.name ||
        "User",

      avatar: normalizeAvatar(
        db[r.uid]?.profile?.avatar ||
        r.avatar
      ),

      text: String(r.text || ""),

      time: r.time,

      likeCount: Array.isArray(r.likes)
        ? r.likes.length
        : 0,

      likedByMe: Array.isArray(r.likes)
        ? r.likes.some(id => String(id) === uid)
        : false,

      replies: Array.isArray(r.replies)
        ? r.replies.map(child => ({

            id: child.id,

            uid: child.uid,

            name:
              db[child.uid]?.profile?.name ||
              child.name ||
              "User",

            avatar: normalizeAvatar(
              db[child.uid]?.profile?.avatar ||
              child.avatar
            ),

            text: String(child.text || ""),

            time: child.time,

            likeCount: Array.isArray(child.likes)
              ? child.likes.length
              : 0,

            likedByMe: Array.isArray(child.likes)
              ? child.likes.some(id => String(id) === uid)
              : false

          }))
        : []

    }))
  : []

          }))
        : [],


      /* ===== GIFTS ===== */

      giftTotal:
        Number.isSafeInteger(post.gifts?.total) &&
        post.gifts.total >= 0
          ? post.gifts.total
          : 0

    }));

  socket.emit("lp-my-posts", posts);

});



lspSocialOn(socket, "lp-request-feed", () => {
  const uid = socket.data.uid;
  if (!uid) {
    socket.emit("lp-init", []);
    return;
  }

  const db = loadUsers();

  socket.emit(
    "lp-init",
    getVisibleSocialPosts(uid, db)
  );
});




/* ==========================================
   SOCIAL - FULL MEDIA EDIT V1.4
========================================== */

lspSocialOn(socket, "lp-edit-post", (payload, ack) => {

  const {
    postId,
    text,
    images,
    video
  } = payload;

  const reject = error => {

    return lspSocialReject(
      socket,
      "lp-edit-post",
      error,
      ack
    );

  };

  const actorUid = socket.data.uid;

  const post = getPost(postId);

  if (
    !actorUid ||
    !post ||
    String(post.uid) !== String(actorUid)
  ) {

    return reject("POST_ACCESS_DENIED");

  }

  const nextText = typeof text === "string"

    ? text.trim().slice(0, LSP_SOCIAL_POST_TEXT_MAX)

    : String(post.text || "");


  /* ===== EXISTING MEDIA ===== */

  const oldImages = Array.isArray(post.images)

    ? post.images

    : post.image

      ? [post.image]

      : [];

  const oldVideo = String(post.video || "");


  /* ===== VALIDATE NEW IMAGES ===== */

  if (
    images !== undefined &&
    (
      !Array.isArray(images) ||
      images.length > 5 ||
      !images.every(url =>
        lspSocialMedia(url) && Boolean(url)
      )
    )
  ) {

    return reject("INVALID_POST_IMAGES");

  }


  /* ===== VALIDATE NEW VIDEO ===== */

  if (
    video !== undefined &&
    !lspSocialMedia(video)
  ) {

    return reject("INVALID_POST_VIDEO");

  }


  const nextImages = Array.isArray(images)

    ? [...images]

    : [...oldImages];

  const nextVideo = typeof video === "string"

    ? video

    : oldVideo;


  /* ===== PREVENT EMPTY POST ===== */

  if (
    !nextText &&
    !nextImages.length &&
    !nextVideo
  ) {

    return reject("EMPTY_POST");

  }


  /* ===== UPDATE POST ===== */

  post.text = nextText;

  post.images = nextImages;

  post.video = nextVideo;

  delete post.image;

  post.edited = Date.now();


  /* ===== PERSIST BEFORE BROADCAST ===== */

  if (!saveSocial()) {

    throw new Error("SOCIAL_SAVE_FAILED");

  }


  /* ===== REALTIME SOCIAL SYNC ===== */

  emitSocialPostToAllowedUsers(

    "lp-edit-post",

    post,

    {

      postId: post.id,

      text: post.text,

      images: post.images,

      video: post.video,

      edited: post.edited

    }

  );


  /* ===== SUCCESS ACK ===== */

  if (typeof ack === "function") {

    ack({

      ok: true,

      postId: post.id

    });

  }

});



lspSocialOn(socket, "lp-post", (post, ack) => {
  const uid = socket.data.uid;

  const db = loadUsers();
  const user = db[uid];

  if (!uid || !user || !post) {
  return lspSocialReject(
    socket,
    "lp-post",
    "POST_ACCESS_DENIED",
    ack
  );
}

  const text = String(post.text || "").trim();

  const images = Array.isArray(post.images)
    ? post.images.slice(0, 5)
    : [];

  const video = String(post.video || "");

  if (!text && !images.length && !video) {
  return lspSocialReject(
    socket,
    "lp-post",
    "EMPTY_POST",
    ack
  );
}

/* SOCIAL POST IDEMPOTENCY V1.0 */

const clientRequestId =
  post.clientRequestId || "";

if (clientRequestId) {

  const existing = lpPosts.find(item =>
    String(item.uid) === String(uid) &&
    item.clientRequestId === clientRequestId
  );

  if (existing) {

    if (typeof ack === "function") {

      ack({
        ok: true,
        event: "lp-post",
        postId: existing.id,
        duplicate: true
      });

    }

    return;

  }

}

const clean = {
  id: Date.now() + "_" +
    Math.random().toString(36).slice(2),

  ...(clientRequestId
    ? { clientRequestId }
    : {}),

    uid: String(uid),

    name: String(
      user.profile?.name || "User"
    ).slice(0, 20),

    avatar: String(
      user.profile?.avatar || ""
    ),

    text: text.slice(0, LSP_SOCIAL_POST_TEXT_MAX),

    images,
    video,

    time: Date.now(),
    likes: [],
    comments: []
  };

  lpPosts.unshift(clean);

  if (lpPosts.length > 200) {
    lpPosts.length = 200;
  }



/* ==========================================
   SOCIAL POST COMMITTED ACK V1.0
========================================== */

if (!saveSocial()) {

  return lspSocialReject(
    socket,
    "lp-post",
    "SOCIAL_SAVE_FAILED",
    ack
  );

}

/* ACK ONLY AFTER SUCCESSFUL COMMIT */

if (typeof ack === "function") {

  try {

    ack({
      ok: true,
      event: "lp-post",
      postId: clean.id
    });

  } catch (error) {

    console.warn(
      "[SOCIAL POST ACK]",
      error?.name
    );

  }

}

/* REALTIME DELIVERY */

try {

  emitSocialPostToAllowedUsers(
    "lp-post",
    clean,
    clean
  );

} catch (error) {

  console.error(
    "[SOCIAL POST DELIVERY]",
    error?.name
  );

}

/* SOCIAL NOTIFICATION */

try {

  lspNotifyNewSocialPost(clean);

} catch (error) {

  console.error(
    "[SOCIAL POST NOTIFICATION]",
    error?.name
  );

}


});



lspSocialOn(socket, "lp-like", async ({ postId, uid }, ack) => {
  lspDeletionAsyncInFlight++;
  try {


const post = getPost(postId);
const actorUid = socket.data.uid;

if (
  !actorUid ||
  !post ||
  String(uid) !== String(actorUid) ||
  !canInteractSocialPost(socket, post)
) {

  return lspSocialReject(
    socket,
    "lp-like",
    "POST_ACCESS_DENIED",
    ack
  );

}


  
  post.likes = post.likes || [];

  const i = post.likes.indexOf(uid);
  const liked = i < 0;

  if (liked) post.likes.push(uid);
  else post.likes.splice(i, 1);

  if (!saveSocial()) { throw new Error("SOCIAL_SAVE_FAILED"); }



/* ==========================================
   SOCIAL REWARD V2.0
   SERVER SIDE LIKE REWARD
========================================== */

if (
  liked &&
  String(post.uid) !== String(actorUid)
) {

  try {

    const rewardDb = loadUsers();

    const ownerUid = String(post.uid);

    const owner = Object.hasOwn(
      rewardDb,
      ownerUid
    )
      ? rewardDb[ownerUid]
      : null;

    if (owner?.profile) {

      const reward = rewardDailySocialPost(
        owner,
        post
      );

      if (reward.rewarded) {

        // Commit số dư và nhiệm vụ cùng nhau.
        saveUsers(rewardDb, true);

        // Đồng bộ số dư của CHỦ BÀI.
        emitCoinUpdate(ownerUid);

        // Thông báo tới CHỦ BÀI,
        // không phải người vừa bấm Like.
        emitToUser(
          ownerUid,
          "daily-social-reward",
          {
            amount: reward.amount,
            balance: reward.balance,
            day: reward.day,
            postId: reward.postId,
            validLikes: reward.validLikes,
            dailyReward: reward.dailyReward,
            remainingReward:
              reward.remainingReward,

            message:
              "+" + reward.amount +
              " Diamonds have been added to your wallet."
          }
        );

        console.log(
          "[SOCIAL REWARD V2.0]",
          JSON.stringify({
            uid: ownerUid,
            postId: reward.postId,
            likes: reward.validLikes,
            amount: reward.amount,
            dailyReward: reward.dailyReward,
            day: reward.day
          })
        );

      }

    }

  } catch (error) {

    console.error(
      "[SOCIAL REWARD V2.0 ERROR]",
      error
    );

  }

}




emitPrivateSocialEvent(
  "lp-like",
  post,
  {
    postId,
    likes: post.likes.length
  }
);


/* ==========================================
   SOCIAL NOTIFICATION V1.0C
   POST LIKE
========================================== */

if (

  liked &&

  String(post.uid) !== String(actorUid)

) {

  lspDispatchSocialNotification(

    String(post.uid),

    {

      type: "post-like",

      actorUid: String(actorUid),

      postId: String(post.id)

    }

  );

}


/* ===== LIKE COMMIT ACK ===== */

if (typeof ack === "function") {

  ack({

    ok: true,

    postId,

    liked,

    likes: post.likes.length

  });

}

  // 🔔 PUSH cho chủ bài (nếu like mới & không tự like)
  if (liked && post.uid !== uid) {
    await sendPushToUser(post.uid, {
      title: "❤️ Post liked",
      body: `${socket.data.profile?.name || "Someone"} liked your post`,
      url: `/social.html#post-${postId}`
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});


lspSocialOn(socket, "lp-comment", async ({ postId, uid, name, avatar, text }, ack) => {
  lspDeletionAsyncInFlight++;
  try {

 
const post = getPost(postId);
const actorUid = socket.data.uid;

if (
  !post ||
  !actorUid ||
  String(uid) !== String(actorUid) ||
  !canInteractSocialPost(socket, post)
) {

  return lspSocialReject(
    socket,
    "lp-comment",
    "POST_ACCESS_DENIED",
    ack
  );

}

text = String(text || "").trim();

if (!text || text.length > 200) {

  return lspSocialReject(
    socket,
    "lp-comment",
    "INVALID_COMMENT",
    ack
  );

}

/* ===== TRUST SERVER PROFILE ===== */

const commentUser = loadUsersReadOnly()[actorUid];

name = String(
  commentUser?.profile?.name || "User"
).slice(0, 256);

avatar = normalizeAvatar(
  commentUser?.profile?.avatar
);


  post.comments = post.comments || [];


const c = {
  id: crypto.randomUUID(),
  uid,
  name,
  avatar,
  text: String(text).slice(0, 200),
  time: Date.now(),
  likes: []
};


  post.comments.push(c);
  if (!saveSocial()) { throw new Error("SOCIAL_SAVE_FAILED"); }

 
emitPrivateSocialEvent(
  "lp-comment",
  post,
  {
    postId,
    postOwnerUid: post.uid,
    comment: c,
    count: post.comments.length
  }
);


/* ==========================================
   SOCIAL NOTIFICATION V1.0C
   POST COMMENT
========================================== */

if (

  String(post.uid) !== String(actorUid)

) {

  lspDispatchSocialNotification(

    String(post.uid),

    {

      type: "post-comment",

      actorUid: String(actorUid),

      postId: String(post.id),

      targetId: String(c.id),

      actionId: String(c.id)

    }

  );

}


/* ===== COMMENT COMMIT ACK ===== */

if (typeof ack === "function") {

  ack({

    ok: true,

    postId,

    comment: c,

    count: post.comments.length

  });

}




  // 🔔 PUSH cho chủ bài
  if (post.uid !== uid) {
    await sendPushToUser(post.uid, {
      title: "💬 New comment",
      body: `${name}: ${text.slice(0,60)}`,
      url: `/social.html#post-${postId}`
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});


/* ==========================================
   SOCIAL - COMMENT REPLY V1.7
========================================== */

lspSocialOn(socket, "lp-reply", async (
  { postId, commentIndex, uid, commentId, text },
  ack
) => {

  lspDeletionAsyncInFlight++;

  try {

    const reject = error =>
      lspSocialReject(
        socket,
        "lp-reply",
        error,
        ack
      );

    const post = getPost(postId);

    const actorUid = socket.data.uid;

    if (
      !post ||
      !actorUid ||
      String(uid) !== String(actorUid) ||
      !canInteractSocialPost(socket, post)
    ) {

      return reject("POST_ACCESS_DENIED");

    }

    text = String(text || "").trim();

    if (!text || text.length > 200) {

      return reject("INVALID_COMMENT");

    }

    const c = post.comments?.[commentIndex];

    if (
      !c ||
      (
        commentId !== undefined &&
        String(c.id) !== String(commentId)
      )
    ) {

      return reject("COMMENT_CHANGED");

    }

    /* ===== TRUST SERVER PROFILE ===== */

    const user = loadUsersReadOnly()[actorUid];

    const name = String(
      user?.profile?.name || "User"
    ).slice(0, 256);

    const avatar = normalizeAvatar(
      user?.profile?.avatar
    );

    if (!Array.isArray(c.replies)) {

      c.replies = [];

    }

    const r = {

      id: crypto.randomUUID(),

      uid: actorUid,

      name,

      avatar,

      text,

      time: Date.now(),

      likes: []

    };

    c.replies.push(r);

    if (!saveSocial()) {

      throw new Error("SOCIAL_SAVE_FAILED");

    }

emitPrivateSocialEvent(
  "lp-reply",
  post,
  {
    postId,
    commentIndex,
    commentId: c.id,
    reply: r,
    count: c.replies.length
  }
);


/* ==========================================
   SOCIAL NOTIFICATION V1.0D
   COMMENT REPLY
========================================== */

if (

  c.id &&

  r.id &&

  c.uid &&

  String(c.uid) !== String(actorUid)

) {

  lspDispatchSocialNotification(

    String(c.uid),

    {

      type: "comment-reply",

      actorUid: String(actorUid),

      postId: String(post.id),

      targetId: String(c.id),

      actionId: String(r.id)

    }

  );

}


if (typeof ack === "function") {

      ack({
        ok: true,
        postId,
        commentId: c.id,
        reply: r
      });

    }

    if (c.uid && c.uid !== actorUid) {

      try {

        await sendPushToUser(c.uid, {

          title: "💬 Comment reply",

          body: `${name}: ${text.slice(0, 60)}`,

          url: `/social.html#post-${postId}`

        });

      } catch (error) {

        console.warn(
          "[COMMENT REPLY PUSH]",
          error.message
        );

      }

    }

  } finally {

    lspDeletionAsyncInFlight--;

  }

});


/* ==========================================
   SOCIAL - DELETE COMMENT V1.7
========================================== */

lspSocialOn(socket, "lp-delete-comment", (
  { postId, index, uid, commentId },
  ack
) => {

  const reject = error =>
    lspSocialReject(
      socket,
      "lp-delete-comment",
      error,
      ack
    );

  const post = getPost(postId);

  if (
    !post ||
    !socket.data.uid ||
    String(uid) !== String(socket.data.uid) ||
    !canInteractSocialPost(socket, post)
  ) {

    return reject("POST_ACCESS_DENIED");

  }

  const c = post.comments?.[index];

  if (
    !c ||
    (
      commentId !== undefined &&
      String(c.id) !== String(commentId)
    )
  ) {

    return reject("COMMENT_CHANGED");

  }

  /* ===== OWNER PERMISSION ===== */

  if (
    String(c.uid) !== String(uid) &&
    String(post.uid) !== String(uid)
  ) {

    return reject("COMMENT_ACCESS_DENIED");

  }

  post.comments.splice(index, 1);

  if (!saveSocial()) {

    throw new Error("SOCIAL_SAVE_FAILED");

  }

  emitPrivateSocialEvent(
    "lp-delete-comment",
    post,
    {
      postId,
      index,
      commentId: c.id,
      count: post.comments.length
    }
  );

  if (typeof ack === "function") {

    ack({
      ok: true,
      postId,
      commentId: c.id,
      count: post.comments.length
    });

  }

});



lspSocialOn(socket, "lp-delete-reply", (payload, ack) => {

  return lspAdvancedReplyAction(
    socket,
    "lp-delete-reply",
    payload,
    ack
  );

});



lspSocialOn(socket, "lp-delete-reply-child", (payload, ack) => {

  return lspAdvancedReplyAction(
    socket,
    "lp-delete-reply-child",
    payload,
    ack
  );

});


lspSocialOn(socket, "lp-like-reply-child", (payload, ack) => {

  return lspAdvancedReplyAction(
    socket,
    "lp-like-reply-child",
    payload,
    ack
  );

});


/* ==========================================
   LSP SERVER HARDENING V1.0C.1
   PRIVATE MESSAGE TRANSACTION
========================================== */

socket.on("private-message", async ({
  to,
  text,
  type,
  media,
  msgId,
  replyTo
} = {}) => {

  lspDeletionAsyncInFlight++;

  try {

    /* AUTHENTICATION */

    if (
      socket.data.authenticated !== true ||
      blockIfLocked(socket)
    ) {
      return;
    }

    const fromUid = socket.data.uid;

    if (
      !fromUid ||
      typeof to !== "string" ||
      !to
    ) {
      return;
    }


    /* LOAD ACCOUNTS */

    const db = loadUsers();

    const me = db[fromUid];
    const you = db[to];

    if (!me?.profile || !you?.profile) return;

    if (
      you.profile.accountBlocked ||
      lspDeletionTombstones.has(to)
    ) {
      return;
    }


    /* MUTUAL BLOCK CHECK */

    const blocked = (profile, uid) =>
      Array.isArray(profile.blockedUsers) &&
      profile.blockedUsers.includes(uid);

    if (
      blocked(me.profile, to) ||
      blocked(you.profile, fromUid)
    ) {

      socket.emit("msg-blocked", {
        reason: "blocked",
        to
      });

      return;

    }


    /* FRIENDSHIP SECURITY */

    const myFriends = Array.isArray(me.profile.friends)
      ? me.profile.friends
      : [];

    const yourFriends = Array.isArray(you.profile.friends)
      ? you.profile.friends
      : [];

    const isAdmin =
      me.role === "admin" ||
      me.profile.role === "admin" ||
      you.role === "admin" ||
      you.profile.role === "admin";

    if (
      !isAdmin &&
      (
        !myFriends.includes(to) ||
        !yourFriends.includes(fromUid)
      )
    ) {

      socket.emit("msg-blocked", {
        reason: "not_friend",
        to
      });

      return;

    }


    /* NORMALIZE MESSAGE */

    let payloadText =
      typeof text === "string" ? text : "";

    if (
      type === "image" &&
      typeof media === "string" &&
      media
    ) {

      payloadText = "/img " + media;

    }

    if (
      type === "video" &&
      typeof media === "string" &&
      media
    ) {

      payloadText = "/video " + media;

    }

    if (!payloadText) return;


    /* VALIDATE MESSAGE ID */

    if (
      msgId != null &&
      typeof msgId !== "string" &&
      !Number.isSafeInteger(msgId)
    ) {
      return;
    }

    const id =
      msgId ||
      Date.now() + "_" +
      Math.random().toString(36).slice(2);


    /* DUPLICATE PROTECTION */

    const existing = lspInboxList(to).find(m =>

      m?.id === id &&
      m.from === fromUid &&
      m.to === to

    );

    if (existing) {

      socket.emit("msg-status", {

        msgId: id,

        status:
          existing.seen === true
            ? "seen"
            : existing.delivered === true
              ? "delivered"
              : "stored"

      });

      return;

    }






    /* ==========================================
   PRIVATE CHAT V2.1
   VALIDATE REPLY TARGET
========================================== */

/* ==========================================
   PRIVATE CHAT V2.1C.3A
   VALIDATE REPLY TARGET
========================================== */

const replyValidation =

  lspValidatePrivateChatReply(

    fromUid,

    to,

    replyTo,

    id

  );


if (!replyValidation.ok) {

  socket.emit("chat-reply-error", {

    msgId: id,

    error: replyValidation.error

  });

  return;

}


const safeReplyTo =

  replyValidation.replyTo;


    /* CREATE MESSAGE */

const msg = {

  id,

  from: fromUid,

  to,

  text: payloadText,

  peer: fromUid,

  time: Date.now(),

  seen: false,

  delivered: false,

  likes: [],

  likesVersion: 0,

  replyTo: safeReplyTo

};


    /* PERSIST BEFORE REALTIME DELIVERY */

    lspInboxStoreMessage(msg);

    const sockets = lspInboxSockets(to);

    let status = "stored";


    /* ONLINE DELIVERY */

    if (sockets.length) {

      // Preserve V1.0A public profile protection.

      const senderProfile = me.profile;

      const fromProfile = {

        uid: fromUid,

        name: safeName(
          senderProfile.name || "Player"
        ),

        avatar: normalizeAvatar(
          senderProfile.avatar
        ),

        level: Number(senderProfile.level) || 1,

        verified: !!senderProfile.verified,

        role:
          me.role ||
          senderProfile.role ||
          "user"

      };


      for (const recipient of sockets) {

recipient.emit("private-message", {

  from: fromProfile,

  text: payloadText,

  msgId: id,

  time: msg.time,

  likes: msg.likes,

  likesVersion: msg.likesVersion,

  replyTo: msg.replyTo

});

        lspInboxEmitBadge(recipient, to);

      }


      /* SYNCHRONIZE BOTH MESSAGE COPIES */

      const updates = new Map();

      lspInboxQueueCopies(
        updates,
        msg,
        { delivered: true }
      );

      try {

        lspInboxCommitState(updates);

        status = "delivered";

      } catch (error) {

        console.error(
          "[CHAT DELIVERED SAVE]",
          error.message
        );

      }

    }


    /* SENDER RECEIPT */

    socket.emit("msg-status", {

      msgId: id,

      status

    });


    /* SECURE PUSH NOTIFICATION */

    await sendPushToUser(to, {

      title:
        `💬 ${me.profile.name || "New message"}`,

      body:

        type === "image" ? "📷 Image" :

        type === "video" ? "🎥 Video" :

        payloadText,

      tag: `chat-${fromUid}-${id}`,

      data: {

        type: "chat",

        fromUid,

        msgId: id

      },

      url:
        `/messages.html?openChat=${encodeURIComponent(fromUid)}`

    });


  } catch (error) {

    console.error(
      "[PRIVATE MESSAGE]",
      error.message
    );

  } finally {

    lspDeletionAsyncInFlight--;

  }

});


/* ==========================================
   LSP SERVER HARDENING V1.0C.2
   VERIFIED MESSAGE SEEN RECEIPT
========================================== */

socket.on("msg-seen", ({ to, msgId }) => {

  const uid = socket.data.uid;

  if (
    socket.data.authenticated !== true ||
    !uid ||
    blockIfLocked(socket)
  ) {
    return;
  }


  /* VERIFY MESSAGE OWNERSHIP */

  const message = lspInboxList(uid).find(m =>

    lspInboxIsMessage(m) &&

    m.id === msgId &&

    m.from === to &&

    m.to === uid

  );

  if (!message) return;


  try {

    const updates = new Map();

    lspInboxQueueCopies(
      updates,
      message,
      {
        seen: true,
        delivered: true
      }
    );

    lspInboxCommitState(updates);

    lspInboxEmitStatus(message, "seen");

    lspInboxEmitBadge(socket, uid);

  } catch (error) {

    console.error(
      "[CHAT SEEN SAVE]",
      error.message
    );

  }

});


function isGuest(socket) {
  return (
    socket.data.authenticated !== true ||
    !socket.data.uid
  );
}

function blockGuest(socket, feature){
  if(isGuest(socket)){
    socket.emit("need-login", { feature });
    return true;
  }
  return false;
}


function blockIfLocked(socket){
  const uid = socket.data.uid;
  if (!uid) return false;

  const db = loadUsers();
 if (lspDeletionTombstones.has(String(uid)) || db[uid]?.profile?.accountBlocked ||
     (socket.data.authenticated === true && !db[uid]?.profile)) {

    socket.emit("account-blocked", {
      message: "Your account has been locked"
    });
    return true;
  }
  return false;
}



if(socket.data.uid?.startsWith("guest_")){
  socket.data.role = "guest";
}


  socket.on("get-inbox", ()=>{
  const uid = socket.data.uid;
  if(!uid){
    socket.emit("inbox-data", []);
    return;
  }
  socket.emit("inbox-data", userInbox.get(uid) || []);
});



/* ==========================================
   LSP SERVER HARDENING V1.0C.3
   PEER SCOPED MESSAGE READ STATE
========================================== */

socket.on("msg-seen-all", (payload) => {

  const uid = socket.data.uid;

  if (
    socket.data.authenticated !== true ||
    !uid ||
    blockIfLocked(socket)
  ) {
    return;
  }


  /* VALIDATE OPTIONAL PAYLOAD */

  if (

    payload !== undefined &&

    (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload)
    )

  ) {
    return;
  }


  const peer = payload?.peer;

  if (

    peer !== undefined &&

    (
      typeof peer !== "string" ||
      !peer
    )

  ) {
    return;
  }


  const updates = new Map();

  const receipts = [];


  for (const m of lspInboxList(uid)) {

    if (!m || typeof m !== "object") {
      continue;
    }


    if (lspInboxIsMessage(m)) {

      // Never mark own outgoing messages as read.

      if (
        m.to !== uid ||
        m.from === uid
      ) {
        continue;
      }


      // Only mark the currently opened conversation.

      if (
        peer !== undefined &&
        m.from !== peer
      ) {
        continue;
      }


      lspInboxQueueCopies(
        updates,
        m,
        {
          seen: true,
          delivered: true
        }
      );


      if (m.seen !== true) {

        receipts.push(m);

      }


    } else if (peer === undefined) {

      // Preserve legacy global Inbox read behavior.

      lspInboxQueueState(
        updates,
        m,
        {
          seen: true,
          read: true
        }
      );

    }

  }


  try {

    lspInboxCommitState(updates);


    for (const m of receipts) {

      lspInboxEmitStatus(m, "seen");

    }


    lspInboxEmitBadge(socket, uid);


  } catch (error) {

    console.error(
      "[CHAT SEEN ALL SAVE]",
      error.message
    );

  }

});



/* ==========================================
   LSP SERVER HARDENING V1.3A.3
   VERIFIED SOCKET PRESENCE PING
========================================== */

socket.on("auth-ping", (payload = {}) => {

  const currentUid = socket.data.uid;

  if (
    socket.data.authenticated !== true ||
    !currentUid ||
    !socket.data.sessionId ||
    !socket.connected
  ) {
    return;
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    String(payload.uid) !== String(currentUid)
  ) {
    return;
  }

  const set = activeUsers.get(currentUid);

  // Already registered.
  // Avoid repeated database reads.
  if (set?.has(socket.id)) {
    return;
  }

  const wasOnline = Boolean(set?.size);

  // Use the verified binding mechanism.
  if (!bindSocketToUser(currentUid, socket)) {
    return;
  }

  if (!wasOnline) {

    emitAgentStatus(currentUid, true);

    emitActiveUsers();

  }

});




socket.on("auth-login", () => {

  const uid = socket.data.uid;

  if (!socket.data.authenticated || !uid) {
    return;
  }

  if (!bindSocketToUser(uid, socket)) {
    return;
  }
  

  /* ==========================================
   LSP HARDENING V1.0E.2
   UNIFIED AUTH LOGIN
========================================== */

emitAgentStatus(uid, true);



  const db = loadUsers();
  if (db[uid]) {
    socket.data.profile = {
      ...db[uid].profile,
      ...socket.data.profile
    };
  }

    // 🔥 GẮN ROLE CHUẨN VÀO SOCKET (FIX ADMIN CHAT)
  socket.data.role = db[uid]?.role || "user";


/* ==========================================
   LSP SERVER HARDENING V1.3A.4
   SOCKET BINDING ALREADY VERIFIED

   activeUsers is managed exclusively by
   bindSocketToUser().
========================================== */



/* ==========================================
   LSP SERVER HARDENING V1.0C.4
   OFFLINE REPLAY SYNCHRONIZATION
========================================== */

const inbox = lspInboxList(uid);


/* INCOMING PENDING MESSAGES ONLY */

const toSend = inbox.filter(m => {

  if (
    !m ||
    typeof m !== "object" ||
    m.delivered === true
  ) {
    return false;
  }

  if (lspInboxIsMessage(m)) {

    return (
      m.to === uid &&
      m.from !== uid
    );

  }

  // Preserve existing system notifications.

  return true;

});


if (toSend.length) {


  /* SEND OFFLINE MESSAGES */

  socket.emit(

    "offline-messages",

    toSend.map(m => ({

      ...m,

      verified:
        !!db[m.from]?.profile?.verified

    }))

  );


  /* SYNCHRONIZE DELIVERY STATE */

  const updates = new Map();


  for (const m of toSend) {

    if (lspInboxIsMessage(m)) {

      lspInboxQueueCopies(
        updates,
        m,
        { delivered: true }
      );

    } else {

      lspInboxQueueState(
        updates,
        m,
        { delivered: true }
      );

    }

  }


  try {

    lspInboxCommitState(updates);


    for (const m of toSend) {

      if (lspInboxIsMessage(m)) {

        lspInboxEmitStatus(

          m,

          m.seen === true
            ? "seen"
            : "delivered"

        );

      }

    }


  } catch (error) {

    console.error(
      "[CHAT OFFLINE SAVE]",
      error.message
    );

  }

}


/* ALWAYS RESTORE ACCURATE INBOX BADGE */

lspInboxEmitBadge(socket, uid);


// UID already verified and bound
emitActiveUsers();
emitCoinUpdate(uid);
emitAllUsers();
});






socket.on("host-reconnect", (data = {}, ack) => {

  const reply = (result) => {
    if (typeof ack === "function") {
      ack(result);
    }
  };

  const roomId = normRoomId(data?.roomId);
  const room = rooms.get(roomId);


if (

  !room ||

  !room.liveStartTs ||

  (
    !room.streamReady &&
    Number.isSafeInteger(room.liveRecoverUntil) &&
    room.liveRecoverUntil <= Date.now()
  )

) {

  return reply({
    ok: false,
    code: "ROOM_ENDED",

      error: "Your livestream session has ended."
    });
  }

  const uid = socket.data.uid;

  if (
    !socket.data.authenticated ||
    !uid ||
    String(room.ownerUid) !== String(uid)
  ) {
    return reply({
      ok: false,
      code: "UNAUTHORIZED",
      error: "Host authorization failed."
    });
  }

  if (
    room.broadcasterId &&
    room.broadcasterId !== socket.id
  ) {
    const activeHost = io.sockets.sockets.get(
      room.broadcasterId
    );

/* ==========================================
   SFU HOST RECOVERY V1.0F
   CONNECTION CONFLICT DIAGNOSTIC
========================================== */

if (activeHost?.connected) {

  console.warn(
    "[SFU HOST CONFLICT]",
    JSON.stringify({
      roomId,

      previousSocketId: activeHost.id,
      incomingSocketId: socket.id,

      previousConnected: activeHost.connected,
      incomingConnected: socket.connected,

      sameUser:
        String(activeHost.data.uid || "") ===
        String(uid),

      sameSession: Boolean(
        activeHost.data.sessionId &&
        socket.data.sessionId &&
        activeHost.data.sessionId ===
          socket.data.sessionId
      ),

      previousRole: activeHost.data.role || null,
      previousRoomId: activeHost.data.roomId || null,

      previousTransport:
        activeHost.conn?.transport?.name || null,

      incomingTransport:
        socket.conn?.transport?.name || null,

      streamReady: room.streamReady === true,
      pendingRelease: room.pendingRelease === true,

      time: new Date().toISOString()
    })
  );

  return reply({
    ok: false,
    code: "HOST_ACTIVE",
    error: "Another host connection is active."
  });
}

  }



const sameHostSocket =

  room.broadcasterId === socket.id;


/* ==========================================
   SFU V1.0D - STALE PK RECOVERY GUARD
========================================== */

if (!sameHostSocket) {

  // Defensive cleanup if the old
  // disconnect event was missed.

  pkEndForRoom(

    roomId,

    "host_disconnected"

  );

}


room.broadcasterId = socket.id;



room.pendingRelease = false;

if (!sameHostSocket) {
  room.streamReady = false;
}

  if (room.releaseTimer) {
    clearTimeout(room.releaseTimer);
    room.releaseTimer = null;
  }

  socket.join(roomId);
  socket.data.roomId = roomId;
  socket.data.role = "broadcaster";

  socket.emit("host-resume", {
    liveStartTs: room.liveStartTs,
    viewers: Array.from(
      safeMap(room.viewerProfiles).values()
    )
  });

  reply({
    ok: true,
    roomId,
    liveStartTs: room.liveStartTs
  });

  io.to(roomId).emit("host-back-online");

  emitViewerCount(roomId);
  emitLobbyUpdate();
});


/* ==========================================
   V1.1B - HOST LEVEL AUTHORITY
========================================== */

socket.on("host-profile-update", ({ roomId }) => {

  const uid = socket.data.uid;

  if (!socket.data.authenticated || !uid) {
    return;
  }

  roomId = normRoomId(roomId);

  if (!roomId) return;

  const room = rooms.get(roomId);

  if (
    !room ||
    room.broadcasterId !== socket.id ||
    room.ownerUid !== uid ||
    !room.hostProfile
  ) {
    return;
  }

  const account = loadUsers()[uid];

  if (
    !account?.profile ||
    account.profile.accountBlocked
  ) {
    return;
  }

  room.hostProfile.level =
    lspProfileDisplayLevel(account.profile);

  io.to(roomId).emit(
    "host-profile-sync",
    room.hostProfile
  );

  emitLobbyUpdate();
});


/* ==========================================
   V1.1B - SECURE PROFILE UPDATE
========================================== */

socket.on("profile-update", ({ name, avatar, cover, bio }) => {

  const uid = socket.data.uid;

  if (!socket.data.authenticated || !uid) {
    return;
  }

  const db = loadUsers();

  const account = db[uid];

  if (
    !account?.profile ||
    account.profile.accountBlocked
  ) {
    return;
  }

  // Only permit valid writable profile fields.
  // Ignore client-supplied Level and EXP.

  if (
    [name, avatar, cover, bio].some(
      value =>
        value !== undefined &&
        typeof value !== "string"
    )
  ) {
    return;
  }

  const profile = account.profile;

  const changes = {};

  if (name) changes.name = safeName(name);

  if (avatar) changes.avatar = avatar;

  if (cover) changes.cover = cover;

  if (bio !== undefined) {
    changes.bio = bio.slice(0, 500);
  }

if (
  Object.entries(changes).some(
    ([key, value]) => profile[key] !== value
  )
) {

  const avatarChanged =
    Object.hasOwn(changes, "avatar") &&
    profile.avatar !== changes.avatar;

  Object.assign(profile, changes);

  const saved = saveUsers(db);

  /* ===== V1.3 GROUP CHAT AVATAR SYNC ===== */

  if (saved !== false && avatarChanged) {
    lspGroupChat.profileAvatarChanged(
      uid,
      changes.avatar
    );
  }

}

  const level = lspProfileDisplayLevel(profile);

  if (!socket.data.profile) {
    socket.data.profile = {};
  }

  Object.assign(
    socket.data.profile,
    changes,
    { level }
  );

    // ===== SYNC AVATAR VÀO TOÀN BỘ SOCIAL POSTS =====
  if (uid && avatar) {
    let changed = false;

    for (const p of lpPosts) {
      if (p.uid === uid) {
        p.avatar = avatar;
        changed = true;
      }

      if (p.comments) {
        for (const c of p.comments) {
          if (c.uid === uid) {
            c.avatar = avatar;
            changed = true;
          }

          if (c.replies) {
            for (const r of c.replies) {
              if (r.uid === uid) {
                r.avatar = avatar;
                changed = true;
              }

              if (r.replies) {
                for (const ch of r.replies) {
                  if (ch.uid === uid) {
                    ch.avatar = avatar;
                    changed = true;
                  }
                }
              }
            }
          }
        }
      }
    }

if (!changed || saveSocial()) {

  io.emit("social-avatar-sync", {

    uid,
    avatar

  });

}
  }

  // ===== SYNC NAME VÀO TOÀN BỘ SOCIAL POSTS =====
if (uid && name) {
  let changed = false;

  for (const p of lpPosts) {
    if (p.uid === uid) {
      p.name = safeName(name);
      changed = true;
    }

    if (p.comments) {
      for (const c of p.comments) {
        if (c.uid === uid) {
          c.name = safeName(name);
          changed = true;
        }

        if (c.replies) {
          for (const r of c.replies) {
            if (r.uid === uid) {
              r.name = safeName(name);
              changed = true;
            }

            if (r.replies) {
              for (const ch of r.replies) {
                if (ch.uid === uid) {
                  ch.name = safeName(name);
                  changed = true;
                }
              }
            }
          }
        }
      }
    }
  }

if (!changed || saveSocial()) {

  io.emit("social-name-sync", {

    uid,
    name: safeName(name)

  });

}
}


  // ===== 3. Nếu user đang ở trong room thì sync viewer list =====
  const roomId = socket.data.roomId;
  if (roomId) {
    const room = rooms.get(roomId);
    
  if (room) {
  for (const p of safeMap(room.viewerProfiles).values()) {
    if (p.socketId === socket.id) {
      if (name)   p.name   = safeName(name);
      if (avatar) p.avatar = avatar;
      p.level = level;
      break;
    }
  }


      const list = Array.from(safeMap(room.viewerProfiles).values());

      for (const v of list) {
        if (!v.mini) {
          io.to(v.socketId).emit("viewer-list", {
            viewers: list.filter(x => !x.mini)
          });
        }
      }
    }
  }

  // ===== 4. Luôn refresh Sảnh người chơi =====
  emitActiveUsers();
  emitAllUsers();   // 🔥 THÊM DÒNG NÀY
});



/* ==========================================
   SFU LIVE SESSION REPORT V1.0B.1
   VIEWER TRACKING CORE
========================================== */


/* ==========================================
   SFU LIVE SESSION REPORT V1.0D.3A
   PERFORMANCE RATING ENGINE
========================================== */

function sfuCalculateSessionRating(stats) {

  const unavailable = {
    version: 1,
    available: false,
    score: null,
    grade: null,
    breakdown: null
  };

  if (
    !stats ||
    !stats.sessionId ||
    stats.statisticsComplete !== true ||
    stats.viewerTrackingTruncated ||
    stats.uniqueViewersTruncated ||
    stats.commentTrackingIncomplete ||
    stats.hostTrackingIncomplete
  ) {
    return unavailable;
  }

  const metrics = [
    stats.durationMs,
    stats.uniqueViewers,
    stats.viewerJoins,
    stats.viewerWatchMs,
    stats.commentsReceived,
    stats.hostReconnects
  ];

  if (
    metrics.some(
      value =>
        !Number.isSafeInteger(value) ||
        value < 0
    ) ||
    stats.durationMs === 0 ||
    stats.uniqueViewers > stats.viewerJoins ||
    (
      stats.viewerJoins === 0 &&
      stats.viewerWatchMs > 0
    )
  ) {
    return unavailable;
  }

  const averageWatchMs =
    stats.viewerJoins > 0
      ? stats.viewerWatchMs / stats.viewerJoins
      : 0;

  if (averageWatchMs > stats.durationMs) {
    return unavailable;
  }

  const breakdown = {

    duration: Math.round(
      Math.min(1, stats.durationMs / 3600000) * 25
    ),

    audience: Math.round(
      Math.min(1, stats.uniqueViewers / 100) * 25
    ),

    retention: Math.round(
      Math.min(1, averageWatchMs / 900000) * 20
    ),

    engagement: Math.round(
      Math.min(1, stats.commentsReceived / 100) * 20
    ),

    stability: Math.max(
      0,
      10 - stats.hostReconnects * 2
    )

  };

  const score = Object.values(breakdown)
    .reduce((total, value) => total + value, 0);

  const grade =
    score >= 90 ? "S" :
    score >= 70 ? "A" :
    score >= 55 ? "B" :
    score >= 40 ? "C" :
    "D";

  return {
    version: 1,
    available: true,
    score,
    grade,
    breakdown
  };

}


const SFU_REPORT_RECONNECT_GRACE_MS = 30000;
const SFU_REPORT_MAX_UNIQUE_VIEWERS = 100000;
const SFU_REPORT_MAX_ACTIVE_VIEWERS = 10000;


function sfuReportSweepViewers(report, now) {

  for (const [uid, entry] of report.activeViewers) {

    if (
      entry.disconnectedAt !== null &&
      now - entry.disconnectedAt >=
        SFU_REPORT_RECONNECT_GRACE_MS
    ) {

      report.viewerLeaves++;

      report.activeViewers.delete(uid);

    }

  }

}

function sfuReportViewerJoin(room, uid, socketId) {

  const report = room?.liveSessionReport;

  if (
    !report ||
    report.finalized ||
    !room.liveStartTs ||
    !uid ||
    !socketId
  ) {
    return;
  }

  uid = String(uid);

  if (uid === String(room.ownerUid)) return;

  const now = Date.now();

  sfuReportSweepViewers(report, now);

  const existing = report.activeViewers.get(uid);

  if (existing) {

    if (existing.disconnectedAt !== null) {

      existing.joinedAt = now;

      existing.disconnectedAt = null;

    }

    existing.socketId = socketId;

  } else {

    /* ==========================================
       SFU LIVE SESSION REPORT V1.0B.5D
       ACTIVE VIEWER MEMORY PROTECTION
    ========================================== */

    if (
      report.activeViewers.size >=
        SFU_REPORT_MAX_ACTIVE_VIEWERS
    ) {

      report.viewerTrackingTruncated = true;

      return;

    }

    report.viewerJoins++;

    if (
      report.uniqueViewers.has(uid) ||
      report.uniqueViewers.size <
        SFU_REPORT_MAX_UNIQUE_VIEWERS
    ) {

      report.uniqueViewers.add(uid);

    } else {

      report.uniqueViewersTruncated = true;

    }

    report.activeViewers.set(uid, {

      socketId,

      joinedAt: now,

      disconnectedAt: null

    });

  }

  let connected = 0;

  for (const entry of report.activeViewers.values()) {

    if (entry.disconnectedAt === null) {
      connected++;
    }

  }

  report.peakViewers = Math.max(
    report.peakViewers,
    connected
  );

}

function sfuReportViewerLeave(
  room,
  uid,
  socketId,
  immediate = false
) {

  const report = room?.liveSessionReport;

  if (
    !report ||
    report.finalized ||
    !uid ||
    !socketId
  ) {
    return;
  }

  uid = String(uid);

  const now = Date.now();

  sfuReportSweepViewers(report, now);

  const entry = report.activeViewers.get(uid);

  if (!entry || entry.socketId !== socketId) {
    return;
  }

  if (entry.disconnectedAt === null) {

    report.viewerWatchMs += Math.max(
      0,
      now - entry.joinedAt
    );

    entry.disconnectedAt = now;

  }

  if (immediate) {

    report.viewerLeaves++;

    report.activeViewers.delete(uid);

  }

}



/* ==========================================
   SFU LIVE SESSION REPORT V1.0B.5A
   EXPLICIT VIEWER LEAVE
========================================== */

socket.on("sfu:viewer:leave", (payload, ack) => {

  const reply = ok => {

    if (typeof ack === "function") {
      ack({ ok });
    }

  };

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    socket.data.authenticated !== true ||
    !socket.data.uid ||
    !["viewer", "admin"].includes(socket.data.role)
  ) {
    return reply(false);
  }

  const roomId = normRoomId(payload.roomId);

  if (
    !roomId ||
    roomId !== socket.data.roomId
  ) {
    return reply(false);
  }

  const room = rooms.get(roomId);

  const uid = String(socket.data.uid);

  if (
    !room ||
    !room.liveStartTs ||
    uid === String(room.ownerUid) ||
    !room.viewers.has(socket.id) ||
    room.broadcasterId === socket.id ||
    room.liveSessionReport?.activeViewers.get(uid)?.socketId !== socket.id ||
    (
      room.viewerProfiles?.has(uid) &&
      room.viewerProfiles.get(uid)?.socketId !== socket.id
    )
  ) {
    return reply(false);
  }

  /* ==========================================
     SFU LIVE SESSION REPORT V1.0B.6D.1
     SESSION-BOUND LEAVE INTENT
  ========================================== */

  const report = room.liveSessionReport;

  if (
    !report ||
    report.finalized ||
    !report.sessionId
  ) {
    return reply(false);
  }

  const now = Date.now();

  const previous =
    socket.data.sfuReportLeaveIntent;

  if (
    previous &&
    previous.sessionId === report.sessionId &&
    previous.roomId === roomId &&
    previous.uid === uid &&
    previous.socketId === socket.id &&
    previous.expiresAt > now
  ) {
    return reply(false);
  }

  socket.data.sfuReportLeaveIntent = {

    sessionId: report.sessionId,

    roomId,

    uid,

    socketId: socket.id,

    expiresAt: now + 10000

  };

  return reply(true);

});

socket.on("viewer-join", ({ roomId, profile }) => {


const verifiedUid = socket.data.uid;

const db = loadUsers();
const verifiedAccount = verifiedUid
  ? db[verifiedUid]
  : null;

if (
  socket.data.authenticated &&
  verifiedAccount?.profile
) {
  profile = {
    ...verifiedAccount.profile,
    uid: verifiedUid
  };
} else {
  profile = {
    uid: `guest_${socket.id}`,
    name: "Guest",
    avatar: DEFAULT_AVATAR,
    level: 1,
    coins: 0
  };
}

socket.data.profile = profile;




  roomId = normRoomId(roomId);
  if (!roomId) return;

  const room = rooms.get(roomId);

if (!room) {

  socket.emit("room-error", {

    reason: "room_not_found",

    message:
      "This livestream is no longer available."

  });

  return;

}



/* LIVE ROOM - VIEWER ACCESS */

if (
  socket.data.authenticated !== true ||

  !canAccessLiveRoomById(
    room,
    socket.data.uid,
    db
  )
) {

  rejectFriendLiveAccess(socket);

  return;

}


/* PRIVATE ROOM ACCESS CONTROL */

if (!canSocketAccessPrivateRoom(room, socket)) {

  rejectPrivateRoomAccess(socket, roomId);

  return;

}


  /* SFU - PREVENT KICKED VIEWER REJOIN */

if (
  socket.data.authenticated &&
  room.kickedViewers?.has(
    String(socket.data.uid)
  )
) {

  socket.emit("sfu:viewer:kicked", {

    roomId,

    message:
      "You cannot rejoin this livestream."

  });

  return;

}


if (!room.streamReady) {
  socket.emit("wait-host-stream");
  return;
}

const currentViewerUid =
  String(socket.data.uid || "");

const viewerProfiles =
  safeMap(room.viewerProfiles);

const alreadyInRoom =
  viewerProfiles.has(currentViewerUid);

if (
  !alreadyInRoom &&
  viewerProfiles.size >= MAX_VIEWERS
) {
  socket.emit("room-full");
  return;
}

  if (!room) return;

  // ✅ BẮT BUỘC: join phòng + set data để disconnect cleanup chạy đúng
  socket.join(roomId);
  socket.data.roomId = roomId;
  // 🔥 KHÔNG GHI ĐÈ ROLE ADMIN
if (socket.data.role !== "admin") {
  socket.data.role = "viewer";
}


const uid = socket.data.authenticated
  ? String(socket.data.uid)
  : `guest_${socket.id}`;

  /* ==========================================
     SFU LIVE SESSION REPORT V1.0B.5B
     MULTI-TAB RACE PROTECTION
  ========================================== */

  const old = room.viewerProfiles.get(uid);

  // Bind report to the new socket before
  // disconnecting the previous socket.

  if (socket.data.authenticated === true) {

    sfuReportViewerJoin(
      room,
      uid,
      socket.id
    );

  }

  // 👻 CHỐNG MULTI-TAB: kick socket cũ

  if (old && old.socketId && old.socketId !== socket.id) {

    io.to(old.socketId).emit(
      "force-disconnect",
      { reason: "multi_tab" }
    );

    const oldSocket =
      io.sockets.sockets.get(old.socketId);

    if (oldSocket) {
      oldSocket.disconnect(true);
    }

    room.viewers.delete(old.socketId);

  }

  // add viewer
  room.viewers.add(socket.id);

  // upsert profile (giữ dữ liệu room cũ nếu có)
  room.viewerProfiles.set(uid, {
    uid,
    socketId: socket.id,
    name: safeName(profile?.name),
    avatar: normalizeAvatar(profile?.avatar),
    level: lspProfileDisplayLevel(profile),
    coins: Number(profile?.coins) || 0,
    coinSentRoom: old?.coinSentRoom || room.giftByUser.get(uid) || 0,
    coinReceivedRoom: old?.coinReceivedRoom || 0,
    mini: false   // 👈 thêm
  });


  /* ==========================================
     SFU VIEWER JOIN SOUND V1.0
  ========================================== */

  if (
    room.streamReady &&
    room.liveStartTs &&
    !alreadyInRoom &&
    String(uid) !== String(room.ownerUid)
  ) {

    const now = Date.now();

    if (!(room.viewerJoinSoundHistory instanceof Map)) {

      room.viewerJoinSoundHistory = new Map();

    }

    const history = room.viewerJoinSoundHistory;

    /* CLEAN EXPIRED HISTORY */

    for (const [key, timestamp] of history) {

      if (now - timestamp >= 30000) {

        history.delete(key);

      }

    }

    /* PREVENT RECONNECT SOUND SPAM */

    if (!history.has(uid)) {

      history.set(uid, now);

      /* BOUNDED MEMORY */

      if (history.size > 500) {

        history.delete(
          history.keys().next().value
        );

      }

      /* NOTIFY EXISTING ROOM MEMBERS */

socket.to(roomId).volatile.emit(
  "sfu:viewer:join-sound",
  {
    roomId,
    eventId: crypto.randomUUID(),
    ts: now,

    // SFU VIEWER JOIN EFFECT V1.0
    viewer: {
      uid: String(uid),
      name: safeName(profile?.name),
      avatar: normalizeAvatar(profile?.avatar)
    }
  }
);

    }

  }


  emitViewerCount(roomId);

  // ✅ CHỈ emit 1 lần cho cả phòng (đỡ spam)
 const list = Array.from(safeMap(room.viewerProfiles).values());


for (const v of list) {
  if (v.mini) continue;   // ⛔ viewer thu nhỏ không nhận
  io.to(v.socketId).emit("viewer-list", {
    viewers: list.filter(x => !x.mini)
  });
}

  emitLobbyUpdate();
});


socket.on("viewer-mini-mode", ({ roomId, mini }) => {
  const room = getRoom(roomId);
  if (!room) return;

for (const v of safeMap(room.viewerProfiles).values()) {
  if (v.socketId === socket.id) {
    v.mini = mini === true;
    break;
  }
}


  emitViewerCount(roomId); // update số viewer active
});






/* ==========================================
   SERVER GENERATED ROOM ID
========================================== */

socket.on("room-generate-id", (_, cb) => {

  if (typeof cb !== "function") return;

  const uid = socket.data.uid;

  if (
    !socket.data.authenticated ||
    !uid
  ) {

    return cb({
      ok: false,
      reason: "login_required"
    });

  }

  const account = loadUsers()[uid];

  if (
    !account?.profile ||
    account.profile.accountBlocked
  ) {

    return cb({
      ok: false,
      reason: "account_unavailable"
    });

  }

  const roomId = generateAutoRoomId(uid);

  if (!roomId) {

    return cb({
      ok: false,
      reason: "generation_failed"
    });

  }

  return cb({
    ok: true,
    roomId
  });

});


/* ==========================================
   VERIFY AUTO GENERATED ROOM ID
========================================== */

/* ==========================================
   PRIVATE ROOM - VERIFY VIEWER PASSWORD
========================================== */

socket.on(
  "private-room:unlock",
  async (data, cb) => {
  lspDeletionAsyncInFlight++;
  try {


    if (typeof cb !== "function") return;

    if (
      socket.data.authenticated !== true ||
      !socket.data.uid ||
      !socket.data.sessionId
    ) {

      return cb({

        ok: false,

        error: "LOGIN_REQUIRED"

      });

    }

    if (blockIfLocked(socket)) {

      return cb({

        ok: false,

        error: "ACCOUNT_BLOCKED"

      });

    }


    const uid = String(socket.data.uid);

    const sessionId = socket.data.sessionId;

    const roomId = normRoomId(data?.roomId);

    const password =
      typeof data?.password === "string"
        ? data.password
        : "";


    if (
      !/^[a-z0-9_.-]{1,64}$/.test(roomId)
    ) {

      return cb({

        ok: false,

        error: "INVALID_ROOM"

      });

    }


    const room = rooms.get(roomId);

    if (!room || !room.liveStartTs || !room.streamReady) {

      return cb({

        ok: false,

        error: "ROOM_NOT_AVAILABLE"

      });

    }


/* LIVE ROOM - PRIVATE ROOM UNLOCK */

if (!canAccessLiveRoomById(room, uid)) {

  return cb({

    ok: false,

    error: "ACCESS_DENIED"

  });

}



    if (room.kickedViewers?.has(uid)) {

      return cb({

        ok: false,

        error: "VIEWER_KICKED"

      });

    }


    if (!room.passwordHash) {

      return cb({ ok: true });

    }


    if (
      password.length < 6 ||
      password.length > 32 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {

      return cb({

        ok: false,

        error: "INCORRECT_PASSWORD"

      });

    }


    /* LIMIT PASSWORD ATTEMPTS */

    room.privateAttempts ||= new Map();

    const now = Date.now();

    // Remove expired attempt records.

    for (const [key, value] of room.privateAttempts) {

      if (value.resetAt <= now && !value.pending) {

        room.privateAttempts.delete(key);

      }

    }

    let attempt = room.privateAttempts.get(uid);

    if (!attempt) {

      if (room.privateAttempts.size >= 2000) {

        return cb({

          ok: false,

          error: "TRY_AGAIN_LATER"

        });

      }

      attempt = {

        count: 0,

        resetAt: now + 5 * 60 * 1000,

        pending: false

      };

      room.privateAttempts.set(uid, attempt);

    }


    if (attempt.pending || attempt.count >= 5) {

      return cb({

        ok: false,

        error: "TOO_MANY_ATTEMPTS"

      });

    }


    attempt.count++;

    attempt.pending = true;

    const expectedHash = room.passwordHash;


    try {

      const correct = await bcrypt.compare(

        password,

        expectedHash

      );


      if (!correct) {

        return cb({

          ok: false,

          error: "INCORRECT_PASSWORD"

        });

      }


      /* RECHECK ROOM AND SESSION */

      if (
        !socket.connected ||
        !canAccessLiveRoomById(room, uid) ||
        socket.data.authenticated !== true ||
        String(socket.data.uid) !== uid ||
        socket.data.sessionId !== sessionId ||
        rooms.get(roomId) !== room ||
        room.passwordHash !== expectedHash ||
        !room.streamReady ||
        room.kickedViewers?.has(uid)
      ) {

        return cb({

          ok: false,

          error: "ROOM_NOT_AVAILABLE"

        });

      }


      /* AUTHORIZE CURRENT LOGIN SESSION */

      room.privateAccess ||= new Map();

      room.privateAccess.set(
        String(sessionId),
        uid
      );

      room.privateAttempts.delete(uid);


      return cb({

        ok: true

      });


    } catch (error) {

      return cb({

        ok: false,

        error: "VERIFICATION_FAILED"

      });

    } finally {

      attempt.pending = false;

    }

  
  } finally { lspDeletionAsyncInFlight--; }
}
);


socket.on("room-check", async (data, cb) => {
  lspDeletionAsyncInFlight++;
  try {


  if (typeof cb !== "function") return;

  const uid = socket.data.uid;

  const roomId = normRoomId(data?.roomId);

  if (
    !socket.data.authenticated ||
    !uid
  ) {

    return cb({
      ok: false,
      reason: "login_required"
    });

  }

  if (!/^[0-9]{6}$/.test(roomId)) {

    return cb({
      ok: false,
      reason: "invalid_room_id"
    });

  }

  if (!verifyAutoRoomId(roomId, uid)) {

    return cb({
      ok: false,
      reason: "invalid_reservation"
    });

  }

  if (rooms.has(roomId)) {

    return cb({
      ok: false,
      reason: "taken"
    });

  }

/* ==========================================
   SAVE LIVE TOPIC TO ROOM RESERVATION
========================================== */

const liveTopic = (
  typeof data?.liveTopic === "string"
    ? data.liveTopic
    : ""
)
  .replace(/[\u0000-\u001F\u007F]/g, "")
  .trim()
  .slice(0, 60)
  || "Welcome to my live";

const reservation =
  autoRoomReservations.get(roomId);

if (!reservation) {

  return cb({
    ok: false,
    reason: "invalid_reservation"
  });

}

/* PRIVATE ROOM CONFIGURATION */

const isPrivate = data?.isPrivate === true;

const roomPassword =
  typeof data?.roomPassword === "string"
    ? data.roomPassword
    : "";

let passwordHash = null;

if (isPrivate) {

  if (
    roomPassword.length < 6 ||
    roomPassword.length > 32 ||
    Buffer.byteLength(roomPassword, "utf8") > 72
  ) {

    return cb({

      ok: false,

      reason: "invalid_room_password"

    });

  }

  try {

    passwordHash = await bcrypt.hash(
      roomPassword,
      10
    );

  } catch (error) {

    return cb({

      ok: false,

      reason: "password_setup_failed"

    });

  }

}


/* REVALIDATE AFTER ASYNC PASSWORD HASH */

if (
  !socket.connected ||
  socket.data.authenticated !== true ||
  socket.data.uid !== uid ||
  !verifyAutoRoomId(roomId, uid) ||
  rooms.has(roomId) ||
  autoRoomReservations.get(roomId) !== reservation
) {

  return cb({

    ok: false,

    reason: "invalid_reservation"

  });

}


reservation.passwordHash = passwordHash;

reservation.liveTopic = liveTopic;

// Extend reservation before entering Live Studio

reservation.expiresAt =
  Date.now() + AUTO_ROOM_ID_TTL;

return cb({
  ok: true,
  roomId,
  liveTopic
});


  } finally { lspDeletionAsyncInFlight--; }
});



/* ==========================================
   LIVE ROOM SEARCH V2.0
========================================== */

socket.on("lobby-get", (data = {}) => {

  const query =
    typeof data?.query === "string"
      ? data.query.trim().slice(0, 100)
      : "";

  socket.data.liveLobbyQuery = query;

  socket.data.liveLobbySubscribed = true;

  if (
    socket.data.authenticated !== true ||
    !socket.data.uid
  ) {

    return socket.emit("lobby-update", {

      query,
      rooms: [],
      ts: Date.now()

    });

  }

  const db = loadUsers();

  const list = getLobbyList();

  socket.emit("lobby-update", {

    query,

    rooms: getFriendLobbyList(
      socket,
      list,
      db
    ),

    ts: Date.now()

  });

});


socket.on("lobby-unsubscribe", () => {

  socket.data.liveLobbySubscribed = false;

  socket.data.liveLobbyQuery = "";

});


// ===== LIVE TIMER (server-side source of truth) =====
// Host starts live => store start timestamp; late joiners will receive it.
/* SFU SESSION REPORT V1.0H.2B.3B.3B.2B.1
   START IDENTITY HANDSHAKE */

socket.on("live-start", (payload) => {

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    return;
  }

  const roomId = normRoomId(payload.roomId);

  if (!roomId) return;

  const startRequestId =
    payload.startRequestId === undefined
      ? null
      : payload.startRequestId;

  if (
    startRequestId !== null &&
    !lspValidLiveReportSessionId(startRequestId)
  ) {
    return;
  }

  const room = getRoom(roomId);
  if (!room) return;

if (
  !socket.data.authenticated ||
  !socket.data.uid ||
  !room.ownerUid ||
  room.ownerUid !== socket.data.uid ||
  room.broadcasterId !== socket.id
) {
  socket.emit("room-error", {
    message: "Unauthorized livestream operation."
  });
  return;
}

/* START REQUEST SESSION BINDING */

if (
  room.liveStartTs &&
  startRequestId !== null &&
  room.liveReportStartRequestId !== startRequestId
) {
  return;
}

if (!room.liveStartTs) {

  room.liveStartTs = Date.now();

  room.liveReportSessionId =
    crypto.randomUUID();

  room.liveReportStartRequestId =
    startRequestId;

  /* ==========================================
     SFU LIVE SESSION REPORT V1.0A.1
     SESSION STATISTICS FOUNDATION
  ========================================== */

  room.liveSessionReport = {

    version: 1,

sessionId: room.liveReportSessionId,

    roomId: String(roomId),

    ownerUid: String(room.ownerUid),

    startedAt: room.liveStartTs,

    endedAt: null,

    viewerJoins: 0,

    viewerLeaves: 0,

    peakViewers: 0,

    uniqueViewers: new Set(),

    activeViewers: new Map(),

    diamondsReceived: 0,

    commentsReceived: 0,

    viewerWatchMs: 0,

    hostReconnects: 0,

    finalized: false

  };

  /* ==========================================
     SFU LIVE SESSION REPORT V1.0B.6C.1
     INITIAL VIEWER SYNCHRONIZATION
  ========================================== */

  for (const viewerSocketId of safeSet(room.viewers)) {

    const viewerSocket =
      io.sockets.sockets.get(viewerSocketId);

    if (
      !viewerSocket?.connected ||
      viewerSocket.data.authenticated !== true ||
      !viewerSocket.data.uid ||
      String(viewerSocket.data.roomId) !== String(roomId) ||
      String(viewerSocket.data.uid) === String(room.ownerUid) ||
      !["viewer", "admin"].includes(viewerSocket.data.role)
    ) {
      continue;
    }

    const viewerUid = String(viewerSocket.data.uid);

    const currentProfile =
      room.viewerProfiles?.get(viewerUid);

    if (
      currentProfile?.socketId &&
      currentProfile.socketId !== viewerSocketId
    ) {
      continue;
    }

    if (
      room.liveSessionReport.activeViewers.has(viewerUid)
    ) {
      continue;
    }

    sfuReportViewerJoin(
      room,
      viewerUid,
      viewerSocketId
    );

  }

  // RESET PIN CONTENT

  room.pinnedContent = null;

  room.mutedViewers = new Set();

  room.kickedViewers = new Set();

}


/* ==========================================
   SFU - OFFICIAL LIVESTREAM POLICY
   ONCE PER BROADCAST
========================================== */

if (!room.sfuPolicyMessageId) {

  const now = Date.now();


// Khởi tạo thống kê cho phiên LIVE mới.
room.giftTotal = 0;
room.giftByUser = new Map();

  // New livestream starts with a fresh chat.
  room.sfuComments = [];

  const policyMessage = {
    id: crypto.randomUUID(),
    roomId: normRoomId(roomId),

    system: true,
    uid: null,
    name: "LivestreamPro",
    avatar: "",
    verified: true,
    host: false,

    text:
      "Welcome to LivestreamPro! Please respect others, " +
      "protect personal information, and avoid spam, " +
      "harassment, hate speech, illegal or prohibited " +
      "content. Follow our community guidelines " +
      "and enjoy the livestream.",

    ts: now
  };

  room.sfuPolicyMessageId = policyMessage.id;

  // Save in the same history as user comments.
  room.sfuComments.push(policyMessage);

  // Send to Host and all current Viewers.
  io.to(normRoomId(roomId)).emit(
    "sfu:chat:new",
    policyMessage
  );
}




/* SFU SESSION REPORT V1.0H.2B.2D.4F.2D.1
   LIVE START PERSISTENCE CONFIRMATION */

const startPersistenceConfirmed =
  lspPersistLiveState() === true &&
  lspHasPersistedReportIdentity(roomId, room);

if (!startPersistenceConfirmed) {

  console.error(
    "[SFU SESSION] START_PERSISTENCE_FAILED",
    String(roomId)
  );

}

// Thông báo livestream đã bắt đầu
// tới Host và tất cả Viewer trong phòng.



io.to(roomId).emit("sfu:chat:live-state", {
  roomId,
  live: true
});

/* SFU SESSION REPORT V1.0H.2B.2B
   HOST SESSION ID SYNCHRONIZATION */

const activeReport = room.liveSessionReport;

if (
  startPersistenceConfirmed &&
  activeReport &&
  lspValidLiveReportSessionId(
    room.liveReportSessionId
  ) &&
  activeReport.sessionId === room.liveReportSessionId &&
  activeReport.version === 1 &&
  activeReport.finalized === false &&
  activeReport.roomId === String(roomId) &&
  activeReport.ownerUid === String(room.ownerUid) &&
  activeReport.startedAt === room.liveStartTs &&
  typeof activeReport.sessionId === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    activeReport.sessionId
  )
) {

socket.emit("sfu:session:identity", {
  version: 1,
  roomId: String(roomId),
  sessionId: activeReport.sessionId,
  startedAt: activeReport.startedAt,
  startRequestId:
    room.liveReportStartRequestId ?? null
});

}

emitLobbyUpdate();

});



socket.on("live-stop", (payload) => {

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    return;
  }



    /* ==========================================
     SFU LIVE SESSION REPORT V1.0F.2A
     STOP REQUEST CORRELATION
  ========================================== */

  const reportRequestId =
    payload.requestId === undefined
      ? null
      : payload.requestId;

  if (
    reportRequestId !== null &&
    (
      typeof reportRequestId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        reportRequestId
      )
    )
  ) {
    return;
  }




    /* SFU SESSION REPORT V1.0H.2B.2B
     STOP SESSION ID VALIDATION */

  const requestedSessionId =
    payload.sessionId === undefined
      ? null
      : payload.sessionId;

  if (
    requestedSessionId !== null &&
    (
      typeof requestedSessionId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        requestedSessionId
      )
    )
  ) {
    return;
  }



  /* SFU SESSION REPORT V1.0H.2B.3B.3B.2B.2
   STOP START REQUEST VALIDATION */

const requestedStartRequestId =
  payload.startRequestId === undefined
    ? null
    : payload.startRequestId;

if (
  requestedStartRequestId !== null &&
  !lspValidLiveReportSessionId(
    requestedStartRequestId
  )
) {
  return;
}



let roomId = normRoomId(payload.roomId);

if (!roomId) return;

/* SFU SESSION REPORT FINAL — PRIVATE REPORT REPLAY */

const cachedReport = socket.data.sfuFinalReportReplay;

if (
  cachedReport &&
  cachedReport.expiresAt <= Date.now()
) {
  delete socket.data.sfuFinalReportReplay;
}

if (
  cachedReport &&
  cachedReport.expiresAt > Date.now() &&
  socket.data.authenticated === true &&
  socket.data.uid &&
  cachedReport.ownerUid === String(socket.data.uid) &&
  cachedReport.socketId === socket.id &&
  cachedReport.roomId === String(roomId) &&
  reportRequestId !== null &&
  cachedReport.requestId === reportRequestId &&
  cachedReport.requestedSessionId === requestedSessionId &&
  cachedReport.requestedStartRequestId === requestedStartRequestId &&
  (
    requestedSessionId !== null ||
    requestedStartRequestId !== null
  )
) {
  socket.emit("live-ended-stats", cachedReport.stats);
  return;
}

const room = rooms.get(roomId);

  if (
    !room ||
    !Number.isSafeInteger(room.liveStartTs) ||
    room.liveStartTs <= 0 ||
    room.liveSessionReport?.finalized === true ||
    socket.data.authenticated !== true ||
    !socket.data.uid ||
    !room.ownerUid ||
    String(room.ownerUid) !== String(socket.data.uid) ||
    room.broadcasterId !== socket.id
  ) {
    return;
  }


/* ==========================================
   SFU LIVE SESSION REPORT V1.0A.2
   SESSION FINALIZATION ENGINE
========================================== */

const endedAt = Date.now();

/* SFU SESSION REPORT V1.0H.1B
   STRICT SESSION BINDING */

const candidateReport = room.liveSessionReport;

const reportBindingValid = Boolean(
  candidateReport &&
  candidateReport.version === 1 &&
  candidateReport.finalized === false &&
  typeof candidateReport.sessionId === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    candidateReport.sessionId
  ) &&
  candidateReport.roomId === String(roomId) &&
  candidateReport.ownerUid === String(room.ownerUid) &&
  candidateReport.startedAt === room.liveStartTs &&
lspValidLiveReportSessionId(
  room.liveReportSessionId
) &&
candidateReport.sessionId === room.liveReportSessionId &&
  candidateReport.startedAt <= endedAt &&
  candidateReport.activeViewers instanceof Map &&
  candidateReport.uniqueViewers instanceof Set
);

const report = reportBindingValid
  ? candidateReport
  : null;

/* SFU SESSION REPORT V1.0H.2B.2B
   CROSS SESSION REPLAY PROTECTION */

const persistentSessionId =
  lspValidLiveReportSessionId(
    room.liveReportSessionId
  )
    ? room.liveReportSessionId
    : null;

/* SFU SESSION REPORT V1.0H.2B.3B.3B.2B.2
   DUAL SESSION BINDING */

if (
  requestedSessionId !== null &&
  requestedSessionId !== persistentSessionId
) {
  return;
}

const boundStartRequestId =
  lspValidLiveReportSessionId(
    room.liveReportStartRequestId
  )
    ? room.liveReportStartRequestId
    : null;

if (
  requestedStartRequestId !== null &&
  requestedStartRequestId !== boundStartRequestId
) {
  return;
}

/* Modern sessions require a valid session binding. */

if (
  boundStartRequestId !== null &&
  requestedSessionId === null &&
  requestedStartRequestId === null
) {
  return;
}

/* ==========================================
   SFU LIVE SESSION REPORT V1.0B.3
   VIEWER STATISTICS FINALIZATION
========================================== */

if (report) {

  sfuReportSweepViewers(report, endedAt);

  for (const entry of report.activeViewers.values()) {

    if (entry.disconnectedAt === null) {

      report.viewerWatchMs += Math.max(
        0,
        endedAt - entry.joinedAt
      );

    } else {

      report.viewerLeaves++;

    }

  }

  report.activeViewers.clear();

}

const stats = {
  version: 1,
  requestId: reportRequestId,
  startRequestId: boundStartRequestId,

  roomId: String(roomId),

  sessionId: persistentSessionId,

  startedAt: room.liveStartTs || null,

  endedAt,

  durationMs: room.liveStartTs
    ? Math.max(0, endedAt - room.liveStartTs)
    : 0,

  viewers: safeSet(room.viewers).size,

  viewerJoins: report?.viewerJoins ?? null,

  viewerLeaves: report?.viewerLeaves ?? null,

  uniqueViewers: report?.uniqueViewersTruncated
    ? null
    : (report?.uniqueViewers?.size ?? null),

  uniqueViewersTruncated:
    report?.uniqueViewersTruncated === true,

  peakViewers: report?.peakViewers ?? null,

  diamondsReceived: report?.diamondTrackingIncomplete
    ? null
    : (report?.diamondsReceived ?? null),

  diamondTrackingIncomplete:
    !report ||
    report.diamondTrackingIncomplete === true,

  commentsReceived: report?.commentTrackingIncomplete
    ? null
    : (report?.commentsReceived ?? null),

  commentTrackingIncomplete:
    !report ||
    report.commentTrackingIncomplete === true,

  viewerWatchMs: report?.viewerWatchMs ?? null,

  hostReconnects: report?.hostTrackingIncomplete
    ? null
    : (report?.hostReconnects ?? null),

  hostTrackingIncomplete:
    !report ||
    report.hostTrackingIncomplete === true ||
    report.hostRecoveryPending === true,

  giftsCoins: report
    ? (room.giftTotal || 0)
    : null,

  topDonors: report
    ? roomGiftTop(room, 5)
    : [],

    viewerTrackingTruncated:
    report?.viewerTrackingTruncated === true,

  statisticsComplete: Boolean(
    report &&
    typeof report.sessionId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      report.sessionId
    ) &&
    report.roomId === String(roomId) &&
    report.ownerUid === String(room.ownerUid) &&
    report.startedAt === room.liveStartTs &&
    !report.finalized &&
    !report.viewerTrackingTruncated &&
    !report.uniqueViewersTruncated &&
    !report.diamondTrackingIncomplete &&
    !report.commentTrackingIncomplete &&
    !report.hostTrackingIncomplete &&
    !report.hostRecoveryPending
  )

};

/* ==========================================
   SFU LIVE SESSION REPORT V1.0D.3A
   FINAL PERFORMANCE RATING
========================================== */

stats.rating = sfuCalculateSessionRating(stats);
if (report) {

  report.endedAt = endedAt;

  report.finalized = true;

}

 // ⛔ dừng live
room.liveStartTs = null;

// Ẩn CHAT ngay trên tất cả thiết bị.
io.to(roomId).emit("sfu:chat:live-state", {
  roomId,
  live: false
});

/* ==========================================
   SFU LIVE SESSION REPORT V1.0H.1C
   CLOSE BEFORE REPORT DELIVERY
========================================== */

/* SFU SESSION REPORT V1.0H.2B.2D.4F.2A
   PERSISTENCE CONFIRMATION GUARD */

const persistenceConfirmed =
  closeRoom(roomId, "host_stop");

if (persistenceConfirmed !== true) {

  console.error(
    "[SFU SESSION] REPORT_DELIVERY_BLOCKED",
    String(roomId)
  );

  return;

}

/* Cache only after successful room closure and persistence. */

if (
  reportRequestId !== null &&
  (
    requestedSessionId !== null ||
    requestedStartRequestId !== null
  )
) {
  const replay = {
    ownerUid: String(socket.data.uid),
    socketId: socket.id,
    roomId: String(roomId),
    requestId: reportRequestId,
    requestedSessionId,
    requestedStartRequestId,
    expiresAt: Date.now() + 15000,
    stats
  };

  socket.data.sfuFinalReportReplay = replay;

  const replayTimer = setTimeout(() => {
    if (socket.data.sfuFinalReportReplay === replay) {
      delete socket.data.sfuFinalReportReplay;
    }
  }, 15000);

  replayTimer?.unref?.();
}

// Deliver finalized statistics only to the authorized host.
socket.emit("live-ended-stats", stats);

});



  // Join room with role: broadcaster | viewer | guest
socket.on("join-room", ({ roomId, role, profile }) => {

  if (blockIfLocked(socket)) return;


  roomId = normRoomId(roomId);

  if (
    !roomId ||
    !["broadcaster", "viewer"].includes(role)
  ) {
    return;
  }

/* ==========================================
   SECURE AUTO ROOM ID VALIDATION
========================================== */

if (role === "broadcaster") {

  const uid = socket.data.uid;

  if (
    !socket.data.authenticated ||
    !uid
  ) {

    socket.emit("need-login", {
      feature: "join-as-host"
    });

    return;

  }

  const existingRoom = rooms.get(roomId);

  // Allow the existing host to reconnect

  const isExistingOwner = !!(

    existingRoom?.ownerUid &&

    String(existingRoom.ownerUid) === String(uid)

  );

  // New rooms must use a server-generated ID

  if (!isExistingOwner) {

    if (
      existingRoom ||
      !/^[0-9]{6}$/.test(roomId) ||
      !verifyAutoRoomId(roomId, uid)
    ) {

      socket.emit("room-error", {

        reason: "invalid_room_id",

        message:
          "Room ID must be assigned by the system."

      });

      return;

    }

  }

} else if (
  role === "viewer" &&
  !rooms.has(roomId)
) {

  socket.emit("room-error", {
    reason: "room_not_found",
    message: "This livestream room does not exist."
  });

  return;

}

  const room = getRoom(roomId);

  /* FRIENDS ONLY - ROOM ACCESS CONTROL */

/* LIVE ROOM - ACCESS CONTROL */

if (
  role === "viewer" &&
  (
    socket.data.authenticated !== true ||

    !canAccessLiveRoomById(
      room,
      socket.data.uid
    )
  )
) {

  rejectFriendLiveAccess(socket);

  return;

}


  /* PRIVATE ROOM - LEGACY VIEWER PROTECTION */

if (
  role === "viewer" &&
  !canSocketAccessPrivateRoom(room, socket)
) {

  rejectPrivateRoomAccess(socket, roomId);

  return;

}



  /* SFU - CHECK ROOM ACCESS */

if (
  role === "viewer" &&
  socket.data.authenticated &&
  room.kickedViewers?.has(
    String(socket.data.uid)
  )
) {

  socket.emit("sfu:viewer:kicked", {

    roomId,

    message:
      "You cannot rejoin this livestream."

  });

  return;

}



  // Verify broadcaster BEFORE joining or modifying room
  if (role === "broadcaster") {

    const uid = socket.data.uid;



if (!room.mediaMode) {
  room.mediaMode = "sfu";
}


    if (
      !socket.data.authenticated ||
      !uid
    ) {
      socket.emit("need-login", {
        feature: "join-as-host"
      });
      return;
    }

    const account = loadUsers()[uid];

    if (
      !account?.profile ||
      account.profile.accountBlocked
    ) {
      socket.emit("room-error", {
        message: "Account unavailable."
      });
      return;
    }

    if (
      room.ownerUid &&
      room.ownerUid !== uid
    ) {
      socket.emit("room-error", {
        message: "You are not the owner of this room."
      });
      return;
    }

    if (
      room.broadcasterId &&
      room.broadcasterId !== socket.id
    ) {
      const currentHost =
        io.sockets.sockets.get(room.broadcasterId);

      if (currentHost?.connected) {
        socket.emit("room-error", {
          message: "Host is already connected."
        });
        return;
      }
    }

room.ownerUid = uid;

/* ==========================================
   APPLY LIVE TOPIC
========================================== */

const reservation =
  autoRoomReservations.get(roomId);

if (
  reservation &&
  reservation.uid === String(uid)
) {

  room.liveTopic =
    reservation.liveTopic ||
    "Welcome to my live";

  /* APPLY PRIVATE ROOM SECURITY */

  room.passwordHash =
    reservation.passwordHash || null;

  room.privateAccess = new Map();

  room.privateAttempts = new Map();

}

if (!room.liveTopic) {

  room.liveTopic =
    "Welcome to my live";

}

// Room successfully assigned to the host

autoRoomReservations.delete(roomId);


  }

  socket.join(roomId);

  socket.data.roomId = roomId;
  socket.data.role = role;
  socket.role = role;

    // store profile (name/coins) for Gift Engine
   socket.data.userName = safeName(
  profile?.name || (role === "broadcaster" ? "Host" : "Viewer")
);

const verifiedAccount = socket.data.uid
  ? loadUsers()[socket.data.uid]
  : null;

socket.data.coins = verifiedAccount?.profile
  ? clampInt(
      verifiedAccount.profile.coins,
      0,
      1_000_000_000
    )
  : 0;

    // sync wallet to this socket
    socket.emit("wallet-sync", { coins: socket.data.coins });



    

// 👑 GỬI PROFILE HOST CHO VIEWER VỪA JOIN
if (role === "viewer" && room.hostProfile) {
  socket.emit("host-profile-sync", room.hostProfile);
}


/* ==========================================
   SFU - SYNC CAMERA FOR NEW VIEWERS
========================================== */

if (role === "viewer") {

  socket.emit("sfu:camera-facing", {
    roomId,
    facingMode:
      room.sfuCameraFacing || "environment"
  });

}




    if (role === "broadcaster") {



       if (room.releaseTimer) {
    clearTimeout(room.releaseTimer);
    room.releaseTimer = null;
  }
  room.pendingRelease = false;

const old = room.broadcasterId;


if (old && old !== socket.id) {

  pkEndForRoom(

    roomId,

    "host_disconnected"

  );

}


room.broadcasterId = socket.id;


// 🔄 AUTO RESUME LIVE NẾU ĐANG LIVE TRƯỚC ĐÓ
if (room.liveStartTs) {
  // gửi lại mốc thời gian cho host
  socket.emit("live-resume", {
    startTs: room.liveStartTs
  });

  // báo cho viewer biết host đã quay lại
  io.to(roomId).emit("host-back-online");
}


       // ✅ Lưu profile host
    const name = String(profile?.name || "").trim().slice(0, 20);
    const avatar = String(profile?.avatar || "").trim();

const hostUid = socket.data.uid;
const hostAccount = hostUid
  ? loadUsers()[hostUid]
  : null;

if (
  !socket.data.authenticated ||
  !hostAccount?.profile
) {
  socket.emit("need-login", {
    feature: "join-as-host"
  });
  return;
}

room.ownerUid = hostUid;

room.hostProfile = {
  uid: hostUid,
  name: safeName(hostAccount.profile.name || "Host"),
  avatar: hostAccount.profile.avatar || "",
  level: lspProfileDisplayLevel(hostAccount.profile),
  ts: Date.now()
};



      if (old && old !== socket.id) {
        io.to(roomId).emit("broadcaster-changed");
      }

      // Tell broadcaster current viewers list
      socket.emit("room-viewers", Array.from(room.viewers));
      socket.to(roomId).emit("broadcaster-online");
      emitViewerCount(roomId);
      emitLobbyUpdate();
    }

    if (role === "viewer") {
      room.viewers.add(socket.id);

      /* ==========================================
         SFU LIVE SESSION REPORT V1.0B.5C
         LEGACY JOIN PROTECTION
      ========================================== */

      if (
        room.mediaMode === "sfu" &&
        room.streamReady === true &&
        room.liveStartTs &&
        socket.data.authenticated === true &&
        socket.data.uid
      ) {

        const uid = String(socket.data.uid);

        const existing =
          room.liveSessionReport?.activeViewers.get(uid);

        if (
          !existing ||
          existing.disconnectedAt !== null ||
          existing.socketId === socket.id
        ) {

          sfuReportViewerJoin(
            room,
            uid,
            socket.id
          );

        }

      }

      emitViewerCount(roomId);
      emitLobbyUpdate();

      io.to(roomId).emit("viewer-join", { id: socket.id, count: room.viewers.size });

      if (room.broadcasterId) {
        io.to(room.broadcasterId).emit("watcher", { viewerId: socket.id, roomId });
        socket.emit("broadcaster-online");
      } else {
        socket.emit("broadcaster-offline");
      }
    }

    // If room is already live, send start timestamp to this socket (late joiners)
    if (room.liveStartTs) {
      socket.emit("live-start", { startTs: room.liveStartTs });
    }


});

 



/* ==========================================
   SFU - RELIABLE CAMERA FACING SYNC
========================================== */

socket.on(
  "sfu:camera-facing",
  (data = {}, ack) => {

    const reply = result => {
      if (typeof ack === "function") {
        ack(result);
      }
    };

    const targetRoomId =
      normRoomId(data?.roomId);

    const room = rooms.get(targetRoomId);

    if (!room) {
      return reply({
        ok: false,
        error: "Room not found."
      });
    }

    // Only the verified broadcaster can update
    if (
      !socket.data.authenticated ||
      String(room.ownerUid) !==
        String(socket.data.uid) ||
      room.broadcasterId !== socket.id ||
      !socket.rooms.has(targetRoomId)
    ) {
      return reply({
        ok: false,
        error: "Unauthorized host."
      });
    }

    const facingMode = data?.facingMode;

    if (
      facingMode !== "user" &&
      facingMode !== "environment"
    ) {
      return reply({
        ok: false,
        error: "Invalid camera orientation."
      });
    }

    // Save latest orientation
    room.sfuCameraFacing = facingMode;

    // Broadcast to all participants
    io.to(targetRoomId).emit(
      "sfu:camera-facing",
      {
        roomId: targetRoomId,
        facingMode
      }
    );

    // Confirm synchronization
    reply({
      ok: true,
      facingMode
    });

  }
);




socket.on("host-stream-ready", (data = {}, ack) => {

  const roomId = normRoomId(data?.roomId);
  const room = rooms.get(roomId);

  const reply = result => {
    if (typeof ack === "function") {
      ack(result);
    }
  };

  if (!room) {
    return reply({
      ok: false,
      error: "Room not found."
    });
  }

  if (
    !socket.data.authenticated ||
    String(room.ownerUid) !== String(socket.data.uid) ||
    room.broadcasterId !== socket.id
  ) {
    return reply({
      ok: false,
      error: "Unauthorized host."
    });
  }


if (

  room.liveStartTs &&

  !room.streamReady &&

  Number.isSafeInteger(room.liveRecoverUntil) &&

  room.liveRecoverUntil <= Date.now()

) {

  closeRoom(roomId, "host_timeout");

  return reply({
    ok: false,
    error: "ROOM_ENDED"
  });

}

/* ==========================================
   SFU LIVE SESSION REPORT V1.0D.2A
   HOST RECOVERY ACCOUNTING
========================================== */

const recoveryReport = room.liveSessionReport;

if (
  recoveryReport &&
  !recoveryReport.finalized &&
  room.liveStartTs &&
  room.streamReady !== true &&
  recoveryReport.hostRecoveryPending === true &&
  recoveryReport.roomId === String(roomId) &&
  recoveryReport.ownerUid === String(room.ownerUid) &&
  recoveryReport.startedAt === room.liveStartTs
) {

  recoveryReport.hostRecoveryPending = false;

  if (
    Number.isSafeInteger(recoveryReport.hostReconnects) &&
    recoveryReport.hostReconnects >= 0 &&
    recoveryReport.hostReconnects < Number.MAX_SAFE_INTEGER
  ) {

    recoveryReport.hostReconnects++;

  } else {

    recoveryReport.hostTrackingIncomplete = true;

  }

}

room.streamReady = true;

/* SFU SESSION REPORT V1.0H.2B.2D.4F.2D.2
   RECOVERY PERSISTENCE CONFIRMATION */

let recoveryPersistenceConfirmed = false;

if (room.liveStartTs) {

recoveryPersistenceConfirmed =
  lspPersistLiveState() === true &&
  lspHasPersistedReportIdentity(roomId, room);

  if (!recoveryPersistenceConfirmed) {

    console.error(
      "[SFU SESSION] RECOVERY_PERSISTENCE_FAILED",
      String(roomId)
    );

  }

  emitLobbyUpdate();

}

io.to(roomId).emit("host-stream-ready");

/* SFU SESSION REPORT V1.0H.2B.2D.2
   RECOVERY SESSION IDENTITY */

const reportIdentity = (
  recoveryPersistenceConfirmed &&
  lspValidLiveReportSessionId(
    room.liveReportSessionId
  ) &&
  Number.isSafeInteger(room.liveStartTs) &&
  room.liveStartTs > 0 &&
  room.liveStartTs <= Date.now()
) ? {
  version: 1,
  roomId: String(roomId),
sessionId: room.liveReportSessionId,
startedAt: room.liveStartTs,
startRequestId:
  room.liveReportStartRequestId ?? null
} : null;

reply({
  ok: true,
  roomId,
  reportIdentity
});

});




  socket.on("disconnect", () => {

  const roomId = socket.data.roomId;
  const role = socket.data.role;
  if (!roomId) return;

  const room = rooms.get(roomId);
  if (!room) return;

  /* ==========================================
     SFU LIVE SESSION REPORT V1.0B.6C.2
     ADMIN & LEGACY DISCONNECT PROTECTION
  ========================================== */

  const leaveIntent =
    socket.data.sfuReportLeaveIntent;

  delete socket.data.sfuReportLeaveIntent;

  if (
    socket.data.authenticated === true &&
    socket.data.uid &&
    ["viewer", "admin"].includes(role) &&
    room.broadcasterId !== socket.id
  ) {

    const report = room.liveSessionReport;

    const uid = String(socket.data.uid);

    const now = Date.now();

    const explicitLeave = Boolean(
      leaveIntent &&
      report &&
      !report.finalized &&
      report.sessionId &&
      leaveIntent.sessionId === report.sessionId &&
      leaveIntent.roomId === roomId &&
      leaveIntent.uid === uid &&
      leaveIntent.socketId === socket.id &&
      leaveIntent.expiresAt > now &&
      room.viewers.has(socket.id) &&
      report.activeViewers.get(uid)?.socketId === socket.id
    );

    sfuReportViewerLeave(
      room,
      uid,
      socket.id,
      explicitLeave
    );

  }
  /* ========= VIEWER ========= */
  if (role === "viewer") {

    // xoá khỏi viewers set
    room.viewers.delete(socket.id);

    // xoá profile viewer
   for (const [uid, profile] of safeMap(room.viewerProfiles).entries()) {
  if (profile.socketId === socket.id) {
    room.viewerProfiles.delete(uid);
    break;
  }
}


    emitViewerCount(roomId);

const list = Array.from(safeMap(room.viewerProfiles).values());


for (const v of list) {
  if (v.mini) continue;   // ⛔ viewer thu nhỏ không nhận
  io.to(v.socketId).emit("viewer-list", {
    viewers: list.filter(x => !x.mini)
  });
}


    emitLobbyUpdate();
   

  }





/* ========= HOST ========= */
if (role === "broadcaster") {

  // Ignore disconnects from outdated host sockets.
  if (room.broadcasterId !== socket.id) {
    return;
  }

/* ==========================================
   SFU V1.0D - FINISH PK BEFORE HOST CLEANUP
========================================== */

pkEndForRoom(
  roomId,
  "host_disconnected"
);


// Mark the host as offline immediately.


const wasStreamReady = room.streamReady === true;

/* ==========================================
   SFU LIVE SESSION REPORT V1.0D.2A
   HOST RECOVERY PENDING
========================================== */

const disconnectReport = room.liveSessionReport;

if (
  disconnectReport &&
  !disconnectReport.finalized &&
  room.liveStartTs &&
  wasStreamReady &&
  disconnectReport.roomId === String(roomId) &&
  disconnectReport.ownerUid === String(room.ownerUid) &&
  disconnectReport.startedAt === room.liveStartTs
) {

  disconnectReport.hostRecoveryPending = true;

}

room.broadcasterId = null;
room.streamReady = false;
room.pendingRelease = true;

if (
  wasStreamReady ||
  !Number.isSafeInteger(room.liveRecoverUntil)
) {

  room.liveRecoverUntil =
    Date.now() + ROOM_RELEASE_DELAY;

}

lspPersistLiveState();


  // Prevent multiple release timers.
  if (room.releaseTimer) {
    clearTimeout(room.releaseTimer);
    room.releaseTimer = null;
  }

  // Remove the room from lobby immediately.
  emitLobbyUpdate();

  // Notify viewers about temporary interruption.
  io.to(roomId).emit("host-temp-offline");

  console.log(
    "[LIVE] Host disconnected:",
    roomId
  );

  // Keep the room temporarily for host reconnection.
  room.releaseTimer = setTimeout(() => {

    // The room may have been closed or replaced.
    if (rooms.get(roomId) !== room) {
      return;
    }

    room.releaseTimer = null;

    // Check whether the host has reconnected.
    if (
      !room.pendingRelease ||
      room.broadcasterId
    ) {
      return;
    }

    console.log(
      "[LIVE] Host timeout - closing room:",
      roomId
    );

    closeRoom(roomId, "host_timeout");


}, Math.max(0, room.liveRecoverUntil - Date.now()));
}





  

  /* ========= CLEAN ROOM ========= */
/*
 if (!room.broadcasterId && safeSet(room.viewers).size === 0) {
  rooms.delete(roomId);
}
*/
});



});





app.get("/lobby", (_, res) => {
  res.sendFile(path.join(__dirname, "public", "lobby.html"));
});




/* ==========================================
   WHEEL8 - SCREEN SHARE SERVER
   WebRTC + Socket.io
   ========================================== */

const wheel8ScreenShares = new Map();
const W8_SHARE_LIMIT = 8;


/* ==========================================
   WHEEL8 ACTIVE SCREEN SHARE DIRECTORY
========================================== */

const W8_SHARE_DIRECTORY_ROOM = "w8share:directory";


/* ==========================================
   MILITARY SCREEN SHARE - LIVEKIT SFU TOKEN
========================================== */

app.post("/api/w8share/sfu-token", async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {

  res.set("Cache-Control", "no-store");

  try {
    const token = String(req.body?.token || "");
    const socketId = String(req.body?.socketId || "");
    const proof = String(req.body?.proof || "");
    const role = String(req.body?.role || "");

    if (
      !/^[a-f0-9]{36}$/.test(token) ||
      !["host", "viewer"].includes(role)
    ) {
      return res.status(400).json({
        ok: false,
        error: "INVALID_REQUEST"
      });
    }

    if (!SFU_URL || !SFU_KEY || !SFU_SECRET) {
      return res.status(503).json({
        ok: false,
        error: "SFU_NOT_CONFIGURED"
      });
    }

    const session = wheel8ScreenShares.get(token);
    const client = io.sockets.sockets.get(socketId);

    if (
      !session ||
      session.mode !== "sfu" ||
      !client?.connected
    ) {
      return res.status(403).json({
        ok: false,
        error: "SESSION_NOT_AVAILABLE"
      });
    }


/* ==========================================
   NATIVE WHEEL8 SFU ACCOUNT BINDING
========================================== */

if (
  req.headers.origin ===
  lspNativeApiPolicy.NATIVE_ORIGIN
) {

  if (
    !req.auth?.uid ||
    client.data.authenticated !== true ||
    !client.data.uid ||
    String(req.auth.uid) !== String(client.data.uid)
  ) {
    return res.status(403).json({
      ok: false,
      error: "NATIVE_SHARE_ACCOUNT_MISMATCH"
    });
  }

}


    const expected = client.data.w8SfuProof;

    if (
      !expected ||
      proof.length !== expected.length
    ) {
      return res.status(403).json({
        ok: false,
        error: "INVALID_SESSION"
      });
    }

    if (!crypto.timingSafeEqual(
      Buffer.from(proof),
      Buffer.from(expected)
    )) {
      return res.status(403).json({
        ok: false,
        error: "INVALID_SESSION"
      });
    }

    if (role === "host") {

      if (
        session.hostId !== socketId ||
        client.data.w8Hosting !== token ||
        !client.data.authenticated ||
        !client.data.uid ||
        String(client.data.uid) !==
          String(session.hostUid)
      ) {
        return res.status(403).json({
          ok: false,
          error: "HOST_NOT_AUTHORIZED"
        });
      }

    } else {

      if (
        !session.viewers.has(socketId) ||
        client.data.w8Watching !== token ||
        !session.hostId ||
        !io.sockets.sockets.has(session.hostId)
      ) {
        return res.status(403).json({
          ok: false,
          error: "VIEWER_NOT_AUTHORIZED"
        });
      }

    }

    const grant = new AccessToken(
      SFU_KEY,
      SFU_SECRET,
      {
        identity: `w8_${role}_${socketId}`,
        ttl: "30m"
      }
    );

    grant.addGrant({
      roomJoin: true,
      room: `w8_${token}`,
      canPublish: role === "host",
      canSubscribe: role === "viewer",
      canPublishData: false
    });

    return res.json({
      ok: true,
      url: SFU_URL,
      token: await grant.toJwt()
    });

  } catch (error) {
    console.error("[W8 SFU]", error);

    return res.status(500).json({
      ok: false,
      error: "SFU_TOKEN_ERROR"
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});



function getW8ActiveShareList() {
  const users = loadUsers();
  const result = [];

  for (const [token, session] of wheel8ScreenShares) {

    // Chỉ công bố phiên có người phát đang kết nối
    if (
      !session.hostId ||
      !io.sockets.sockets.has(session.hostId)
    ) continue;

    const user = users[session.hostUid];
    if (!user?.profile) continue;

    result.push({
      token,
      uid: String(session.hostUid),
      name: String(
        user.profile.name || "Player"
      ).slice(0, 60),
      viewers: session.viewers.size
    });
  }

  return result;
}

function emitW8ShareDirectory() {

  io.to(W8_SHARE_DIRECTORY_ROOM).emit(
    "w8share:directory:update",
    getW8ActiveShareList()
  );

}



// Keep disconnected broadcasters' sessions for 5 minutes.
const W8_SHARE_GRACE_MS = 5 * 60 * 1000;

function closeWheel8ScreenShare(token) {
  const session = wheel8ScreenShares.get(token);
  if (!session) return;

  clearTimeout(session.releaseTimer);

  wheel8ScreenShares.delete(token);

  
  for (const viewerId of session.viewers) {
    const viewer = io.sockets.sockets.get(viewerId);

    if (viewer) viewer.data.w8Watching = null;

    io.to(viewerId).emit("w8share:ended");
  }

  const host = io.sockets.sockets.get(session.hostId);
  if (host) host.data.w8Hosting = null;

emitW8ShareDirectory();


}

io.on("connection", (socket) => {




socket.on("sfu:join-ack", (data, cb) => {

  if (typeof cb !== "function") return;

  const roomId = normRoomId(data?.roomId);
  const role = data?.role;

  const room = rooms.get(roomId);

  if (
    !room ||
    !socket.data.authenticated ||
    !socket.data.uid ||
    !socket.rooms.has(roomId) ||
    socket.data.roomId !== roomId
  ) {
    return cb({ ok: false });
  }

  const uid = String(socket.data.uid);


 // ==========================================
// SFU - VERIFIED HOST PROFILE
// ==========================================

const usersForHost = loadUsers();

const hostUid = String(room.ownerUid || "");
const hostAccount = usersForHost[hostUid];
const viewerAccount = usersForHost[uid];

const viewerFriends =
  viewerAccount?.profile?.friends || [];

const hostRequests =
  hostAccount?.profile?.friendRequests || [];

const sfuHostInfo = hostAccount?.profile
  ? {
      uid: hostUid,
      name: String(
        hostAccount.profile.name || "Live Host"
      ).slice(0, 50),
      avatar: normalizeAvatar(
        hostAccount.profile.avatar || ""
      ),
      isFriend: viewerFriends
        .map(String)
        .includes(hostUid),
      requested: hostRequests
        .map(String)
        .includes(uid)
    }
  : null; 


const currentViewers = getSfuActiveViewers(room);
const currentViewerCount = currentViewers.length;



  if (role === "host") {

    const authorized =
      room.ownerUid === uid &&
      room.broadcasterId === socket.id;


return cb({
  ok: authorized,
  ...(authorized
    ? {
viewerCount: currentViewerCount,
viewers: currentViewers,
host: sfuHostInfo
      }
    : {})
});

  }

if (role === "viewer") {


if (
  !canAccessLiveRoomById(
    room,
    uid,
    usersForHost
  )
) {

  return cb({

    ok: false,

    error: "ACCESS_DENIED"

  });

}

  if (!canSocketAccessPrivateRoom(room, socket)) {

    return cb({

      ok: false,

      error: "ROOM_PASSWORD_REQUIRED"

    });

  }

  const viewer = room.viewerProfiles?.get(uid);

    const authorized =
      !!viewer &&
      viewer.socketId === socket.id &&
      room.viewers.has(socket.id);



return cb({
  ok: authorized,
  ...(authorized
    ? {
        viewerCount: currentViewerCount,
        viewers: currentViewers,
        host: sfuHostInfo,

        cameraFacing:
          room.sfuCameraFacing || "environment"
      }
    : {})
});



  }

  return cb({ ok: false });
});



/* ==========================================
   SFU PK - SOCKET ACTIONS
========================================== */

socket.on("sfu:pk:invite", (data, ack) => {
  if (typeof ack !== "function") return;

  const from = pkHost(data?.roomId, socket.id);
  const targetId = normRoomId(data?.targetRoomId);

  if (!from) {
    return ack({ ok: false, error: "Start your live first." });
  }

  if (!targetId || targetId === from.id) {
    return ack({ ok: false, error: "Invalid target room." });
  }

  const targetRoom = rooms.get(targetId);
  const target = pkHost(
    targetId,
    targetRoom?.broadcasterId
  );

  if (!target) {
    return ack({
  ok: false,
  error: "HOST NOT FOUND",
  message: "This room does not exist or the host is not live."
});
  }

pkPruneInvites();

// Only one pending invitation per host.
const hasPendingInvite = [...pkInvites.values()].some(
  invite =>
    invite.fromRoom === from.id ||
    invite.targetRoom === from.id ||
    invite.fromRoom === targetId ||
    invite.targetRoom === targetId
);

if (
  isSfuPkVoiceLocked(from.id) ||
  isSfuPkVoiceLocked(targetId) ||
  hasPendingInvite
) {
  return ack({
    ok: false,
    error: "A PK invitation or battle is already active."
  });
}


  const invite = {
    id: crypto.randomUUID(),
    fromRoom: from.id,
    targetRoom: targetId,
    fromSocket: socket.id,
    targetSocket: target.host.id,
    expiresAt: Date.now() + PK_INVITE_TTL
  };

  pkInvites.set(targetId, invite);

  const users = loadUsers();
  const name = String(
    users[from.room.ownerUid]?.profile?.name || "Host"
  ).slice(0, 50);

  io.to(target.host.id).emit("sfu:pk:invite", {
    inviteId: invite.id,
    fromRoom: from.id,
    fromName: name
  });

  
ack({
  ok: true,
  status: "sent",
  inviteId: invite.id,
  targetRoomId: targetId,
  expiresAt: invite.expiresAt,
  message: "PK invitation sent successfully."
});

});



socket.on("sfu:pk:respond", async (data, ack) => {
  if (typeof ack !== "function") return;

  const target = pkHost(data?.roomId, socket.id);

  if (!target) {
    return ack({ ok: false, error: "Host not authorized." });
  }

pkPruneInvites();

  const invite = pkInvites.get(target.id);

  if (
    !invite ||
    invite.id !== data?.inviteId ||
    invite.targetSocket !== socket.id ||
    invite.expiresAt <= Date.now()
  ) {
    pkInvites.delete(target.id);
    return ack({ ok: false, error: "Invitation expired." });
  }

  pkInvites.delete(target.id);

  const from = pkHost(
    invite.fromRoom,
    invite.fromSocket
  );

  if (!from) {
    return ack({ ok: false, error: "Other host went offline." });
  }

  if (data?.accept !== true) {
    io.to(from.host.id).emit("sfu:pk:declined");
    return ack({ ok: true });
  }

if (
  isSfuPkVoiceLocked(from.id) ||
  isSfuPkVoiceLocked(target.id)
) {
  return ack({
    ok: false,
    error: "PK already active."
  });
}


/* LOCK VOICE IN BOTH ROOMS */

sfuPkVoiceStarting.add(from.id);
sfuPkVoiceStarting.add(target.id);

lspDeletionAsyncInFlight++;

try {

  const results = await Promise.allSettled([

    disableSfuVoiceForPk(from.id),

    disableSfuVoiceForPk(target.id)

  ]);


  if (
    results.some(
      result => result.status === "rejected"
    )
  ) {

    throw new Error(
      "PK_VOICE_REVOCATION_FAILED"
    );

  }


  /* REVALIDATE BOTH HOSTS */

  const currentFrom = pkHost(
    from.id,
    from.host.id
  );

  const currentTarget = pkHost(
    target.id,
    target.host.id
  );

  if (
    !currentFrom ||
    !currentTarget ||
    currentFrom.room !== from.room ||
    currentTarget.room !== target.room
  ) {

    throw new Error("PK_HOST_OFFLINE");

  }


  const users = loadUsers();

  const match = {
    id: crypto.randomUUID(),
    rooms: [from.id, target.id],
    names: [
      String(users[from.room.ownerUid]?.profile?.name || "Host A").slice(0, 50),
      String(users[target.room.ownerUid]?.profile?.name || "Host B").slice(0, 50)
    ],

avatars: [
  normalizeAvatar(
    users[from.room.ownerUid]?.profile?.avatar || ""
  ),

  normalizeAvatar(
    users[target.room.ownerUid]?.profile?.avatar || ""
  )
],


    scores: [0, 0],

endAt: Date.now() + PK_DURATION,
timer: null,

phase: "playing",
round: 1,
winnerRoom: null,
rematchInvite: null,

peerParticipants: new Map(),
sharedComments: []

  };

  pkMatches.set(from.id, match);
  pkMatches.set(target.id, match);

match.timer = setTimeout(
  () => pkCompleteRound(match),
  PK_DURATION
);

pkBroadcast(
  match,
  "sfu:pk:started",
  pkPublicState(match)
);

ack({ ok: true });

} catch (error) {

  console.error(
    "[PK VOICE LOCK]",
    error
  );

  from.host.emit("sfu:pk:cancelled");

  ack({
    ok: false,
    error: "Unable to prepare PK voice permissions."
  });

} finally {

  sfuPkVoiceStarting.delete(from.id);

  sfuPkVoiceStarting.delete(target.id);

  lspDeletionAsyncInFlight--;

}

});



/* ==========================================
   PK - REQUEST REMATCH
========================================== */

socket.on("sfu:pk:rematch-invite", (data, ack) => {

  if (typeof ack !== "function") return;

  const host = pkHost(data?.roomId, socket.id);

  if (!host) {
    return ack({
      ok: false,
      error: "Host not authorized."
    });
  }

  const match = pkMatches.get(host.id);

  if (!match || match.phase !== "finished") {
    return ack({
      ok: false,
      error: "Finish the current round first."
    });
  }

  // Only one pending rematch invitation.
  if (match.rematchInvite) {
    return ack({
      ok: false,
      error: "A rematch invitation is already pending."
    });
  }

  const otherId = match.rooms.find(
    id => id !== host.id
  );

  const otherRoom = rooms.get(otherId);

  const other = pkHost(
    otherId,
    otherRoom?.broadcasterId
  );

  if (!other) {
    return ack({
      ok: false,
      error: "Opponent host is offline."
    });
  }

  const invite = {
    id: crypto.randomUUID(),

    fromRoom: host.id,
    targetRoom: otherId,

    fromSocket: socket.id,
    targetSocket: other.host.id,

    expiresAt: Date.now() + PK_REMATCH_TTL,
    timer: null
  };

  match.rematchInvite = invite;

  invite.timer = setTimeout(() => {

    if (match.rematchInvite !== invite) return;

    match.rematchInvite = null;

    io.to(invite.fromSocket).emit(
      "sfu:pk:rematch-expired"
    );

    io.to(invite.targetSocket).emit(
      "sfu:pk:rematch-expired"
    );

  }, PK_REMATCH_TTL);

  io.to(other.host.id).emit(
    "sfu:pk:rematch-invite",
    {
      inviteId: invite.id,
      matchId: match.id,
      round: match.round + 1,
      fromName: match.names[
        match.rooms.indexOf(host.id)
      ]
    }
  );

  ack({ ok: true });
});


/* ==========================================
   PK - ACCEPT / DECLINE REMATCH
========================================== */

socket.on("sfu:pk:rematch-respond", (data, ack) => {

  if (typeof ack !== "function") return;

  const host = pkHost(data?.roomId, socket.id);

  if (!host) {
    return ack({
      ok: false,
      error: "Host not authorized."
    });
  }

  const match = pkMatches.get(host.id);

  if (!match || match.phase !== "finished") {
    return ack({
      ok: false,
      error: "Rematch is unavailable."
    });
  }

  const invite = match.rematchInvite;

  if (
    !invite ||
    invite.id !== data?.inviteId ||
    invite.targetRoom !== host.id ||
    invite.targetSocket !== socket.id ||
    invite.expiresAt <= Date.now()
  ) {
    return ack({
      ok: false,
      error: "Rematch invitation expired."
    });
  }

  clearTimeout(invite.timer);
  match.rematchInvite = null;

  // Decline: keep PK connection open.
  if (data?.accept !== true) {

    io.to(invite.fromSocket).emit(
      "sfu:pk:rematch-declined"
    );

    return ack({ ok: true });
  }

  // Verify both hosts are still live.
  const inviter = pkHost(
    invite.fromRoom,
    invite.fromSocket
  );

  const receiver = pkHost(
    invite.targetRoom,
    invite.targetSocket
  );

  if (!inviter || !receiver) {
    return ack({
      ok: false,
      error: "A host is no longer available."
    });
  }

  const started = pkStartNextRound(match);

  if (!started) {
    return ack({
      ok: false,
      error: "Unable to start the next round."
    });
  }

  ack({
    ok: true,
    round: match.round
  });
});



socket.on("sfu:pk:state", (data, ack) => {
  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(data?.roomId);

  if (!access) {
    return ack({ ok: false });
  }

  const match = pkMatches.get(access.id);

  ack({
    ok: true,
    match: match ? pkPublicState(match) : null
  });
});

socket.on("sfu:pk:stop", (data, ack) => {
  if (typeof ack !== "function") return;

  const host = pkHost(data?.roomId, socket.id);

  if (!host) {
    return ack({ ok: false });
  }

pkEndForRoom(
  host.id,
  "host_stopped"
);

  ack({ ok: true });
});

// SFU V1.0D:
// PK disconnect cleanup is handled by
// the verified host lifecycle.


/* ==========================================
   SFU LIVESTREAM - REALTIME COMMENTS
========================================== */

// Kiểm tra thành viên thực tế của phòng.
function getAuthorizedSfuChatRoom(roomId) {
  const id = normRoomId(roomId);
  if (!id) return null;

  const room = rooms.get(id);
  const uid = socket.data.uid;

  if (
    !room ||
    !socket.data.authenticated ||
    !uid ||
    socket.data.roomId !== id ||
    !socket.rooms.has(id)
  ) {
    return null;
  }

  const isHost =
    String(room.ownerUid) === String(uid) &&
    room.broadcasterId === socket.id;


    if (
  !isHost &&
  room.kickedViewers?.has(String(uid))
) {
  return null;
}


  const viewer = room.viewerProfiles?.get(String(uid));

  const isMember =
    isHost ||
    (
      viewer?.socketId === socket.id &&
      room.viewers.has(socket.id)
    );

  return isMember ? { room, id, uid, isHost } : null;
}




/* ==========================================
   SFU LIVE - SECURE ADD FRIEND
========================================== */

socket.on("sfu:friend:request", (data, ack) => {

  if (typeof ack !== "function") return;

  // Validate actual membership of this live room.
  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (!access) {
    return ack({
      ok: false,
      error: "Room access denied."
    });
  }

  if (access.isHost) {
    return ack({
      ok: false,
      error: "You cannot add yourself."
    });
  }

  const from = String(access.uid);
  const to = String(access.room.ownerUid || "");

  if (!to || from === to) {
    return ack({
      ok: false,
      error: "Invalid host account."
    });
  }

  const db = loadUsers();

  const sender = db[from];
  const receiver = db[to];

  if (
    !sender?.profile ||
    !receiver?.profile
  ) {
    return ack({
      ok: false,
      error: "Account not available."
    });
  }

  if (
    sender.profile.accountBlocked ||
    receiver.profile.accountBlocked
  ) {
    return ack({
      ok: false,
      error: "Account unavailable."
    });
  }

  const senderBlocked =
    (sender.profile.blockedUsers || [])
      .map(String);

  const receiverBlocked =
    (receiver.profile.blockedUsers || [])
      .map(String);

  if (
    senderBlocked.includes(to) ||
    receiverBlocked.includes(from)
  ) {
    return ack({
      ok: false,
      error: "Friend request unavailable."
    });
  }

  sender.profile.friends ||= [];
  receiver.profile.friends ||= [];
  receiver.profile.friendRequests ||= [];

  const alreadyFriends =
    sender.profile.friends.map(String).includes(to) ||
    receiver.profile.friends.map(String).includes(from);

  if (alreadyFriends) {
    return ack({
      ok: true,
      status: "friends"
    });
  }

  if (
    receiver.profile.friendRequests
      .map(String)
      .includes(from)
  ) {
    return ack({
      ok: true,
      status: "pending"
    });
  }

receiver.profile.friendRequests.push(from);

saveUsers(db);

// REALTIME - FRIEND NOTIFICATION
emitToUser(String(to), "friend-updated", {});
emitToUser(String(from), "friend-updated", {});

// REALTIME - FOLLOW LIVE ROOM
emitLobbyUpdate();

// REALTIME - FOLLOW SOCIAL POSTS
refreshSocialFeedForUser(from);

  // Reuse the existing realtime friend notification.
  emitToUser(to, "friend-request", {
    from,
    name: sender.profile.name || "Player",
    avatar: normalizeAvatar(
      sender.profile.avatar || ""
    )
  });

  return ack({
    ok: true,
    status: "pending"
  });
});



/* ==========================================
   SFU VOICE REQUEST - SOCKET ACTIONS
========================================== */

socket.on("sfu:voice:state", (data, ack) => {
  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (!access) {
    return ack({
      ok: false,
      error: "ACCESS_DENIED"
    });
  }

  const state = sfuVoiceSummary(access.id);

ack({
  ok: true,

  pkLocked: isSfuPkVoiceLocked(access.id),

  isHost: access.isHost,
    approved: state.speakers.some(
      x => x.uid === String(access.uid)
    ),
    pending: access.isHost
      ? state.pending
      : [],
    speakers: state.speakers,
    maxSpeakers: state.maxSpeakers
  });
});


socket.on("sfu:voice:request", (data, ack) => {
  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (!access || access.isHost) {
    return ack({
      ok: false,
      error: "ACCESS_DENIED"
    });
  }

  if (
    access.room.mediaMode !== "sfu" ||
    !access.room.liveStartTs
  ) {
    return ack({
      ok: false,
      error: "LIVE_NOT_ACTIVE"
    });
  }

  /* DISABLE VIEWER VOICE DURING PK */

if (isSfuPkVoiceLocked(access.id)) {

  return ack({

    ok: false,

    error: "VOICE_DISABLED_DURING_PK"

  });

}

const state = getSfuVoiceRoom(access.id);
const uid = String(access.uid);



  if (state.speakers.has(uid)) {
    return ack({
      ok: false,
      error: "ALREADY_APPROVED"
    });
  }

  if (state.pending.has(uid)) {
    return ack({
      ok: false,
      error: "REQUEST_PENDING"
    });
  }

  if (state.pending.size >= 20) {
    return ack({
      ok: false,
      error: "REQUEST_QUEUE_FULL"
    });
  }

  const db = loadUsers();

  const name = String(
    db[uid]?.profile?.name || "Viewer"
  ).slice(0, 50);

  state.pending.set(uid, {
    uid,
    name,
    requestedAt: Date.now()
  });

  emitSfuVoiceState(access.id);

  ack({ ok: true });
});


socket.on("sfu:voice:respond", async (data, ack) => {
  lspDeletionAsyncInFlight++;
  try {

  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (!access?.isHost) {
    return ack({
      ok: false,
      error: "HOST_ONLY"
    });
  }

if (isSfuPkVoiceLocked(access.id)) {

  return ack({

    ok: false,

    error: "VOICE_DISABLED_DURING_PK"

  });

}

const uid = String(data?.uid || "");
const approve = data?.approve === true;

  const state = getSfuVoiceRoom(access.id);
  const request = state.pending.get(uid);

  if (!request) {
    return ack({
      ok: false,
      error: "REQUEST_NOT_FOUND"
    });
  }

  if (
    approve &&
    state.speakers.size >= SFU_VOICE_MAX
  ) {
    return ack({
      ok: false,
      error: "VOICE_ROOM_FULL"
    });
  }

  if (!approve) {
    state.pending.delete(uid);

    const viewer =
      access.room.viewerProfiles?.get(uid);

    if (viewer?.socketId) {
      io.to(viewer.socketId).emit(
        "sfu:voice:declined"
      );
    }

    emitSfuVoiceState(access.id);

    return ack({ ok: true });
  }

  const viewer =
    access.room.viewerProfiles?.get(uid);

  const target = viewer?.socketId
    ? io.sockets.sockets.get(viewer.socketId)
    : null;

  if (
    !target?.connected ||
    target.data.authenticated !== true ||
    String(target.data.uid) !== uid ||
    target.data.roomId !== access.id ||
    !access.room.viewers.has(target.id)
  ) {
    state.pending.delete(uid);
    emitSfuVoiceState(access.id);

    return ack({
      ok: false,
      error: "VIEWER_OFFLINE"
    });
  }

  try {
    // Cấp quyền microphone tại LiveKit.
    await setSfuVoicePermission(
      access.id,
      uid,
      true
    );

    // Kiểm tra lại sau thao tác bất đồng bộ.
    const latest = getSfuVoiceRoom(access.id);
    const currentRoom = rooms.get(access.id);

    const currentViewer =
      currentRoom?.viewerProfiles?.get(uid);

const stillAuthorized =

  !isSfuPkVoiceLocked(access.id) &&

  latest.pending.get(uid) === request &&

  currentRoom === access.room &&

      currentRoom.broadcasterId === socket.id &&
      currentViewer?.socketId === target.id &&
      target.connected &&
      currentRoom.viewers.has(target.id) &&
      latest.pending.has(uid) &&
      latest.speakers.size < SFU_VOICE_MAX;

    if (!stillAuthorized) {
      await setSfuVoicePermission(
        access.id,
        uid,
        false
      );

      return ack({
        ok: false,
        error: "REQUEST_EXPIRED"
      });
    }

    latest.pending.delete(uid);

    latest.speakers.set(uid, {
      uid,
      name: request.name,
      socketId: target.id
    });

    target.emit("sfu:voice:approved");

    emitSfuVoiceState(access.id);

    /* ==========================================
       SFU VOICE APPROVAL SOUND V1.0
    ========================================== */

    io.to(access.id).emit(
      "sfu:voice:approval-sound",
      {
        roomId: access.id,
        eventId: crypto.randomUUID(),
        ts: Date.now()
      }
    );

    ack({ ok: true });

  } catch (error) {
    console.error("[SFU VOICE APPROVE]", error);

    ack({
      ok: false,
      error: "VOICE_PERMISSION_FAILED"
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});


socket.on("sfu:voice:leave", async (data, ack) => {
  lspDeletionAsyncInFlight++;
  try {

  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (!access || access.isHost) {
    return ack({
      ok: false,
      error: "ACCESS_DENIED"
    });
  }

  const uid = String(access.uid);
  const state = getSfuVoiceRoom(access.id);

  if (!state.speakers.has(uid)) {
    state.pending.delete(uid);

    emitSfuVoiceState(access.id);

    return ack({ ok: true });
  }

  try {
    await setSfuVoicePermission(
      access.id,
      uid,
      false
    );

    state.speakers.delete(uid);

    socket.emit("sfu:voice:revoked");

    emitSfuVoiceState(access.id);

    ack({ ok: true });

  } catch (error) {
    console.error("[SFU VOICE LEAVE]", error);

    ack({
      ok: false,
      error: "VOICE_LEAVE_FAILED"
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});


socket.on("sfu:voice:revoke", async (data, ack) => {
  lspDeletionAsyncInFlight++;
  try {

  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (!access?.isHost) {
    return ack({
      ok: false,
      error: "HOST_ONLY"
    });
  }

  const uid = String(data?.uid || "");
  const state = getSfuVoiceRoom(access.id);

  if (!state.speakers.has(uid)) {
    return ack({
      ok: false,
      error: "SPEAKER_NOT_FOUND"
    });
  }

  try {
    await setSfuVoicePermission(
      access.id,
      uid,
      false
    );

    state.speakers.delete(uid);

    const viewer =
      access.room.viewerProfiles?.get(uid);

    if (viewer?.socketId) {
      io.to(viewer.socketId).emit(
        "sfu:voice:revoked"
      );
    }

    emitSfuVoiceState(access.id);

    ack({ ok: true });

  } catch (error) {
    console.error("[SFU VOICE REVOKE]", error);

    ack({
      ok: false,
      error: "VOICE_REVOKE_FAILED"
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});

socket.on("disconnect", () => {
  const roomId = normRoomId(
    socket.data.roomId
  );

  const uid = String(
    socket.data.uid || ""
  );

  if (!roomId || !uid) return;

  const state = sfuVoiceRooms.get(roomId);
  if (!state) return;

  let changed = false;

  if (state.pending.has(uid)) {
    state.pending.delete(uid);
    changed = true;
  }

  const speaker = state.speakers.get(uid);

  if (speaker?.socketId === socket.id) {
    state.speakers.delete(uid);
    changed = true;

    // Thu hồi quyền trên LiveKit.
    setSfuVoicePermission(
      roomId,
      uid,
      false
    ).catch(error => {
      console.error(
        "[SFU VOICE DISCONNECT]",
        error
      );
    });
  }

  if (changed) {
    emitSfuVoiceState(roomId);
  }
});




/* ==========================================
   SFU CHAT HISTORY - ROOM / PK SHARED
========================================== */


/* ==========================================
   SFU - VIEWER MODERATION V1.0
========================================== */

socket.on("sfu:viewer:moderate", async (data, ack) => {
  lspDeletionAsyncInFlight++;
  try {


  if (typeof ack !== "function") return;

  const access =
    getAuthorizedSfuChatRoom(data?.roomId);


  /* VERIFY HOST PERMISSION */

  if (
    !access ||
    !access.isHost ||
    !access.room.liveStartTs
  ) {

    return ack({
      ok: false,
      error: "Host permission required."
    });

  }


  const { room, id } = access;

  const action = String(
    data?.action || ""
  );

  const targetKey = String(
    data?.key || ""
  );


  /* VALIDATE ACTION */

  if (
    !["mute", "unmute", "kick"].includes(action) ||
    !/^[a-f0-9]{64}$/.test(targetKey)
  ) {

    return ack({
      ok: false,
      error: "Invalid moderation request."
    });

  }


  /* FIND VERIFIED VIEWER */

  const target = [
    ...safeMap(room.viewerProfiles).values()
  ].find(viewer =>

    viewer.uid &&
    sfuSupporterKey(
      room.ownerUid,
      viewer.uid
    ) === targetKey

  );


  if (!target) {

    return ack({
      ok: false,
      error: "Viewer is no longer in the room."
    });

  }


  const targetUid = String(target.uid);

  const targetSocket =
    io.sockets.sockets.get(target.socketId);


  if (
    targetUid === String(room.ownerUid) ||
    !targetSocket?.connected ||
    !targetSocket.data.authenticated ||
    String(targetSocket.data.uid) !== targetUid ||
    targetSocket.data.roomId !== id ||
    !room.viewers.has(targetSocket.id)
  ) {

    return ack({
      ok: false,
      error: "Invalid viewer."
    });

  }


  /* INITIALIZE MODERATION STATE */

  room.mutedViewers ??= new Set();
  room.kickedViewers ??= new Set();


  /* ========================================
     BLOCK / UNBLOCK COMMENTS
  ======================================== */

  if (
    action === "mute" ||
    action === "unmute"
  ) {

    const blocked = action === "mute";

    if (blocked) {

      room.mutedViewers.add(targetUid);

    } else {


room.mutedViewers.delete(targetUid);

}

lspPersistLiveState();

targetSocket.emit(

      "sfu:viewer:comment-status",
      {
        roomId: id,
        blocked
      }
    );


    emitViewerCount(id);


    return ack({

      ok: true,

      message: blocked
        ? "Comments blocked."
        : "Comments restored."

    });

  }


  /* ========================================
     KICK VIEWER FROM ROOM
  ======================================== */

  if (action === "kick") {

    if (room.kickedViewers.has(targetUid)) {

      return ack({
        ok: false,
        error: "Viewer is already being removed."
      });

    }

    const service = pkRoomServiceClient();

    if (!service) {

      return ack({
        ok: false,
        error: "LiveKit service unavailable."
      });

    }


    // Prevent rejoining before removing media.

room.kickedViewers.add(targetUid);

lspPersistLiveState();



    /* REMOVE VOICE PERMISSIONS */

    const voiceState = getSfuVoiceRoom(id);

    voiceState.pending.delete(targetUid);

    voiceState.speakers.delete(targetUid);

    emitSfuVoiceState(id);


    /* REMOVE SOCKET MEMBERSHIP */

    targetSocket.emit("sfu:viewer:kicked", {

      roomId: id,

      message:
        "You have been removed by the host."

    });


    /* SFU SESSION REPORT - IMMEDIATE KICK */

    sfuReportViewerLeave(
      room,
      targetUid,
      targetSocket.id,
      true
    );

    targetSocket.leave(id);
    room.viewers.delete(targetSocket.id);
    room.viewerProfiles.delete(targetUid);


    emitViewerCount(id);

    emitLobbyUpdate();


    /* REMOVE LIVEKIT PARTICIPANTS */

    const removals = [

      service.removeParticipant(

        `lsp_${id}`,

        `viewer_${targetUid}`

      )

    ];


    // Remove the secondary video connection
    // if the viewer is watching a PK battle.

    const match = pkMatches.get(id);

    if (match) {

      const peerId = match.rooms.find(
        item => item !== id
      );

      if (peerId) {

        removals.push(

          service.removeParticipant(

            `lsp_${peerId}`,

            `pk_${match.id}_${targetSocket.id}`

          )

        );

      }

    }


    const results =
      await Promise.allSettled(removals);


    if (targetSocket.connected) {

      targetSocket.disconnect(true);

    }


    /* ==========================================
   SFU - SAFE PARTICIPANT REMOVAL
========================================== */

const failed = results.filter(result => {

  if (result.status !== "rejected") {
    return false;
  }

  const error = result.reason;

  // Participant already disconnected.
  if (
    error?.status === 404 ||
    error?.code === "not_found"
  ) {
    return false;
  }

  // Preserve unexpected errors.
  return true;

});

    if (failed.length) {

      console.warn(
        "[SFU MODERATION] Media removal:",
        failed
      );

    }


    return ack({

      ok: true,

mediaWarning: failed.length > 0,



      message:
        "Viewer removed from the room."

    });

  }


  } finally { lspDeletionAsyncInFlight--; }
});



/* ==========================================
   LIVESTREAM PRO
   SFU PIN CONTENT V1.0
========================================== */

socket.on("sfu:pin:set", (data, ack) => {

  if (typeof ack !== "function") return;


  /* VERIFY ROOM ACCESS */

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );


  /* HOST ONLY */

  if (
    !access ||
    !access.isHost ||
    !access.room.liveStartTs
  ) {

    return ack({

      ok: false,

      error: "Host access required."

    });

  }


  /* ANTI SPAM */

  const now = Date.now();

  if (
    now - (socket.data.lastSfuPinAt || 0) < 150
  ) {

    return ack({

      ok: false,

      error: "Please slow down."

    });

  }


  /* VALIDATE CONTENT */

  let pin = null;

  if (data.pin !== null) {

    const p = data.pin;

    if (
      !p ||
      typeof p.text !== "string" ||
      !p.text.trim() ||
      p.text.length > 200 ||
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.y)
    ) {

      return ack({

        ok: false,

        error: "Invalid pinned content."

      });

    }

    pin = {

      text: p.text.trim(),

      x: Math.max(
        0,
        Math.min(1, p.x)
      ),

      y: Math.max(
        0,
        Math.min(1, p.y)
      )

    };

  }


  socket.data.lastSfuPinAt = now;


  /* SAVE ROOM STATE */

  const state = {

    roomId: access.id,

    revision:
      (access.room.pinnedContent?.revision || 0) + 1,

    pin

  };

  access.room.pinnedContent = state;


  /* BROADCAST TO ALL VIEWERS */

  io.to(access.id).emit(

    "sfu:pin:update",

    state

  );


  /* HOST RESPONSE */

  ack({

    ok: true,

    ...state

  });

});



/* ==========================================
   SFU COMMENT USER PROFILE V1.0
========================================== */

socket.on("sfu:comment:profile", (data, ack) => {

  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (!access) {
    return ack({
      ok: false,
      error: "Room access denied."
    });
  }

  const now = Date.now();

  if (
    now - (socket.data.lastCommentProfileAt || 0)
      < 400
  ) {
    return ack({
      ok: false,
      error: "Please try again."
    });
  }

  socket.data.lastCommentProfileAt = now;



  /* SFU UNIFIED PROFILE V1.1 */

let targetUid = String(data?.uid || "");

const viewerKey = String(data?.viewerKey || "");

const activeViewers = getSfuActiveViewers(
  access.room
);

const viewerProfiles = [
  ...safeMap(access.room.viewerProfiles).values()
];

function findActiveProfile(key) {

  if (!/^[a-f0-9]{64}$/.test(key)) {
    return null;
  }

  const active = activeViewers.find(
    viewer => viewer.key === key
  );

  if (!active) return null;

  return viewerProfiles.find(viewer => {

    if (!viewer?.uid || viewer.mini === true) {
      return false;
    }

    const peer = io.sockets.sockets.get(
      viewer.socketId
    );

    return (
      peer?.connected &&
      peer.data.authenticated === true &&
      String(peer.data.uid) === String(viewer.uid) &&
      peer.data.roomId === access.id &&
      access.room.viewers.has(peer.id) &&
      sfuSupporterKey(
        access.room.ownerUid,
        viewer.uid
      ) === key
    );

  }) || null;

}

if (viewerKey) {

  const viewer = findActiveProfile(viewerKey);

  if (!viewer) {
    return ack({
      ok: false,
      error: "Viewer is no longer in the room."
    });
  }

  targetUid = String(viewer.uid);

} else {

  const match = pkMatches.get(access.id);

  const messages = match
    ? match.sharedComments
    : access.room.sfuComments;

  const validCommenter =
    Array.isArray(messages) &&
    messages.some(message =>
      message.system !== true &&
      String(message.uid) === targetUid
    );

/* ==========================================
   SFU HOST AVATAR PROFILE V1.0
   ALLOW CURRENT ROOM HOST PROFILE
========================================== */

const validRoomHost = Boolean(
  targetUid &&
  access.room.ownerUid &&
  targetUid === String(access.room.ownerUid)
);

if (
  !targetUid ||
  (!validCommenter && !validRoomHost)
) {
  return ack({
    ok: false,
    error: "Profile unavailable."
  });
}

}

const moderationKey = sfuSupporterKey(
  access.room.ownerUid,
  targetUid
);

const activeTarget = findActiveProfile(
  moderationKey
);

const canModerate = Boolean(
  access.isHost &&
  access.room.liveStartTs &&
  activeTarget &&
  targetUid !== String(access.room.ownerUid)
);

const commentBlocked = Boolean(
  access.room.mutedViewers?.has(targetUid)
);

  const db = loadUsersReadOnly();

  const me = db[String(access.uid)]?.profile;

  const target = Object.hasOwn(db, targetUid)
    ? db[targetUid]?.profile
    : null;

  if (!me || !target) {
    return ack({
      ok: false,
      error: "Account unavailable."
    });
  }

  const self = String(access.uid) === targetUid;

  const blocked = (me.blockedUsers || [])
    .map(String)
    .includes(targetUid);

  const blockedBy = (target.blockedUsers || [])
    .map(String)
    .includes(String(access.uid));

  if (blockedBy && !self) {
    return ack({
      ok: false,
      error: "Profile unavailable."
    });
  }

  const isFriend = (me.friends || [])
    .map(String)
    .includes(targetUid);

  const requested = (target.friendRequests || [])
    .map(String)
    .includes(String(access.uid));

  return ack({

    ok: true,

    profile: {

      uid: targetUid,

      name: String(target.name || "Player"),

      avatar: normalizeAvatar(target.avatar),

      level: Math.max(
        1,
        Number(target.level) || 1
      ),

      verified: !!target.verified,

      self,

      blocked,

      isFriend,

      requested,

      canModerate,

      viewerKey: canModerate
        ? moderationKey
        : null,

      commentBlocked: canModerate
        ? commentBlocked
        : false

    }

  });

});


socket.on("sfu:chat:history", (data, ack) => {
  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (!access) {
    return ack({
      ok: false,
      error: "Room access denied."
    });
  }

  let match = pkMatches.get(access.id);

// The round may finish, but PK shared chat remains active.
if (
  match &&
  match.phase === "playing" &&
  Date.now() >= match.endAt
) {
  pkCompleteRound(match);
}

  const messages = match
    ? match.sharedComments
    : access.room.sfuComments;

ack({

  ok: true,

  live: Boolean(access.room.liveStartTs),

  // SFU PIN CONTENT

  pinnedContent:
    access.room.pinnedContent || {

      roomId: access.id,

      revision: 0,

      pin: null

    },

  commentBlocked:
    !access.isHost &&
    (
      access.room.mutedViewers?.has(
        String(access.uid)
      ) || false
    ),

    // Keep the original room's gift statistics.
    totalCoins: Number(access.room.giftTotal) || 0,

    // Allows the client to reject stale history responses.
    pkMatchId: match?.id || null,

    messages: Array.isArray(messages)
      ? messages.slice(-50)
      : []
  });
});


// Gửi bình luận.
socket.on("sfu:chat:send", (data, ack) => {

  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(data?.roomId);

  if (!access) {
    return ack({
      ok: false,
      error: "You are not in this livestream."
    });
  }

  if (!access.room.liveStartTs) {
  return ack({
    ok: false,
    error: "Livestream is not active."
  });
}

/* ==========================================
   SFU - CHECK COMMENT PERMISSION
========================================== */

if (
  !access.isHost &&
  access.room.mutedViewers?.has(
    String(access.uid)
  )
) {

  return ack({

    ok: false,

    code: "COMMENT_BLOCKED",

    error:
      "Your comments have been blocked by the host."

  });

}

if (
  access.room.kickedViewers?.has(
    String(access.uid)
  )
) {

  return ack({

    ok: false,

    code: "VIEWER_KICKED",

    error:
      "You have been removed from this livestream."

  });

}


  const now = Date.now();

  // Chống gửi liên tục.
  if (now - (socket.data.lastSfuCommentAt || 0) < 1500) {
    return ack({
      ok: false,
      error: "Please slow down."
    });
  }

  const content = String(data?.text || "").trim();

  if (
    !content ||
    content.length > 300 ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(content)
  ) {
    return ack({
      ok: false,
      error: "Comment must be 1–300 characters."
    });
  }

  const db = loadUsers();
  const account = db[access.uid];

  if (!account?.profile) {
    return ack({
      ok: false,
      error: "Account not available."
    });
  }

  socket.data.lastSfuCommentAt = now;


  // Get the active PK match from the authenticated room.
let chatPkMatch = pkMatches.get(access.id);

if (
  chatPkMatch &&
  chatPkMatch.phase === "playing" &&
  Date.now() >= chatPkMatch.endAt
) {
  pkCompleteRound(chatPkMatch);
}

const message = {
  id: crypto.randomUUID(),

roomId: access.id,

// Same ID for messages shared by both PK rooms.
pkMatchId: chatPkMatch?.id || null,

uid: String(access.uid),

  name: String(
    account.profile.name || "Player"
  ).slice(0, 50),

  // Avatar lấy trực tiếp từ tài khoản đã xác thực
  avatar: normalizeAvatar(
    account.profile.avatar || ""
  ),

  verified: !!account.profile.verified,
  host: access.isHost,

  text: content,
  ts: now
};




// ==========================================
// SAVE COMMENTS TO CORRECT CHAT SCOPE
// ==========================================

if (chatPkMatch) {

  // During PK, store comments in the shared battle history.
  chatPkMatch.sharedComments ||= [];

  chatPkMatch.sharedComments.push(message);

  if (chatPkMatch.sharedComments.length > 50) {
    chatPkMatch.sharedComments.splice(
      0,
      chatPkMatch.sharedComments.length - 50
    );
  }

  // Send once to each of the two participating rooms.
  for (const pkRoomId of chatPkMatch.rooms) {
    io.to(pkRoomId).emit(
      "sfu:chat:new",
      message
    );
  }

} else {

  // Outside PK, keep the original private room chat.
  if (!Array.isArray(access.room.sfuComments)) {
    access.room.sfuComments = [];
  }

  access.room.sfuComments.push(message);

  if (access.room.sfuComments.length > 50) {
    access.room.sfuComments.splice(
      0,
      access.room.sfuComments.length - 50
    );
  }

  io.to(access.id).emit(
    "sfu:chat:new",
    message
  );
}

/* ==========================================
   SFU LIVE SESSION REPORT V1.0D.2A
   VERIFIED COMMENT ACCOUNTING
========================================== */

const commentReport = access.room.liveSessionReport;

if (
  commentReport &&
  !commentReport.finalized &&
  !access.isHost &&
  socket.data.authenticated === true &&
  String(socket.data.uid) === String(access.uid) &&
  String(access.uid) !== String(access.room.ownerUid) &&
  commentReport.roomId === String(access.id) &&
  commentReport.ownerUid === String(access.room.ownerUid) &&
  commentReport.startedAt === access.room.liveStartTs
) {

  if (
    Number.isSafeInteger(commentReport.commentsReceived) &&
    commentReport.commentsReceived >= 0 &&
    commentReport.commentsReceived < Number.MAX_SAFE_INTEGER
  ) {

    commentReport.commentsReceived++;

  } else {

    commentReport.commentTrackingIncomplete = true;

  }

}

ack({
  ok: true,
  id: message.id
});

});




/* ==========================================
   SFU LIVE GIFTS - SERVER WALLET ENGINE
   Uses real profile.coins
========================================== */


const SFU_LIVE_GIFTS = Object.freeze({

  rose: {
    name: "Rose", emoji: "🌹", cost: 10
  },

  heart: {
    name: "Heart", emoji: "❤️", cost: 50
  },

  flower: {
    name: "Flower", emoji: "🌸", cost: 100
  },

  cake: {
    name: "Cake", emoji: "🎂", cost: 150
  },

  rocket: {
    name: "Rocket", emoji: "🚀", cost: 200
  },

  diamond: {
    name: "Diamond", emoji: "💎", cost: 300
  },

  teddy: {
    name: "Teddy Bear", emoji: "🧸", cost: 500
  },

  champagne: {
    name: "Champagne", emoji: "🥂", cost: 800
  },

  king: {
    name: "Crown", emoji: "👑", cost: 1000
  },

  car: {
    name: "Luxury Car", emoji: "🏎️", cost: 2000
  },

  sword: {
    name: "Golden Sword", emoji: "⚔️", cost: 3000
  },

  pegasus: {
    name: "Pegasus", emoji: "🐎", cost: 5000
  },

  phoenix: {
    name: "Phoenix", emoji: "🔥", cost: 7000
  },

  dragon: {
    name: "Dragon", emoji: "🐉", cost: 10000
  },

  castle: {
    name: "Royal Castle", emoji: "🏰", cost: 15000
  },

  yacht: {
    name: "Royal Yacht", emoji: "🛥️", cost: 20000
  },

  supercar: {
    name: "Supercar", emoji: "🏎️", cost: 25000
  },

  palace: {
    name: "Golden Palace", emoji: "🏯", cost: 30000
  },

  celestialDragon: {
    name: "Celestial Dragon", emoji: "🐲", cost: 40000
  },

  universe: {
    name: "Royal Universe", emoji: "🌌", cost: 50000
  }

});


/* ==========================================
   LINKED LIVE - GIFT CATALOG
========================================== */

socket.on("virtual-live:gift:catalog", (data, ack) => {

  if (typeof ack !== "function") return;

  try {

    const roomId = String(data?.roomId || "");

    if (
      !Object.hasOwn(VIRTUAL_LIVE_ROOMS, roomId) ||
      !socket.rooms.has(virtualLiveChannel(roomId))
    ) {
      return ack({
        ok: false,
        error: "Room access required."
      });
    }

    const uid = getVerifiedTransferUid(socket);

    const db = loadUsers();

    const owner = getLinkedLiveOwner(roomId, db);

    const account = uid ? db[uid] : null;

    const authenticated = Boolean(
      uid &&
      socket.data.authenticated === true &&
      socket.data.uid === uid &&
      account?.profile &&
      !account.profile.accountBlocked
    );

    ack({

      ok: true,

      owner,

      authenticated,

      viewerUid: authenticated ? uid : null,

      enabled: Boolean(
        authenticated &&
        owner &&
        owner.uid !== uid &&
        isLinkedLiveActive(roomId)
      ),

      coins: authenticated
        ? Number(account.profile.coins || 0)
        : 0,

      gifts: Object.entries(SFU_LIVE_GIFTS)
        .map(([id, gift]) => ({

          id,
          name: gift.name,
          emoji: gift.emoji,
          cost: gift.cost

        }))

    });

  } catch (error) {

    console.error("[LINKED GIFT CATALOG]", error);

    ack({
      ok: false,
      error: "Unable to load gifts."
    });

  }

});



/* ==========================================
   LINKED LIVE - SECURE GIFT TRANSACTION
========================================== */

socket.on("virtual-live:gift:send", (data, ack) => {

  if (typeof ack !== "function") return;

  const fail = error => ack({
    ok: false,
    error
  });

  let transaction;
  let coins;
  let gift;
  let senderName;

  try {

    /* VERIFIED SESSION */

    const uid = getVerifiedTransferUid(socket);

    if (
      !uid ||
      socket.data.authenticated !== true ||
      socket.data.uid !== uid
    ) {
      return fail("Please sign in first.");
    }


        /* NATIVE GIFT ACCOUNT ISOLATION V1.0 */

    if (
      lspIsNativeSocketOrigin(socket.handshake.headers.origin) &&
      data?.expectedSenderUid !== uid
    ) {
      return fail("ACCOUNT_CHANGED");
    }

    /* VALIDATE ROOM */

    const roomId = String(data?.roomId || "");

    if (
      !Object.hasOwn(VIRTUAL_LIVE_ROOMS, roomId) ||
      !socket.rooms.has(virtualLiveChannel(roomId))
    ) {
      return fail("Invalid room access.");
    }


    /* VALIDATE GIFT */

    const giftId = String(data?.giftId || "");

    if (!Object.hasOwn(SFU_LIVE_GIFTS, giftId)) {
      return fail("Invalid gift.");
    }

    gift = SFU_LIVE_GIFTS[giftId];

    const quantity = Number(data?.quantity ?? 1);

    if (![1, 5, 10, 20, 50].includes(quantity)) {
      return fail("Invalid gift quantity.");
    }

    const cost = gift.cost * quantity;

    if (!Number.isSafeInteger(cost) || cost <= 0) {
      return fail("Invalid gift amount.");
    }


    /* TRANSACTION ID */

 /* LSP LINKED GIFT CANONICAL REQUEST ID V1 */

if (
  typeof data?.requestId !== "string" ||
  !securityTransaction.isValidRequestId(
    data.requestId
  )
) {
  return fail("Invalid transaction ID.");
}

const requestId =
  data.requestId.toLowerCase();


    /* LOAD ACCOUNTS */

    const db = loadUsers();

    const sender = db[uid];

    if (
      !sender?.profile ||
      sender.profile.accountBlocked
    ) {
      return fail("Account unavailable.");
    }

    const sp = sender.profile;


    /* LSP LINKED GIFT CROSS TRANSACTION GUARD V1 */

const sfuReceipts = sp.sfuGiftReceipts;

if (
  sfuReceipts !== undefined &&
  (
    !sfuReceipts ||
    typeof sfuReceipts !== "object" ||
    Array.isArray(sfuReceipts)
  )
) {
  return fail("Gift transaction storage unavailable.");
}

if (
  sfuReceipts &&
  Object.keys(sfuReceipts).some(
    key => key.toLowerCase() === requestId
  )
) {
  return fail("Transaction ID already used.");
}

if (
  Array.isArray(sp.liveGiftHistory) &&
  sp.liveGiftHistory.some(tx =>
    typeof tx?.id === "string" &&
    tx.id.toLowerCase() === requestId &&
    tx.direction === "sent" &&
    tx.source !== "linked-live"
  )
) {
  return fail("Transaction ID already used.");
}



/* LSP LINKED GIFT STRICT RECEIPT V1 */

if (sp.linkedGiftReceipts === undefined) {
  sp.linkedGiftReceipts = {};
}

const receipts = sp.linkedGiftReceipts;

if (
  !receipts ||
  typeof receipts !== "object" ||
  Array.isArray(receipts)
) {
  return fail("Gift transaction storage unavailable.");
}

/* SUPPORT LEGACY UPPERCASE RECEIPTS */

const matchingKeys = Object.keys(receipts).filter(
  key => key.toLowerCase() === requestId
);

if (matchingKeys.length > 1) {
  return fail("Conflicting transaction receipts.");
}

if (matchingKeys.length === 1) {

  const previous = receipts[matchingKeys[0]];

  if (
    !previous ||
    typeof previous !== "object" ||
    Array.isArray(previous) ||
    typeof previous.id !== "string" ||
    previous.id.toLowerCase() !== requestId ||
    previous.source !== "linked-live" ||
    previous.fromUid !== uid ||
    previous.roomId !== roomId ||
    previous.giftId !== giftId ||
    previous.quantity !== quantity ||
    previous.toUid !== data?.expectedOwnerUid ||
    previous.amount !== data?.expectedCost ||
    securityTransaction.parseAmount(
      previous.amount
    ) !== previous.amount
  ) {
    return fail("Invalid or conflicting transaction receipt.");
  }

  /* LSP LINKED GIFT STRICT DUPLICATE ACK V1 */

  const currentBalance =
    securityTransaction.parseBalance(sp.coins);

  if (currentBalance === null) {
    return fail("Invalid wallet balance.");
  }

  return ack({
    ok: true,
    committed: true,
    duplicate: true,
    transactionId: requestId,
    coins: currentBalance
  });

}

    /* SERVER CONTROLLED RECIPIENT */

    const owner = getLinkedLiveOwner(roomId, db);

    if (!owner) {
      return fail("Linked account unavailable.");
    }

    const hostUid = owner.uid;

    if (hostUid === uid) {
      return fail("You cannot send gifts to yourself.");
    }

    // Prevent payment if recipient or price changed
    // after the gift panel was opened.

    if (
      data?.expectedOwnerUid !== hostUid ||
      data?.expectedCost !== cost
    ) {
      return fail("Gift details changed. Please reopen gifts.");
    }


    /* LIVE STATUS */

    if (!isLinkedLiveActive(roomId)) {
      return fail("The livestream is offline.");
    }


    /* RATE LIMIT */

    const now = Date.now();

    if (
      now - Number(
        sp.lastLinkedGiftAt || 0
      ) < 1000
    ) {
      return fail("Please wait before sending again.");
    }


    /* WALLET VALIDATION */

    const receiver = db[hostUid];

    const rp = receiver.profile;

/* LSP LINKED GIFT STRICT BALANCE V1 */

const balance = securityTransaction.parseBalance(sp.coins);
const received = securityTransaction.parseBalance(rp.coinReceived);
const sent = securityTransaction.parseBalance(sp.coinSent);

if (
  balance === null ||
  received === null ||
  sent === null ||
  securityTransaction.parseAmount(cost) !== cost
) {
  return fail("Invalid wallet balance.");
}

if (!securityTransaction.canDebit(balance, cost)) {
  return fail("Insufficient diamonds.");
}

if (
  !securityTransaction.canCredit(received, cost) ||
  !securityTransaction.canCredit(sent, cost)
) {
  return fail("Invalid wallet balance.");
}

    /* TRANSFER REAL DIAMONDS */

    sp.coins = balance - cost;

    sp.coinSent = sent + cost;

    rp.coinReceived = received + cost;

    sp.lastLinkedGiftAt = now;


    /* TRANSACTION HISTORY */

    transaction = {

      id: requestId,

      source: "linked-live",

      roomId,

      giftId,

      giftName: gift.name,

      quantity,

      unitCost: gift.cost,

      amount: cost,

      fromUid: uid,

      toUid: hostUid,

      ts: now

    };


    sp.linkedGiftReceipts[requestId] = transaction;


    sp.liveGiftHistory = [

      ...(Array.isArray(sp.liveGiftHistory)
        ? sp.liveGiftHistory
        : []),

      {
        ...transaction,
        direction: "sent"
      }

    ].slice(-200);


    rp.liveGiftHistory = [

      ...(Array.isArray(rp.liveGiftHistory)
        ? rp.liveGiftHistory
        : []),

      {
        ...transaction,
        direction: "received"
      }

    ].slice(-200);


    /* SAVE BOTH WALLETS TOGETHER */

    saveLinkedGiftUsers(db);

    coins = sp.coins;

    senderName = String(
      sp.name || "Viewer"
    ).slice(0, 50);

  } catch (error) {

    console.error("[LINKED LIVE GIFT]", error);

    return fail("Unable to process gift.");

  }


  /* TRANSACTION SUCCESS */

  ack({
    ok: true,
    transactionId: transaction.id,
    coins
  });


  /* REALTIME ACCOUNT UPDATES */

  try {

    emitCoinUpdate(transaction.fromUid);

    emitCoinUpdate(transaction.toUid);


    /* BROADCAST GIFT TO VIEWERS */

    io.to(
      virtualLiveChannel(transaction.roomId)
    ).emit("virtual-live:gift:new", {

      roomId: transaction.roomId,

      transactionId: transaction.id,

      donor: senderName,

      giftId: transaction.giftId,

      giftName: transaction.giftName,

      emoji: gift.emoji,

      quantity: transaction.quantity,

      cost: transaction.amount,

      ts: transaction.ts

    });


    emitToUser(
      transaction.toUid,
      "virtual-live:gift:received",
      transaction
    );

  } catch (error) {

    console.error("[LINKED GIFT BROADCAST]", error);

  }

});

// Return authenticated viewer's real balance.
socket.on("sfu:gift:balance", (data, ack) => {
  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(data?.roomId);

  if (!access || access.isHost) {
    return ack({ ok: false, error: "Viewer access required." });
  }

  const account = loadUsers()[access.uid];

  if (!account?.profile) {
    return ack({ ok: false, error: "Account unavailable." });
  }

  ack({
    ok: true,
    coins: Math.max(0, Math.floor(Number(account.profile.coins) || 0))
  });
});



/* ==========================================
   SFU - GET DAILY SUPPORTERS
========================================== */

socket.on("sfu:supporters:get", (data, ack) => {

  if (typeof ack !== "function") return;

  const access =
    getAuthorizedSfuChatRoom(data?.roomId);

  if (!access) {

    return ack({
      ok: false,
      error: "Room access denied."
    });

  }

  try {

    const db = loadUsers();

    const profile =
      db[access.room.ownerUid]?.profile;

    return ack({

      ok: true,

      roomId: access.id,

      ...getSfuDailySupporters(
        access.room,
        profile
      )

    });

  } catch (error) {

    console.error(
      "[SFU SUPPORTERS GET]",
      error
    );

    return ack({
      ok: false
    });

  }

});



/* LSP SFU GIFT RECONCILIATION V1 */

socket.on("sfu:gift:status", (data, ack) => {

  if (typeof ack !== "function") return;

  try {

    const uid = getVerifiedTransferUid(socket);

    if (
      !uid ||
      socket.data.authenticated !== true ||
      socket.data.uid !== uid
    ) {
      return ack({
        ok: false,
        error: "AUTH_REQUIRED"
      });
    }

    const db = loadUsers();

    const profile = Object.hasOwn(db, uid)
      ? db[uid]?.profile
      : null;

    if (!profile || profile.accountBlocked) {
      return ack({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });
    }

    const coins =
      securityTransaction.parseBalance(profile.coins);

    if (coins === null) {
      return ack({
        ok: false,
        error: "INVALID_BALANCE"
      });
    }

    // Verified account context.
/* LSP SFU GIFT VERIFIED CONTEXT V1 */

if (data?.requestId === undefined) {

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  const hostUid =
    access &&
    access.uid === uid &&
    !access.isHost
      ? String(access.room?.ownerUid || "")
      : "";

  return ack({
    ok: true,
    uid,
    coins,
    hostUid
  });

}
    if (
      typeof data.requestId !== "string" ||
      !securityTransaction.isValidRequestId(data.requestId)
    ) {
      return ack({
        ok: false,
        error: "INVALID_REQUEST_ID"
      });
    }

    const requestId = data.requestId.toLowerCase();

    const receipts = profile.sfuGiftReceipts;

    if (
      receipts !== undefined &&
      (
        !receipts ||
        typeof receipts !== "object" ||
        Array.isArray(receipts)
      )
    ) {
      return ack({
        ok: false,
        error: "INVALID_RECEIPT_STORAGE"
      });
    }

    const receipt =
      receipts && Object.hasOwn(receipts, requestId)
        ? receipts[requestId]
        : undefined;

    if (receipt === undefined) {
      return ack({
        ok: true,
        uid,
        transactionId: requestId,
        committed: false,
        status: "UNCONFIRMED",
        coins
      });
    }



    /* LSP SFU GIFT CANCELLED STATUS V1 */

if (
  receipt?.status === "CANCELLED" &&
  receipt.id === requestId &&
  receipt.fromUid === uid &&
  receipt.source === "sfu-live"
) {

  return ack({
    ok: true,
    uid,
    committed: false,
    final: true,
    status: "CANCELLED",
    transactionId: requestId,
    coins
  });

}



    if (
      !receipt ||
      receipt.id !== requestId ||
      receipt.fromUid !== uid ||
      receipt.source !== "sfu-live" ||
      securityTransaction.parseAmount(receipt.amount)
        !== receipt.amount
    ) {
      return ack({
        ok: false,
        error: "INVALID_RECEIPT"
      });
    }

    return ack({
      ok: true,
      uid,
      committed: true,
      status: "COMMITTED",
      transactionId: requestId,
      roomId: receipt.roomId,
      giftId: receipt.giftId,
      quantity: receipt.quantity,
      amount: receipt.amount,
      toUid: receipt.toUid,
      coins
    });

  } catch (error) {

    console.error(
      "[SFU GIFT RECONCILIATION]",
      error
    );

    return ack({
      ok: false,
      error: "TRANSACTION_UNCONFIRMED"
    });

  }

});


/* LSP SFU GIFT SAFE CANCELLATION V1 */

socket.on("sfu:gift:cancel", (data, ack) => {

  if (typeof ack !== "function") return;

  try {

    const uid = getVerifiedTransferUid(socket);

    if (
      !uid ||
      socket.data.authenticated !== true ||
      socket.data.uid !== uid ||
      data?.expectedUid !== uid
    ) {
      return ack({
        ok: false,
        error: "AUTH_REQUIRED"
      });
    }

    if (
      typeof data?.requestId !== "string" ||
      !securityTransaction.isValidRequestId(data.requestId)
    ) {
      return ack({
        ok: false,
        error: "INVALID_REQUEST_ID"
      });
    }

    const requestId = data.requestId.toLowerCase();

    const db = loadUsers();

    const profile = Object.hasOwn(db, uid)
      ? db[uid]?.profile
      : null;

    if (!profile || profile.accountBlocked) {
      return ack({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });
    }

    const coins =
      securityTransaction.parseBalance(profile.coins);

    if (coins === null) {
      throw Error("INVALID_BALANCE");
    }


    /* LSP SFU CANCEL CROSS TRANSACTION GUARD V1 */

const linkedReceipts =
  profile.linkedGiftReceipts;

if (
  linkedReceipts !== undefined &&
  (
    !linkedReceipts ||
    typeof linkedReceipts !== "object" ||
    Array.isArray(linkedReceipts)
  )
) {
  throw Error("INVALID_RECEIPT_STORAGE");
}

if (
  linkedReceipts &&
  Object.keys(linkedReceipts).some(
    key => key.toLowerCase() === requestId
  )
) {
  return ack({
    ok: false,
    error: "TRANSACTION_ALREADY_EXISTS"
  });
}

    if (profile.sfuGiftReceipts === undefined) {
      profile.sfuGiftReceipts = {};
    }

    const receipts = profile.sfuGiftReceipts;

    if (
      !receipts ||
      typeof receipts !== "object" ||
      Array.isArray(receipts)
    ) {
      throw Error("INVALID_RECEIPT_STORAGE");
    }

    const receiptKey = Object.keys(receipts).find(
      key => key.toLowerCase() === requestId
    );

    if (receiptKey !== undefined) {

      const previous = receipts[receiptKey];

      if (
        previous?.status !== "CANCELLED" ||
        previous.fromUid !== uid ||
        previous.id !== requestId ||
        previous.source !== "sfu-live"
      ) {
        return ack({
          ok: false,
          error: "TRANSACTION_ALREADY_EXISTS"
        });
      }

      return ack({
        ok: true,
        status: "CANCELLED",
        final: true,
        duplicate: true,
        uid,
        transactionId: requestId,
        coins
      });

    }

    const history = profile.liveGiftHistory;

    if (
      history !== undefined &&
      !Array.isArray(history)
    ) {
      throw Error("INVALID_GIFT_HISTORY");
    }

    if (
      Array.isArray(history) &&
      history.some(tx =>
        typeof tx?.id === "string" &&
        tx.id.toLowerCase() === requestId
      )
    ) {
      return ack({
        ok: false,
        error: "TRANSACTION_ALREADY_EXISTS"
      });
    }

    receipts[requestId] = {
      id: requestId,
      source: "sfu-live",
      fromUid: uid,
      status: "CANCELLED",
      ts: Date.now()
    };

    saveUsers(db, true);

    return ack({
      ok: true,
      status: "CANCELLED",
      final: true,
      uid,
      transactionId: requestId,
      coins
    });

  } catch (error) {

    console.error(
      "[SFU GIFT CANCELLATION]",
      error
    );

    return ack({
      ok: false,
      error: "TRANSACTION_UNCONFIRMED"
    });

  }

});

socket.on("sfu:gift:send", (data, ack) => {

  if (typeof ack !== "function") return;

  const reply = (error) => ack({
    ok: false,
    error
  });

  // Must be a verified, active Viewer in this room.
  const access = getAuthorizedSfuChatRoom(data?.roomId);

  if (
    !access ||
    access.isHost ||
    socket.data.authenticated !== true
  ) {
    return reply("You must be a signed-in viewer.");
  }

  const room = access.room;

  if (!room.liveStartTs || !room.broadcasterId) {
    return reply("The livestream is not active.");
  }

  const hostSocket = io.sockets.sockets.get(
    room.broadcasterId
  );

  const hostUid = String(room.ownerUid || "");


  /* LSP SFU GIFT ACCOUNT BINDING V1 */

if (
  data?.expectedUid !== access.uid ||
  getVerifiedTransferUid(socket) !== access.uid ||
  data?.expectedHostUid !== hostUid
) {
  return reply("Gift account or recipient changed.");
}


  if (
    !hostSocket?.connected ||
    hostSocket.data.authenticated !== true ||
    String(hostSocket.data.uid || "") !== hostUid ||
    !hostUid ||
    hostUid === access.uid
  ) {
    return reply("Host is not available.");
  }


const giftId = String(data?.giftId || "");

if (
  !Object.hasOwn(SFU_LIVE_GIFTS, giftId)
) {
  return reply("Invalid gift.");
}

const gift = SFU_LIVE_GIFTS[giftId];

if (
  !gift ||
  !Number.isSafeInteger(gift.cost) ||
  gift.cost <= 0
) {
  return reply("Invalid gift configuration.");
}



/* ======================================
   SFU GIFT COMBO - SERVER VALIDATION
====================================== */

const quantity = Number(data?.quantity ?? 1);

if (![1, 5, 10, 20, 50].includes(quantity)) {
  return reply("Invalid gift quantity.");
}

const cost = gift.cost * quantity;


/* LSP SFU GIFT EXPECTED AMOUNT V1 */

if (data?.expectedAmount !== cost) {
  return reply("Gift price changed.");
}


if (
  !Number.isSafeInteger(cost) ||
  cost <= 0
) {
  return reply("Invalid combo total.");
}



 /* LSP SFU GIFT REQUEST ID V1 */

if (
  typeof data?.requestId !== "string" ||
  !securityTransaction.isValidRequestId(data.requestId)
) {
  return reply("Invalid transaction ID.");
}

const requestId = data.requestId.toLowerCase();

  const db = loadUsers();

  const sender = db[access.uid];
  const receiver = db[hostUid];

  if (
    !sender?.profile ||
    !receiver?.profile ||
    sender.profile.accountBlocked ||
    receiver.profile.accountBlocked
  ) {
    return reply("Account unavailable.");
  }

  const senderProfile = sender.profile;
  const hostProfile = receiver.profile;


  /* LSP SFU GIFT CROSS TRANSACTION GUARD V1 */

const linkedReceipts =
  senderProfile.linkedGiftReceipts;

if (
  linkedReceipts !== undefined &&
  (
    !linkedReceipts ||
    typeof linkedReceipts !== "object" ||
    Array.isArray(linkedReceipts)
  )
) {
  return reply("Gift transaction storage unavailable.");
}

if (
  linkedReceipts &&
  Object.keys(linkedReceipts).some(
    key => key.toLowerCase() === requestId
  )
) {
  return reply("Transaction ID already used.");
}


  const history = Array.isArray(senderProfile.liveGiftHistory)
    ? senderProfile.liveGiftHistory
    : [];

/* LSP SFU GIFT PERSISTENT RECEIPT V1 */

if (senderProfile.sfuGiftReceipts === undefined) {
  senderProfile.sfuGiftReceipts = {};
}

const receipts = senderProfile.sfuGiftReceipts;

if (
  !receipts ||
  typeof receipts !== "object" ||
  Array.isArray(receipts)
) {
  return reply("Gift transaction storage unavailable.");
}

const receiptKey = Object.keys(receipts).find(
  key => key.toLowerCase() === requestId
);

const previous = receiptKey !== undefined
  ? receipts[receiptKey]
  : history.find(
      tx =>
        typeof tx?.id === "string" &&
        tx.id.toLowerCase() === requestId &&
        tx.direction === "sent"
    );

if (receiptKey !== undefined && !previous) {
  return reply("Invalid transaction receipt.");
}




if (previous) {


  /* LSP SFU GIFT CANCELLED REPLAY GUARD V1 */

if (previous.status === "CANCELLED") {

  return ack({
    ok: false,
    rejected: true,
    final: true,
    transactionId: requestId,
    error: "TRANSACTION_CANCELLED"
  });

}


  if (
    previous.source === "linked-live" ||
    previous.roomId !== access.id ||
    previous.giftId !== giftId ||
    previous.quantity !== quantity ||
    previous.amount !== cost ||
    previous.fromUid !== access.uid ||
    previous.toUid !== hostUid
  ) {
    return reply("Transaction ID already used.");
  }

  const currentBalance =
    securityTransaction.parseBalance(
      senderProfile.coins
    );

  if (currentBalance === null) {
    return reply("Invalid account balance.");
  }

return ack({
  ok: true,
  committed: true,
  duplicate: true,
  transactionId: requestId,
  coins: currentBalance
});
}

  const now = Date.now();

  if (now - (socket.data.lastSfuGiftAt || 0) < 1000) {
    return reply("Please wait before sending another gift.");
  }

  
/* LSP SFU GIFT STRICT BALANCE V1 */

const balance = securityTransaction.parseBalance(
  senderProfile.coins
);

const senderSent = securityTransaction.parseBalance(
  senderProfile.coinSent
);

if (
  balance === null ||
  senderSent === null ||
  securityTransaction.parseAmount(cost) !== cost ||
  !securityTransaction.canCredit(senderSent, cost)
) {
  return reply("Invalid account balance.");
}
  if (balance < cost) {
    return ack({
      ok: false,
      error: "Insufficient diamonds.",
      coins: balance
    });
  }


/* ======================================
   HOST RECEIVING WALLET VALIDATION
====================================== */

const hostWallet = securityTransaction.parseBalance(
  hostProfile.coinReceived
);

if (
  hostWallet === null ||
  !securityTransaction.canCredit(hostWallet, cost)
) {
  return reply("Host receiving wallet is unavailable.");
}



  const senderName = String(
    senderProfile.name || "Viewer"
  ).slice(0, 50);

  const ts = Date.now();


/* ======================================
   SFU GIFT - CORRECT WALLET TRANSFER
====================================== */

// Viewer pays from usable diamonds.
senderProfile.coins = balance - cost;

// Track diamonds sent by Viewer.
senderProfile.coinSent = senderSent + cost;

// Host receives gifts into receiving Wallet.
hostProfile.coinReceived = hostWallet + cost;

// IMPORTANT:
// Do NOT increase hostProfile.coins.
// Received gifts belong to the Wallet,
// not the usable diamond balance.


    

const transaction = {
  id: requestId,
  roomId: access.id,

  giftId,
  giftName: gift.name,

  quantity,
  unitCost: gift.cost,
  amount: cost,

  fromUid: access.uid,
  toUid: hostUid,
  ts
};



/* LSP SFU GIFT ATOMIC RECEIPT V1 */

receipts[requestId] = {
  ...transaction,
  source: "sfu-live"
};


  // Maintain recent audit history on both accounts.
  senderProfile.liveGiftHistory = [
    ...history,
    { ...transaction, direction: "sent" }
  ].slice(-200);


  hostProfile.liveGiftHistory = [
    ...(Array.isArray(hostProfile.liveGiftHistory)
      ? hostProfile.liveGiftHistory
      : []),
    { ...transaction, direction: "received" }
  ].slice(-200);


  /* ==========================================
   SFU - SAVE DAILY GIFT SUPPORTER
========================================== */

const dailyDayTs = getTodayStartTsVN();

const previousDaily =
  hostProfile.sfuDailySupporters;


// RESET OLD DAY DATA

const dailyEntries =

  previousDaily?.dayTs === dailyDayTs &&
  Array.isArray(previousDaily.entries)

    ? previousDaily.entries
    : [];


// FIND EXISTING SUPPORTER

const donorIndex = dailyEntries.findIndex(

  item =>

    String(item.uid) === String(access.uid)

);


// ACCUMULATE GIFT VALUE


/* LSP SFU DAILY SUPPORTER STRICT AMOUNT V1 */

const previousDonorAmount = donorIndex === -1
  ? 0
  : securityTransaction.parseBalance(
      dailyEntries[donorIndex]?.amount
    );

if (
  previousDonorAmount === null ||
  !securityTransaction.canCredit(
    previousDonorAmount,
    cost
  )
) {
  return reply("Invalid supporter balance.");
}

const donorRecord = {

  uid: String(access.uid),

  name: senderName,

  avatar: String(
    senderProfile.avatar || ""
  ),

amount: previousDonorAmount + cost

};


// UPDATE OR CREATE SUPPORTER

if (donorIndex === -1) {

  dailyEntries.push(donorRecord);

} else {

  dailyEntries[donorIndex] = donorRecord;

}


// SAVE DAILY STATISTICS

hostProfile.sfuDailySupporters = {

  dayTs: dailyDayTs,

  entries: dailyEntries

};




  try {
// Synchronous persistence before success is returned.
saveUsers(db, true);
} catch (error) {
  console.error("[SFU GIFT SAVE]", error);

  /* ==========================================
     SFU LIVE SESSION REPORT V1.0C.5
     UNCERTAIN COMMIT PROTECTION
  ========================================== */

  const uncertainReport = room.liveSessionReport;

  if (
    uncertainReport &&
    !uncertainReport.finalized &&
    uncertainReport.roomId === String(access.id) &&
    uncertainReport.ownerUid === hostUid &&
    uncertainReport.startedAt === room.liveStartTs
  ) {

    uncertainReport.diamondTrackingIncomplete = true;

  }

  return ack({
    ok: false,
    committed: false,
    uncertain: true,
    transactionId: requestId,
    error: "Gift transaction unconfirmed. Retry the same transaction."
  });
}

  socket.data.lastSfuGiftAt = now;

  /* ==========================================
     SFU LIVE SESSION REPORT V1.0C.2
     COMMITTED DIAMOND ACCOUNTING
  ========================================== */

  const sessionReport = room.liveSessionReport;

  if (
    sessionReport &&
    !sessionReport.finalized &&
    sessionReport.roomId === String(access.id) &&
    sessionReport.ownerUid === hostUid &&
    sessionReport.startedAt === room.liveStartTs
  ) {

    if (
      Number.isSafeInteger(cost) &&
      cost > 0 &&
      Number.isSafeInteger(sessionReport.diamondsReceived) &&
      sessionReport.diamondsReceived >= 0 &&
      Number.isSafeInteger(
        sessionReport.diamondsReceived + cost
      )
    ) {

      sessionReport.diamondsReceived += cost;

    } else {

      sessionReport.diamondTrackingIncomplete = true;

    }

  }


  /* LSP SFU GIFT POST COMMIT PROTECTION V1 */

try {

  // Update both real profile wallets.
  emitCoinUpdate(access.uid);
  emitCoinUpdate(hostUid);

  // Room gift statistics.
  room.giftTotal = (Number(room.giftTotal) || 0) + cost;

  room.giftByUser ||= new Map();
  room.giftByUser.set(
    access.uid,
    (Number(room.giftByUser.get(access.uid)) || 0) + cost
  );

// Count verified gift value toward the active PK battle.
pkRecordGift(access.id, cost);

const payload = {
  roomId: access.id,
  transactionId: requestId,

  donor: senderName,

  donorAvatar: normalizeAvatar(
    senderProfile.avatar
  ),

  giftId,
  giftName: gift.name,
  emoji: gift.emoji,

  quantity,
  unitCost: gift.cost,
  cost,

  totalCoins: room.giftTotal,

  ts
};



  // Only this room sees the gift animation.
  io.to(access.id).emit("sfu:gift:new", payload);

  /* ==========================================
   SFU - REALTIME SUPPORTER UPDATE
========================================== */

io.to(access.id).emit("sfu:supporters:daily", {

  roomId: access.id,

  ...getSfuDailySupporters(
    room,
    hostProfile
  )

});

} catch (error) {
  console.error(
    "[SFU GIFT POST COMMIT]",
    error
  );
}

ack({
  ok: true,
  committed: true,
  transactionId: requestId,
  coins: senderProfile.coins
});

});





// ======================================
// ACTIVE SCREEN SHARE DIRECTORY
// ======================================

socket.on("w8share:directory:join", (ack) => {

  if (typeof ack !== "function") return;

  const uid = socket.data.uid;

  if (!uid || !loadUsers()[uid]?.profile) {
    return ack({
      ok: false,
      error: "Login required."
    });
  }

  socket.join(W8_SHARE_DIRECTORY_ROOM);

  ack({
    ok: true,
    shares: getW8ActiveShareList()
  });

});

socket.on("w8share:directory:leave", () => {
  socket.leave(W8_SHARE_DIRECTORY_ROOM);
});



  // Người chơi bắt đầu chia sẻ
  socket.on("w8share:start", (_data, ack) => {
    if (typeof ack !== "function") return;

    const uid = socket.data.uid;

    if (!uid || !loadUsers()[uid]?.profile) {
      return ack({
        ok: false,
        error: "You must log in to share your screen."
      });
    }

    if (socket.data.w8Hosting) {
      closeWheel8ScreenShare(socket.data.w8Hosting);
    }

    const token = crypto.randomBytes(18).toString("hex");


wheel8ScreenShares.set(token, {
  hostId: socket.id,
  hostUid: uid,
  viewers: new Set(),
  releaseTimer: null,
  mode: _data?.mode === "sfu" ? "sfu" : "mobile"
});

socket.data.w8SfuProof =
  crypto.randomBytes(24).toString("hex");

    socket.data.w8Hosting = token;

    
ack({
  ok: true,
  token,
  mode: wheel8ScreenShares.get(token).mode,
  proof: socket.data.w8SfuProof
});

emitW8ShareDirectory();

  });



// Restore an existing LIVE session after reconnecting.
socket.on("w8share:resume", (data, ack) => {

  if (typeof ack !== "function") return;

  const token = String(data?.token || "");
  const session = wheel8ScreenShares.get(token);
  const uid = socket.data.uid;

  if (!session) {
    return ack({
      ok: false,
      expired: true,
      error: "LIVE session has expired."
    });
  }

  // Only the authenticated owner can restore the session.
  if (
    !uid ||
    session.hostUid !== uid ||
    !loadUsers()[uid]?.profile
  ) {
    return ack({
      ok: false,
      error: "Not authorized to restore this LIVE session."
    });
  }

  if (
    session.hostId &&
    session.hostId !== socket.id &&
    io.sockets.sockets.has(session.hostId)
  ) {
    return ack({
      ok: false,
      error: "This LIVE session is active on another connection."
    });
  }

  clearTimeout(session.releaseTimer);
  session.releaseTimer = null;

/* ==========================================
   W8 SHARE - RESTORE HOST SESSION
========================================== */

session.hostId = socket.id;

socket.data.w8Hosting = token;

// Generate a new proof for the reconnected socket
socket.data.w8SfuProof =
  crypto.randomBytes(24).toString("hex");

emitW8ShareDirectory();

ack({
  ok: true,
  count: session.viewers.size,
  proof: socket.data.w8SfuProof
});

  // Tell existing viewers that the broadcaster is back.
  for (const viewerId of session.viewers) {

    const viewer = io.sockets.sockets.get(viewerId);

    if (
      !viewer ||
      viewer.data.w8Watching !== token
    ) continue;

    io.to(viewerId).emit("w8share:resumed");

    // Ask the broadcaster to establish WebRTC again.
    socket.emit("w8share:viewer", {
      viewerId,
      count: session.viewers.size
    });

  }

});



  // Viewer open link
  socket.on("w8share:join", (data, ack) => {
    if (typeof ack !== "function") return;

    const token = String(data?.token || "");

    if (!/^[a-f0-9]{36}$/.test(token)) {
      return ack({
        ok: false,
        error: "Invalid link."
      });
    }

    const session = wheel8ScreenShares.get(token);

if (!session) {
  return ack({
    ok: false,
    error: "This LIVE session has ended."
  });
}

    if (
      session.viewers.size >= W8_SHARE_LIMIT &&
      !session.viewers.has(socket.id)
    ) {
      return ack({
        ok: false,
        error: "The viewing room is full."
      });
    }

    // Rời phiên xem cũ nếu có
    const oldToken = socket.data.w8Watching;

    if (oldToken && oldToken !== token) {
      const old = wheel8ScreenShares.get(oldToken);

      if (old) {
        old.viewers.delete(socket.id);

        io.to(old.hostId).emit("w8share:left", {
          viewerId: socket.id,
          count: old.viewers.size
        });
      }
    }

session.viewers.add(socket.id);
socket.data.w8Watching = token;

socket.data.w8SfuProof =
  crypto.randomBytes(24).toString("hex");

const hostOnline = Boolean(
  session.hostId &&
  io.sockets.sockets.has(session.hostId)
);

ack({
  ok: true,
  paused: !hostOnline,
  mode: session.mode,
  proof: socket.data.w8SfuProof
});

if (hostOnline) {
  io.to(session.hostId).emit("w8share:viewer", {
    viewerId: socket.id,
    count: session.viewers.size
  });
}


  });


  
/* ==========================================
   WHEEL8 LIVE COMMENTS
   Viewer -> Host + Viewers
========================================== */

socket.on("w8share:comment", (data, callback) => {

  const reply =
    typeof callback === "function"
      ? callback
      : () => {};

  const token =
    typeof data?.token === "string"
      ? data.token
      : "";

  const session = wheel8ScreenShares.get(token);

  // Chỉ thành viên đang xem LIVE mới được bình luận
  if (
    !session ||
    !io.sockets.sockets.has(session.hostId) ||
    socket.data.w8Watching !== token ||
    !session.viewers.has(socket.id)
  ) {
    return reply({
      ok: false,
      error: "You have not joined the LIVE session."
    });
  }

  const now = Date.now();

  // Chống spam: mỗi 2 giây tối đa 1 bình luận
  if (now - (socket.data.w8LastComment || 0) < 2000) {
    return reply({
      ok: false,
      	error: "Please wait 2 seconds before posting another comment."
    });
  }

  // Làm sạch nội dung
  function cleanComment(value, maxLength) {

    if (typeof value !== "string") return "";

    return value
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLength);
  }

  const name =
    cleanComment(data?.name, 20) || "Viewer";

  const content = cleanComment(data?.text, 120);

  if (!content) {
    return reply({
      ok: false,
      error: "Please enter a comment."
    });
  }

  socket.data.w8LastComment = now;

  const message = {
    id: crypto.randomUUID(),
    token,
    name,
    text: content,
    time: now
  };

  // Gửi bình luận đến người đang phát
  io.to(session.hostId).emit(
    "w8share:comment",
    message
  );

  // Gửi đến toàn bộ người xem cùng phiên
  for (const viewerId of session.viewers) {

    io.to(viewerId).emit(
      "w8share:comment",
      message
    );

  }

  reply({ ok: true });

});



  
// =======================================
// MOBILE GAME FRAME RELAY
// =======================================

socket.on("w8share:frame", (data) => {

  const token = String(data?.token || "");
  const session = wheel8ScreenShares.get(token);

  if (!session) return;

  // Chỉ chủ phiên mới được gửi ảnh
  if (
    session.hostId !== socket.id ||
    socket.data.w8Hosting !== token
  ) return;

  if (session.viewers.size === 0) return;

  const image = data?.image;

  if (
    typeof image !== "string" ||
    !image.startsWith("data:image/jpeg;base64,") ||
    image.length > 180000
  ) return;

  // Giới hạn tốc độ gửi ảnh
  const now = Date.now();

  if (now - (session.lastFrameAt || 0) < 900) {
    return;
  }

  session.lastFrameAt = now;

  // Phát ảnh tới các người xem của phiên
  for (const viewerId of session.viewers) {

    io.to(viewerId).volatile.emit("w8share:frame", {
      image
    });

  }

});



  // Chuyển tín hiệu WebRTC
  socket.on("w8share:signal", (data) => {
    const token = String(data?.token || "");
    const session = wheel8ScreenShares.get(token);

    if (!session) return;

    const to = String(data?.to || "");
    const packet = data?.packet;

    if (
      !packet ||
      !["offer", "answer", "candidate"].includes(packet.type)
    ) return;

    if (JSON.stringify(packet).length > 30000) return;

    const isHost = session.hostId === socket.id;
    const isViewer = session.viewers.has(socket.id);

    const allowed =
      (isHost && session.viewers.has(to)) ||
      (isViewer && to === session.hostId);

    if (!allowed) return;

    io.to(to).emit("w8share:signal", {
      from: socket.id,
      packet
    });
  });

  // Người chơi chủ động dừng
  socket.on("w8share:stop", (data) => {
    const token = String(data?.token || "");

    if (socket.data.w8Hosting === token) {
      closeWheel8ScreenShare(token);
    }
  });


// Keep the session temporarily when the broadcaster disconnects.
socket.on("disconnect", () => {

  const token = socket.data.w8Hosting;

  if (token) {

    const session = wheel8ScreenShares.get(token);

    if (session && session.hostId === socket.id) {

      session.hostId = null;

emitW8ShareDirectory();

      clearTimeout(session.releaseTimer);

      // The sharing link remains valid during this period.
      session.releaseTimer = setTimeout(() => {

        if (
          wheel8ScreenShares.get(token) === session &&
          !session.hostId
        ) {
          closeWheel8ScreenShare(token);
        }

      }, W8_SHARE_GRACE_MS);

      // Tell viewers the broadcast is temporarily offline.
      for (const viewerId of session.viewers) {
        io.to(viewerId).emit("w8share:paused");
      }

    }

  }


    if (socket.data.w8Watching) {
      const session = wheel8ScreenShares.get(
        socket.data.w8Watching
      );

      if (session) {
        session.viewers.delete(socket.id);

        io.to(session.hostId).emit("w8share:left", {
          viewerId: socket.id,
          count: session.viewers.size
        });
      }
    }
  });

});




/* ==========================================
   SPIRIT BEAST V1 - SERVER ENGINE
========================================== */


/* ==========================================
   SPIRIT BEAST - HARD SURVIVAL V2
========================================== */

// Chu kỳ phát thưởng: 24 giờ
const SPIRIT_DAY = 8 * 60 * 60 * 1000;

// Phải cho ăn mỗi 6 giờ
const SPIRIT_FEED = 6 * 60 * 60 * 1000;

// Phải vệ sinh mỗi 6 giờ
const SPIRIT_CLEAN = 6 * 60 * 60 * 1000;

// Chết khi bỏ đói 7 giờ
const SPIRIT_DEATH = 7 * 60 * 60 * 1000;

const SPIRIT_MAX = 4;

// 3 lần/ngày x 30 ngày = 90 chu kỳ
const SPIRIT_MAX_REWARDS = 90;



/* ==========================================
   SPIRIT BEAST - REWARD V3
   TARGET NET PROFIT: 10% - 20%
   PERIOD: 30 DAYS
========================================== */



/* ==========================================
   SPIRIT REALM - 12 BEAST COLLECTION
   reward = TOTAL DAILY REWARD
   3 reward cycles per day
========================================== */

const SPIRIT_TYPES = Object.freeze({

  // ORIGINAL BEASTS - KEEP EXISTING VALUES

  dragon: {
    name: "Azure Dragon",
    price: 10000,
    reward: 390
  },

    tortoise: {
    name: "Celestial Tortoise",
    price: 20000,
    reward: 780
  },

  tiger: {
    name: "White Tiger",
    price: 35000,
    reward: 1365
  },


  fox: {
    name: "Nine-Tailed Fox",
    price: 50000,
    reward: 2010
  },


    wolf: {
    name: "Moon Wolf",
    price: 75000,
    reward: 2925
  },


  griffin: {
    name: "Storm Griffin",
    price: 100000,
    reward: 3900
  },


  phoenix: {
    name: "Fire Phoenix",
    price: 150000,
    reward: 6000
  },

  
  pegasus: {
    name: "Celestial Pegasus",
    price: 200000,
    reward: 7800
  },

  serpent: {
    name: "Frost Serpent",
    price: 300000,
    reward: 11700
  },



  qilin: {
    name: "Qilin",
    price: 500000,
    reward: 20400
  },


  hydra: {
    name: "Abyss Hydra",
    price: 750000,
    reward: 29250
  },

  leviathan: {
    name: "Leviathan",
    price: 1000000,
    reward: 39000
  }

});



// Đồng bộ chu kỳ thưởng và trạng thái tử vong.
// Trả thưởng tại các mốc 24 giờ nếu được
// cho ăn và vệ sinh đúng hạn.

/* ==========================================
   STORAGE ENGINE V1.6B
   SPIRIT BEAST PROTECTED COMMIT
========================================== */

function spiritReadBalance(user) {

  const raw = user?.profile?.coins;

  const balance =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && /^\d+$/.test(raw)
        ? Number(raw)
        : NaN;

  if (
    !Number.isSafeInteger(balance) ||
    balance < 0
  ) {

    const error = new Error(
      "SPIRIT_INVALID_BALANCE"
    );

    error.code = "SPIRIT_INVALID_BALANCE";

    throw error;

  }

  return balance;

}


function spiritCommitUsers(db) {

  if (
    process.env.LSP_WRITE_VERSION_ENFORCE_PILOT !== "true"
  ) {

    const error = new Error(
      "SPIRIT_PROTECTED_WRITE_REQUIRED"
    );

    error.code = "SPIRIT_PROTECTED_WRITE_REQUIRED";

    throw error;

  }

  return saveUsers(db, true, true);

}

/* ==========================================
   STORAGE ENGINE V1.6E
   ATOMIC REWARD & DEATH ENGINE
========================================== */

function spiritRewardStateError(field) {

  const error = new Error(
    "SPIRIT_INVALID_REWARD_STATE: " + field
  );

  error.code = "SPIRIT_INVALID_REWARD_STATE";

  throw error;

}


function spiritRewardInt(raw, field, min = 0) {

  const value =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && /^\d+$/.test(raw)
        ? Number(raw)
        : NaN;

  if (!Number.isSafeInteger(value) || value < min) {

    spiritRewardStateError(field);

  }

  return value;

}


/* ==========================================
   SPIRIT REWARD & DEATH TRANSACTION
========================================== */

function spiritTickUser(user, now) {

  now = spiritRewardInt(now, "now", 1);

  if (!user?.profile) {

    spiritRewardStateError("account");

  }

  const original = user.spiritBeasts === undefined
    ? []
    : user.spiritBeasts;

  if (!Array.isArray(original)) {

    spiritRewardStateError("spiritBeasts");

  }

  /* ======================================
     STAGE ALL CHANGES

     Do not mutate the original account
     until every validation succeeds.
  ====================================== */

  const staged = [];

  const ids = new Set();

  let changed = false;

  let earned = 0;

  let removedCount = 0;

  for (const originalPet of original) {

    /* VALIDATE BEAST IDENTITY */

    if (

      !originalPet ||

      typeof originalPet !== "object" ||

      Array.isArray(originalPet) ||

      typeof originalPet.id !== "string" ||

      !originalPet.id ||

      originalPet.id.length > 128 ||

      ids.has(originalPet.id)

    ) {

      spiritRewardStateError("pet identity");

    }

    ids.add(originalPet.id);

    if (

      originalPet.dead !== undefined &&

      typeof originalPet.dead !== "boolean"

    ) {

      spiritRewardStateError("pet.dead");

    }

    /* CLEAN UP ALREADY-DEAD BEASTS */

    if (originalPet.dead === true) {

      removedCount++;

      changed = true;

      continue;

    }

    /* VALIDATE BEAST TYPE */

    if (

      typeof originalPet.type !== "string" ||

      !Object.hasOwn(
        SPIRIT_TYPES,
        originalPet.type
      )

    ) {

      spiritRewardStateError("pet.type");

    }

    const kind = SPIRIT_TYPES[originalPet.type];

    const pet = { ...originalPet };

    /* ======================================
       VALIDATE AND NORMALIZE TIMESTAMPS

       Support legacy safe integer strings.
       Never concatenate timestamp strings.
    ====================================== */

    for (const field of [

      "lastFedAt",

      "lastCleanAt",

      "nextRewardAt"

    ]) {

      const value = spiritRewardInt(
        pet[field],
        field,
        1
      );

      if (pet[field] !== value) {

        changed = true;

      }

      pet[field] = value;

    }

    /* VALIDATE REWARD CYCLES */

    const cycles = spiritRewardInt(

      pet.rewardCycles,

      "rewardCycles"

    );

    if (cycles > SPIRIT_MAX_REWARDS) {

      spiritRewardStateError("rewardCycles");

    }

    /* VALIDATE HISTORICAL EARNINGS */

    const total = spiritRewardInt(

      pet.totalEarned === undefined && cycles === 0
        ? 0
        : pet.totalEarned,

      "totalEarned"

    );

    if (

      pet.rewardCycles !== cycles ||

      pet.totalEarned !== total

    ) {

      changed = true;

    }

    pet.rewardCycles = cycles;

    pet.totalEarned = total;

    /* CALCULATE DEATH BOUNDARY */

    const deathAt =
      pet.lastFedAt + SPIRIT_DEATH;

    if (!Number.isSafeInteger(deathAt)) {

      spiritRewardStateError("deathAt");

    }

    const maxTime = Math.min(
      now,
      deathAt
    );

    /* KEEP ORIGINAL 30-DAY REWARD BUDGET */

    const maxTotalReward = kind.reward * 30;

    if (

      !Number.isSafeInteger(maxTotalReward) ||

      maxTotalReward < 0 ||

      !Number.isSafeInteger(
        maxTotalReward * SPIRIT_MAX_REWARDS
      )

    ) {

      spiritRewardStateError("reward policy");

    }

    /* ======================================
       REWARD ENGINE

       Original 8-hour reward interval.
       Original 90-cycle reward limit.
    ====================================== */

    while (

      pet.rewardCycles < SPIRIT_MAX_REWARDS &&

      pet.nextRewardAt <= maxTime

    ) {

      const due = pet.nextRewardAt;

      const fed =

        pet.lastFedAt <= due &&

        due - pet.lastFedAt <= SPIRIT_FEED;

      const clean =

        pet.lastCleanAt <= due &&

        due - pet.lastCleanAt <= SPIRIT_CLEAN;

      if (fed && clean) {

        const previousTarget = Math.floor(

          maxTotalReward *

          pet.rewardCycles /

          SPIRIT_MAX_REWARDS

        );

        const nextTarget = Math.floor(

          maxTotalReward *

          (pet.rewardCycles + 1) /

          SPIRIT_MAX_REWARDS

        );

        const rewardAmount = Math.max(

          0,

          Math.min(

            nextTarget - previousTarget,

            Math.max(
              0,
              maxTotalReward - pet.totalEarned
            )

          )

        );

        /* SAFE INTEGER PROTECTION */

        if (

          !Number.isSafeInteger(rewardAmount) ||

          !Number.isSafeInteger(
            earned + rewardAmount
          ) ||

          !Number.isSafeInteger(
            pet.totalEarned + rewardAmount
          )

        ) {

          spiritRewardStateError("reward amount");

        }

        earned += rewardAmount;

        pet.totalEarned += rewardAmount;

      }

      /* ADVANCE REWARD CURSOR */

      const nextDue =
        pet.nextRewardAt + SPIRIT_DAY;

      if (!Number.isSafeInteger(nextDue)) {

        spiritRewardStateError(
          "nextRewardAt overflow"
        );

      }

      pet.rewardCycles++;

      pet.nextRewardAt = nextDue;

      changed = true;

    }

    /* ======================================
       DEATH ENGINE

       Eligible rewards before death
       have already been calculated.
    ====================================== */

    if (now >= deathAt) {

      removedCount++;

      changed = true;

      continue;

    }

    /* KEEP SURVIVING BEAST */

    staged.push(pet);

  }

  /* ======================================
     VALIDATE COMPLETE WALLET DELTA
  ====================================== */

  let nextBalance;

  if (earned > 0) {

    nextBalance =
      spiritReadBalance(user) + earned;

    if (!Number.isSafeInteger(nextBalance)) {

      const error = new Error(
        "SPIRIT_INVALID_BALANCE"
      );

      error.code = "SPIRIT_INVALID_BALANCE";

      throw error;

    }

  }

  /* ======================================
     PUBLISH STAGED ACCOUNT STATE

     Only after all validations succeed.
  ====================================== */

  if (
    changed ||
    user.spiritBeasts === undefined
  ) {

    user.spiritBeasts = staged;

  }

  if (earned > 0) {

    user.profile.coins = nextBalance;

  }

  return {

    changed,

    earned,

    removedCount

  };

}


/* ==========================================
   STORAGE ENGINE V1.3A.4E.1
   SPIRIT BEAST WRITE CONFLICT HANDLER
========================================== */

function spiritHandleWriteConflict(res, error) {

if (
  error.code === "SPIRIT_PROTECTED_WRITE_REQUIRED" ||
  error.message === "DTP_PROTECTED_WRITE_REQUIRED" ||
  error.code === "SPIRIT_INVALID_BALANCE" ||
  error.code === "SPIRIT_INVALID_REWARD_STATE"
) {

    res.status(503).json({

      ok: false,

      error: "STORAGE_UNAVAILABLE",

      message:
        "Account storage is temporarily unavailable. Refresh your habitat and balance."

    });

    return true;

  }

  if (
    error.code !== "LSP_WRITE_VERSION_CONFLICT"
  ) {

    return false;

  }

  const stale =
    error.kind === "stale";

  res.status(stale ? 409 : 503).json({

    ok: false,

    error: stale
      ? "ACCOUNT_STATE_CHANGED"
      : "STORAGE_UNAVAILABLE",

    message:
      "Account state changed or storage unavailable. Refresh your habitat and balance."

  });

  return true;

}


/* ==========================================
   STORAGE ENGINE V1.6C
   SPIRIT PURCHASE RECEIPTS
========================================== */

function spiritPurchaseScope(uid) {

  return crypto
    .createHash("sha256")
    .update(String(uid))
    .digest("hex");

}


function spiritValidPurchaseId(id) {

  return (
    typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)
  );

}


function spiritReadPurchaseReceipts(user) {

  const receipts = user.spiritPurchaseReceipts;

  if (receipts === undefined) {

    return {};

  }

  if (
    !receipts ||
    typeof receipts !== "object" ||
    Array.isArray(receipts)
  ) {

    throw new Error(
      "SPIRIT_PURCHASE_RECEIPTS_INVALID"
    );

  }

  return receipts;

}


function spiritValidPurchaseReceipt(receipt, requestId) {

  return (

    receipt &&

    typeof receipt === "object" &&

    receipt.requestId === requestId &&

    typeof receipt.type === "string" &&

    spiritValidPurchaseId(receipt.petId) &&

    Number.isSafeInteger(receipt.price) &&
    receipt.price > 0 &&

    Number.isSafeInteger(receipt.committedAt) &&
    receipt.committedAt > 0

  );

}


function spiritPublicState(user, uid) {

  return {

    balance: Math.floor(Number(user.profile.coins || 0)),

    pets: user.spiritBeasts || [],

    types: SPIRIT_TYPES,

    purchaseScope: spiritPurchaseScope(uid),

    serverTime: Date.now()

  };

}



app.get("/api/spirit/state", spiritAuth, (req, res) => {
  try {
    const db = loadUsers();
    const user = db[req.spiritUid];

    const result = spiritTickUser(user, Date.now());

  if (result.changed) {
  spiritCommitUsers(db);
  if (result.earned) emitCoinUpdate(req.spiritUid, db);
}

res.json({
  ok: true,
  ...spiritPublicState(user, req.spiritUid)
});

  } catch (error) {
    if (spiritHandleWriteConflict(res, error)) return;

console.error("[SPIRIT STATE]", error);
    res.status(500).json({
      ok: false,
      message: "Unable to load spirit beasts."
    });
  }
});




app.post("/api/spirit/buy", spiritAuth, (req, res) => {

  try {

    const uid = req.spiritUid;

    const {
      type,
      requestId,
      purchaseScope
    } = req.body || {};

    /* VALIDATE BEAST TYPE */

    const kind =
      typeof type === "string" &&
      Object.hasOwn(SPIRIT_TYPES, type)
        ? SPIRIT_TYPES[type]
        : null;

    if (
      !kind ||
      !Number.isSafeInteger(kind.price) ||
      kind.price <= 0
    ) {

      return res.status(400).json({
        ok: false,
        message: "Invalid beast type."
      });

    }

    /* VALIDATE REQUEST ID */

    if (!spiritValidPurchaseId(requestId)) {

      return res.status(400).json({

        ok: false,

        error: "INVALID_PURCHASE_REQUEST",

        message:
          "Invalid purchase request. Refresh the game."

      });

    }

    /* ACCOUNT BINDING */

    const scope = spiritPurchaseScope(uid);

    if (purchaseScope !== scope) {

      return res.status(409).json({

        ok: false,

        error: "PURCHASE_ACCOUNT_CHANGED",

        message:
          "Account changed. Refresh the game."

      });

    }

    /* LOAD FRESH ACCOUNT SNAPSHOT */

    const db = loadUsers();

    const user = Object.hasOwn(db, uid)
      ? db[uid]
      : null;

    if (!user?.profile) {

      return res.status(404).json({
        ok: false,
        message: "Account not found."
      });

    }

    /* PERSISTENT RECEIPT CHECK */

    const receipts =
      spiritReadPurchaseReceipts(user);

    if (Object.hasOwn(receipts, requestId)) {

      const receipt = receipts[requestId];

      if (
        !spiritValidPurchaseReceipt(
          receipt,
          requestId
        )
      ) {

        throw new Error(
          "SPIRIT_PURCHASE_RECEIPT_INVALID"
        );

      }

      if (receipt.type !== type) {

        return res.status(409).json({

          ok: false,

          error:
            "PURCHASE_REQUEST_CONFLICT",

          message:
            "Purchase request does not match the saved receipt."

        });

      }

      /* ALREADY COMMITTED — DO NOT DEBIT AGAIN */

      return res.json({

        ok: true,

        message:
          "Beast purchased successfully.",

        purchaseReceipt: receipt,

        replayed: true,

        ...spiritPublicState(user, uid)

      });

    }

    /* NEW PURCHASE */

    const now = Date.now();

    spiritReadBalance(user);

    const tickResult =
      spiritTickUser(user, now);

    // Preserve existing reward behavior
    // when a purchase is rejected.

    if (tickResult.changed) {

      spiritCommitUsers(db);

      if (tickResult.earned > 0) {

        emitCoinUpdate(uid, db);

      }

    }

    const pets = user.spiritBeasts;

    const balance = spiritReadBalance(user);

    /* HABITAT AND WALLET VALIDATION */

    if (
      pets.length >= SPIRIT_MAX ||
      balance < kind.price
    ) {

      return res.status(400).json({

        ok: false,

        purchaseOutcome: "rejected",

        requestId,

        purchaseScope: scope,

        message:
          pets.length >= SPIRIT_MAX
            ? "Your habitat is full."
            : "Not enough diamonds."

      });

    }

    /* CREATE BEAST */

    const petId = crypto.randomUUID();

    user.profile.coins =
      balance - kind.price;

    pets.push({

      id: petId,

      type,

      name: kind.name,

      level: 1,

      createdAt: now,

      lastFedAt: now,

      lastCleanAt: now,

      lastRestAt: now,

      careActions: {

        feed: 0,
        clean: 0,
        rest: 0

      },

      nextRewardAt: now + SPIRIT_DAY,

      rewardCycles: 0,

      totalEarned: 0,

      dead: false,

      diedAt: null

    });

    /* CREATE PERSISTENT PURCHASE RECEIPT */

    const receipt = {

      requestId,

      type,

      petId,

      price: kind.price,

      committedAt: now

    };

    receipts[requestId] = receipt;

    user.spiritPurchaseReceipts = receipts;

    /* =====================================
       ATOMIC PURCHASE COMMIT

       1. Wallet debit
       2. New spirit beast
       3. Persistent purchase receipt

       All in the same JSON snapshot.
    ===================================== */

    spiritCommitUsers(db);

    emitCoinUpdate(uid, db);

    return res.json({

      ok: true,

      message:
        "Beast purchased successfully.",

      purchaseReceipt: receipt,

      replayed: false,

      ...spiritPublicState(user, uid)

    });

  } catch (error) {

    if (
      spiritHandleWriteConflict(res, error)
    ) return;

    console.error(
      "[SPIRIT BUY]",
      error
    );

    return res.status(500).json({

      ok: false,

      error: "PURCHASE_UNCONFIRMED",

      message:
        "Purchase could not be confirmed. Retry the same purchase to check its receipt."

    });

  }

});



/* ==========================================
   STORAGE ENGINE V1.6D
   SPIRIT CARE & RELEASE TRANSACTIONS
========================================== */

function spiritReadActionReceipts(user) {
  const receipts = user.spiritActionReceipts;

  if (receipts === undefined) return {};

  if (
    !receipts ||
    typeof receipts !== "object" ||
    Array.isArray(receipts)
  ) {
    throw new Error("SPIRIT_ACTION_RECEIPTS_INVALID");
  }

  return receipts;
}


function spiritValidActionReceipt(receipt, requestId) {
  return (
    receipt &&
    typeof receipt === "object" &&
    receipt.requestId === requestId &&
    typeof receipt.petId === "string" &&
    receipt.petId.length > 0 &&
    receipt.petId.length <= 128 &&
    ["feed", "clean", "rest", "release"].includes(
      receipt.action
    ) &&
    Number.isSafeInteger(receipt.committedAt) &&
    receipt.committedAt > 0
  );
}


function spiritExecuteAction(req, res, release) {

  try {

    const uid = req.spiritUid;

    const {
      id,
      requestId,
      purchaseScope
    } = req.body || {};

    const action = release
      ? "release"
      : req.body?.action;

    /* VALIDATE REQUEST */

    if (
      typeof id !== "string" ||
      !id ||
      id.length > 128 ||
      (
        !release &&
        !["feed", "clean", "rest"].includes(action)
      ) ||
      !spiritValidPurchaseId(requestId)
    ) {

      return res.status(400).json({
        ok: false,
        error: "INVALID_SPIRIT_ACTION",
        message: "Invalid spirit beast action."
      });

    }

    /* ACCOUNT SCOPE BINDING */

    const scope = spiritPurchaseScope(uid);

    if (purchaseScope !== scope) {

      return res.status(409).json({
        ok: false,
        error: "SPIRIT_ACTION_ACCOUNT_CHANGED",
        message: "Account changed. Refresh the game."
      });

    }

    /* LOAD FRESH STORAGE SNAPSHOT */

    const db = loadUsers();

    const user = Object.hasOwn(db, uid)
      ? db[uid]
      : null;

    if (!user?.profile) {

      return res.status(404).json({
        ok: false,
        message: "Account not found."
      });

    }

    const receipts = spiritReadActionReceipts(user);

    const message = release
      ? "Spirit beast released successfully."
      : "Care completed.";

    /* ======================================
       PERSISTENT RECEIPT CHECK

       Must run before:
       - Reward tick
       - Cooldown check
       - Beast lookup
    ====================================== */

    if (Object.hasOwn(receipts, requestId)) {

      const receipt = receipts[requestId];

      if (!spiritValidActionReceipt(receipt, requestId)) {

        throw new Error(
          "SPIRIT_ACTION_RECEIPT_INVALID"
        );

      }

      if (
        receipt.petId !== id ||
        receipt.action !== action
      ) {

        return res.status(409).json({

          ok: false,

          error: "SPIRIT_ACTION_REQUEST_CONFLICT",

          message:
            "Action does not match the saved receipt."

        });

      }

      /* ALREADY COMMITTED */

      return res.json({

        ok: true,

        message,

        actionReceipt: receipt,

        replayed: true,

        ...spiritPublicState(user, uid)

      });

    }

    /* VALIDATE WALLET */

    spiritReadBalance(user);

    /* PROCESS EXISTING REWARDS AND DEATH */

    const now = Date.now();

    const tick = spiritTickUser(user, now);

    const pets = user.spiritBeasts;

    const index = pets.findIndex(
      p => p && p.id === id
    );

    /* ======================================
       DEFINITIVE ACTION REJECTION

       Preserve existing reward and death
       behavior even when action is rejected.
    ====================================== */

    function reject(status, details) {

      if (tick.changed) {

        spiritCommitUsers(db);

        if (tick.earned > 0) {
          emitCoinUpdate(uid, db);
        }

      }

      return res.status(status).json({

        ok: false,

        actionOutcome: "rejected",

        requestId,

        purchaseScope: scope,

        petId: id,

        action,

        ...details

      });

    }

    if (index < 0) {

      return reject(404, {

        message: release
          ? "Spirit beast not found."
          : "Beast not found."

      });

    }

    const pet = pets[index];

    /* RELEASE ACTION */

    if (release) {

      // Remove only the selected beast.
      // No refund.

      pets.splice(index, 1);

    } else {

      /* CARE ACTION */

      if (pet.dead) {

        return reject(400, {

          message: "This spirit beast has died."

        });

      }

      const field = {

        feed: "lastFedAt",

        clean: "lastCleanAt",

        rest: "lastRestAt"

      }[action];

      if (
        !pet.careActions ||
        typeof pet.careActions !== "object"
      ) {

        pet.careActions = {};

      }

      if (Array.isArray(pet.careActions)) {

        throw new Error(
          "SPIRIT_CARE_ACTIONS_INVALID"
        );

      }

      const lastActionAt = Number(
        pet.careActions[action] || 0
      );

      if (
        !Number.isSafeInteger(lastActionAt) ||
        lastActionAt < 0
      ) {

        throw new Error(
          "SPIRIT_CARE_TIMESTAMP_INVALID"
        );

      }

      /* KEEP ORIGINAL ONE-HOUR COOLDOWN */

      const remaining =
        60 * 60 * 1000 - (now - lastActionAt);

      if (lastActionAt > 0 && remaining > 0) {

        return reject(400, {

          code: "CARE_COOLDOWN",

          remainingMs: remaining,

          message:
            "Please wait another " +
            Math.ceil(remaining / 60000) +
            " minute(s) before caring for your beast again."

        });

      }

      pet.careActions[action] = now;

      pet[field] = now;

    }

    /* CREATE DURABLE ACTION RECEIPT */

    const receipt = {

      requestId,

      petId: id,

      action,

      committedAt: now

    };

    receipts[requestId] = receipt;

    user.spiritActionReceipts = receipts;

    /* ======================================
       ATOMIC PROTECTED COMMIT

       1. Pending rewards
       2. Wallet balance
       3. Care or release mutation
       4. Persistent action receipt
    ====================================== */

    spiritCommitUsers(db);

    /* POST-COMMIT NOTIFICATION */

    if (tick.earned > 0) {

      emitCoinUpdate(uid, db);

    }

    if (release) {

      console.log(
        "[SPIRIT RELEASE]",
        uid,
        pet.type,
        id
      );

    }

    return res.json({

      ok: true,

      message,

      actionReceipt: receipt,

      replayed: false,

      ...spiritPublicState(user, uid)

    });

  } catch (error) {

    if (
      spiritHandleWriteConflict(res, error)
    ) return;

    console.error(

      release
        ? "[SPIRIT RELEASE]"
        : "[SPIRIT CARE]",

      error

    );

    return res.status(500).json({

      ok: false,

      error: "SPIRIT_ACTION_UNCONFIRMED",

      message:
        "Action could not be confirmed. Refresh or retry the same action."

    });

  }

}


/* ==========================================
   SPIRIT RELEASE API
========================================== */

app.post("/api/spirit/release", spiritAuth, (req, res) => {

  return spiritExecuteAction(req, res, true);

});


/* ==========================================
   SPIRIT CARE API
========================================== */

app.post("/api/spirit/care", spiritAuth, (req, res) => {

  return spiritExecuteAction(req, res, false);

});


/* ==========================================
   STORAGE ENGINE V1.6F
   READ-ONLY RECEIPT RECOVERY
========================================== */

app.post("/api/spirit/receipts", spiritAuth, (req, res) => {
  res.set("Cache-Control", "no-store");

  try {
    const uid = req.spiritUid;
    const scope = spiritPurchaseScope(uid);
    const { purchaseScope, requests } = req.body || {};

    if (purchaseScope !== scope) {
      return res.status(409).json({
        ok: false,
        error: "SPIRIT_RECOVERY_ACCOUNT_CHANGED"
      });
    }

    if (
      !Array.isArray(requests) ||
      requests.length < 1 ||
      requests.length > 32 ||
      !requests.every(r =>
        r && spiritValidPurchaseId(r.requestId) &&
        (
          (r.kind === "purchase" &&
            typeof r.type === "string" &&
            r.type.length > 0 && r.type.length <= 64) ||
          (r.kind === "action" &&
            typeof r.petId === "string" &&
            r.petId.length > 0 && r.petId.length <= 128 &&
            ["feed", "clean", "rest", "release"].includes(r.action))
        )
      )
    ) {
      return res.status(400).json({
        ok: false,
        error: "INVALID_SPIRIT_RECOVERY_REQUEST"
      });
    }

    const db = loadUsers();
    const user = Object.hasOwn(db, uid) ? db[uid] : null;

    if (!user?.profile) {
      return res.status(404).json({
        ok: false,
        error: "ACCOUNT_NOT_FOUND"
      });
    }

    const results = requests.map(r => {
      const purchase = r.kind === "purchase";

      const receipts = purchase
        ? spiritReadPurchaseReceipts(user)
        : spiritReadActionReceipts(user);

      const base = {
        kind: r.kind,
        requestId: r.requestId
      };

      if (!Object.hasOwn(receipts, r.requestId)) {
        return {
          ...base,
          status: "unknown"
        };
      }

      const receipt = receipts[r.requestId];

      const valid = purchase
        ? spiritValidPurchaseReceipt(receipt, r.requestId)
        : spiritValidActionReceipt(receipt, r.requestId);

      if (!valid) {
        return {
          ...base,
          status: "invalid"
        };
      }

      const matches = purchase
        ? receipt.type === r.type
        : receipt.petId === r.petId &&
          receipt.action === r.action;

      if (!matches) {
        return {
          ...base,
          status: "conflict"
        };
      }

      const cleanReceipt = purchase
        ? {
            requestId: receipt.requestId,
            petId: receipt.petId,
            type: receipt.type,
            price: receipt.price,
            committedAt: receipt.committedAt
          }
        : {
            requestId: receipt.requestId,
            petId: receipt.petId,
            action: receipt.action,
            committedAt: receipt.committedAt
          };

      return {
        ...base,
        status: "committed",
        receipt: cleanReceipt
      };
    });

    return res.json({
      ok: true,
      purchaseScope: scope,
      results
    });

  } catch (error) {
    console.error(
      "[SPIRIT RECEIPT RECOVERY]",
      error.code || "READ_FAILED"
    );

    return res.status(503).json({
      ok: false,
      error: "SPIRIT_RECEIPTS_UNAVAILABLE"
    });
  }
});



/* ==========================================
   STORAGE ENGINE V1.6E
   OFFLINE REWARD ACCOUNT ISOLATION
========================================== */

// Server kiểm tra thú offline mỗi 60 giây.
// Khởi động lại server vẫn tính đúng theo timestamp.

setInterval(() => {

  try {

    const db = loadUsers();

    const now = Date.now();

    let changed = false;

    const credited = [];

    for (const [uid, user] of Object.entries(db)) {

      if (

        !user?.profile ||

        user.spiritBeasts === undefined

      ) {

        continue;

      }

      let result;

      /* ======================================
         ACCOUNT-LEVEL ERROR ISOLATION
      ====================================== */

      try {

        result = spiritTickUser(user, now);

      } catch (error) {

        // Only isolate known invalid account data.
        // Unexpected failures abort the entire batch.

        if (

          error.code !== "SPIRIT_INVALID_REWARD_STATE" &&

          error.code !== "SPIRIT_INVALID_BALANCE"

        ) {

          throw error;

        }

        console.error(

          "[SPIRIT TICK ACCOUNT SKIPPED]",

          uid,

          error.message

        );

        continue;

      }

      if (result.changed) {

        changed = true;

      }

      if (result.earned > 0) {

        credited.push(uid);

      }

    }

    /* ======================================
       ONE PROTECTED BATCH COMMIT
    ====================================== */

    if (changed) {

      spiritCommitUsers(db);

      /* NOTIFY ONLY AFTER COMMIT */

      for (const uid of credited) {

        emitCoinUpdate(uid, db);

      }

    }

  } catch (error) {

    console.error(

      "[SPIRIT ENGINE]",

      error

    );

  }

}, 60000);




/* ==========================================
   LIVESTREAM PRO - VIRTUAL LIVE SYSTEM
========================================== */

// 1. Danh sách phòng ảo



/* ==========================================
   LINKED EXTERNAL LIVE ROOMS
========================================== */

const VIRTUAL_LIVE_ROOMS = Object.freeze({

  Youtube1: {
    roomId: "Youtube1",
    title: "Rambo",
    avatar: "/assets/live-avatar/Rambo.jpg",

    ownerUid: process.env.YOUTUBE1_OWNER_UID || "",

    type: "youtube",
    videoId: "9FSuVZKDG1A"
  },

  Youtube2: {
    roomId: "Youtube2",
    title: "Độ Mixi",
    avatar: "/assets/live-avatar/Mixi.jpg",

    ownerUid: process.env.YOUTUBE2_OWNER_UID || "",

    type: "youtube",
    videoId: "pCRHYXz0lfE"
  },

  Youtube3: {
    roomId: "Youtube3",
    title: "Damit2k",
    avatar: "/assets/live-avatar/Damit2k.jpg",

    ownerUid: process.env.YOUTUBE3_OWNER_UID || "",

    type: "youtube",
    videoId: "ifuRZZXE8JY"
  }

});



/* ==========================================
   LINKED LIVE - ACCOUNT MANAGEMENT
========================================== */

function getLinkedLiveOwner(roomId, db = loadUsers()) {

  if (!Object.hasOwn(VIRTUAL_LIVE_ROOMS, roomId)) {
    return null;
  }

  const room = VIRTUAL_LIVE_ROOMS[roomId];

  const uid = String(room.ownerUid || "").trim();

  if (!uid || !Object.hasOwn(db, uid)) {
    return null;
  }

  const account = db[uid];

  if (
    !account?.profile ||
    account.profile.accountBlocked
  ) {
    return null;
  }

  return {
    uid,
    name: account.profile.name || "User",
    avatar: normalizeAvatar(
      account.profile.avatar || ""
    ) || "/icons/icon-192.png",
    verified: Boolean(account.profile.verified)
  };

}


function getLinkedLiveState(roomId) {

  switch (roomId) {

    case "Youtube1":
      return yt1State;

    case "Youtube2":
      return yt2State;

    case "Youtube3":
      return yt3State;

    default:
      return null;

  }

}


function isLinkedLiveActive(roomId) {

  const state = getLinkedLiveState(roomId);

  return Boolean(
    state?.live === true &&
    state.status === "live" &&
    /^[a-zA-Z0-9_-]{11}$/.test(
      String(state.videoId || "")
    )
  );

}


/* ==========================================
   YOUTUBE3 - AUTOMATIC LIVE DETECTION
========================================== */

const YT3_API_KEY =
  String(process.env.YOUTUBE_DATA_API_KEY || "").trim();

const YT3_INTERVAL = 60 * 60 * 1000;

let yt3ChannelId =
  String(process.env.YOUTUBE3_CHANNEL_ID || "").trim();

let yt3LastCheck = 0;
let yt3Checking = null;

let yt3State = {
  status: "checking",
  live: false,
  videoId: "",
  liveTitle: "",
  checkedAt: null
};

async function yt3Api(endpoint, params) {
  lspDeletionAsyncInFlight++;
  try {

  const url = new URL(
    `https://www.googleapis.com/youtube/v3/${endpoint}`
  );

  for (const [key, value] of Object.entries({
    ...params,
    key: YT3_API_KEY
  })) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    throw new Error(
      `YouTube ${endpoint} HTTP ${response.status}`
    );
  }

  return response.json();

  } finally { lspDeletionAsyncInFlight--; }
}

async function refreshYoutube3() {
  lspDeletionAsyncInFlight++;
  try {


  if (!YT3_API_KEY) {
    yt3State = {
      ...yt3State,
      status: "unconfigured",
      live: false,
      videoId: ""
    };
    return yt3State;
  }

  // Prevent overlapping requests.
  if (yt3Checking) return yt3Checking;

  // Global cache: one YouTube check per interval.
  if (Date.now() - yt3LastCheck < YT3_INTERVAL) {
    return yt3State;
  }

  yt3LastCheck = Date.now();

  yt3Checking = (async () => {
  lspDeletionAsyncInFlight++;
  try {


    try {

      // Resolve channel from original video once.
      if (!yt3ChannelId) {

        const videoData = await yt3Api("videos", {
          part: "snippet",
          id: "ifuRZZXE8JY"
        });

        const channelId =
          videoData.items?.[0]?.snippet?.channelId;

        if (!/^UC[\w-]{22}$/.test(channelId || "")) {
          throw new Error("YouTube channel not found");
        }

        yt3ChannelId = channelId;
      }

      // Find current live broadcast of this channel.
      const data = await yt3Api("search", {
        part: "snippet",
        channelId: yt3ChannelId,
        eventType: "live",
        type: "video",
        videoEmbeddable: "true",
        maxResults: 5
      });

      const stream = (data.items || []).find(item =>
        /^[a-zA-Z0-9_-]{11}$/.test(
          item.id?.videoId || ""
        )
      );

      const next = {
        status: stream ? "live" : "offline",
        live: Boolean(stream),
        videoId: stream?.id?.videoId || "",
        liveTitle: stream?.snippet?.title || "",
        checkedAt: Date.now()
      };

      const changed =
        yt3State.status !== next.status ||
        yt3State.videoId !== next.videoId;

      yt3State = next;

      if (changed) {
        io.emit("virtual-live:yt3-status", yt3State);
      }

    } catch (error) {

      console.warn(
        "[YOUTUBE3 LIVE CHECK]",
        error.message
      );

      yt3State = {
        status: "error",
        live: false,
        videoId: "",
        liveTitle: "",
        checkedAt: Date.now()
      };

      io.emit("virtual-live:yt3-status", yt3State);
    }

    return yt3State;

  
  } finally { lspDeletionAsyncInFlight--; }
})();

  try {
    return await yt3Checking;
  } finally {
    yt3Checking = null;
  }

  } finally { lspDeletionAsyncInFlight--; }
}

// Periodic timer; API cache prevents excessive calls.
const yt3Timer = setInterval(() => {
  refreshYoutube3().catch(error => {
    console.warn("[YOUTUBE3 TIMER]", error.message);
  });
}, 60000);

yt3Timer.unref?.();




/* ==========================================
   YOUTUBE2 - AUTOMATIC LIVE DETECTION
========================================== */

const YT2_INTERVAL = 60 * 60 * 1000;

let yt2ChannelId = String(
  process.env.YOUTUBE2_CHANNEL_ID || ""
).trim();

let yt2LastCheck = 0;
let yt2Checking = null;

let yt2State = {
  status: "checking",
  live: false,
  videoId: "",
  liveTitle: "",
  checkedAt: null
};

async function refreshYoutube2() {
  lspDeletionAsyncInFlight++;
  try {


  if (!YT3_API_KEY) {
    yt2State = {
      status: "unconfigured",
      live: false,
      videoId: "",
      liveTitle: "",
      checkedAt: Date.now()
    };

    return yt2State;
  }

  // Avoid parallel API calls
  if (yt2Checking) {
    return yt2Checking;
  }

  // Use cached result
  if (
    Date.now() - yt2LastCheck < YT2_INTERVAL
  ) {
    return yt2State;
  }

  yt2LastCheck = Date.now();

  yt2Checking = (async () => {
  lspDeletionAsyncInFlight++;
  try {


    try {

      // Find channel from original video
      if (!yt2ChannelId) {

        const videoData = await yt3Api(
          "videos",
          {
            part: "snippet",
            id: "pCRHYXz0lfE"
          }
        );

        const channelId =
          videoData.items?.[0]?.snippet
            ?.channelId;

        if (
          !/^UC[\w-]{22}$/.test(channelId || "")
        ) {
          throw new Error(
            "Youtube2 channel not found"
          );
        }

        yt2ChannelId = channelId;
      }

      // Find active livestream
      const data = await yt3Api(
        "search",
        {
          part: "snippet",
          channelId: yt2ChannelId,
          eventType: "live",
          type: "video",
          videoEmbeddable: "true",
          maxResults: 5
        }
      );

      const stream = (
        data.items || []
      ).find(item => {

        return /^[a-zA-Z0-9_-]{11}$/.test(
          item.id?.videoId || ""
        );

      });

      const next = {
        status: stream ? "live" : "offline",
        live: Boolean(stream),
        videoId: stream?.id?.videoId || "",
        liveTitle: stream?.snippet?.title || "",
        checkedAt: Date.now()
      };

      const changed =
        yt2State.status !== next.status ||
        yt2State.videoId !== next.videoId;

      yt2State = next;

      // Notify lobby and viewers
      if (changed) {

        io.emit(
          "virtual-live:yt2-status",
          yt2State
        );

      }

    } catch (error) {

      console.warn(
        "[YOUTUBE2 LIVE CHECK]",
        error.message
      );

      yt2State = {
        status: "error",
        live: false,
        videoId: "",
        liveTitle: "",
        checkedAt: Date.now()
      };

      io.emit(
        "virtual-live:yt2-status",
        yt2State
      );

    }

    return yt2State;

  
  } finally { lspDeletionAsyncInFlight--; }
})();

  try {

    return await yt2Checking;

  } finally {

    yt2Checking = null;

  }

  } finally { lspDeletionAsyncInFlight--; }
}

// Periodic check - actual API calls are cached
const yt2Timer = setInterval(() => {

  refreshYoutube2().catch(error => {

    console.warn(
      "[YOUTUBE2 TIMER]",
      error.message
    );

  });

}, 60000);

yt2Timer.unref?.();




/* ==========================================
   YOUTUBE1 - AUTOMATIC LIVE DETECTION
========================================== */

const YT1_INTERVAL = 60 * 60 * 1000;

let yt1ChannelId = String(
  process.env.YOUTUBE1_CHANNEL_ID || ""
).trim();

let yt1LastCheck = 0;
let yt1Checking = null;

let yt1State = {
  status: "checking",
  live: false,
  videoId: "",
  liveTitle: "",
  checkedAt: null
};

async function refreshYoutube1() {
  lspDeletionAsyncInFlight++;
  try {


  // Reuse the API key already used by Youtube2/3.
  if (!YT3_API_KEY) {
    yt1State = {
      status: "unconfigured",
      live: false,
      videoId: "",
      liveTitle: "",
      checkedAt: Date.now()
    };

    return yt1State;
  }

  if (yt1Checking) {
    return yt1Checking;
  }

  if (Date.now() - yt1LastCheck < YT1_INTERVAL) {
    return yt1State;
  }

  yt1LastCheck = Date.now();

  yt1Checking = (async () => {
  lspDeletionAsyncInFlight++;
  try {


    try {

      // Detect channel from the supplied video.
      if (!yt1ChannelId) {

        const videoData = await yt3Api("videos", {
          part: "snippet",
          id: "9FSuVZKDG1A"
        });

        const channelId =
          videoData.items?.[0]?.snippet?.channelId;

        if (!/^UC[\w-]{22}$/.test(channelId || "")) {
          throw new Error("Youtube1 channel not found");
        }

        yt1ChannelId = channelId;
      }

      // Find the latest active livestream.
      const data = await yt3Api("search", {
        part: "snippet",
        channelId: yt1ChannelId,
        eventType: "live",
        type: "video",
        videoEmbeddable: "true",
        maxResults: 5
      });

      const stream = (data.items || []).find(item =>
        /^[a-zA-Z0-9_-]{11}$/.test(
          item.id?.videoId || ""
        )
      );

      const nextState = {
        status: stream ? "live" : "offline",
        live: Boolean(stream),
        videoId: stream?.id?.videoId || "",
        liveTitle: stream?.snippet?.title || "",
        checkedAt: Date.now()
      };

      const changed =
        yt1State.status !== nextState.status ||
        yt1State.videoId !== nextState.videoId;

      yt1State = nextState;

      if (changed) {
        io.emit("virtual-live:yt1-status", yt1State);
      }

    } catch (error) {

      console.warn(
        "[YOUTUBE1 LIVE CHECK]",
        error.message
      );

      yt1State = {
        status: "error",
        live: false,
        videoId: "",
        liveTitle: "",
        checkedAt: Date.now()
      };

      io.emit("virtual-live:yt1-status", yt1State);
    }

    return yt1State;

  
  } finally { lspDeletionAsyncInFlight--; }
})();

  try {
    return await yt1Checking;
  } finally {
    yt1Checking = null;
  }

  } finally { lspDeletionAsyncInFlight--; }
}

// Timer checks cache first; does not call
// YouTube every 60 seconds.
const yt1Timer = setInterval(() => {

  refreshYoutube1().catch(error => {
    console.warn(
      "[YOUTUBE1 TIMER]",
      error.message
    );
  });

}, 60000);

yt1Timer.unref?.();



/* ==========================================
   VIRTUAL LIVE - SHARED PLAYBACK CLOCK
========================================== */

// Mốc bắt đầu chung theo từng phòng.
// Dùng cùng một mốc sau khi server khởi động.

const virtualLiveStartTimes = new Map();

for (const [roomId, room] of Object.entries(
  VIRTUAL_LIVE_ROOMS
)) {

  if (room.sync && room.type === "mp4") {

    virtualLiveStartTimes.set(
      roomId,
      Date.now()
    );

  }

}



// 2. Socket.IO room name

function virtualLiveChannel(roomId) {
  return "virtual-live:" + roomId;
}


// 3. Đếm số kết nối thực đang trong phòng

function virtualLiveCounts() {

  const result = {};

  for (const roomId of Object.keys(VIRTUAL_LIVE_ROOMS)) {

    const channel = virtualLiveChannel(roomId);

    result[roomId] =
      io.sockets.adapter.rooms.get(channel)?.size || 0;

  }

  return result;

}


// 4. Gửi số người xem tới tất cả client

function broadcastVirtualLiveCounts() {

  io.emit(
    "virtual-live:counts",
    virtualLiveCounts()
  );

}


// 5. API lấy thông tin video

app.get("/api/virtual-live/rooms/:roomId", async (req, res) => {
  lspDeletionAsyncInFlight++;
  try {


  const roomId = String(req.params.roomId || "");

  if (!Object.prototype.hasOwnProperty.call(
    VIRTUAL_LIVE_ROOMS,
    roomId
  )) {

    return res.status(404).json({
      error: "Room not found"
    });

  }

  res.set("Cache-Control", "no-store");

  
const room = VIRTUAL_LIVE_ROOMS[roomId];




// Dynamic livestream source for Youtube1/2/3
if (
  roomId === "Youtube1" ||
  roomId === "Youtube2" ||
  roomId === "Youtube3"
) {

  const state = roomId === "Youtube1"
    ? await refreshYoutube1()
    : roomId === "Youtube2"
      ? await refreshYoutube2()
      : await refreshYoutube3();

const linkedOwner = getLinkedLiveOwner(roomId);

return res.json({

  ...room,
  ...state,

  linkedOwner,

  giftsEnabled: Boolean(
    linkedOwner &&
    state.live &&
    state.status === "live"
  ),

  sourceType: "external",

  serverNow: Date.now(),

  startedAt: null

});
}




res.json({

  ...room,

  serverNow: Date.now(),

  startedAt:
    virtualLiveStartTimes.get(roomId) || null

});



  } finally { lspDeletionAsyncInFlight--; }
});


// 6. Socket.IO handlers

io.on("connection", socket => {

  // Lobby yêu cầu số người xem

  socket.on("virtual-live:get-counts", () => {

    socket.emit(
      "virtual-live:counts",
      virtualLiveCounts()
    );

  });


  // Người xem vào phòng ảo

  socket.on("virtual-live:join", (data = {}, callback) => {

    if (

  !LSP_GUEST_MODE_ENABLED &&

  (
    socket.data.authenticated !== true ||
    !socket.data.uid
  )

) {

  if (typeof callback === "function") {

    callback({
      ok: false,
      error: "AUTH_REQUIRED",
      message: "Please sign in to continue."
    });

  }

  return;

}


    const roomId = String(data?.roomId || "");

    if (!Object.prototype.hasOwnProperty.call(
      VIRTUAL_LIVE_ROOMS,
      roomId
    )) {

      if (typeof callback === "function") {
        callback({
          ok: false,
          error: "Room not found"
        });
      }

      return;
    }

    // Rời phòng ảo cũ, nếu có

    for (const joined of socket.rooms) {

      if (joined.startsWith("virtual-live:")) {
        socket.leave(joined);
      }

    }

    // Vào phòng mới

    socket.join(virtualLiveChannel(roomId));

    if (typeof callback === "function") {
      callback({ ok: true });
    }

    broadcastVirtualLiveCounts();

  });


  // Người xem rời phòng

  socket.on("virtual-live:leave", () => {

    for (const joined of socket.rooms) {

      if (joined.startsWith("virtual-live:")) {
        socket.leave(joined);
      }

    }

    broadcastVirtualLiveCounts();

  });


  // Ngắt kết nối

  socket.on("disconnect", () => {

    broadcastVirtualLiveCounts();

  });

});



/* ==========================================
   SECURITY - UPLOAD ERROR HANDLER
========================================== */

app.use((err, req, res, next) => {

  if (res.headersSent) {
    return next(err);
  }


  if (err.message === "INVALID_MEDIA_TYPE") {

  return res.status(415).json({
    ok: false,
    error: "INVALID_MEDIA_TYPE",
    message: "Unsupported file format."
  });

}


  if (err instanceof multer.MulterError) {

    if (err.code === "LIMIT_FILE_SIZE") {

      return res.status(413).json({
        ok: false,
        error: "FILE_TOO_LARGE",
        message: "File exceeds the maximum allowed size."
      });

    }

    return res.status(400).json({
      ok: false,
      error: "INVALID_UPLOAD",
      message: "Invalid upload request."
    });

  }

  next(err);

});



// Restore authorized online jobs only. V2 queued records require a new admin confirmation.
for (const record of deletionManagerRecords()) {
  if (record.status === "pending" && record.stage === "ready" &&
      record.engineMode === "online-v3" && !record.engineError &&
      ["queued", "purging"].includes(record.engineState)) {
    lspDeletionQueue.add(record.uid);
  }
}
setInterval(lspRunDeletionQueue, 1000).unref();

/* ==========================================
   AUTO R2 CLEANUP V3.1
========================================== */

setInterval(
  lspRunR2Cleanup,
  5000
).unref();


const PORT = process.env.PORT || 3000;


/* NATIVE PUSH SAFE SHUTDOWN V1.0 */

function lspFinalizeNativePushRuntime() {

    if (!lspNativePushPersistence) return;

    try {

        if (!lspNativePushStore.sealForShutdown()) {

            console.warn(
                "[NATIVE PUSH] UNSAFE_SHUTDOWN"
            );

            return;
        }

        lspNativePushPersistence.finishRuntime();

        console.log(
            "[NATIVE PUSH] CLEAN_SHUTDOWN"
        );

    } catch {

        console.error(
            "[NATIVE PUSH] SHUTDOWN_STORAGE_FAILED"
        );

    }
}

if (LSP_NATIVE_PUSH_PERSISTENCE_ENABLED) {

    process.once("SIGTERM", () => {

        lspFinalizeNativePushRuntime();

        process.exit(143);

    });

    process.once("SIGINT", () => {

        lspFinalizeNativePushRuntime();

        process.exit(130);

    });
}



/* ==========================================
   LSP FINANCIAL RECONCILIATION V1
   R5.4.7D - FIN040 / FIN041
========================================== */



/* LSP WITHDRAW LEGACY RESOLVER V1 */

function lspResolveWithdrawalHolds(uid, holds, index) {

  if (!Array.isArray(holds)) {
    throw Error("RECOVERY_INVALID_HOLDS");
  }

  const claimed = new Set();

  for (const hold of holds) {

    if (!hold || typeof hold !== "object" || Array.isArray(hold)) {
      throw Error("RECOVERY_HOLD_ID_CONFLICT");
    }

    if (hold.id === undefined) continue;

    if (
      typeof hold.id !== "string" ||
      !hold.id ||
      claimed.has(hold.id)
    ) {
      throw Error("RECOVERY_HOLD_ID_CONFLICT");
    }

    claimed.add(hold.id);
  }

  return holds.map(hold => {

    if (hold.id !== undefined) return hold;

    if (
      hold.request !== undefined ||
      hold.status !== "pending" ||
      !Number.isSafeInteger(hold.amount) ||
      hold.amount <= 0 ||
      !Number.isSafeInteger(hold.ts) ||
      hold.ts <= 0
    ) {
      throw Error("RECOVERY_HOLD_INVALID");
    }

    const matches = [...index.values()].filter(item =>
      item.uid === uid &&
      item.amount === hold.amount &&
      item.createdAt === hold.ts
    );

    if (matches.length !== 1) {
      throw Error("RECOVERY_WITHDRAW_CONFLICT");
    }

    const id = matches[0].id;

    if (claimed.has(id)) {
      throw Error("RECOVERY_HOLD_ID_CONFLICT");
    }

    claimed.add(id);

    return { ...hold, id };
  });
}




function lspReconcileFinancialLedgers() {

  const fail = code => {
    throw new Error(code);
  };

  const record = value =>
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);

  const positive = value =>
    Number.isSafeInteger(value) &&
    value > 0;

  const validProviderId = value =>
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 128 &&
    !/[\s\x00-\x1f\x7f]/.test(value);

  const array = (value, code) => {

    if (value === undefined) return [];

    if (!Array.isArray(value)) {
      fail(code);
    }

    return value;

  };

  /* LOAD DURABLE DATABASE */

  const users = JSON.parse(
    fs.readFileSync(USERS_FILE, "utf8")
  );

  if (!record(users)) {
    fail("RECOVERY_INVALID_USERS");
  }

  const withdrawals = loadWithdraws();
  const orders = pgLoadOrders();

  if (!Array.isArray(withdrawals)) {
    fail("RECOVERY_INVALID_WITHDRAWALS");
  }

  if (!record(orders)) {
    fail("RECOVERY_INVALID_PAYMENTS");
  }

  const withdrawIndex = new Map();
  const holdIndex = new Map();
  const refundIndex = new Map();

  const invoiceIndex = new Map();
  const providerIndex = new Map();

  let withdrawRecovered = 0;
  let paymentRecovered = 0;
  let legacyHolds = 0;

  /* FIN040 - WITHDRAWAL LEDGER INDEX */

  for (const item of withdrawals) {

    if (
      !record(item) ||
      typeof item.id !== "string" ||
      !item.id ||
      withdrawIndex.has(item.id)
    ) {
      fail("RECOVERY_WITHDRAW_ID_CONFLICT");
    }

        /* LSP WITHDRAW STATUS VALIDATION V1 */

    if (
      ![
        "pending",
        "processing",
        "approved",
        "rejected"
      ].includes(item.status)
    ) {
      fail("RECOVERY_INVALID_WITHDRAW_STATUS");
    }

    withdrawIndex.set(item.id, item);

  }

  /* VALIDATE WALLET RECOVERY EVIDENCE */

  for (const [uid, user] of Object.entries(users)) {

    if (!record(user) || !record(user.profile)) {
      fail("RECOVERY_INVALID_ACCOUNT");
    }

    const profile = user.profile;

/* LSP WITHDRAW LEGACY STARTUP V1 */

const holds = lspResolveWithdrawalHolds(
  uid,
  array(
    profile.withdrawHold,
    "RECOVERY_INVALID_HOLDS"
  ),
  withdrawIndex
);

    for (const hold of holds) {

      if (
        !record(hold) ||
        typeof hold.id !== "string" ||
        !hold.id ||
        holdIndex.has(hold.id)
      ) {
        fail("RECOVERY_HOLD_ID_CONFLICT");
      }

      holdIndex.set(hold.id, uid);

      /* LSP LEGACY WITHDRAW HOLD PROTECTION V1 */

      if (hold.request === undefined) {

        const legacyItem =
          withdrawIndex.get(hold.id);

        if (!legacyItem) {
          fail("RECOVERY_MISSING_WITHDRAW_LEDGER");
        }

        if (
          legacyItem.uid !== uid ||
          !positive(hold.amount) ||
          legacyItem.amount !== hold.amount
        ) {
          fail("RECOVERY_WITHDRAW_CONFLICT");
        }

        legacyHolds++;

        continue;

      }
      const request = hold.request;

      if (
        !record(request) ||
        request.id !== hold.id ||
        request.uid !== uid ||
        request.amount !== hold.amount ||
        !positive(hold.amount) ||
        !positive(request.createdAt)
      ) {
        fail("RECOVERY_HOLD_INVALID");
      }

      const item = withdrawIndex.get(hold.id);

      /*
       * Never recreate a payable request
       * from an ambiguous historical hold.
       */

      if (!item) {
        fail("RECOVERY_MISSING_WITHDRAW_LEDGER");
      }

      if (
        item.uid !== uid ||
        item.amount !== hold.amount ||
        JSON.stringify(item.bank) !==
          JSON.stringify(request.bank)
      ) {
        fail("RECOVERY_WITHDRAW_CONFLICT");
      }

    }

    const refunds = array(
      user.withdrawRefundRecords,
      "RECOVERY_INVALID_REFUNDS"
    );

    for (const refund of refunds) {

      if (
        !record(refund) ||
        typeof refund.id !== "string" ||
        !refund.id ||
        !positive(refund.amount) ||
        !positive(refund.createdAt) ||
        typeof refund.adminUid !== "string" ||
        !refund.adminUid ||
        refundIndex.has(refund.id)
      ) {
        fail("RECOVERY_REFUND_INVALID");
      }

      refundIndex.set(refund.id, uid);

      const item = withdrawIndex.get(refund.id);

      if (
        !item ||
        item.uid !== uid ||
        item.amount !== refund.amount
      ) {
        fail("RECOVERY_REFUND_CONFLICT");
      }

      if (item.status === "rejected") {
        continue;
      }

      if (
        !["pending", "processing"].includes(
          item.status
        )
      ) {
        fail("RECOVERY_REFUND_STATUS_CONFLICT");
      }

      item.status = "rejected";

      item.note =
        "Withdrawal refund recovered from committed wallet record.";

      item.handledBy = refund.adminUid;
      item.handledAt = refund.createdAt;

      withdrawRecovered++;

    }

    /* FIN041 - PAYMENT RECEIPT INDEX */

    const receipts =
      profile.creditedPaymentInvoices;

    if (receipts === undefined) continue;

    if (!record(receipts)) {
      fail("RECOVERY_INVALID_PAYMENT_RECEIPTS");
    }

    for (const [invoice, receipt] of
      Object.entries(receipts)) {

      if (
        !/^LSP[A-F0-9]{20}$/.test(invoice) ||
        !record(receipt) ||
        !positive(receipt.diamonds) ||
        !positive(receipt.at) ||
        invoiceIndex.has(invoice)
      ) {
        fail("RECOVERY_PAYMENT_RECEIPT_CONFLICT");
      }

      invoiceIndex.set(invoice, {
        uid,
        receipt
      });

      const providerId =
        receipt.providerTransactionId;

      if (providerId === undefined) {
        continue;
      }

      if (
        !validProviderId(providerId) ||
        providerIndex.has(providerId)
      ) {
        fail("RECOVERY_PROVIDER_ID_CONFLICT");
      }

      providerIndex.set(providerId, invoice);

    }

  }

  /* VALIDATE PAYMENT ORDER OWNERSHIP */

  const orderProviderIndex = new Map();

  for (const [invoice, order] of
    Object.entries(orders)) {

    if (
      !/^LSP[A-F0-9]{20}$/.test(invoice) ||
      !record(order)
    ) {
      fail("RECOVERY_INVALID_PAYMENT_ORDER");
    }

    const providerId =
      order.providerTransactionId;

    if (providerId !== undefined) {

      if (
        !validProviderId(providerId) ||
        orderProviderIndex.has(providerId)
      ) {
        fail("RECOVERY_ORDER_PROVIDER_CONFLICT");
      }

      orderProviderIndex.set(
        providerId,
        invoice
      );

      if (
        providerIndex.has(providerId) &&
        providerIndex.get(providerId) !== invoice
      ) {
        fail("RECOVERY_CROSS_PROVIDER_CONFLICT");
      }

    }

    if (
      order.status === "paid" &&
      !invoiceIndex.has(invoice)
    ) {
      fail("RECOVERY_PAID_RECEIPT_MISSING");
    }

  }

  /* RECONCILE COMMITTED PAYMENT RECEIPTS */

  for (const [invoice, evidence] of
    invoiceIndex) {

    const { uid, receipt } = evidence;

    if (!Object.hasOwn(orders, invoice)) {
      fail("RECOVERY_PAYMENT_ORDER_MISSING");
    }

    const order = orders[invoice];

    if (
      order.uid !== uid ||
      order.diamonds !== receipt.diamonds
    ) {
      fail("RECOVERY_PAYMENT_AMOUNT_CONFLICT");
    }

    const providerId =
      receipt.providerTransactionId;

    if (
      order.providerTransactionId !== undefined &&
      providerId !== undefined &&
      order.providerTransactionId !== providerId
    ) {
      fail("RECOVERY_PAYMENT_PROVIDER_MISMATCH");
    }

    if (
      providerId !== undefined &&
      orderProviderIndex.has(providerId) &&
      orderProviderIndex.get(providerId) !== invoice
    ) {
      fail("RECOVERY_PAYMENT_PROVIDER_REPLAY");
    }

    if (order.status === "paid") {
      continue;
    }

    if (
      order.status !== "pending" ||
      !validProviderId(providerId)
    ) {
      fail("RECOVERY_PAYMENT_MANUAL_REVIEW");
    }

    orders[invoice] = {
      ...order,
      status: "paid",
      paidAt: receipt.at,
      providerTransactionId: providerId
    };

    paymentRecovered++;

  }

  /* COMMIT ONLY AFTER VALIDATION */

  if (withdrawRecovered > 0) {

    saveWithdraws(withdrawals);

  }

  if (paymentRecovered > 0) {

    pgAtomicSave(
      PG_ORDERS_FILE,
      orders
    );

  }

  console.log(
    "[LSP FINANCIAL RECOVERY]",
    JSON.stringify({
      withdrawRecovered,
      paymentRecovered,
      legacyHolds,
      walletWrites: 0
    })
  );

  return {
    withdrawRecovered,
    paymentRecovered,
    legacyHolds
  };

}

/* LSP FINANCIAL RECOVERY STARTUP GATE V1 */

try {

  lspReconcileFinancialLedgers();

} catch (error) {

  console.error(
    "[LSP FINANCIAL RECOVERY] STARTUP_BLOCKED",
    error.message
  );

  process.exit(1);

}



server.listen(PORT, () => {

  /* ==========================================
     V1.3A.4E.2D
     START DTP RECOVERY ENGINE
  ========================================== */

  dtpRecoverInterruptedRounds();

  /* ==========================================
     START TIME RACE RECOVERY ENGINE
  ========================================== */

 timeRaceRecoverInterruptedRounds();

wheel8RecoverInterruptedRounds();

  /* ========================================
     STORAGE PERFORMANCE AUDIT V1.0A
  ======================================== */

 lspStorageAudit.start(USERS_FILE);

/* ==========================================
   STORAGE ENGINE V1.2A
   START RAM CACHE MONITOR
========================================== */

lspUsersCache.start();

/* ==========================================
   STORAGE ENGINE V1.3A.1
   START WRITE VERSION MONITOR
========================================== */

lspWriteVersion.start();

  console.log(
    `Server running on http://localhost:${PORT}`
  );


  /* ========================================
     DATABASE BACKUP SERVICE
  ======================================== */

/* ==========================================
   SOCIAL NOTIFICATION CLEANUP STARTUP
========================================== */

lspStartSocialNotificationCleanup();


securityDatabase.start();


  /* ========================================
     SECURITY MONITORING CENTER V2.0
  ======================================== */

  securityMonitor.start({

    edge: () => ({

      enforced: LSP_EDGE_REQUIRED

    }),

    firewall: () => ({

      ...securityFirewall.getStats(),

      status: "ACTIVE"

    }),

    auth: () =>
      securityAuth.getStats(),

    transaction: () =>
      securityTransaction.getStats(),

    database: () =>
      securityDatabase.getStats(),

    ids: () =>
      securityIDS.getStats(),

    sockets: () => ({

      connected:
        io.sockets.sockets.size

    })

  }).catch(() => {

    console.error(

      "[SECURITY MONITOR] Startup failed"

    );

  });

});


// ⏱ kiểm tra gian hết hạn mỗi 60 giây
setInterval(()=>{
  try{
    cleanupExpiredBooths();
  }catch(e){
    console.error("cleanupExpiredBooths error", e);
  }
}, 60 * 1000);





