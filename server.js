/* ==========================================
   LIVESTREAM PRO
   CRASH PROTECTION ENGINE V1.7
========================================== */

/* ==========================================
   WALLET AUTHORITY STARTUP GUARD V1.0
========================================== */

const lspWalletAuthority =
  require("./lsp-wallet-authority");

lspWalletAuthority.assertStartup();


/* ==========================================
   PROFILE AUTHORITY CUTOVER GUARD
   V21C.4
========================================== */

/* ==========================================
   ACCOUNT AUTHORITY CUTOVER GUARD
   V21D.3
========================================== */

if (

  [

    "LSP_PROFILE_SQL_READ_ENABLED",

    "LSP_PROFILE_SQL_WRITER_ENABLED",

    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED",

    "LSP_AUTH_SQL_ENABLED",

"LSP_AUTH_SQL_WRITER_ENABLED",

"LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED",


"LSP_ACCOUNT_CLOSURE_SQL_ENABLED",

"LSP_SOCIAL_SQL_ENABLED",

"LSP_CONTENT_SQL_ENABLED"



  ].some(

    key => process.env[key] === "true"

  )

) {

  throw new Error(

    "ACCOUNT_AUTHORITY_CUTOVER_NOT_READY"

  );

}
/* ==========================================
   PRODUCTION DIAMOND TRANSFER PROVIDER
   LAZY INITIALIZATION
========================================== */

let lspRuntimeTransferService = null;


/* ==========================================
   WHEEL8 PERSISTENT HISTORY PROVIDER
========================================== */

let lspWheel8HistoryService = null;

function getWheel8HistoryService() {

  if (!lspWheel8HistoryService) {

    const database =
      require("./lsp-database");

    const history =
      require("./lsp-wheel8-history-runtime");

    lspWheel8HistoryService =
      history.createHistoryRuntime(

        () => history.loadVerifiedArchive(
          database.getPool()
        )

      );

  }

  return lspWheel8HistoryService;

}



function getRuntimeTransferService() {

  const status = lspWalletAuthority.status();

  if (

    status.authority !== "POSTGRESQL" ||

    status.sqlAuthoritative !== true ||

    status.runtimeWriterEnabled !== true ||

    status.cutoverReady !== true

  ) {

    const error = new Error(

      "SQL_TRANSFER_AUTHORITY_NOT_READY"

    );

    error.code =

      "SQL_TRANSFER_AUTHORITY_NOT_READY";

    throw error;

  }

  if (!lspRuntimeTransferService) {

    const repository = require(

      "./lsp-runtime-transaction"

    ).createProductionRepository();

    const adapter = require(

      "./lsp-diamond-transfer-adapter"

    ).createAdapter(repository);

lspRuntimeTransferService = Object.freeze({

  repository,

  adapter,

  pk: require("./lsp-pk-runtime")
    .createPkRuntime(repository)

});

  }

  return lspRuntimeTransferService;

}

const fs = require("fs");

const USERS_FILE =
  "/opt/render/project/data/users.json";


const lspLife = {

  state: "starting",

  httpActive: 0

};


/* ==========================================
   SAFE LIFECYCLE LOGGER
========================================== */

function lspLifeLog(event, detail = {}) {

  try {

    fs.writeSync(

      2,

      "[LSP CRASH V1.7] " +

      JSON.stringify({

        event,

        at: new Date().toISOString(),

        ...detail

      }) + "\n"

    );

  } catch {}

}


/* ==========================================
   FATAL EXCEPTION MONITOR
========================================== */

process.on(
  "uncaughtExceptionMonitor",
  (_error, origin) => {

    lspLifeLog(

      "FATAL_EXCEPTION",

      { origin }

    );

  }
);


/* ==========================================
   DATABASE STRUCTURE VALIDATION
========================================== */

function lspAssertUsersObject(db) {

  if (

    !db ||

    typeof db !== "object" ||

    Array.isArray(db)

  ) {

    throw new Error(
      "INVALID_USERS_DATABASE"
    );

  }

}


/* ==========================================
   VERIFIED DATABASE READ
========================================== */

function lspReadUsersFile() {

  lspAssertJsonReadAllowed();

  const db = JSON.parse(

    fs.readFileSync(
      USERS_FILE,
      "utf8"
    )

  );

  lspAssertUsersObject(db);

  return db;

}


/* ==========================================
   FATAL STORAGE PROTECTION
========================================== */

function lspFatalStorage(stage, error) {

  lspLifeLog("STORAGE_FATAL", {

    stage,

    code:
      /^[A-Z0-9_]{1,40}$/.test(
        error?.code || ""
      )

        ? error.code

        : "INVALID_OR_UNAVAILABLE"

  });

  process.exit(1);

}


/* ==========================================
   DATABASE STARTUP PREFLIGHT
========================================== */

/* STARTUP STORAGE AUTHORITY V21F.11E.2 */

if (
  process.env.LSP_WALLET_AUTHORITY !== "POSTGRESQL"
) {

  try {

    const db = lspReadUsersFile();

    lspLifeLog("DATABASE_PREFLIGHT_OK", {

      authority: "JSON",

      accounts: Object.keys(db).length

    });

  } catch (error) {

    lspFatalStorage("startup", error);

  }

}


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







/* ==========================================
   LIVESTREAM PRO PERFORMANCE ENGINE V1.0
========================================== */

const lspPerformance =
  require("./lsp-performance");






// ================================
// 📜 WHEEL8 USER BET HISTORY
// ================================
const WHEEL8_USER_HISTORY_FILE =
"/opt/render/project/data/wheel8_user_history.json"


/* ==========================================
   GAME STORAGE FREEZE V21F.10B
========================================== */

function lspGameStorageFrozen() {

  return (

    process.env.LSP_LEGACY_GAMES_DISABLED === "true" ||

    process.env.LSP_MAINTENANCE === "true" ||

    process.env.LSP_WALLET_AUTHORITY === "POSTGRESQL" ||

    process.env.LSP_AUTH_SQL_ENABLED === "true" ||

    process.env.LSP_PROFILE_SQL_READ_ENABLED === "true"

  );

}


function loadWheel8UserHistory(){

  if (lspGameStorageFrozen()) return {};

try{

if(!fs.existsSync(WHEEL8_USER_HISTORY_FILE))
return {}

return JSON.parse(
fs.readFileSync(WHEEL8_USER_HISTORY_FILE,"utf8")
)

}catch(e){

console.error("❌ Load wheel8 user history failed",e)
return {}

}

}

function saveWheel8UserHistory(db){

  if (lspGameStorageFrozen()) {
  return;
}

try{

fs.writeFileSync(
WHEEL8_USER_HISTORY_FILE,
JSON.stringify(db,null,2)
)

}catch(e){

console.error("❌ Save wheel8 user history failed",e)

}

}



function getAdminWheel8Data(){

  const users =
    wheel8Round.bets.length > 0
      ? loadUsers()
      : {};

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

function loadWheel8Round(){

  if (lspGameStorageFrozen()) {

    return {
      dayTs: getTodayStartTsVN(),
      count: 0
    };

  }

try{

if(!fs.existsSync(WHEEL8_ROUND_FILE)){
return {
dayTs: getTodayStartTsVN(),
count: 0
}
}

return JSON.parse(
fs.readFileSync(WHEEL8_ROUND_FILE,"utf8")
)

}catch(e){

console.error("Load wheel8 round failed",e)

return {
dayTs: getTodayStartTsVN(),
count: 0
}

}

}

function saveWheel8Round(data){

if (lspGameStorageFrozen()) {
  return;
}  

try{

fs.writeFileSync(
WHEEL8_ROUND_FILE,
JSON.stringify(data,null,2)
)

}catch(e){
console.error("Save wheel8 round failed",e)
}

}

const WHEEL8_HISTORY_FILE =
"/opt/render/project/data/wheel8_history.json"

const MAX_WHEEL8_HISTORY = 500


function loadWheel8History(){

  if (lspGameStorageFrozen()) return [];

  try{
    if(!fs.existsSync(WHEEL8_HISTORY_FILE)) return []
    return JSON.parse(
      fs.readFileSync(WHEEL8_HISTORY_FILE,"utf8")
    )
  }catch(e){
    console.error("❌ Load wheel8 history failed",e)
    return []
  }
}

function saveWheel8History(list){

  if (lspGameStorageFrozen()) {
  return;
}


  try{
    fs.writeFileSync(
      WHEEL8_HISTORY_FILE,
      JSON.stringify(list,null,2)
    )
  }catch(e){
    console.error("❌ Save wheel8 history failed",e)
  }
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

/* ==========================================
   TIME RACE HISTORY AUTHORITY V21F.10F.1
========================================== */

function lspGameHistorySqlRequested() {

  return (
    process.env.LSP_WALLET_AUTHORITY === "POSTGRESQL" ||
    lspSqlAccountReadRequested() ||
    lspSqlTransferEnabled()
  );

}

async function lspGameHistoryAccountValid(identity) {

  if (
    !identity ||
    !lspSqlAccountReady() ||
    lspDeletionRunning ||
    lspLoginDeletionBlocked(identity.uid) ||
    lspSqlAuthMutationPending.has(identity.uid) ||
    typeof identity.authVersion !== "string"
  ) return false;

  const accounts =
    await lspReadSqlGiftAccounts([identity.uid]);

  return (

    accounts.get(identity.uid)?.auth_version
      === identity.authVersion &&

    lspSqlAccountReady() &&
    !lspDeletionRunning &&
    !lspLoginDeletionBlocked(identity.uid) &&
    !lspSqlAuthMutationPending.has(identity.uid)

  );

}



/* ==========================================
   SQL GAME HISTORY READER V21F.10A
========================================== */

async function lspReadSqlGameHistory(uid, game) {

  if (
    !lspSqlAccountReady() ||
    !lspValidLoginUid(uid) ||
    lspLoginDeletionBlocked(uid) ||
    lspSqlAuthMutationPending.has(uid)
  ) {
    throw new Error("GAME_HISTORY_UNAVAILABLE");
  }

  const fields = {

    dtp: "dtpHistory",

    "time-race": "timeRaceHistory"

  };

  if (!Object.hasOwn(fields, game)) {
    throw new Error("INVALID_GAME_HISTORY_TYPE");
  }

  const result = await require("./lsp-database").query(`

    SELECT receipt

    FROM lsp_runtime.operations

    WHERE actor_scope = $1

      AND request_id = 'game-history-v1'

      AND operation_type = 'legacy.game.history.archive'

  `, ["archive:game-history:" + uid]);

  if (!result.rowCount) {
    return [];
  }

  const receipt = result.rows[0].receipt;

  if (

    result.rowCount !== 1 ||

    receipt.ownerUid !== uid ||

    receipt.legacyImported !== true ||

    !Array.isArray(receipt[fields[game]])

  ) {

    throw new Error("GAME_HISTORY_INTEGRITY_ERROR");

  }

  return filterTimeRaceHistoryToday(
    receipt[fields[game]]
  );

}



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

const { uploadToR2 } = require("./r2");


/* ==========================================
   R2 MEDIA CLEANUP V3.1
========================================== */

const r2MediaCleanup =
  require("./r2-media-cleanup");

const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL || "";

/* ==========================================
   DATABASE ENGINE V3.0
   V21C.2 - PROFILE SQL PROVIDER
========================================== */

const lspProfileRuntime =
  require("./lsp-profile-runtime");

  /* ==========================================
   UNIFIED PROFILE AUTHORITY V21C.4
========================================== */

const lspProfileAuthority =
  require("./lsp-profile-authority");

const lspProfileProvider =

  lspProfileAuthority.createProfileProvider();

const lspProfileWriter =

  lspProfileAuthority.createProfileWriter(

    lspProfileProvider

  );

const LSP_PROFILE_SQL_WRITER_ENABLED =

  process.env.LSP_PROFILE_SQL_WRITER_ENABLED
    === "true";



const LSP_PROFILE_SQL_READ_ENABLED =

  process.env.LSP_PROFILE_SQL_READ_ENABLED
    === "true";

console.log(

  "[LSP PROFILE SQL]",

  {

    readEnabled:
      LSP_PROFILE_SQL_READ_ENABLED,

    productionWriterEnabled: false

  }

);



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


/* ==========================================
   LIVESTREAM PRO
   MEDIA UPLOAD MEMORY GUARD V1.5
========================================== */

const LSP_UPLOAD_MAX_ACTIVE = 4;

const LSP_UPLOAD_MAX_PER_UID = 2;

const lspUploadJobs = new Map();

const lspUploadCounters = {

  accepted: 0,

  rejectedBusy: 0,

  rejectedMemory: 0,

  succeeded: 0,

  failed: 0,

  aborted: 0,

  peakActive: 0

};


/* ==========================================
   DETECT SERVER RAM LIMIT
========================================== */

function lspUploadRamLimit() {

  const configured =
    Number(process.env.LSP_RAM_LIMIT_MB) *
    1024 * 1024;

  const constrained =
    process.constrainedMemory?.();

  const limits = [

    configured,

    constrained

  ].filter(

    n => Number.isFinite(n) && n > 0

  );

  return limits.length

    ? Math.min(...limits)

    : 0;

}


/* ==========================================
   GUARDED UPLOAD PIPELINE
========================================== */

function lspGuardedUpload(parser, handler) {

  return async (req, res, next) => {

    const uid = String(

      req.auth?.uid ||

      req.spiritUid ||

      ""

    );

    if (!uid) {

      return res.status(401).json({

        ok: false,

        error: "NOT_LOGIN"

      });

    }

    if (req.aborted || res.destroyed) return;


    /* ==========================================
       COUNT ACTIVE USER UPLOADS
    ========================================== */

    let perUid = 0;

    for (const job of lspUploadJobs.values()) {

      if (job.uid === uid) perUid++;

    }


    /* ==========================================
       RAM PRESSURE PROTECTION
    ========================================== */

    const limit = lspUploadRamLimit();

    const highMemory =

      limit > 0 &&

      process.memoryUsage.rss() >=
        limit * 0.75;

    if (highMemory) {

      lspUploadCounters.rejectedMemory++;

      res.set("Retry-After", "10");

      return res.status(503).json({

        ok: false,

        error: "UPLOAD_MEMORY_PRESSURE",

        message:
          "Server busy. Please try again later."

      });

    }


    /* ==========================================
       CONCURRENT UPLOAD PROTECTION
    ========================================== */

    if (

      lspUploadJobs.size >=
        LSP_UPLOAD_MAX_ACTIVE ||

      perUid >= LSP_UPLOAD_MAX_PER_UID

    ) {

      lspUploadCounters.rejectedBusy++;

      res.set("Retry-After", "5");

      return res.status(429).json({

        ok: false,

        error: "UPLOAD_BUSY",

        message:
          "Too many uploads. Please try again later."

      });

    }


    /* ==========================================
       RESERVE UPLOAD SLOT
    ========================================== */

    const token = Symbol();

    lspUploadJobs.set(token, {

      uid,

      startedAt: Date.now()

    });

    lspUploadCounters.accepted++;

    lspUploadCounters.peakActive = Math.max(

      lspUploadCounters.peakActive,

      lspUploadJobs.size

    );

    // Bảo vệ Account Deletion Engine
    lspDeletionAsyncInFlight++;

    let outcome = "failed";


    try {

      /* RECEIVE FILE */

      await new Promise((resolve, reject) => {

        parser(req, res, err =>

          err ? reject(err) : resolve()

        );

      });


      /* CLIENT DISCONNECTED */

      if (req.aborted || res.destroyed) {

        outcome = "aborted";

        return;

      }


      /* WAIT FOR R2 UPLOAD */

      await handler(req, res);


      outcome =

        req.aborted ||

        (
          res.destroyed &&
          !res.writableFinished
        )

          ? "aborted"

          : res.statusCode >= 200 &&
            res.statusCode < 300

            ? "succeeded"

            : "failed";


    } catch (err) {

      if (

        req.aborted ||

        (
          res.destroyed &&
          !res.writableFinished
        )

      ) {

        outcome = "aborted";

      } else {

        next(err);

      }


    } finally {

      /* ==========================================
         RELEASE UPLOAD RESOURCES
      ========================================== */

      delete req.file;

      lspUploadJobs.delete(token);

      lspDeletionAsyncInFlight--;

      lspUploadCounters[outcome]++;

    }

  };

}


/* ==========================================
   MEDIA UPLOAD STATISTICS V1.5
========================================== */

function lspUploadStats() {

  let oldestMs = 0;

  const now = Date.now();

  for (const job of lspUploadJobs.values()) {

    oldestMs = Math.max(

      oldestMs,

      now - job.startedAt

    );

  }

  return {

    ...lspUploadCounters,

    active:
      lspUploadJobs.size,

    maxActive:
      LSP_UPLOAD_MAX_ACTIVE,

    maxPerUid:
      LSP_UPLOAD_MAX_PER_UID,

    oldestMs,

    rssMB:

      Math.round(

        process.memoryUsage.rss() /
        1048576 * 10

      ) / 10

  };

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

/* CONTENT STORAGE ISOLATION V21F.11F.3 */

function lspContentStorageSqlSelected() {

  return (
    process.env.LSP_WALLET_AUTHORITY === "POSTGRESQL" ||
    process.env.LSP_CONTENT_SQL_ENABLED === "true" ||
    process.env.LSP_AUTH_SQL_ENABLED === "true" ||
    process.env.LSP_PROFILE_SQL_READ_ENABLED === "true" ||
    lspWalletAuthority.status().sqlAuthoritative === true
  );

}

function loadInbox(){

  if (lspContentStorageSqlSelected()) {
    throw new Error("LEGACY_INBOX_READ_BLOCKED");
  }
  try{
    if(!fs.existsSync(INBOX_FILE)) return {};
    const raw = fs.readFileSync(INBOX_FILE,"utf8");
    if(!raw.trim()) return {};
    return JSON.parse(raw);
  }catch(e){
    console.error("❌ Inbox JSON corrupted → reset", e.message);
    return {};
  }
}










const MARKET_FILE = "/opt/render/project/data/market_booths.json";


/* ==========================================
   MARKET RENTAL POLICY V21F.8A
========================================== */

const LSP_MARKET_RENT_PLANS = Object.freeze({

  7: 1000,

  30: 3500,

  90: 9000

});

function lspValidMarketRent(days, price, trial = false) {

  if (
    !Number.isSafeInteger(days) ||
    days < 1 ||
    days > 180 ||
    !Number.isSafeInteger(price)
  ) {
    return false;
  }

  if (trial === true) {
    return days === 30 && price === 0;
  }

  return (

    price > 0 &&

    (
      price === LSP_MARKET_RENT_PLANS[days] ||
      price === days * 150
    )

  );

}

function lspMarketSqlRequested() {

  return (
    lspSqlAccountReadRequested() ||
    lspSqlTransferEnabled()
  );

}

/* ==========================================
   MARKET LEGACY STORAGE GUARD
   V21F.8C.3
========================================== */

function loadMarket() {

  if (lspMarketSqlRequested()) {

    throw new Error(
      "LEGACY_MARKET_READ_FORBIDDEN"
    );

  }

  if (!fs.existsSync(MARKET_FILE)) {
    return {};
  }

  return JSON.parse(
    fs.readFileSync(MARKET_FILE, "utf8")
  );

}

function saveMarket(db) {

  if (lspMarketSqlRequested()) {

    throw new Error(
      "LEGACY_MARKET_WRITE_FORBIDDEN"
    );

  }

  fs.writeFileSync(
    MARKET_FILE,
    JSON.stringify(db, null, 2)
  );

}


// 🔒 HELPER: CHẶN MỌI HÀNH ĐỘNG KHI BOOTH BỊ KHOÁ
function blockIfBoothLockedById(boothId, uid) {
  if (!boothId || !uid) return false;

  const market = loadMarket();
  const booth = market[boothId];
  if (!booth) return false;

  const users = loadUsers();
  const me = users[uid];
  const isAdmin = me?.role === "admin";

  return booth.locked && !isAdmin;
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



function cleanupExpiredBooths() {

  // Preserve the migration snapshot.
  if (
    LSP_MAINTENANCE ||
    lspMarketSqlRequested()
  ) {
    return;
  }

  const market = loadMarket();

  let changed = false;

  const now = Date.now();

  for (const [id, booth] of Object.entries(market)) {

    if (!booth) continue;

    if (
      !booth.expireAt ||
      booth.expireAt >= now
    ) {
      continue;
    }

    // Never delete historical or unresolved orders.
    if (
      booth.orders != null &&
      (
        !Array.isArray(booth.orders) ||
        booth.orders.length > 0
      )
    ) {
      continue;
    }

    market[id] = null;

    changed = true;

  }

  if (changed) {
    saveMarket(market);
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


function saveInbox(db){

  if (lspContentStorageSqlSelected()) {
    throw new Error("LEGACY_INBOX_WRITE_BLOCKED");
  }
  fs.writeFileSync(INBOX_FILE, JSON.stringify(db,null,2));
}

let userInbox = new Map(Object.entries(
  lspContentStorageSqlSelected() ? {} : loadInbox()
));


/* ==========================================
   UNIFIED NOTIFICATION REPOSITORY
   V21E.6C.3
========================================== */

function lspAppendLegacyNotification(uid, payload) {

  // Never write legacy inbox under SQL authority.
  if (
    lspContentSqlRequested() ||
    lspSqlAccountReadRequested()
  ) {

    console.error(
      "[NOTIFICATION] SQL_RUNTIME_REQUIRED"
    );

    return false;

  }

  if (
    !lspValidLoginUid(uid) ||
    lspLoginDeletionBlocked(uid) ||
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    typeof payload.type !== "string" ||
    typeof payload.text !== "string"
  ) {

    return false;

  }

  const previous = userInbox.get(uid);

  const notification = {

    ...payload,

    time: payload.time ?? payload.ts ?? Date.now(),

    read: false,

    seen: false

  };

  const updated = [

    notification,

    ...(Array.isArray(previous) ? previous : [])

  ];

  userInbox.set(uid, updated);

  try {

    saveInbox(
      Object.fromEntries(userInbox)
    );

    return true;

  } catch (error) {

    if (previous === undefined) {

      userInbox.delete(uid);

    } else {

      userInbox.set(uid, previous);

    }

    console.error(
      "[NOTIFICATION] PERSISTENCE_FAILED",
      error.code || error.name
    );

    return false;

  }

}






function loadLiveState() {
  try {
    if (!fs.existsSync(LIVE_STATE_FILE)) return {};
    return JSON.parse(fs.readFileSync(LIVE_STATE_FILE, "utf8"));
  } catch {
    return {};
  }
}

function saveLiveState(state) {
  try {
    fs.writeFileSync(LIVE_STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) {
    console.error("Save live state failed:", e);
  }
}

function loadSocial(){

  if (lspContentStorageSqlSelected()) {
    throw new Error("LEGACY_SOCIAL_READ_BLOCKED");
  }
  try{
    if(!fs.existsSync(SOCIAL_FILE)) return [];
    return JSON.parse(fs.readFileSync(SOCIAL_FILE,"utf8"));
  }catch(e){
    console.error("Load social failed",e);
    return [];
  }
}


function saveSocial() {

  if (lspContentStorageSqlSelected()) {
    throw new Error("LEGACY_SOCIAL_WRITE_BLOCKED");
  }
  try {
    fs.writeFileSync(
      SOCIAL_FILE,
      JSON.stringify(lpPosts, null, 2)
    );
    return true;

  } catch (error) {
    console.error("Save social failed", error);
    return false;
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

console.log("[LSP DOMAIN] Primary:", LSP_PUBLIC_URL);
console.log("[LSP DOMAIN] Allowed:", [...LSP_ALLOWED_ORIGINS]);




const app = express();
const server = http.createServer(app);


/* ==========================================
   RENDER HEALTH CHECK V1.7
========================================== */

app.get("/healthz", (req, res) => {

  res.set(
    "Cache-Control",
    "no-store"
  );

  const ready =
    lspLife.state === "ready";

  return res

    .status(ready ? 200 : 503)

    .send(ready ? "OK" : "NOT_READY");

});

/* ==========================================
   HTTP PERFORMANCE MONITOR
========================================== */

app.use(
  "/api",
  lspPerformance.http
);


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



securityFirewall.installHttp(app, {
  allowedOrigins: [...LSP_ALLOWED_ORIGINS],
  getClientIp: lspGetClientIp
});





console.log(
  "[EDGE SECURITY]",
  LSP_EDGE_REQUIRED
    ? "ENFORCED"
    : "TEST MODE"
);



console.log("[FIREWALL] HTTP protection enabled");


/* ==========================================
   HTTP DRAIN PROTECTION V1.7
========================================== */

app.use((req, res, next) => {

  if (lspLife.state !== "ready") {

    res.set(
      "Cache-Control",
      "no-store"
    );

    res.set(
      "Retry-After",
      "10"
    );

    return res.status(503).json({

      ok: false,

      ready: false,

      maintenance: false,

      error: "SERVER_UNAVAILABLE"

    });

  }


  /* TRACK ACTIVE REQUESTS */

  lspLife.httpActive++;

  let released = false;


  function release() {

    if (released) return;

    released = true;

    lspLife.httpActive--;

  }


  res.once(
    "finish",
    release
  );

  res.once(
    "close",
    release
  );

  next();

});


/* ==========================================
   SOCKET.IO - DOMAIN CONFIGURATION
========================================== */

/* ==========================================
   SECURE SOCKET.IO SERVER
========================================== */

const io = new Server(server, {

  cors: {
    origin: [...LSP_ALLOWED_ORIGINS],
    methods: ["GET", "POST"]
  },

  // Maximum incoming message: 1 MB
  maxHttpBufferSize: 1024 * 1024,

  pingInterval: 20000,
pingTimeout: 45000,

allowRequest: (req, callback) => {

  /* LSP CONNECTION ADMISSION V1.7 */

if (

  lspLife.state !== "ready" ||

  LSP_MAINTENANCE

) {

  return callback(
    "SERVER_UNAVAILABLE",
    false
  );

}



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
    !origin ||
    isLspAllowedOrigin(origin);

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

  next();

});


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

const lspTopupNoticeCooldown = new Map();
/* ==========================================
   LIVESTREAM PRO
   CONNECTION MONITOR V1.6
========================================== */

const lspConnectionCounters = {

  opened: 0,

  authenticated: 0,

  pingTimeout: 0,

  transportClose: 0,

  transportError: 0,

  serverDisconnect: 0,

  clientDisconnect: 0,

  other: 0

};


io.on("connection", socket => {

  lspConnectionCounters.opened++;


  /* ==========================================
   SOCKET DRAIN PROTECTION V1.7
========================================== */

socket.use((packet, next) => {

  if (

    lspLife.state === "ready" &&

    !LSP_MAINTENANCE

  ) {

    return next();

  }


  const ack =
    packet[packet.length - 1];


  if (typeof ack === "function") {

    ack({

      ok: false,

      error: "SERVER_UNAVAILABLE"

    });

  }


  return next(

    new Error("SERVER_UNAVAILABLE")

  );

});

  if (socket.data.authenticated === true) {

    lspConnectionCounters.authenticated++;

  }


  socket.once("disconnect", reason => {

    switch (reason) {

      case "ping timeout":

        lspConnectionCounters.pingTimeout++;

        break;


      case "transport close":

        lspConnectionCounters.transportClose++;

        break;


      case "transport error":

        lspConnectionCounters.transportError++;

        break;


      case "server namespace disconnect":

        lspConnectionCounters.serverDisconnect++;

        break;


      case "client namespace disconnect":

        lspConnectionCounters.clientDisconnect++;

        break;


      default:

        lspConnectionCounters.other++;

    }

  });

});


/* =========================================
   WHEEL8 - DAILY USER BET HISTORY
   RESET AT 00:00 VIETNAM TIME
========================================= */

let wheel8HistoryDayTs = null;

function cleanWheel8UserHistory(forceSave = false) {


  if (lspGameStorageFrozen()) {
  return;
}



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

  wheel8UserHistory = cleanedHistory;
  wheel8HistoryDayTs = todayStart;

  // Lưu dữ liệu đã được làm sạch
  if (changed || forceSave) {
    saveWheel8UserHistory(wheel8UserHistory);
  }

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
  cleanWheel8UserHistory();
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





function createWheel8Round(){


/* ==========================================
   WHEEL8 PAUSED ROUND V21F.10B
========================================== */

if (lspGameStorageFrozen()) {

  return {
    id: wheel8RoundCounter,
    startAt: 0,
    endAt: 0,
    paused: true,
    bets: [],
    slotPool: [0,0,0,0,0,0,0,0],
    hotSlot: null,
    hotSlotEmitted: false,
    finalStop: null,

    secret: {
      slot: null,
      multiplier: null,
      hash: null
    }
  };

}

  const todayStart = getTodayStartTsVN()

  // 🔥 nếu qua ngày → chỉ đánh dấu (KHÔNG reset ngay)
  if(todayStart !== wheel8RoundDayTs){
    wheel8NeedReset = true
  }

  // 🔥 nếu cần reset → reset TRƯỚC khi tạo round mới
  if(wheel8NeedReset){

    console.log("🌅 RESET AFTER ROUND FINISH")

    wheel8RoundCounter = 0
    wheel8RoundDayTs = todayStart
    wheel8NeedReset = false

    saveWheel8Round({
      dayTs: wheel8RoundDayTs,
      count: wheel8RoundCounter
    })
  }

  // 🔢 TĂNG ROUND
  wheel8RoundCounter++


const round = {
  id: wheel8RoundCounter,
  startAt: Date.now(),
  endAt: Date.now() + 35000,
  bets: [],
  slotPool: [0,0,0,0,0,0,0,0],

  // Chọn ngẫu nhiên một slot chỉ để hiển thị lửa
  hotSlot: crypto.randomInt(1, 9),

  hotSlotEmitted: false
};



  
  // 🔐 SECRET
  const result = pickWheel8()

  round.secret = {
    slot: result.slot,
    multiplier: result.multiplier,
    hash: crypto
      .createHash("sha256")
      .update(round.id + ":" + result.slot + ":" + result.multiplier)
      .digest("hex")
  }

  // 🔔 ADMIN
 emitWheel8Admin("admin-wheel8-secret", {
    roundId: round.id,
    slot: round.secret.slot,
    multiplier: round.secret.multiplier,
    hash: round.secret.hash,
    endAt: round.endAt
  })

  saveWheel8Round({
    dayTs: wheel8RoundDayTs,
    count: wheel8RoundCounter
  })

  return round
}

let wheel8Round = createWheel8Round()

let lastWheel8Result = null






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

  if (lspLegacyGameBlocked()) return;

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
   LEGACY GAME AUTHORITY GUARD V21F.10A
========================================== */

function lspLegacyGameBlocked() {

  return (

    lspGameStorageFrozen() ||

    lspLife.state !== "ready" ||

    lspDeletionRunning

  );

}


// Thanh toán một lời mời nhân đôi
function settleWheel8Double(uid, action) {


  if (lspLegacyGameBlocked()) {

  return {
    ok: false,
    message: "Wheel8 reward migration required",
    code: "WHEEL8_DOUBLE_SQL_NOT_READY"
  };

}


  const users = loadUsers();
  const user = users[uid];

  if (!user?.profile) {
    return { ok: false, message: "Account not found" };
  }

  const offer = user.wheel8DoubleOffer;

  if (!offer || offer.status !== "pending") {
    return { ok: false, message: "No pending reward" };
  }

  if (!["keep", "red", "black"].includes(action)) {
    return { ok: false, message: "Invalid selection" };
  }

  const profit = Math.floor(Number(offer.profit));

  if (!Number.isSafeInteger(profit) || profit <= 0) {
    return { ok: false, message: "Invalid reward" };
  }

  // Hết thời gian thì tự động giữ phần lãi
  if (Date.now() >= offer.expiresAt) {
    action = "keep";
  }

  let color = null;
  let win = false;
  let reward = profit;

  if (action !== "keep") {
    color = crypto.randomInt(2) === 0
      ? "red"
      : "black";

    win = action === color;
    reward = win ? profit * 2 : 0;
  }

  if (!Number.isSafeInteger(reward)) {
    return { ok: false, message: "Reward exceeds limit" };
  }

  const balance = Number(user.profile.coins || 0);

  if (!Number.isSafeInteger(balance) ||
      !Number.isSafeInteger(balance + reward)) {
    return { ok: false, message: "Invalid balance" };
  }

  user.profile.coins = balance + reward;

  offer.status = "completed";
  offer.action = action;
  offer.color = color;
  offer.win = win;
  offer.reward = reward;
  offer.completedAt = Date.now();

  saveUsers(users);
  emitCoinUpdate(uid, users);

  const result = {
    ok: true,
    roundId: offer.roundId,
    action,
    color,
    win,
    profit,
    reward
  };

  emitToUser(uid, "wheel8-double-result", result);

  return result;
}

// WHEEL8 LEGACY REWARD WORKER GUARD
// V21F.10E.4

setInterval(() => {

  if (lspLegacyGameBlocked()) return;

  const users = loadUsers();

  const expired = [];

  for (const [uid, user] of Object.entries(users)) {
    const offer = user?.wheel8DoubleOffer;

    if (
      offer?.status === "pending" &&
      Date.now() >= offer.expiresAt
    ) {
      expired.push(uid);
    }
  }

  for (const uid of expired) {
    settleWheel8Double(uid, "keep");
  }
}, 15000);



// ================================
// WHEEL8 AUTO ROUND - V1.4
// ================================
setInterval(()=>{

  if (lspLegacyGameBlocked()) return;

  

const users =
  wheel8Round.bets.length > 0
    ? loadUsers()
    : {};


// ==========================================
// USE PREPARED RESULT
// ==========================================

// Dự phòng khi timer bị trễ
if (!wheel8Round.finalStop) {
  w8PrepareFinalStop(wheel8Round);
}

const {
  winSlots,
  multiplier,
  specialEvent
} = wheel8Round.finalStop;

const resultSlot = winSlots[0] || 1;



// =======================
// 💰 PAYOUT
// =======================

wheel8Round.bets.forEach(o=>{

const me = users[o.uid]
if(!me?.profile) return

let win = 0

if(winSlots.includes(o.slot)){

  // lấy multiplier theo slot
  const slotMulti = WHEEL8_SLOTS[o.slot-1].m

  win = o.bet * slotMulti

 

}

// =====================
// 📜 SAVE USER HISTORY
// =====================

if(!wheel8UserHistory[o.uid])
wheel8UserHistory[o.uid] = []

wheel8UserHistory[o.uid].unshift({
roundId: wheel8Round.id,
slot: o.slot,
bet: o.bet,
multiplier: multiplier,
win: win,
winSlot: resultSlot,
event: specialEvent
  ? (winSlots.includes(1) ? "x5-all" : "x45-all")
  : null,
ts: Number(wheel8Round.startAt) || Date.now()
})


// ===========================
// 🔒 GIỮ 50 ROUND GẦN NHẤT
// ===========================

const roundMap = {}

wheel8UserHistory[o.uid].forEach(r=>{

if(!roundMap[r.roundId]){
roundMap[r.roundId] = []
}

roundMap[r.roundId].push(r)

})

const roundIds =
Object.keys(roundMap)
.sort((a,b)=>{

const ta = roundMap[a][0]?.ts || 0
const tb = roundMap[b][0]?.ts || 0

return tb - ta

})
.slice(0,50)

const newHistory = []

roundIds.forEach(id=>{
newHistory.push(...roundMap[id])
})

wheel8UserHistory[o.uid] = newHistory

})




// ==========================================
// DOUBLE REWARD - SETTLE ROUND PAYOUT
// ==========================================

const wheel8Totals = new Map();
const wheel8NewOffers = [];

for (const betEntry of wheel8Round.bets) {
  const uid = betEntry.uid;

  if (!wheel8Totals.has(uid)) {
    wheel8Totals.set(uid, {
      totalBet: 0,
      totalWin: 0
    });
  }

  const item = wheel8Totals.get(uid);

  item.totalBet += betEntry.bet;

  if (winSlots.includes(betEntry.slot)) {
    item.totalWin +=
      betEntry.bet * WHEEL8_SLOTS[betEntry.slot - 1].m;
  }
}

for (const [uid, totals] of wheel8Totals) {
  const user = users[uid];
  if (!user?.profile) continue;

  const previous = user.wheel8DoubleOffer;

  // Bảo vệ lời mời cũ chưa xử lý:
  // tự động nhận phần lãi trước khi tạo lời mời mới.
  if (previous?.status === "pending") {
    user.profile.coins += previous.profit;
    previous.status = "completed";
    previous.action = "keep";
    previous.reward = previous.profit;
    previous.completedAt = Date.now();
  }

  const profit = totals.totalWin - totals.totalBet;

  if (profit > 0) {
    // Chỉ trả phần vốn trước, giữ lãi chờ quyết định
    user.profile.coins += totals.totalBet;

    user.wheel8DoubleOffer = {
      roundId: wheel8Round.id,
      profit,
      totalBet: totals.totalBet,
      totalWin: totals.totalWin,
      expiresAt: Date.now() + W8_DOUBLE_TIMEOUT,
      status: "pending"
    };

    wheel8NewOffers.push({
      uid,
      offer: user.wheel8DoubleOffer
    });
  } else {
    // Không có lãi: thanh toán bình thường
    user.profile.coins += totals.totalWin;
  }
}


// 💾 LƯU LỊCH SỬ CHỈ TRONG NGÀY
cleanWheel8UserHistory(true)


/* ==========================================
   SKIP EMPTY DATABASE WRITE V1.4
========================================== */

if (wheel8Round.bets.length > 0) {

  saveUsers(users);

}

// Thông báo riêng cho từng người chơi có lãi
for (const item of wheel8NewOffers) {
  emitToUser(item.uid, "wheel8-double-offer", {
    roundId: item.offer.roundId,
    profit: item.offer.profit,
    expiresAt: item.offer.expiresAt
  });
}

// =======================
// 💎 REALTIME COIN UPDATE
// =======================

/* ==========================================
   WHEEL8 - DEDUPLICATED WALLET SYNC
========================================== */

for (
  const playerUid of new Set(
    wheel8Round.bets.map(o => o.uid)
  )
) {

  emitCoinUpdate(playerUid, users);

}


// =======================
// 🏆 TOP WINNERS
// =======================

const winMap = {}

wheel8Round.bets.forEach(o=>{

  let win = 0

  if(winSlots.includes(o.slot)){
    const slotMulti = WHEEL8_SLOTS[o.slot-1].m
    win = o.bet * slotMulti
  }

if(win > 0){

const user = users[o.uid]

let displayName = "???"

if(user?.profile?.showTopName){
  displayName = user.profile.name
}

if(!winMap[o.uid]){
  winMap[o.uid] = {
    uid:o.uid,
    name:displayName,
    win:0
  }
}

    winMap[o.uid].win += win
  }

})


// =======================
// 🤖 BOT CONFIG
// =======================

const botNames = [
  "???","???","???",
  "???","???","???"
]

function fakeWin(winSlots){

  let totalWin = 0

  // 🔥 detect event (multi-slot)
  const isEvent = winSlots.length > 1

  // =========================
  // 🎯 EVENT → cược nhiều slot
  // =========================
  if(isEvent){

    const betCount = Math.floor(Math.random()*3) + 2 // 2 → 4 slot

    for(let i=0;i<betCount;i++){

      const slotIndex =
        Math.floor(Math.random()*WHEEL8_SLOTS.length) + 1

      const slot = WHEEL8_SLOTS[slotIndex-1]
      const m = slot.m

      let betList

      if(m === 5){
        betList = [500,600,700,800,900,1000,1100,1200,1300,1400,1500,1600,1700,1800,1900,2000,2100,2200,2300,2400,2500,2600,2700,2800,2900,3000,3100,3200,3300,3400,3500,3600,3700,3800,3900,4000,4500,5000,5500,6000]
      }
      else if(m === 10 || m === 15){
        betList = [800,900,1000,1100,1200,1300,1400,1500,1600,1700,1800,1900,2000,2100,2200,2300,2400,2500,2600,2700,2800,2900,3000]
      }
      else if(m === 25){
        betList = [400,500,600,700,800,900,1000,1100,1200,1300,1400,1500,1600,1700,1800,1900,2000]
      }
      else if(m === 45){
        betList = [200,300,400,500,600,700,800,900,1000,1100,1200,1300,1400,1500]
      }
      else{
        betList = [500,600,700,800,900,1000]
      }

      const bet =
        betList[Math.floor(Math.random()*betList.length)]

      if(winSlots.includes(slotIndex)){
        totalWin += bet * m
      }

    }

  }

  // =========================
  // 🎯 NORMAL → chỉ 1 slot
  // =========================
  else{

    const slotIndex = winSlots[0]

    const slot = WHEEL8_SLOTS[slotIndex-1]
    const m = slot.m

    let betList

      if(m === 5){
        betList = [500,600,700,800,900,1000,1100,1200,1300,1400,1500,1600,1700,1800,1900,2000,2100,2200,2300,2400,2500,2600,2700,2800,2900,3000,3500,4000,4500,5000,5500,6000]
      }
      else if(m === 10 || m === 15){
        betList = [800,900,1000,1100,1200,1300,1400,1500,1600,1700,1800,1900,2000,2100,2200,2300,2400,2500,2600,2700,2800,2900,3000]
      }
      else if(m === 25){
        betList = [400,500,600,700,800,900,1000,1100,1200,1300,1400,1500,1600,1700,1800,1900,2000]
      }
      else if(m === 45){
        betList = [200,300,400,500,600,700,800,900,1000,1100,1200,1300,1400,1500]
      }
      else{
        betList = [500,600,700,800,900,1000]
      }

    const bet =
      betList[Math.floor(Math.random()*betList.length)]

    totalWin = bet * m
  }


  // 🔒 đảm bảo luôn có win
  if(totalWin === 0){
    return fakeWin(winSlots)
  }

  // 🔥 variance (top 1)
  if(Math.random() < 0.3){
    totalWin *= 2
  }

  return totalWin
}

// =======================
// 🤖 CREATE BOT FIRST
// ALLOW DUPLICATE WIN VALUES
// =======================

let botTop = []

while(botTop.length < 5){

  const win = fakeWin(winSlots)

  botTop.push({
    uid: "bot_" + Math.random(),
    name: botNames[Math.floor(Math.random()*botNames.length)],
    win,
    fake: true
  })

}


// =======================
// 🧑 PLAYER LIST
// =======================

let playerList = Object.values(winMap)


// =======================
// 🔥 MERGE LOGIC
// =======================

// 🔥 ghép bot trước
let merged = [...botTop]

// 🔥 chỉ add player nếu đủ mạnh
playerList.forEach(p=>{

  // nếu player thắng > bot yếu nhất → cho vào
  const minBotWin = Math.min(...merged.map(x=>x.win))

  if(p.win > minBotWin){
    merged.push(p)
  }

})


// =======================
// 🔥 SORT FINAL
// =======================

merged.sort((a,b)=>b.win - a.win)

const topWinners = merged.slice(0,5)

// =======================
// 🎡 EMIT RESULT
// =======================

lastWheel8Result = {
  slot: resultSlot,
  slots: winSlots,
  multiplier: multiplier,
  event: specialEvent
    ? (winSlots.includes(1) ? "x5-all" : "x45-all")
    : null,
  top: topWinners
}

io.emit("wheel8-result", lastWheel8Result)


// =======================
// 📜 SAVE HISTORY
// =======================

wheel8History.unshift({
  roundId: wheel8Round.id,
  slot: resultSlot,
  multi: multiplier,
  ts: Date.now(),
  slots: winSlots,
  event: specialEvent
    ? (winSlots.includes(1) ? "x5-all" : "x45-all")
    : null,

  // lưu top 3 của phiên vào lịch sử
  topWinners: topWinners
})

if(wheel8History.length > MAX_WHEEL8_HISTORY){
wheel8History.pop()
}

saveWheel8History(wheel8History)


io.emit("wheel8-history",wheel8History)


// =======================
// 🔄 NEW ROUND
// =======================

// 🔥 CHECK QUA NGÀY SAU KHI KẾT THÚC ROUND
const todayStart = getTodayStartTsVN()

if(todayStart !== wheel8RoundDayTs){
  wheel8NeedReset = true
}


wheel8Round = createWheel8Round()



saveWheel8Round({
dayTs: wheel8RoundDayTs,
count: wheel8RoundCounter
})



// gửi thông tin round mới
io.emit("wheel8-round-info",{
  roundId: wheel8Round.id,
  endAt: wheel8Round.endAt
})



io.emit("wheel8-pool-update",wheel8Round.slotPool)

io.emit("wheel8-round-new",{
roundId: wheel8Round.id
})


// 🎯 gửi gợi ý sau 5 giây
setTimeout(()=>{

  if (lspLegacyGameBlocked()) return;

  const prediction = generateWheel8Prediction()

  io.emit("wheel8-prediction",{
    slots: prediction
  })

},5000)


emitWheel8Admin("admin-wheel8-bets-update", getAdminWheel8Data())

},35000)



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


function getAdminDtpBetList(){

  const users =
    dtpRound.bets.length > 0
      ? loadUsers()
      : {};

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



function emitAdminDtpBets() {

  emitToDtpAdmins(
    "admin-dtp-bets-update",
    {
      round: dtpRound.id,
      pool: getDtpPool(),
      bets: getAdminDtpBetList()
    }
  );

}



setInterval(()=>{

  if (lspLegacyGameBlocked()) return;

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

  if (lspGameStorageFrozen()) return [];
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

if (lspGameStorageFrozen()) {
  return;
}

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

  if (lspGameStorageFrozen()) {
    return {
      dayTs: getTodayStartTsVN(),
      count: 0
    };
  }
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

if (lspGameStorageFrozen()) {
  return;
}

  fs.writeFileSync(
    DTP_ROUND_FILE,
    JSON.stringify(data,null,2)
  );
}



/* ==========================================
   DTP SQL SERVICE BRIDGE V21F.10D.2
========================================== */

let lspDtpSqlService = null;


/* ==========================================
   DTP SQL SOCKET CONTROLLER V21F.10D.3
========================================== */

function lspDtpSqlRequested() {

  return (

    process.env.LSP_DTP_SQL_ENABLED === "true" ||

    lspSqlAccountReadRequested() ||

    lspSqlTransferEnabled()

  );

}

function lspDtpSessionValid(socket, identity) {

  const latest =
    lspVerifiedSocketIdentity(socket);

  return Boolean(

    identity &&

    lspDtpSqlReady() &&

    socket.connected &&

    latest?.uid === identity.uid &&

    latest.sessionId === identity.sessionId &&

    latest.authVersion === identity.authVersion &&

    !lspLoginDeletionBlocked(identity.uid) &&

    !lspSqlAuthMutationPending.has(identity.uid)

  );

}

async function lspDtpAuthorized(socket, identity) {

  if (!lspDtpSessionValid(socket, identity)) {
    return false;
  }

  const accounts = await lspReadSqlGiftAccounts([
    identity.uid
  ]);

  return (

    accounts.get(identity.uid)?.auth_version ===
      identity.authVersion &&

    lspDtpSessionValid(socket, identity)

  );

}


/* READ STATE */

async function lspHandleDtpSqlState(socket, ack) {

  if (typeof ack !== "function") return;

  if (!lspDtpSqlRequested()) {

    return ack({
      ok: true,
      mode: "legacy"
    });

  }

  const identity =
    lspVerifiedSocketIdentity(socket);

  try {

    if (!await lspDtpAuthorized(socket, identity)) {
      throw new Error("DTP_AUTHORIZATION_DENIED");
    }

    const result = await lspRunSqlTransfer(
      async service => {

        const runtime =
          service.repository.dtpRuntime;

        if (!runtime) {
          throw new Error("DTP_REPOSITORY_NOT_READY");
        }

return runtime.getDtpSnapshot(
  identity.uid
);

      }
    );

    if (!await lspDtpAuthorized(socket, identity)) {
      throw new Error("DTP_SESSION_CHANGED");
    }

    return ack({

      ok: true,

      mode: "sql",

      viewerUid: identity.uid,

      ...result

    });

  } catch (error) {

    return ack({

      ok: false,

      mode: "sql",

      error: "DTP_STATE_UNAVAILABLE"

    });

  }

}


/* ATOMIC RESERVATION */

async function lspHandleDtpSqlReserve(
  socket,
  data,
  ack
) {

  if (typeof ack !== "function") return;

  const identity =
    lspVerifiedSocketIdentity(socket);

  const requestId = data?.requestId;

  const reply = payload => ack({

    requestId,

    viewerUid: identity?.uid || null,

    ...payload

  });

  if (

    !identity ||

    data?.expectedActorUid !== identity.uid ||

    !lspDtpSessionValid(socket, identity)

  ) {

    return reply({

      ok: false,

      confirmed: false,

      error: "DTP_SESSION_UNAVAILABLE"

    });

  }

  if (

    !["dragon", "tiger", "phoenix"]
      .includes(data.side) ||

    !Number.isSafeInteger(data.bet) ||

    data.bet <= 0 ||

    typeof requestId !== "string" ||

    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
      .test(requestId)

  ) {

    return reply({

      ok: false,

      confirmed: false,

      error: "INVALID_DTP_REQUEST"

    });

  }

  try {

    const result = await lspRunSqlTransfer(
      () => lspGetDtpSqlService().reserve({

        uid: identity.uid,

        roundId: data.roundId,

        requestId,

        selection: data.side,

        amount: String(data.bet),

        assertAuthorized: async (_client, uid) => {

          return (

            uid === identity.uid &&

            await lspDtpAuthorized(
              socket,
              identity
            )

          );

        }

      })
    );

    const receipt = result.receipt;

    if (

      receipt.uid !== identity.uid ||

      receipt.requestId !== requestId ||

      receipt.roundId !== data.roundId ||

      receipt.selection !== data.side ||

      receipt.amount !== String(data.bet)

    ) {

      throw new Error("DTP_RECEIPT_MISMATCH");

    }

    emitCoinUpdate(identity.uid);

    if (!lspDtpSessionValid(socket, identity)) {
      throw new Error("DTP_SESSION_CHANGED");
    }

    return reply({

      ok: true,

      confirmed: true,

      reused: result.reused === true,

      roundId: receipt.roundId

    });

  } catch (error) {

    const code = error.code || error.message;

const rejected = [

  "INSUFFICIENT_BALANCE",

  "GAME_BETTING_CLOSED",

  "GAME_ROUND_ALREADY_RESOLVED",

  "GAME_ROUND_CANCELLED",

  "DTP_ROUND_CAPACITY"

].includes(code);

    return reply({

      ok: false,

      confirmed:
        rejected &&
        lspDtpSessionValid(socket, identity),

      error: rejected
        ? code
        : "DTP_REQUEST_UNCONFIRMED"

    });

  }

}


function lspDtpSqlReady() {

  return (

    process.env.LSP_DTP_SQL_ENABLED === "true" &&

    lspSqlAccountReady() &&

    lspSqlLifecycleReady() &&

    lspSqlTransferEnabled() &&

    lspLife.state === "ready" &&

    !LSP_MAINTENANCE &&

    !lspDeletionRunning

  );

}

function lspGetDtpSqlService() {

  if (!lspDtpSqlReady()) {

    throw new Error(
      "DTP_SQL_RUNTIME_NOT_READY"
    );

  }

  if (!lspDtpSqlService) {

    const runtime =
      getRuntimeTransferService()
        .repository.dtpRuntime;

    if (!runtime) {

      throw new Error(
        "DTP_REPOSITORY_NOT_AVAILABLE"
      );

    }

    lspDtpSqlService =
      require("./lsp-dtp-round-service")
        .createDtpRoundService(

          runtime,

          process.env.LSP_DTP_RESULT_SECRET

        );

  }

  return lspDtpSqlService;

}



/* ==========================================
   DTP SQL SCHEDULER V21F.10D.4
========================================== */

let lspDtpWorkerBusy = false;

let lspDtpLastRoundId = null;

async function lspRunDtpWorker() {

  if (

    !lspDtpSqlReady() ||

    lspDtpWorkerBusy

  ) return;

  lspDtpWorkerBusy = true;

  try {

    const result = await lspRunSqlTransfer(

      () => lspGetDtpSqlService().advance()

    );

    if (result.completed) {

      const users = new Set(

        result.completed.settlements.map(
          row => row.uid
        )

      );

      for (const uid of users) {

        emitCoinUpdate(uid);

      }

      lspDtpLastRoundId = null;

      io.emit("dtp-sql-refresh");

    } else if (

      result.state &&

      result.state.roundId !== lspDtpLastRoundId

    ) {

      lspDtpLastRoundId =
        result.state.roundId;

      io.emit("dtp-sql-refresh");

    }

  } catch (error) {

    console.error(

      "[DTP SQL WORKER]",

      error.code || error.name

    );

  } finally {

    lspDtpWorkerBusy = false;

  }

}

setInterval(

  () => void lspRunDtpWorker(),

  1000

).unref();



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

let dtpRound;

if (lspGameStorageFrozen()) {

  dtpRound = {

    id: dtpRoundCount,

    startAt: 0,

    endAt: 0,

    paused: true,

    bets: [],

    secretResult: null

  };

} else {

  dtpRoundCount++;

  saveDtpRoundCount({

    dayTs: dtpRoundDayTs,

    count: dtpRoundCount

  });

  dtpRound = {

    id: dtpRoundCount,

    startAt: Date.now(),

    endAt: Date.now() + 35000,

    bets: [],

    secretResult: pickDtpWinner()

  };

}



setInterval(()=>{

  if (lspLegacyGameBlocked()) return;

  const users =
    dtpRound.bets.length > 0
      ? loadUsers()
      : {};

const winner = dtpRound.secretResult || pickDtpWinner();

dtpRound.bets.forEach(o=>{

  const me = users[o.uid];
  if(!me?.profile) return;

  let win = 0;

  if(o.side === winner){

    win = o.bet * 3;

    me.profile.coins += win;

  }

  // =====================
  // SAVE USER HISTORY
  // =====================

/* ==========================================
   DTP - DAILY BET HISTORY
   Vietnam Time (GMT+7)
========================================== */

const dtpTodayStart = getTodayStartTsVN();
const dtpTodayEnd = dtpTodayStart + 86400000;

// Only keep records from today
me.dtpHistory = (
  Array.isArray(me.dtpHistory)
    ? me.dtpHistory
    : []
).filter(r => {

  const ts = Number(r?.ts);

  return (
    Number.isFinite(ts) &&
    ts >= dtpTodayStart &&
    ts < dtpTodayEnd
  );

});

// Find existing record in current round
let row = me.dtpHistory.find(r =>
  r.round === dtpRound.id &&
  r.ts >= dtpTodayStart
);




if (!row) {

  row = {
    round: dtpRound.id,
    ts: Date.now(),
    dragon: 0,
    tiger: 0,
    phoenix: 0,
    win: 0,
    winner: winner
  };

  me.dtpHistory.unshift(row);

}


// cộng bet theo cửa
row[o.side] += o.bet;

// cộng tiền thắng
row.win += win;

// giữ tối đa 30 round
me.dtpHistory = me.dtpHistory.slice(0,30);

});

  

/* ==========================================
   DTP DATABASE WRITE OPTIMIZATION V1.4
========================================== */

if (dtpRound.bets.length > 0) {

  saveUsers(users);

}

/* ==========================================
   DTP - DEDUPLICATED WALLET SYNC
========================================== */

for (
  const playerUid of new Set(
    dtpRound.bets.map(o => o.uid)
  )
) {

  emitCoinUpdate(playerUid, users);

}

  io.emit("dtp-result",{
    roundId: dtpRound.id,
    winner
  });


  // =====================
// SAVE HISTORY
// =====================

dtpHistory.unshift(winner);

if(dtpHistory.length > MAX_DTP_HISTORY){
  dtpHistory.pop();
}

saveDtpHistory(dtpHistory); // 🔥 thêm dòng này

io.emit("dtp-history-update", dtpHistory);



  // new round
const todayStart = getTodayStartTsVN();

if(todayStart !== dtpRoundDayTs){
  dtpRoundCount = 0;
  dtpRoundDayTs = todayStart;
}

dtpRoundCount++;

saveDtpRoundCount({
  dayTs: dtpRoundDayTs,
  count: dtpRoundCount
});

dtpRound = {
  id: dtpRoundCount,
  startAt: Date.now(),
  endAt: Date.now() + 35000,
  bets: [],
  secretResult: pickDtpWinner()   // 🔥 thêm dòng này
};



function randomPool(){
  return 0;
}

fakePool = {
  dragon: randomPool(),
  tiger: randomPool(),
  phoenix: randomPool()
};


  io.emit("dtp-round-new",{
    roundId: dtpRound.id
  });

emitAdminDtpBets();

},35000);



setInterval(()=>{

  if (lspLegacyGameBlocked()) return;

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

  if (lspGameStorageFrozen()) {
    return {
      dayTs: getTodayStartTsVN(),
      count: 0
    };
  }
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

function saveTimeRaceRoundCount(data){

if (lspGameStorageFrozen()) {
  return;
}

  try{
    fs.writeFileSync(
      TIME_RACE_ROUND_FILE,
      JSON.stringify(data,null,2)
    );
  }catch(e){}
}


/* ==========================================
   TIME RACE - RANDOM 20 TO 30 BOTS PER ROUND
========================================== */

function startFakeBotFlow() {

  if (lspGameStorageFrozen()) return;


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

    if (lspLegacyGameBlocked()) return;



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

  if (lspGameStorageFrozen()) return [];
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

function saveTimeRaceHistory(list){

  if (lspGameStorageFrozen()) {
  return;
}


  try{
    fs.writeFileSync(
      TIME_RACE_HISTORY_FILE,
      JSON.stringify(list,null,2)
    );
  }catch(e){
    console.error("❌ Save time race history failed",e);
  }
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

if (lspGameStorageFrozen()) {

  return {

    id: timeRaceRoundCount,

    startAt: 0,

    betEndAt: 0,

    endAt: 0,

    paused: true,

    crashPoint: null,

    currentMultiplier: 1,

    bets: [],

    stopped: [],

    crashed: true,

    overridden: false,

    bots: []

  };

}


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

// Tạo bot ngay cho vòng đầu tiên khi server khởi động
startFakeBotFlow();

function emitTimeRacePlayers(){

  const users =
    timeRaceRound.bets.length > 0
      ? loadUsers()
      : {};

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

  if (lspLegacyGameBlocked()) return;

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



setInterval(()=>{


  if (lspLegacyGameBlocked()) return;

  const now = Date.now();

  if(timeRaceRound.crashed) return;

  if(now < timeRaceRound.betEndAt) return;

  const elapsed = (now - timeRaceRound.betEndAt)/1000;

  const multiplier = Number((Math.exp(elapsed * 0.045)).toFixed(2));

  timeRaceRound.currentMultiplier = multiplier;

  io.emit("time-race-tick",{
    multiplier
  });

if(multiplier >= timeRaceRound.crashPoint){

  timeRaceRound.crashed = true;

  // 📜 LƯU HISTORY GLOBAL
  timeRaceHistory.unshift({
    roundId: timeRaceRoundCount + 1,
    crashPoint: timeRaceRound.crashPoint,
    ts: Date.now()
  });

  timeRaceHistory =
    timeRaceHistory.slice(0, MAX_TIME_RACE_HISTORY);

  saveTimeRaceHistory(timeRaceHistory);

  io.emit("time-race-history-update",
    timeRaceHistory
  );

/* ==========================================
   TIME RACE DATABASE OPTIMIZATION V1.4
========================================== */

const users =
  timeRaceRound.bets.length > 0
    ? loadUsers()
    : {};

// 🔥 xử lý tất cả người chơi
timeRaceRound.bets.forEach(b=>{

    const me = users[b.uid];
    if(!me?.profile) return;

    const stopped =
      timeRaceRound.stopped.includes(b.uid);

    if(!stopped){

      // ❌ emit thua
      emitToUser(b.uid,"time-race-lost",{
        crashPoint: timeRaceRound.crashPoint
      });


/* ==========================================
   TIME RACE - SAVE LOSS HISTORY
========================================== */

me.timeRaceHistory = filterTimeRaceHistoryToday(
  me.timeRaceHistory
);

me.timeRaceHistory.unshift({
  roundId: timeRaceRound.id,
  ts: Date.now(),
  bet: b.bet,
  stopMultiplier: timeRaceRound.crashPoint,
  win: 0,
  result: "lose"
});

me.timeRaceHistory =
  filterTimeRaceHistoryToday(me.timeRaceHistory);

      

      // 🔥 cập nhật realtime cho user
      emitToUser(
        b.uid,
        "time-race-my-history",
        me.timeRaceHistory
      );
    }

  });

if (timeRaceRound.bets.length > 0) {

  saveUsers(users);

}


const displayCrash =
  timeRaceRound.crashPoint <= 1
    ? 0
    : timeRaceRound.crashPoint;

io.emit("time-race-crash",{
  crashPoint: displayCrash
});

setTimeout(()=>{

    if (lspLegacyGameBlocked()) return;

    timeRaceRoundCount++;

    saveTimeRaceRoundCount({
      dayTs: timeRaceRoundDayTs,
      count: timeRaceRoundCount
    });

    

timeRaceRound = createTimeRaceRound();

// Xóa danh sách cũ trước khi tạo bot mới
io.emit("time-race-bet-list", []);

// Phát thông tin vòng mới như logic phía dưới


    emitTimeRacePlayers();

    io.emit("time-race-round-count",{
      roundCountToday: timeRaceRoundCount
    });

    io.emit("time-race-new",{
      roundId: timeRaceRound.id,
      betEndAt: timeRaceRound.betEndAt,
      serverNow: Date.now()
    });

    // Tạo 20-30 bot cho phiên vừa bắt đầu
startFakeBotFlow();

    io.emit("time-race-tick",{
      multiplier:1
    });

  },5000);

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

  if (

  lspDtpSqlRequested() ||

  lspLegacyGameBlocked()

) {

  if (typeof callback === "function") {

    callback({

      ok: false,

      code: "DTP_LEGACY_DISABLED"

    });

  }

  return;

}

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

  if (lspLegacyGameBlocked()) return;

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

  if (lspLegacyGameBlocked()) return;
  const uid = socket.data.uid;
  if (!uid) return;

  const users = loadUsers();
  const offer = users[uid]?.wheel8DoubleOffer;

  if (!offer || offer.status !== "pending") return;

  if (Date.now() >= offer.expiresAt) {
    settleWheel8Double(uid, "keep");
    return;
  }

  socket.emit("wheel8-double-offer", {
    roundId: offer.roundId,
    profit: offer.profit,
    expiresAt: offer.expiresAt
  });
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

  const result = settleWheel8Double(uid, action);
  reply(result);
});


socket.on("wheel8-get-history",()=>{

  if (lspLegacyGameBlocked()) return;

  socket.emit("wheel8-history", wheel8History);

});


/* ==========================================
   WHEEL8 VERIFIED SQL ARCHIVE HISTORY
========================================== */

socket.on("wheel8-archive:get", async (data, ack) => {

  if (typeof ack !== "function") return;

  if (
    process.env.LSP_WHEEL8_ARCHIVE_READ_ENABLED
      !== "true"
  ) {

    return ack({
      ok: false,
      code: "ARCHIVE_READER_DISABLED"
    });

  }

async function authorizedIdentity() {

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (
    !identity ||
    !socket.connected ||
    lspLife.state !== "ready" ||
    LSP_MAINTENANCE ||
    lspLoginDeletionBlocked(identity.uid)
  ) return null;

  if (
    lspSqlAccountReadRequested() ||
    lspSqlTransferEnabled()
  ) {

    if (!lspSqlAccountReady()) return null;

    const accounts =
      await lspReadSqlGiftAccounts([
        identity.uid
      ]);

    if (
      accounts.get(identity.uid)?.auth_version
        !== identity.authVersion
    ) return null;

  } else {

    const account = loadUsers()[identity.uid];

    if (
      !account?.profile ||
      account.profile.accountBlocked
    ) return null;

  }

  const latest =
    lspVerifiedSocketIdentity(socket);

  if (
    !socket.connected ||
    lspLife.state !== "ready" ||
    LSP_MAINTENANCE ||
    latest?.uid !== identity.uid ||
    latest.sessionId !== identity.sessionId ||
    latest.authVersion !== identity.authVersion ||
    lspLoginDeletionBlocked(identity.uid)
  ) return null;

  return identity;

}

try {

  const identity = await authorizedIdentity();

  if (!identity) {

    return ack({
      ok: false,
      code: "AUTHENTICATION_REQUIRED"
    });

  }

  const uid = identity.uid;

    const kind = data?.kind;

    const offset = data?.offset ?? 0;

    const limit = data?.limit ?? 50;

    const history =
      getWheel8HistoryService();

    const result = await history.readPage({

      kind,

      // Never accept UID from client payload.

      uid,

      offset,

      limit

    });

    // Recheck session after asynchronous SQL read.

    const latest = await authorizedIdentity();

if (
  !latest ||
  latest.uid !== uid ||
  latest.sessionId !== identity.sessionId ||
  latest.authVersion !== identity.authVersion
) {

      return ack({

        ok: false,

        code: "SESSION_CHANGED"

      });

    }

    return ack({

      ok: true,

      ...result

    });

  } catch (error) {

    console.warn(

      "[WHEEL8 ARCHIVE]",

      error.code || error.name

    );

    return ack({

      ok: false,

      code: "HISTORY_UNAVAILABLE"

    });

  }

});



if (!lspLegacyGameBlocked()) {

  socket.emit("wheel8-round-info", {
    roundId: wheel8Round.id,
    endAt: wheel8Round.endAt
  });

}
// ================================
// 📜 SEND USER BET HISTORY
// ================================

socket.on("wheel8-get-my-history", () => {

  if (lspLegacyGameBlocked()) return;

  const uid = socket.data.uid;
  if (!uid) return;

  // Đồng bộ lịch sử theo ngày hiện tại
  cleanWheel8UserHistory();

  // Chỉ gửi dữ liệu còn hiệu lực
  socket.emit(
    "wheel8-my-history",
    wheel8UserHistory[uid] || []
  );

});





// gửi round hiện tại khi user vào game

if (!lspLegacyGameBlocked()) {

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

}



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



/* FINANCIAL AUTHORITY V21F.10E.2 */

const gameSqlRequested =
  lspGameHistorySqlRequested();

const usersNow =
  gameSqlRequested ? null : loadUsers();

const meNow = usersNow?.[uid];





// ================================
// 💎 SEND DIAMOND WHEN CONNECT
// ================================
/* ==========================================
   UNIFIED WALLET SYNC ON CONNECTION
========================================== */

if (
  socket.data.authenticated === true &&
  activeUsers.get(uid)?.has(socket.id)
) {

  if (
    lspSqlTransferEnabled() &&
    lspSqlAccountReady()
  ) {

    emitCoinUpdate(uid);

  } else if (
    !gameSqlRequested &&
    meNow?.profile
  ) {

    emitCoinUpdate(uid, usersNow);

  }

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
const me = meNow;





// ================================
// 🎡 WHEEL8 BET
// ================================

const betCooldown = new Map()

socket.on("wheel8-bet",({slot,bet})=>{


  if (lspLegacyGameBlocked()) {

  socket.emit("notify", {
    type: "bad",
    message: "Game temporarily unavailable."
  });

  return;

}



const uid = socket.data.uid
if(!uid) return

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

if(remain <= 5){
socket.emit("wheel8-bet-fail",{
  message:"Betting closed"
})
return
}


// =====================
// 👤 USER
// =====================
const users = loadUsers()
const me = users[uid]

if(!me?.profile) return


// =====================
// 🔧 FIX INPUT
// =====================
slot = Number(slot) || 0
bet  = Math.floor(Number(bet) || 0)

if(slot < 1 || slot > 8){
socket.emit("wheel8-bet-fail",{message:"Invalid slot"})
return
}

if(bet <= 0){
socket.emit("wheel8-bet-fail",{message:"Invalid bet"})
return
}


// =====================
// 💰 CHECK COIN
// =====================
if(me.profile.coins < bet){
socket.emit("wheel8-bet-fail",{
  message:"Not enough coins"
})
return
}


// =====================
// 💸 TRỪ COIN
// =====================
me.profile.coins -= bet


// =====================
// 📥 LƯU BET (THEO USER)
// =====================

// 🔥 FIX QUAN TRỌNG
if(!wheel8Round.userBets){
  wheel8Round.userBets = {}
}

if(!wheel8Round.userBets[uid]){
  wheel8Round.userBets[uid] = [0,0,0,0,0,0,0,0]
}

wheel8Round.userBets[uid][slot-1] += bet


// =====================
// 📦 LƯU LOG (GIỮ NGUYÊN)
// =====================
wheel8Round.bets.push({
uid,
slot,
bet
})


// =====================
// 💎 POOL
// =====================
wheel8Round.slotPool ||= [0,0,0,0,0,0,0,0]
wheel8Round.slotPool[slot-1] += bet


// =====================
// 💾 SAVE
// =====================
saveUsers(users)


// 💰 UPDATE COIN
// =====================
emitCoinUpdate(uid, users)


// =====================
// 🎡 UPDATE POOL
// =====================
io.emit("wheel8-pool-update", wheel8Round.slotPool)


// =====================
// ✅ CONFIRM
// =====================
socket.emit("wheel8-bet-ok")


// =====================
// 🔥 SYNC CHUẨN (ANTI LỆCH)
// =====================
socket.emit("wheel8-my-bets",
  wheel8Round.userBets[uid]
)



emitWheel8Admin("admin-wheel8-bets-update", getAdminWheel8Data())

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

socket.on("dtp-get-my-history", async () => {

  if (lspGameHistorySqlRequested()) {

    try {

      const identity =
        lspVerifiedSocketIdentity(socket);

      if (!identity) return;

const archived = await lspReadSqlGameHistory(
  identity.uid,
  "dtp"
);

let current = [];

if (lspDtpSqlReady()) {

  if (!await lspDtpAuthorized(socket, identity)) {
    throw new Error("DTP_AUTHORIZATION_DENIED");
  }

  current = await lspRunSqlTransfer(
    service =>
      service.repository.dtpRuntime
        .getDtpHistory(identity.uid)
  );

  if (!await lspDtpAuthorized(socket, identity)) {
    throw new Error("DTP_SESSION_CHANGED");
  }

}

const list = [...current, ...archived]

  .sort((a, b) => b.ts - a.ts)

  .slice(0, 30);

      const latest =
        lspVerifiedSocketIdentity(socket);

      if (

        !socket.connected ||

        latest?.uid !== identity.uid ||

        latest.sessionId !== identity.sessionId ||

        latest.authVersion !== identity.authVersion

      ) return;

      socket.emit("dtp-my-history", list);

    } catch {

      socket.emit("notify", {
        type: "bad",
        message: "Game history unavailable."
      });

    }

    return;

  }

  if (lspLegacyGameBlocked()) return;


  const uid = socket.data.uid;

  if (!socket.data.authenticated || !uid) {
    socket.emit("dtp-my-history", []);
    return;
  }

  const users = loadUsers();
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


if (!lspDtpSqlRequested() && !lspLegacyGameBlocked()) {

  socket.emit("dtp-round-new", {
    roundId: dtpRound.id
  });

  socket.emit("dtp-history-update", dtpHistory);

  socket.emit("dtp-bet-update", betSummary);

  socket.emit("dtp-my-bet", myBetRestore);

}


/* ==========================================
   DTP SQL SOCKET EVENTS V21F.10D.3
========================================== */

socket.on("dtp-sql-state", (_data, ack) => {

  void lspHandleDtpSqlState(socket, ack);

});

socket.on("dtp-sql-reserve", (data, ack) => {

  void lspHandleDtpSqlReserve(
    socket,
    data,
    ack
  );

});


/* LEGACY DTP EVENT */

socket.on("dtp-bet", ({ side, bet }) => {

  if (lspDtpSqlRequested()) return;


  if (lspLegacyGameBlocked()) {

  socket.emit("notify", {
    type: "bad",
    message: "Game temporarily unavailable."
  });

  return;

}


  const uid = socket.data.uid;
  if (!uid) return;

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

  const users = loadUsers();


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

  // trừ coin
  me.profile.coins -= bet;

  dtpRound.bets.push({
    uid,
    side,
    bet
  });

  emitAdminDtpBets();
  saveUsers(users);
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











// ================================
// 🔄 RESTORE TIME RACE STATE
// ================================

if (!gameSqlRequested && !lspLegacyGameBlocked()) {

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

} // End Legacy Time Race initial state

/* ==========================================
   TIME RACE - GET TODAY'S HISTORY
========================================== */

socket.on("time-race-get-my-history", async () => {

  try {

    const identity =
      lspVerifiedSocketIdentity(socket);

    if (!identity || !socket.connected) return;

    if (lspGameHistorySqlRequested()) {

      if (!await lspGameHistoryAccountValid(identity)) {
        throw new Error("HISTORY_UNAVAILABLE");
      }

      const history = await lspReadSqlGameHistory(
        identity.uid,
        "time-race"
      );

      if (!await lspGameHistoryAccountValid(identity)) {
        return;
      }

      const latest =
        lspVerifiedSocketIdentity(socket);

      if (
        !socket.connected ||
        latest?.uid !== identity.uid ||
        latest.sessionId !== identity.sessionId ||
        latest.authVersion !== identity.authVersion
      ) return;

      socket.emit("time-race-my-history", history);

      return;

    }

    if (lspLegacyGameBlocked()) return;

    const user = loadUsers()[identity.uid];

    socket.emit(
      "time-race-my-history",
      filterTimeRaceHistoryToday(
        user?.timeRaceHistory
      )
    );

  } catch {

    socket.emit("time-race-error", {
      message: "HISTORY_UNAVAILABLE"
    });

  }

});


if (!gameSqlRequested && !lspLegacyGameBlocked()) {

  socket.emit("time-race-round-count", {
    roundCountToday: timeRaceRoundCount + 1
  });

}





socket.on("time-race-bet", data=>{

if (lspLegacyGameBlocked()) {

  socket.emit("notify", {
    type: "bad",
    message: "Game temporarily unavailable."
  });

  return;

}



  const uid = socket.data.uid;
  if(!uid) return;

  // 🔒 khóa đặt cược khi còn <= 3s
  if(timeRaceRound.betEndAt - Date.now() <= 3000){
    return socket.emit("time-race-error",{message:"BET_CLOSED"});
  }

  if(Date.now() > timeRaceRound.betEndAt)
    return socket.emit("time-race-error",{message:"BET_CLOSED"});

  const bet = Math.floor(Number(data?.bet));
  if(!bet || bet <= 0)
    return socket.emit("time-race-error",{message:"BET_INVALID"});

  const users = loadUsers();
  const me = users[uid];
  if(!me?.profile) return;

  if(timeRaceRound.bets.some(b=>b.uid===uid))
    return socket.emit("time-race-error",{message:"ALREADY_BET"});

  if(me.profile.coins < bet)
    return socket.emit("time-race-error",{message:"NOT_ENOUGH_COIN"});

  // =========================
  // 💸 TRỪ COIN
  // =========================
  me.profile.coins -= bet;
  saveUsers(users);
  emitCoinUpdate(uid, users);

  // =========================
  // 📥 LƯU BET
  // =========================
  timeRaceRound.bets.push({uid, bet});

  // =========================
  // 📊 DANH SÁCH NGƯỜI CƯỢC
  // =========================


  // (giữ lại nếu bạn đang dùng UI cũ)
  emitTimeRacePlayers();

  socket.emit("time-race-bet-ok");

  io.emit("time-race-bet-list", getTimeRaceBetList())
});

socket.on("time-race-stop", ()=>{

  if (lspLegacyGameBlocked()) {

  socket.emit("notify", {
    type: "bad",
    message: "Game temporarily unavailable."
  });

  return;

}


  const uid = socket.data.uid;
  if(!uid) return;

if(
  timeRaceRound.crashed ||
  timeRaceRound.currentMultiplier >= timeRaceRound.crashPoint
){
  return;
}

  const bet = timeRaceRound.bets.find(b=>b.uid===uid);
  if(!bet) return;

if(timeRaceRound.stopped.includes(uid)) return;

timeRaceRound.stopped.push(uid);
emitTimeRacePlayers();

  const win = Math.floor(
    bet.bet * timeRaceRound.currentMultiplier
  );

  const users = loadUsers();
  const me = users[uid];
  if(!me?.profile) return;

  me.profile.coins = Math.floor(
  Number(me.profile.coins || 0) + win
);



/* ==========================================
   TIME RACE - SAVE WIN HISTORY
========================================== */

me.timeRaceHistory = filterTimeRaceHistoryToday(
  me.timeRaceHistory
);

me.timeRaceHistory.unshift({
  roundId: timeRaceRound.id,
  ts: Date.now(),
  bet: bet.bet,
  stopMultiplier: timeRaceRound.currentMultiplier,
  win,
  result: "win"
});

me.timeRaceHistory =
  filterTimeRaceHistoryToday(me.timeRaceHistory);



socket.emit("time-race-my-history",
  me.timeRaceHistory
);



  saveUsers(users);
  emitCoinUpdate(uid, users);

  socket.emit("time-race-stopped",{
    multiplier: timeRaceRound.currentMultiplier,
    win
  });
});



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

/* ==========================================
   UNIFIED SOCKET USER BINDING V21D.7D
========================================== */

function bindSocketToUser(uid, socket) {

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (!identity) {

    socket.emit("auth-error", {
      message: "Authentication required."
    });

    return false;

  }

  const verifiedUid = identity.uid;

  if (String(uid) !== verifiedUid) {

    console.warn(
      "[SECURITY] UID mismatch:",
      socket.id
    );

    socket.emit("auth-error", {
      message: "Unauthorized account."
    });

    return false;

  }


  /* Synchronize verified account role */

  lspApplySocketAccountRole(
    socket,
    identity.role
  );


  /* Already bound */

  let set = activeUsers.get(verifiedUid);

  if (set?.has(socket.id)) {
    return true;
  }


  /* Preserve existing session policy */

  kickOldSessions(verifiedUid, socket);


  set = activeUsers.get(verifiedUid);

  if (!set) {

    set = new Set();

    activeUsers.set(verifiedUid, set);

  }

  set.add(socket.id);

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
/* ==========================================
   SQL ACCOUNT AUTHORITY V21D.7B
========================================== */

const LSP_AUTH_SQL_ENABLED =
  process.env.LSP_AUTH_SQL_ENABLED === "true";

const lspSqlSessionProvider =
  LSP_AUTH_SQL_ENABLED

    ? require("./lsp-auth-runtime")
        .createSessionProvider()

    : null;


    /* ==========================================
   ACCOUNT SESSION MUTATION GUARD
   V21D.7C
========================================== */

const lspSqlAuthMutationPending = new Set();

function lspSqlMutationRequested() {

  return (
    LSP_AUTH_SQL_ENABLED ||
    process.env.LSP_AUTH_SQL_WRITER_ENABLED === "true"
  );

}



let lspSqlAuthWriter = null;
let lspSqlLifecycleWriter = null;
let lspSqlRegistration = null;
let lspSqlSessionTimer = null;


/* ==========================================
   SQL ACCOUNT AUTHORITY GUARD
========================================== */

/* ==========================================
   UNIFIED ACCOUNT READER V21D.7E
========================================== */


/* ==========================================
   UNIFIED SOCIAL RELATIONSHIP HANDLER
   V21E.2
========================================== */

/* ==========================================
   SOCIAL SQL AUTHORITY INTEGRATION
   V21E.5
========================================== */

const lspSocialAuthority =
  require("./lsp-social-authority");

const lspRelationshipProvider =
  lspSocialAuthority.createRelationshipProvider({
    ttlMs: 3000
  });

let lspSqlSocialWriter = null;
let lspSocialRefreshTimer = null;



/* ==========================================
   PERSISTENT CONTENT AUTHORITY
   V21E.6C.1
========================================== */

const lspContentReader =
  require("./lsp-content-reader");

const lspPostMutation =
  require("./lsp-post-mutation");

let lspSqlContentWriter = null;

function lspContentSqlRequested() {

  return (
    process.env.LSP_CONTENT_SQL_ENABLED
      === "true"
  );

}

function lspContentRuntimeReady() {

  return (

    lspContentSqlRequested() &&

    lspSocialRuntimeReady() &&

    Number(
      process.env.LSP_PG_REQUIRED_MANIFEST
    ) >= 9

  );

}

function getSqlContentWriter() {

  if (!lspContentRuntimeReady()) {
    throw new Error(
      "CONTENT_SQL_RUNTIME_NOT_READY"
    );
  }

  if (!lspSqlContentWriter) {

    lspSqlContentWriter = require(
      "./lsp-content-writer"
    ).createContentWriter({

      isRuntimeReady:
        lspContentRuntimeReady

    });

  }

  return lspSqlContentWriter;

}



/* ==========================================
   UNIFIED CONTENT SOCKET ROUTER
========================================== */


/* ==========================================
   SQL PRIVATE MESSAGE ROUTER
   V21E.6C.2B
========================================== */

async function lspRunSqlPrivateMessage(
  socket,
  data,
  ack
) {

  lspDeletionAsyncInFlight++;

  let result;
  let identity;

  function respond(payload) {

    if (typeof ack === "function") {

      ack(payload);

    } else if (!payload.ok) {

      socket.emit("inbox-error", payload);

    }

  }

  try {

    if (!lspContentRuntimeReady()) {

      throw new Error(
        "CONTENT_SQL_RUNTIME_NOT_READY"
      );

    }

    identity =
      lspVerifiedSocketIdentity(socket);

    if (!identity || !data) {

      throw new Error("INBOX_AUTH_REQUIRED");

    }

    const to = data.to;

    if (

      !lspValidLoginUid(to) ||

      identity.uid === to ||

      lspLoginDeletionBlocked(to) ||

      data.media != null ||

      (
        data.type != null &&
        data.type !== "text"
      )

    ) {

      throw new Error(
        "INBOX_INVALID_MESSAGE_TARGET"
      );

    }


    function authorized() {

      const latest =
        lspVerifiedSocketIdentity(socket);

      return (

        lspContentRuntimeReady() &&

        socket.connected === true &&

        latest?.uid === identity.uid &&

        latest.sessionId === identity.sessionId &&

        latest.authVersion === identity.authVersion &&

        !lspLoginDeletionBlocked(identity.uid) &&

        !lspLoginDeletionBlocked(to) &&

        !lspSqlAuthMutationPending.has(to)

      );

    }


    result = await getSqlContentWriter()
      .sendPrivateMessage({

        actorUid: identity.uid,

        authVersion: identity.authVersion,

        targetUid: to,

        requestId: data.msgId,

        text: data.text,

        assertAuthorized: authorized

      });

  } catch (error) {

    const code = error.code || error.message;

    respond({

      ok: false,

      error:

        /^(INBOX|CONTENT)_[A-Z0-9_]+$/.test(code)

          ? code

          : "INBOX_SEND_FAILED"

    });

    return;

  } finally {

    lspDeletionAsyncInFlight--;

  }


  /* ======================================
     CONFIRM DURABLE MESSAGE
  ====================================== */

  const message = result.message;

  respond({

    ok: true,

    message,

    replayed: result.replayed

  });


  // Do not send duplicate realtime events.
  if (result.replayed) return;


  /* ======================================
     POST-COMMIT REALTIME DELIVERY
  ====================================== */

  const fromProfile = {

    uid: identity.uid,

    name: String(

      socket.data.profile?.name ||
      identity.uid

    ).slice(0, 50),

    avatar: normalizeAvatar(
      socket.data.profile?.avatar
    ),

    verified:
      socket.data.profile?.verified === true

  };

  try {

    const targets =
      activeUsers.get(message.to);

    if (targets) {

      for (const sid of targets) {

        const client =
          io.sockets.sockets.get(sid);

        if (!client) continue;

        const verified =
          lspVerifiedSocketIdentity(client);

        if (verified?.uid !== message.to) {
          continue;
        }

        client.emit("private-message", {

          from: fromProfile,

          text: message.text,

          msgId: message.id,

          time: message.time

        });

        client.emit("inbox-new");

      }

    }


    /* Notify other sender devices */

    const senderSockets =
      activeUsers.get(identity.uid);

    if (senderSockets) {

      for (const sid of senderSockets) {

        if (sid === socket.id) continue;

        const client =
          io.sockets.sockets.get(sid);

        if (

          client &&

          lspVerifiedSocketIdentity(client)?.uid
            === identity.uid

        ) {

          client.emit(
            "message-committed",
            message
          );

        }

      }

    }


    /* Best-effort notification after COMMIT */

    void sendPushToUser(message.to, {

      title: `💬 ${fromProfile.name}`,

      body: message.text.slice(0, 160),

      tag: message.id,

      data: {

        type: "chat",

        fromUid: identity.uid,

        msgId: message.id

      },

      url:

        "/messages.html?openChat=" +

        encodeURIComponent(identity.uid)

    }).catch(() => {});

  } catch (error) {

    console.error(

      "[SQL CHAT DELIVERY]",

      error.code || error.name

    );

  }

}


async function lspRunSqlPostAction(
  socket,
  event,
  data,
  ack
) {

  lspDeletionAsyncInFlight++;

  let committed = false;
  let result;

  function respond(payload) {

    if (typeof ack === "function") {
      ack(payload);
    } else if (!payload.ok) {
      socket.emit("content-error", payload);
    }

  }

  try {

    if (!lspContentRuntimeReady()) {

      throw new Error(
        "CONTENT_SQL_RUNTIME_NOT_READY"
      );

    }

    const identity =
      lspVerifiedSocketIdentity(socket);

    if (
      !identity ||
      !data ||
      typeof data.postId !== "string"
    ) {

      throw new Error(
        "CONTENT_AUTH_REQUIRED"
      );

    }

    const actor = {

      uid: identity.uid,

      role: identity.role,

      name:
        socket.data.profile?.name ||
        identity.uid,

      avatar:
        socket.data.profile?.avatar || ""

    };

    const current =
      await lspContentReader.readPost(
        data.postId
      );

    if (!current) {
      throw new Error(
        "CONTENT_POST_NOT_FOUND"
      );
    }

    await lspRelationshipProvider.refresh();

    function authorized() {

      const latest =
        lspVerifiedSocketIdentity(socket);

      if (

        !lspContentRuntimeReady() ||

        !socket.connected ||

        !latest ||

        latest.uid !== identity.uid ||

        latest.sessionId !== identity.sessionId ||

        latest.authVersion !== identity.authVersion ||

        !lspGetSqlSocialAccount(actor.uid) ||

        !lspGetSqlSocialAccount(current.post.uid)

      ) {
        return false;
      }

      if (event === "lp-delete") {

        return (

          actor.uid === current.post.uid ||

          latest.role === "admin"

        );

      }

      return lspCanViewSqlSocialPost(
        actor.uid,
        current.post.uid
      );

    }

    if (!authorized()) {

      throw new Error(
        "CONTENT_PERMISSION_DENIED"
      );

    }

    const mutation =
      lspPostMutation.buildMutation({

        event,

        current,

        actor,

        data

      });

    result = await getSqlContentWriter()
      .writePost({

        actorUid: actor.uid,

        authVersion: identity.authVersion,

        postId: current.post.id,

        ...mutation,

        assertAuthorized: authorized

      });

    committed = true;

    lspContentFeedEpoch++;

  } catch (error) {

    const code = error.code || error.message;

    console.warn(
      "[CONTENT MUTATION]",
      code
    );

    respond({

      ok: false,

      error: /^CONTENT_[A-Z0-9_]+$/.test(code)

        ? code

        : "CONTENT_ACTION_FAILED"

    });

    /*
      Never automatically retry an unknown commit.
    */

    return;

  } finally {

    lspDeletionAsyncInFlight--;

  }


  /* ======================================
     REFRESH FEED AFTER DURABLE COMMIT
  ====================================== */

  if (committed) {

    let synchronizationPending = false;

    try {

      await lspSendSqlContentFeeds(
        io.sockets.sockets.values()
      );

    } catch (error) {

      synchronizationPending = true;

      console.error(
        "[CONTENT POST-COMMIT REFRESH]",
        error.code || error.name
      );

    }

    respond({

      ok: true,

      postId: result.postId,

      revision: result.revision,

      synchronizationPending

    });

  }

}


/* ==========================================
   LEGACY / SQL EVENT DISPATCHER
========================================== */

function lspRegisterPostAction(
  socket,
  event,
  legacyHandler
) {

  socket.on(event, (data, ack) => {

    if (lspContentSqlRequested()) {

      void lspRunSqlPostAction(
        socket,
        event,
        data,
        ack
      ).catch(() => {});

      return;

    }

    if (lspSqlAccountReadRequested()) {

      const response = {

        ok: false,

        error: "CONTENT_SQL_RUNTIME_NOT_READY"

      };

      if (typeof ack === "function") {
        ack(response);
      } else {
        socket.emit("content-error", response);
      }

      return;

    }

    try {

      Promise.resolve(
        legacyHandler(data)
      ).catch(error => {

        console.error(
          "[LEGACY CONTENT]",
          error.code || error.name
        );

      });

    } catch (error) {

      console.error(
        "[LEGACY CONTENT]",
        error.code || error.name
      );

    }

  });

}



function lspSocialRuntimeReady() {

  return (
    lspSocialSqlRequested() &&
    lspSqlAccountReady() &&
    Number(process.env.LSP_PG_REQUIRED_MANIFEST) >= 8
  );

}


function getSqlSocialWriter() {

  if (!lspSocialRuntimeReady()) {
    throw new Error("SOCIAL_SQL_RUNTIME_NOT_READY");
  }

  if (!lspSqlSocialWriter) {

    lspSqlSocialWriter =
      lspSocialAuthority.createSocialWriter({

        provider: lspRelationshipProvider,

        isRuntimeReady: lspSocialRuntimeReady

      });

  }

  return lspSqlSocialWriter;

}


/* ==========================================
   RELATIONSHIP CACHE LIFECYCLE
========================================== */

async function startSqlSocialProvider() {

  if (!lspSocialSqlRequested()) return;

  if (lspSocialRefreshTimer) return;

  await lspRelationshipProvider.refresh();

  if (lspLife.state === "draining") {

    lspRelationshipProvider.invalidate();

    return;

  }

  lspSocialRefreshTimer = setInterval(() => {

    if (lspLife.state !== "ready") return;

    if (
      lspRelationshipProvider.stats()
        .activeMutations > 0
    ) {
      return;
    }

    void lspRelationshipProvider.refresh()

      .catch(error => {

        console.error(
          "[SOCIAL CACHE]",
          error.code || error.name
        );

      });

  }, 1000);

  lspSocialRefreshTimer.unref();

}


function stopSqlSocialProvider() {

  if (lspSocialRefreshTimer) {

    clearInterval(lspSocialRefreshTimer);

    lspSocialRefreshTimer = null;

  }

  lspRelationshipProvider.invalidate();

}


function lspSocialSqlRequested() {

  return (
    process.env.LSP_SOCIAL_SQL_ENABLED === "true"
  );

}


/* ==========================================
   UNIFIED RELATIONSHIP READ AUTHORITY
========================================== */

function lspGetSqlSocialAccount(uid) {

  if (
    !lspSocialRuntimeReady() ||
    !lspValidLoginUid(uid) ||
    lspLoginDeletionBlocked(uid) ||
    lspSqlAuthMutationPending.has(uid)
  ) {
    return null;
  }

  try {

    const account =
      lspSqlSessionProvider?.get(uid);

    if (!account || account.blocked !== false) {
      return null;
    }

    return account;

  } catch {
    return null;
  }

}


function lspGetSqlRelationship(viewerUid, targetUid) {

  if (
    !lspGetSqlSocialAccount(viewerUid) ||
    !lspGetSqlSocialAccount(targetUid)
  ) {
    return null;
  }

  try {

    return lspRelationshipProvider.getRelationship(
      viewerUid,
      targetUid
    );

  } catch {

    return null;

  }

}


/* ==========================================
   UNIFIED SQL RELATIONSHIP VISIBILITY
========================================== */

function lspCanViewSqlSocialPost(viewerUid, ownerUid) {

  const viewer =
    lspGetSqlSocialAccount(viewerUid);

  const owner =
    lspGetSqlSocialAccount(ownerUid);

  if (!viewer || !owner) return false;

  const relation =
    lspGetSqlRelationship(viewerUid, ownerUid);

  if (!relation) return false;

  if (viewerUid === ownerUid) return true;

  // Preserve existing administrator privileges.

  if (
    viewer.role === "admin" ||
    owner.role === "admin"
  ) {
    return true;
  }

  return relation.canDiscover === true;

}



async function lspMutateRelationship(
  socket,
  targetUid,
  action
) {

  if (!lspLoginRuntimeReady()) {
    throw new Error("SERVER_UNAVAILABLE");
  }

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (!identity) {
    throw new Error("SOCIAL_AUTH_REQUIRED");
  }

  const actorUid = identity.uid;

  if (
    !lspValidLoginUid(targetUid) ||
    actorUid === targetUid ||
    lspLoginDeletionBlocked(actorUid) ||
    lspLoginDeletionBlocked(targetUid)
  ) {
    throw new Error("SOCIAL_INVALID_TARGET");
  }


  /* ======================================
     AUTHORITY PROTECTION

     Do not allow mixed SQL and JSON writes.
  ====================================== */

/* ==========================================
   POSTGRESQL SOCIAL TRANSACTION
========================================== */

if (lspSocialSqlRequested()) {

  if (!lspSocialRuntimeReady()) {

    throw new Error(
      "SOCIAL_SQL_RUNTIME_NOT_READY"
    );

  }

  const writer = getSqlSocialWriter();

  const actorProfile = Object.freeze({

    name:
      socket.data.profile?.name || actorUid,

    avatar:
      socket.data.profile?.avatar || ""

  });

  const result = await writer.mutate({

    actorUid,

    targetUid,

    action,

    expectedVersion: identity.authVersion,

    assertAuthorized: () => {

      const latest =
        lspVerifiedSocketIdentity(socket);

      return (

        lspSocialRuntimeReady() &&

        socket.connected === true &&

        latest?.uid === actorUid &&

        latest.sessionId === identity.sessionId &&

        latest.authVersion === identity.authVersion &&

        !lspLoginDeletionBlocked(actorUid) &&

        !lspLoginDeletionBlocked(targetUid) &&

        !lspSqlAuthMutationPending.has(targetUid)

      );

    }

  });


  /* Refresh committed relationship state */

  let synchronizationPending = false;

  try {

    await lspRelationshipProvider.refresh();

  } catch (error) {

    synchronizationPending = true;

    console.error(
      "[SOCIAL POST-COMMIT REFRESH]",
      error.code || error.name
    );

  }

  return Object.freeze({

    ...result,

    actorProfile,

    synchronizationPending

  });

}


/* Never allow legacy writes under mixed authority */

if (lspSqlAccountReadRequested()) {

  throw new Error(
    "SOCIAL_SQL_RUNTIME_NOT_READY"
  );

}


  /* ======================================
     LEGACY REPOSITORY

     No await between read and save.
  ====================================== */

  const users = loadUsers();

  const result = require(
    "./lsp-social-runtime"
  ).mutateLegacy({

    users,

    actorUid,

    targetUid,

    action

  });

  if (result.changed) {

    saveUsers(users);

  }

  return result;

}


/* ==========================================
   RELATIONSHIP REALTIME SYNCHRONIZATION
========================================== */

function lspPublishRelationship(
  socket,
  action,
  result
) {

  if (!result?.changed) return;

  const {
    actorUid,
    targetUid,
    actorProfile
  } = result;


  /* Refresh relationship state on all devices */

  emitToUser(
    actorUid,
    "friend-updated",
    {}
  );

  emitToUser(
    targetUid,
    "friend-updated",
    {}
  );


  /* ======================================
     ACTION-SPECIFIC EVENTS
  ====================================== */

  switch (action) {

    case "request":

      emitToUser(
        targetUid,
        "friend-request",
        {
          from: actorUid,
          name: actorProfile.name,
          avatar: normalizeAvatar(
            actorProfile.avatar
          )
        }
      );

      break;


    case "accept":
    case "reject":

      emitToUser(
        targetUid,
        "friend-respond",
        {
          uid: actorUid,
          accept: action === "accept"
        }
      );

      if (action === "accept") {

        const payload = {
          a: targetUid,
          b: actorUid
        };

        emitToUser(
          actorUid,
          "friend-accepted",
          payload
        );

        emitToUser(
          targetUid,
          "friend-accepted",
          payload
        );

      }

      break;


    case "remove":

      emitToUser(
        targetUid,
        "friend-removed",
        { uid: actorUid }
      );

      socket.emit(
        "friend-removed",
        { uid: targetUid }
      );

      break;


    case "block":

      emitToUser(
        targetUid,
        "user-blocked",
        { by: actorUid }
      );

      socket.emit(
        "user-blocked",
        { uid: targetUid }
      );

      break;


    case "unblock":

      socket.emit(
        "user-unblocked",
        { uid: targetUid }
      );

      emitToUser(
        targetUid,
        "user-unblocked-by",
        { by: actorUid }
      );

      break;

  }


  /* ======================================
     REFRESH LIVE & SOCIAL VISIBILITY
  ====================================== */

  emitLobbyUpdate();

  refreshSocialFeedForUser(actorUid);

  refreshSocialFeedForUser(targetUid);

}


/* ==========================================
   EXECUTE SOCKET RELATIONSHIP ACTION
========================================== */

async function lspRunRelationshipAction(
  socket,
  targetUid,
  action,
  ack
) {

  let result;

  try {

lspDeletionAsyncInFlight++;

try {

  result = await lspMutateRelationship(
    socket,
    targetUid,
    action
  );

} finally {

  lspDeletionAsyncInFlight--;

}

  } catch (error) {

    const code = error.code || error.message;

    console.warn(
      "[SOCIAL RELATIONSHIP]",
      code
    );

const response = {

  ok: false,

  error:
    code === "SOCIAL_COMMIT_OUTCOME_UNKNOWN"
      ? code
      : "SOCIAL_ACTION_DENIED"

};

    if (typeof ack === "function") {

      return ack(response);

    }

    socket.emit("social-error", response);

    return;

  }


  /* Notification failure must not undo a saved action */

  try {

if (!result.synchronizationPending) {

  lspPublishRelationship(
    socket,
    action,
    result
  );

}
  } catch (error) {

    console.error(
      "[SOCIAL REALTIME]",
      error.code || error.name
    );

  }


const response = {

  ok: true,

  status: result.status,

  changed: result.changed,

  synchronizationPending:
    result.synchronizationPending === true

};

  if (typeof ack === "function") {
    return ack(response);
  }

  return response;

}


function lspSqlAccountReadRequested() {

  const wallet = lspWalletAuthority.status();

  return (
    LSP_AUTH_SQL_ENABLED ||
    LSP_PROFILE_SQL_READ_ENABLED ||
    wallet.sqlAuthoritative === true
  );

}

function getSqlAccountReader() {

  if (
    !lspSqlAccountReady() ||
    !LSP_PROFILE_SQL_READ_ENABLED
  ) {

    throw Object.assign(
      new Error("SQL_ACCOUNT_READER_NOT_READY"),
      { code: "SQL_ACCOUNT_READER_NOT_READY" }
    );

  }

  return require("./lsp-account-reader");

}


/* ==========================================
   SQL PROFILE SOCKET AUTHORITY

   V22.0D.3B.3B.3B

   SQL ONLY WHEN AUTHORITY READY
   NO LEGACY FALLBACK
   VERIFIED SESSION
   POST-COMMIT SYNCHRONIZATION
========================================== */

let lspSqlProfileSocketRuntime = null;


function lspSqlProfileSocketRequested() {

  return (

    lspSqlAccountReadRequested() ||

    LSP_PROFILE_SQL_WRITER_ENABLED ||

    !lspWalletAuthority.status()
      .jsonAuthoritative

  );

}


function lspSqlProfileSocketReady() {

  return (

    lspSqlAccountReady() &&

    LSP_PROFILE_SQL_READ_ENABLED &&

    LSP_PROFILE_SQL_WRITER_ENABLED &&

    !lspDeletionRunning &&

    lspProfileProvider.stats().ready === true

  );

}


/* ==========================================
   VERIFIED SQL PROFILE SOCKET IDENTITY
========================================== */

function lspGetSqlProfileSocketIdentity(socket) {

  try {

    if (!lspSqlProfileSocketReady()) {
      return null;
    }

    const identity =
      lspVerifiedSocketIdentity(socket);

    if (

      !identity ||

      !socket.connected ||

      socket.data.authenticated !== true ||

      socket.data.uid !== identity.uid ||

      typeof identity.authVersion !== "string" ||

      lspLoginDeletionBlocked(identity.uid) ||

      lspSqlAuthMutationPending.has(identity.uid)

    ) {

      return null;

    }

    const account =
      lspSqlSessionProvider?.get(identity.uid);

    if (

      !account ||

      account.blocked !== false ||

      account.authVersion !== identity.authVersion

    ) {

      return null;

    }

    return identity;

  } catch {

    return null;

  }

}


/* ==========================================
   SINGLE PROFILE SOCKET RUNTIME
========================================== */

function getSqlProfileSocketRuntime() {

  if (!lspSqlProfileSocketReady()) {

    throw Object.assign(

      new Error("PROFILE_SQL_RUNTIME_NOT_READY"),

      {
        code: "PROFILE_SQL_RUNTIME_NOT_READY"
      }

    );

  }

  if (!lspSqlProfileSocketRuntime) {

    lspSqlProfileSocketRuntime =

      require("./lsp-profile-socket-runtime")
        .createProfileSocketRuntime({

          writer: lspProfileWriter,

          provider: lspProfileProvider,

          getIdentity:
            lspGetSqlProfileSocketIdentity,

          isReady:
            lspSqlProfileSocketReady,

          getPeers: uid => {

            const peers = [];

            for (const sid of activeUsers.get(uid) || []) {

              const peer =
                io.sockets.sockets.get(sid);

              if (peer?.connected) {
                peers.push(peer);
              }

            }

            return peers;

          }

        });

  }

  return lspSqlProfileSocketRuntime;

}


/* ==========================================
   SQL PROFILE UPDATE DISPATCH
========================================== */

async function lspHandleSqlProfileSocket(
  socket,
  data
) {

  if (!lspSqlProfileSocketReady()) {

    socket.emit("profile-update-fail", {

      ok: false,

      code: "PROFILE_SQL_RUNTIME_NOT_READY"

    });

    return;

  }

  const runtime =
    getSqlProfileSocketRuntime();

  const result =
    await runtime.handle(socket, data);

  if (

    result?.ok === true &&

    result.changed === true

  ) {

    /* Notification errors cannot undo
       a committed profile transaction. */

    try {

      emitActiveUsers();

      emitAllUsers();

    } catch {

      console.warn(

        "[SQL PROFILE] DIRECTORY_SYNC_FAILED"

      );

    }

  }

  return result;

}

function lspSqlAccountReady() {

  const wallet = lspWalletAuthority.status();

  return (

    lspLoginRuntimeReady() &&

    LSP_AUTH_SQL_ENABLED &&

    process.env.LSP_AUTH_SQL_WRITER_ENABLED
      === "true" &&

Number(process.env.LSP_PG_REQUIRED_MANIFEST)
  >= 7 &&

    wallet.sqlAuthoritative === true &&

    wallet.runtimeWriterEnabled === true &&

    wallet.cutoverReady === true

  );

}


/* ==========================================
   SQL LIFECYCLE AUTHORITY V21D.7D
========================================== */

function lspSqlLifecycleReady() {

  return (
    lspSqlAccountReady() &&

    process.env.LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED
      === "true"
  );

}


function getSqlLifecycleWriter() {

  if (!lspSqlLifecycleReady()) {
    throw new Error(
      "SQL_ACCOUNT_LIFECYCLE_NOT_READY"
    );
  }

  if (!lspSqlLifecycleWriter) {

    lspSqlLifecycleWriter =
      require("./lsp-account-lifecycle")
        .createLifecycleWriter();

  }

  return lspSqlLifecycleWriter;

}

function getSqlAuthWriter() {

  if (!lspSqlAccountReady()) {

    throw new Error("SQL_ACCOUNT_AUTHORITY_NOT_READY");

  }

  if (!lspSqlAuthWriter) {

    lspSqlAuthWriter =
      require("./lsp-auth-writer")
        .createAuthWriter();

  }

  return lspSqlAuthWriter;

}


/* ==========================================
   SQL SESSION CACHE REFRESH
========================================== */

async function startSqlSessionProvider() {

  if (!lspSqlSessionProvider) return;

  if (lspSqlSessionTimer) return;

  await lspSqlSessionProvider.refresh();

  if (lspLife.state === "draining") {

    lspSqlSessionProvider.invalidate();

    return;

  }

  lspSqlSessionTimer = setInterval(() => {

    void lspSqlSessionProvider.refresh()

      .catch(error => {

        console.error(
          "[SQL SESSION CACHE]",
          error.code || error.name
        );

      });

  }, 1500);

  lspSqlSessionTimer.unref();

}


function stopSqlSessionProvider() {

  if (lspSqlSessionTimer) {

    clearInterval(lspSqlSessionTimer);

    lspSqlSessionTimer = null;

  }

  lspSqlSessionProvider?.invalidate();

}



const securityAuth = require("./security-auth")
  .createAuth({

    secret: SPIRIT_SECRET,

  loadUsers: () => loadUsers(),


getSessionAccount:

  lspSqlSessionProvider

    ? uid => {

        if (lspSqlAuthMutationPending.has(uid)) {
          return null;
        }

        return lspSqlSessionProvider.get(uid);

      }

    : undefined,


    allowedOrigins: [
      ...LSP_ALLOWED_ORIGINS
    ]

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

  async (req, res) => {


    

    const uid = req.auth.uid;

    /* ==========================================
   POSTGRESQL SESSION REVOCATION
   V21D.7C
========================================== */

if (lspSqlMutationRequested()) {

  return await lspHandleSqlCredentialMutation(
    req,
    res,
    {

      uid,

      action: "revoke_sessions",

      requireSession: true

    }
  );

}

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


/* ==========================================
   LIVESTREAM PRO SESSION ISSUER
   V21D.7A

   AUTHORITY INDEPENDENT
   NO USERS.JSON READ
========================================== */

function spiritCreateSessionFromIdentity(identity) {

  if (

    typeof SPIRIT_SECRET !== "string" ||

    SPIRIT_SECRET.length < 32

  ) {

    throw new Error("SESSION_SECRET_INVALID");

  }


  if (

    !identity ||

    typeof identity.uid !== "string" ||

    !identity.uid ||

    identity.uid.length > 128 ||

    identity.blocked !== false ||

    typeof identity.authVersion !== "string" ||

    !identity.authVersion ||

    identity.authVersion.length > 256

  ) {

    throw new Error("SESSION_IDENTITY_INVALID");

  }


  const payload = Buffer.from(

    JSON.stringify({

      uid: identity.uid,

      exp: Date.now() + 7 * 86400000,

      nonce: crypto
        .randomBytes(16)
        .toString("hex"),

      ver: identity.authVersion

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

/* ==========================================
   UNIFIED VERIFIED SOCKET IDENTITY
   V21D.7D
========================================== */

function lspVerifiedSocketIdentity(socket) {

  try {

    const identity =
      securityAuth.getSocketIdentity(socket);

    if (
      !identity ||
      lspDeletionTombstones.has(identity.uid) ||
      lspSqlAuthMutationPending.has(identity.uid)
    ) {
      return null;
    }

    return identity;

  } catch {
    return null;
  }

}


function getVerifiedTransferUid(socket) {

  return lspVerifiedSocketIdentity(socket)?.uid
    || null;

}


/* ==========================================
   ACCOUNT ROLE / LIVE ROOM ROLE SEPARATION
========================================== */

function lspApplySocketAccountRole(socket, role) {

  socket.data.accountRole = role;

  const room = rooms.get(socket.data.roomId);

  const isHost =
    room?.broadcasterId === socket.id;

  const isViewer =
    room?.viewers?.has(socket.id) === true;

  if (!isHost && !isViewer) {

    socket.data.role = role;

  }

}
/* ==========================================
   LIVESTREAMPRO - VERIFIED SOCKET IDENTITY
   NEVER TRUST CLIENT-SUPPLIED UID
========================================== */
io.use(async (socket, next) => {

  if (
    lspLife.state !== "ready" ||
    LSP_MAINTENANCE
  ) {

    return next(
      new Error("SERVER_UNAVAILABLE")
    );

  }

  /* Reset server-controlled identity */

  socket.data.uid = null;
  socket.data.role = "guest";
  socket.data.accountRole = "guest";
  socket.data.profile = null;
  socket.data.sessionId = null;
  socket.data.authenticated = false;

  try {

    const cookie =
      socket.handshake.headers.cookie;

    const identity =
      securityAuth.getIdentity(cookie);

    /* Keep anonymous access for public features */

    if (!identity) {
      return next();
    }

    const uid = identity.uid;

    if (
      lspDeletionTombstones.has(uid) ||
      lspSqlAuthMutationPending.has(uid)
    ) {

      return next(
        new Error("ACCOUNT_UNAVAILABLE")
      );

    }

    let profile;


    /* ======================================
       SQL ACCOUNT AUTHORITY
    ====================================== */

    if (LSP_AUTH_SQL_ENABLED) {

      if (!lspSqlAccountReady()) {

        return next(
          new Error("SQL_ACCOUNT_AUTHORITY_NOT_READY")
        );

      }

      profile = await require(
        "./lsp-auth-runtime"
      ).readLoginProfile(
        uid,
        identity.authVersion
      );

    } else {

      /* Legacy authority until cutover */

      const users = loadUsers();

      const account =
        Object.hasOwn(users, uid)
          ? users[uid]
          : null;

      if (
        !account?.profile ||
        account.profile.accountBlocked
      ) {

        return next(
          new Error("ACCOUNT_UNAVAILABLE")
        );

      }

      profile = {
        ...account.profile
      };

    }


    /* Revalidate after asynchronous SQL read */

    const latest =
      securityAuth.getIdentity(cookie);

    if (
      !profile ||
      !latest ||
      latest.uid !== identity.uid ||
      latest.sessionId !== identity.sessionId ||
      latest.authVersion !== identity.authVersion ||
      latest.role !== identity.role ||
      lspDeletionTombstones.has(uid) ||
      lspSqlAuthMutationPending.has(uid) ||
      lspLife.state !== "ready" ||
      LSP_MAINTENANCE
    ) {

      return next(
        new Error("ACCOUNT_SESSION_CHANGED")
      );

    }


    /* Assign verified identity only */

    socket.data.uid = latest.uid;

    socket.data.sessionId = latest.sessionId;

    socket.data.accountRole = latest.role;

    socket.data.role = latest.role;

    socket.data.profile = {
      ...profile,
      uid: latest.uid
    };

    socket.data.authenticated = true;

    return next();

  } catch (error) {

    console.error(
      "[SOCKET AUTH]",
      error.code || error.name
    );

    socket.data.uid = null;
    socket.data.role = "guest";
    socket.data.accountRole = "guest";
    socket.data.profile = null;
    socket.data.sessionId = null;
    socket.data.authenticated = false;

    return next(
      new Error("AUTH_UNAVAILABLE")
    );

  }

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

    const identity =
      lspVerifiedSocketIdentity(socket);

    if (!identity) {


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

    /* Refresh account authorization only */

    socket.data.accountRole = identity.role;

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

/* ==========================================
   LSP MEMORY CLEANUP V1.1
========================================== */

function lspSweepTransientMemory(now = Date.now()) {

  const removed = {
    adminAttempts: 0,
    adminSessions: 0,
    paymentAttempts: 0,
    transferAttempts: 0
  };


  /* ==========================================
     ADMIN LOGIN ATTEMPTS
  ========================================== */

  for (const [ip, attempt] of lspAdminAttempts) {

    if (now >= attempt.resetAt) {

      lspAdminAttempts.delete(ip);

      removed.adminAttempts++;

    }

  }


  /* ==========================================
     EXPIRED ADMIN SESSIONS
  ========================================== */

  for (const [key, session] of lspAdminSessions) {

    if (now >= session.expiresAt) {

      lspAdminSessions.delete(key);

      removed.adminSessions++;

    }

  }


  /* ==========================================
     PAYMENT ATTEMPTS
  ========================================== */

  for (const [uid, attempts] of pgCreateAttempts) {

    const recent = attempts.filter(
      t => now - t < 60000
    );

    if (recent.length === 0) {

      pgCreateAttempts.delete(uid);

      removed.paymentAttempts++;

    } else if (
      recent.length !== attempts.length
    ) {

      pgCreateAttempts.set(uid, recent);

    }

  }


  /* ==========================================
     TRANSFER SECURITY ATTEMPTS
  ========================================== */

  for (
    const [uid, record]
    of transferSecurityAttempts
  ) {

    const windowExpired =
      now - record.startedAt >
      TRANSFER_SECURITY_LOCK_MS;

    const lockExpired =
      !record.lockUntil ||
      record.lockUntil <= now;

    if (windowExpired && lockExpired) {

      transferSecurityAttempts.delete(uid);

      removed.transferAttempts++;

    }

  }

  return removed;

}

function getLspAdminActorUid() {

  /* SQL authority: never fallback to JSON */

  if (lspGameHistorySqlRequested()) {

    if (
      !lspSqlAccountReady() ||
      lspDeletionRunning
    ) return null;

    const uid = String(
      process.env.LSP_ADMIN_ACTOR_UID || ""
    ).trim();

    if (!uid || !lspSqlSessionProvider) {
      return null;
    }

    if (lspSqlAuthMutationPending.has(uid)) {
      return null;
    }

    const account =
      lspSqlSessionProvider.get(uid);

    if (
      !account ||
      account.blocked ||
      account.role !== "admin"
    ) {
      return null;
    }

    return uid;

  }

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

const actorUid = auth
  ? getLspAdminActorUid()
  : null;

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

const actorUid = auth
  ? getLspAdminActorUid()
  : null;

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
   ADMIN - PERFORMANCE MONITORING V1.0
========================================== */

app.get(

  "/api/admin/performance/stats",

  (req, res) => {

    res.set(
      "Cache-Control",
      "no-store"
    );

    if (!req.lspAdminActorUid) {

      return res.status(403).json({
        ok: false
      });

    }

    const performance =
      lspPerformance.getStats();

    return res.json({

      ok: true,

      ready: performance !== null,

      performance

    });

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



app.use(express.static(path.join(__dirname, "public")));



/* ==========================================
   SHARED SQL ADMIN TOPUP HANDLER
========================================== */

/* ==========================================
   UNIFIED SQL ADMIN TOPUP
   V21F.3
========================================== */

async function lspHandleSqlAdminTopup(
  req,
  res,
  targetUid,
  amount,
  note = ""
) {

  return lspHandleSqlAdminFinancial(

    req,

    res,

    "topup",

    {
      ...req.body,
      targetUid,
      amount,
      note
    }

  );

}

/* ==========================================
   ADMIN TOPUP AUTHORITY CONTROLLER V1.0
========================================== */

async function lspAdminTopupRequest(
  req,
  res,
  targetUid,
  rawAmount,
  note = ""
) {
  const actorUid = req.lspAdminActorUid;

  const requestId = req.body?.requestId;

  const fail = (status, error) =>
    res.status(status).json({
      ok: false,
      success: false,
      error,
      message: error
    });

  if (
    !actorUid ||
    req.body?.expectedAdminUid !== actorUid
  ) {
    return fail(403, "ADMIN_IDENTITY_CHANGED");
  }

  if (
    typeof requestId !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
      .test(requestId)
  ) {
    return fail(400, "INVALID_TOPUP_REQUEST_ID");
  }

  if (
    typeof targetUid !== "string" ||
    !targetUid.trim() ||
    typeof note !== "string" ||
    note.length > 1000
  ) {
    return fail(400, "INVALID_TOPUP_DATA");
  }

  targetUid = targetUid.trim();

  const amount = securityTransaction.parseAmount(
    rawAmount,
    targetUid
  );

  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0
  ) {
    return fail(400, "INVALID_AMOUNT");
  }

/* ==========================================
   SQL AUTHORITY FIRST
========================================== */

if (lspSqlTransferEnabled()) {

  return lspHandleSqlAdminTopup(
    req,
    res,
    targetUid,
    amount,
    note
  );

}

if (lspSqlAccountReadRequested()) {

  return fail(
    503,
    "ADMIN_TOPUP_SQL_NOT_READY"
  );

}

/* LEGACY JSON AUTHORITY */

const db = loadUsers();

const actor = db[actorUid];

  if (
    actor?.role !== "admin" ||
    actor?.profile?.accountBlocked
  ) {
    return fail(403, "NOT_ADMIN");
  }

  const id = requestId.toLowerCase();

  const payloadHash = crypto
    .createHash("sha256")
    .update(JSON.stringify([
      "topup.admin",
      actorUid,
      targetUid,
      id,
      String(amount),
      note
    ]))
    .digest("hex");

  /* ======================================
     LEGACY RECEIPT REPLAY PROTECTION

     Also checked before SQL cutover path.
  ====================================== */

  const receipts =
    actor.lspAdminTopupReceipts || {};

  if (
    typeof receipts !== "object" ||
    Array.isArray(receipts)
  ) {
    return fail(503, "INVALID_TOPUP_RECEIPTS");
  }

  const previous = receipts[id];

  if (previous) {

    if (previous.payloadHash !== payloadHash) {
      return fail(409, "REQUEST_PAYLOAD_CONFLICT");
    }

    return res.json({
      ok: true,
      success: true,
      requestId: id,
      uid: previous.targetUid,
      reused: true,
      message: "Top-up already recorded."
    });

  }


  /* ======================================
     LEGACY JSON AUTHORITY
  ====================================== */

  const user = Object.hasOwn(db, targetUid)
    ? db[targetUid]
    : null;

  if (
    !user?.profile ||
    user.profile.accountBlocked
  ) {
    return fail(404, "RECIPIENT_UNAVAILABLE");
  }

  const current = securityTransaction.parseBalance(
    user.profile.coins,
    targetUid
  );

  const deposited = securityTransaction.parseBalance(
    user.profile.coinDeposit,
    targetUid
  );

  if (
    current === null ||
    deposited === null ||
    !securityTransaction.canCredit(
      current, amount, targetUid
    ) ||
    !securityTransaction.canCredit(
      deposited, amount, targetUid
    )
  ) {
    return fail(409, "INVALID_BALANCE");
  }

  const now = Date.now();

  user.profile.coins = current + amount;

  user.profile.coinDeposit =
    deposited + amount;

  const start = getTodayStartTsVN();

  user.profile.depositLogs = (
    Array.isArray(user.profile.depositLogs)
      ? user.profile.depositLogs
      : []
  ).filter(item =>
    Number(item?.time) >= start &&
    Number(item?.time) < start + 86400000
  );

  user.profile.depositLogs.unshift({
    requestId: id,
    amount,
    time: now,
    by: actorUid,
    type: "deposit",
    note
  });

  user.profile.adminLogs ||= [];

  user.profile.adminLogs.unshift({
    requestId: id,
    type: "topup",
    by: actorUid,
    amount,
    note,
    ts: now
  });

  /* Balance + receipt in the same write */

  actor.lspAdminTopupReceipts = receipts;

  receipts[id] = {
    requestId: id,
    targetUid,
    amount,
    payloadHash,
    coinsAfter: user.profile.coins,
    createdAt: now
  };

  saveUsers(db);

  /* Post-commit notifications */

  try {

    securityTransaction.record(
      "successfulTransactions",
      targetUid
    );

    emitCoinUpdate(targetUid);

    const text =
      `You have received ${amount.toLocaleString()} coins` +
      (note ? `\nNote: ${note}` : "");

lspAppendLegacyNotification(targetUid, {
  type: "topup",
  from: actorUid,
  text,
  amount,
  time: now,
  read: false
});

    emitToUser(targetUid, "system-notify", {
      type: "topup",
      text,
      amount
    });

    Promise.resolve(
      sendPushToUser(targetUid, {
        title: "Coins added successfully",
        body:
          `You have received ${amount.toLocaleString()} coins`,
        tag: "admin-topup"
      })
    ).catch(() => {});

  } catch {

    console.warn(
      "[ADMIN TOPUP] Notification failed"
    );

  }

  return res.json({
    ok: true,
    success: true,
    uid: targetUid,
    requestId: id,
    coins: user.profile.coins,
    reused: false,
    message: "Top-up recorded successfully."
  });

}

app.post("/api/admin/deposit", async (req, res) => {

  return lspAdminTopupRequest(
    req,
    res,
    req.body?.username,
    req.body?.amount,
    req.body?.note ?? ""
  );

});



app.post("/api/admin/time-race/override", (req, res) => {

  return res.status(410).json({

    ok: false,

    code: "TIME_RACE_OVERRIDE_DISABLED"

  });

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

  const uid = req.headers["x-uid"];

  if(!uid) return res.json({history:[]});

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




/* ADMIN ACCOUNT READ AUTHORITY V21F.11E.3 */

async function lspReadAdminRouteAccounts(req, targetUid = null) {

  const uid = req.lspAdminActorUid;
  const session = getLspAdminSession(req);

  if (
    !uid ||
    session?.session.actorUid !== uid ||
    getLspAdminActorUid() !== uid ||
    lspDeletionRunning ||
    lspLoginDeletionBlocked(uid) ||
    lspSqlAuthMutationPending.has(uid)
  ) return null;

  if (!lspGameHistorySqlRequested()) {

    const users = loadUsers();

    if (
      users[uid]?.role !== "admin" ||
      !users[uid]?.profile ||
      users[uid].profile.accountBlocked
    ) return null;

    return { sql: false, users };

  }

  if (!lspSqlAccountReady()) {
    throw new Error("ADMIN_SQL_NOT_READY");
  }

  const accounts = await lspReadAdminFinancialAccounts(
    [...new Set([uid, targetUid].filter(Boolean))]
  );

  const actor = accounts.get(uid);
  const latest = getLspAdminSession(req);

  if (
    !lspSqlAccountReady() ||
    lspDeletionRunning ||
    latest?.key !== session.key ||
    latest?.session.actorUid !== uid ||
    getLspAdminActorUid() !== uid ||
    actor?.role !== "admin" ||
    actor.blocked !== false ||
    lspLoginDeletionBlocked(uid) ||
    lspSqlAuthMutationPending.has(uid)
  ) return null;

  return { sql: true, accounts };

}


/* ==========================================
   ADMIN - MEMBER ACCOUNT OVERVIEW
   Trả dữ liệu nhân vật cho phiên Admin
========================================== */
app.get("/api/admin/deposit-user-info", async (req, res) => {

  res.set("Cache-Control", "no-store");

  const uid = String(req.query.uid || "").trim();

  if (!lspValidLoginUid(uid)) {
    return res.status(400).json({
      ok: false,
      error: "INVALID_UID"
    });
  }

  try {

    const access = await lspReadAdminRouteAccounts(req, uid);

    if (!access) {
      return res.status(403).json({
        ok: false,
        error: "ADMIN_AUTH_REQUIRED"
      });
    }

    const row = access.sql
      ? access.accounts.get(uid)
      : access.users[uid]?.profile;

    if (
      !row ||
      lspLoginDeletionBlocked(uid) ||
      lspSqlAuthMutationPending.has(uid)
    ) {
      return res.status(404).json({
        ok: false,
        error: "MEMBER_NOT_FOUND"
      });
    }

    function amount(value) {

      if (
        access.sql &&
        (
          typeof value !== "string" ||
          !/^\d+$/.test(value)
        )
      ) {
        throw new Error("INVALID_SQL_WALLET");
      }

      const n = Number(value ?? 0);

      if (!Number.isSafeInteger(n) || n < 0) {
        throw new Error("INVALID_WALLET");
      }

      return n;

    }

    return res.json({

      ok: true,

      user: {

        uid,

        name: row.name || uid,

        avatar: normalizeAvatar(row.avatar),

        level: Number(row.level ?? 1),

        exp: Number(row.exp ?? 0),

        coinDeposit: amount(
          access.sql
            ? row.coin_deposit
            : row.coinDeposit
        ),

        coinSent: amount(
          access.sql
            ? row.coin_sent
            : row.coinSent
        ),

        coinReceived: amount(
          access.sql
            ? row.coin_received
            : row.coinReceived
        ),

        coins: amount(row.coins)

      }

    });

  } catch {

    return res.status(503).json({
      ok: false,
      error: "ADMIN_ACCOUNT_UNAVAILABLE"
    });

  }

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



app.get(

  "/api/time-race/my-history",

  securityAuth.requireAuth,

  async (req, res) => {

    res.set("Cache-Control", "no-store");

    const identity = req.auth;
    const uid = identity?.uid;

    if (!uid) {
      return res.status(401).json({
        ok: false,
        error: "AUTH_REQUIRED"
      });
    }

    try {

      if (lspGameHistorySqlRequested()) {

        if (!await lspGameHistoryAccountValid(identity)) {
          return res.status(403).json({
            ok: false,
            error: "HISTORY_UNAVAILABLE"
          });
        }

        const history = await lspReadSqlGameHistory(
          uid,
          "time-race"
        );

        if (!await lspGameHistoryAccountValid(identity)) {
          return res.status(403).json({
            ok: false,
            error: "HISTORY_UNAVAILABLE"
          });
        }

        const latest = securityAuth.getIdentity(
          req.headers.cookie
        );

        if (
          latest?.uid !== uid ||
          latest.sessionId !== identity.sessionId ||
          latest.authVersion !== identity.authVersion ||
          lspLoginDeletionBlocked(uid)
        ) {

          return res.status(401).json({
            ok: false,
            error: "SESSION_CHANGED"
          });

        }

        return res.json(history);

      }

      if (lspLegacyGameBlocked()) {

        return res.status(503).json({
          ok: false,
          error: "HISTORY_UNAVAILABLE"
        });

      }

      const user = loadUsers()[uid];

      return res.json(
        filterTimeRaceHistoryToday(
          user?.timeRaceHistory
        )
      );

    } catch {

      return res.status(503).json({
        ok: false,
        error: "GAME_HISTORY_UNAVAILABLE"
      });

    }

  }

);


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







// ===== GET INBOX (SYNC KHI MỞ MESSAGES) =====
/* ==========================================
   UNIFIED INBOX READ AUTHORITY
========================================== */

async function lspReadOwnInboxRuntime(identity) {

  if (

    !identity?.uid ||

    lspLoginDeletionBlocked(identity.uid)

  ) {

    throw new Error("INBOX_AUTH_REQUIRED");

  }


  if (lspContentSqlRequested()) {

    if (!lspContentRuntimeReady()) {

      throw new Error(
        "CONTENT_SQL_RUNTIME_NOT_READY"
      );

    }

    const rows = await lspContentReader.readOwnInbox(

      identity.uid,

      identity.authVersion

    );

    return rows.map(row => ({

      ...row.item,

      inboxItemKey: row.itemKey,

      inboxRevision: row.revision

    }));

  }


  /* Prevent stale JSON fallback */

  if (lspSqlAccountReadRequested()) {

    throw new Error(
      "INBOX_SQL_RUNTIME_NOT_READY"
    );

  }

  return userInbox.get(identity.uid) || [];

}


app.get(

  "/api/inbox",

  securityAuth.requireAuth,

  async (req, res) => {

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    const identity = req.auth;

    try {

      const list =
        await lspReadOwnInboxRuntime(identity);

      const latest =
        securityAuth.getIdentity(
          req.headers.cookie
        );

      if (

        !latest ||

        latest.uid !== identity.uid ||

        latest.sessionId !== identity.sessionId ||

        latest.authVersion !== identity.authVersion ||

        lspLoginDeletionBlocked(identity.uid)

      ) {

        return res.status(401).json({

          ok: false,

          error: "INBOX_AUTH_REQUIRED"

        });

      }

return res.json({

  ok: true,

  list,

  authority: lspContentSqlRequested()

    ? "POSTGRESQL"

    : "JSON",

  protocolVersion: 2

});

    } catch {

      return res.status(503).json({

        ok: false,

        error: "INBOX_RUNTIME_UNAVAILABLE"

      });

    }

  }

);



/* ==========================================
   WITHDRAWAL HISTORY - 30 DAYS
   LIVESTREAM PRO
========================================== */

const WITHDRAW_HISTORY_DAYS = 30;

const WITHDRAW_HISTORY_TTL =
  WITHDRAW_HISTORY_DAYS * 24 * 60 * 60 * 1000;

app.get("/api/withdraw-history", async (req, res) => {

  const uid = req.auth?.uid;

  if (!uid) {
    return res.status(401).json({
      ok: false,
      error: "AUTH_REQUIRED"
    });
  }


  res.setHeader("Cache-Control", "no-store");

/* SQL WITHDRAWAL HISTORY AUTHORITY V21F.11F.2 */

if (lspGameHistorySqlRequested()) {

  try {

    const identity = req.auth;

    if (!await lspGameHistoryAccountValid(identity)) {

      return res.status(403).json({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });

    }

    const now = Date.now();

    const cutoff = now - WITHDRAW_HISTORY_TTL;

    const archive = await require("./lsp-database").query(`

      SELECT
        payload,
        sha256,
        byte_count::text

      FROM lsp_legacy_stage.files

      WHERE filename = 'withdraw_requests.json'

    `);

    const row = archive.rows[0];

    if (
      archive.rowCount !== 1 ||
      !Buffer.isBuffer(row.payload) ||
      row.payload.length > 8 * 1024 * 1024 ||
      String(row.payload.length) !== row.byte_count ||
      crypto.createHash("sha256")
        .update(row.payload)
        .digest("hex") !== row.sha256
    ) {

      throw new Error("WITHDRAW_ARCHIVE_INVALID");

    }

    const historical = JSON.parse(
      row.payload.toString("utf8")
    );

    if (
      !Array.isArray(historical) ||
      historical.some(item =>

        !item ||
        typeof item.id !== "string" ||
        !item.id ||
        !["approved", "rejected"].includes(item.status)

      )
    ) {

      throw new Error(
        "WITHDRAW_ARCHIVE_RECONCILIATION_REQUIRED"
      );

    }

    const mine = historical.filter(item =>

      item.uid === uid &&

      Number(
        item.handledAt || item.createdAt || 0
      ) >= cutoff

    );

    const rows = await lspRunSqlTransfer(

      service => service.repository.listWithdrawals({
        uid,
        cutoff
      })

    );

    const ids = new Set(
      mine.map(item => item.id)
    );

    if (ids.size !== mine.length) {
      throw new Error("WITHDRAW_DUPLICATE_ID");
    }

    const name =
      lspProfileProvider.get(uid)?.name || uid;

    for (const row of rows) {

      if (
        row.uid !== uid ||
        ids.has(row.id)
      ) {

        throw new Error("WITHDRAW_HISTORY_CONFLICT");

      }

      ids.add(row.id);

      const { metaSeq, ...display } = row;

      mine.push({
        ...display,
        name
      });

    }

    const latest = securityAuth.getIdentity(
      req.headers.cookie
    );

    if (
      !lspSqlAccountReady() ||
      lspDeletionRunning ||
      lspLoginDeletionBlocked(uid) ||
      lspSqlAuthMutationPending.has(uid) ||
      latest?.uid !== uid ||
      latest.sessionId !== identity.sessionId ||
      latest.authVersion !== identity.authVersion
    ) {

      return res.status(401).json({
        ok: false,
        error: "SESSION_EXPIRED"
      });

    }

    mine.sort((a, b) =>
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

  } catch {

    return res.status(503).json({
      ok: false,
      error: "WITHDRAWAL_HISTORY_UNAVAILABLE"
    });

  }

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



// 🔐 BẢO VỆ TRANG ADMIN
app.get("/lsp-admin-128995.html", (req, res) => {
  const uid = req.headers["x-uid"];
  if (!uid) return res.status(403).send("Forbidden");

  const db = loadUsers();
  const acc = db[uid];

  if (!acc || acc.role !== "admin") {
    return res.status(403).send("Not allowed");
  }

  res.sendFile(path.join(__dirname, "public", "lsp-admin-128995.html"));
});




/* ==========================================
   MARKET SQL RUNTIME BRIDGE V21F.8B
========================================== */

function lspMarketRuntimeReady() {

  return (

    lspSqlAccountReady() &&

    lspSqlLifecycleReady() &&

    lspSqlTransferEnabled() &&

    process.env.LSP_MARKET_SQL_ENABLED === "true" &&

    lspLife.state === "ready" &&

    !lspDeletionRunning

  );

}

async function lspReadSqlMarket() {

  if (!lspMarketRuntimeReady()) {

    throw new Error(
      "MARKET_SQL_NOT_READY"
    );

  }

  return lspRunSqlTransfer(

    service => {

      const runtime =
        service.repository.marketRuntime;

      if (!runtime) {

        throw new Error(
          "MARKET_RUNTIME_UNAVAILABLE"
        );

      }

      return runtime.readMarket();

    }

  );

}

async function lspRunSqlMarketMutation(input) {

  if (!lspMarketRuntimeReady()) {

    throw new Error(
      "MARKET_SQL_NOT_READY"
    );

  }

  return lspRunSqlTransfer(

    service => {

      const runtime =
        service.repository.marketRuntime;

      if (!runtime) {

        throw new Error(
          "MARKET_RUNTIME_UNAVAILABLE"
        );

      }

      return runtime.execute(input);

    }

  );

}



/* ==========================================
   MARKET SQL API CONTROLLER V21F.8C.1
========================================== */

const LSP_MARKET_USER_ACTIONS = Object.freeze({

  "/rent": "rent",

  "/extend": "extend",

  "/product/buy": "buy",

  "/product/delete": "product-delete",

  "/order/contact": "contact",

  "/order/received": "received",

  "/order/cancel": "cancel",

  "/order/done": "done",

  "/order/hide": "hide",

  "/product/add": "product-add",

"/product/update": "product-update",

"/order/dispute": "dispute",



});

function lspMarketPublicBooth(id, booth) {

  if (!booth) return null;

  return {

    boothId: id,

    ownerUid: booth.ownerUid,

    name: booth.name,

    logo: normalizeAvatar(booth.logo),

    expireAt: booth.expireAt,

    locked: Boolean(booth.locked),

    trial: Boolean(booth.trial)

  };

}


/* SQL MARKET READ API */

async function lspHandleSqlMarketRead(req, res) {

  const identity = securityAuth.getIdentity(
    req.headers.cookie
  );

  const uid = identity?.uid || null;

  const state = await lspReadSqlMarket();

  const latest = securityAuth.getIdentity(
    req.headers.cookie
  );

  if (

    (latest?.uid || null) !== uid ||

    latest?.sessionId !== identity?.sessionId ||

    latest?.authVersion !== identity?.authVersion ||

    (uid && lspLoginDeletionBlocked(uid))

  ) {

    return res.status(401).json({

      ok: false,

      error: "SESSION_CHANGED"

    });

  }

  /* MARKET DIRECTORY */

  if (req.path === "/") {

    const market = Object.create(null);

    const maxSlot = Math.max(

      12,

      ...Object.keys(state.market).map(Number)

    );

    if (
      !Number.isSafeInteger(maxSlot) ||
      maxSlot > 9999
    ) {

      throw new Error("INVALID_MARKET_INVENTORY");

    }

    for (let i = 1; i <= maxSlot; i++) {

      const id = String(i);

      market[id] = lspMarketPublicBooth(
        id,
        state.market[id]
      );

    }

    return res.json({

      ok: true,

      market,

      revision: state.revision,

      viewerUid: uid,

      hasUsedTrial: Boolean(
        uid &&
        state.usedTrials.includes(uid)
      )

    });

  }

  /* BOOTH DETAILS */

  const match = req.path.match(
    /^\/booth\/([1-9][0-9]{0,3})\/?$/
  );

  if (!match) {

    return res.status(404).json({

      ok: false,

      error: "MARKET_ROUTE_NOT_FOUND"

    });

  }

  const id = match[1];
  const booth = state.market[id];

  if (!booth) {

    return res.status(404).json({

      ok: false,

      error: "BOOTH_NOT_FOUND"

    });

  }

  if (booth.locked) {

    return res.status(403).json({

      ok: false,

      locked: true,

      error: "BOOTH_LOCKED"

    });

  }

  const isOwner =
    Boolean(uid && booth.ownerUid === uid);

  const products = (booth.products || []).map(p => ({

    id: p.id,

    name: p.name,

    price: p.price,

    desc: p.desc,

    stock: p.stock,

    image: p.image,

    images: Array.isArray(p.images)

      ? p.images

      : p.image ? [p.image] : [],

    createdAt: p.createdAt

  }));

  const orders = (booth.orders || []).filter(order =>

    isOwner

      ? !order.hiddenBySeller

      : Boolean(
          uid &&
          order.buyerUid === uid &&
          !order.hiddenByBuyer
        )

  );

  return res.json({

    ok: true,

    revision: state.revision,

    booth: {

      ...lspMarketPublicBooth(id, booth),

      products,

      orders

    }

  });

}


/* SQL MARKET WRITE API */

async function lspHandleSqlMarketWrite(
  req,
  res,
  action
) {

  const identity = req.auth;

  const fail = (status, error, retry = true) =>

    res.status(status).json({

      ok: false,

      error,

      message: "Unable to complete market operation.",

      retryWithSameRequestId: retry

    });

  if (

    !identity ||

    typeof identity.authVersion !== "string" ||

    req.body?.expectedActorUid !== identity.uid

  ) {

    return fail(403, "MARKET_IDENTITY_CHANGED");

  }

  const uid = identity.uid;

  const requestId = req.body?.requestId;

  if (

    typeof requestId !== "string" ||

    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
      .test(requestId)

  ) {

    return fail(400, "INVALID_MARKET_REQUEST_ID");

  }

  function sessionValid() {

    const latest = securityAuth.getIdentity(
      req.headers.cookie
    );

    return Boolean(

      lspMarketRuntimeReady() &&

      !req.aborted &&

      !res.destroyed &&

      latest?.uid === uid &&

      latest.sessionId === identity.sessionId &&

      latest.authVersion === identity.authVersion &&

      !lspLoginDeletionBlocked(uid) &&

      !lspSqlAuthMutationPending.has(uid)

    );

  }

  async function authorized(context) {

    if (

      !sessionValid() ||

      context.actorUid !== uid ||

      context.admin !== false ||

      !Array.isArray(context.participants)

    ) return false;

    const accounts =
      await lspReadSqlGiftAccounts(
        context.participants
      );

    return (

      sessionValid() &&

      accounts.get(uid)?.auth_version ===
        identity.authVersion &&

      context.participants.every(id =>

        accounts.has(id) &&

        !lspLoginDeletionBlocked(id) &&

        !lspSqlAuthMutationPending.has(id)

      )

    );

  }

  async function readProfile(id) {

    if (id !== uid || !sessionValid()) {
      throw new Error("MARKET_AUTHORIZATION_DENIED");
    }

    const accounts =
      await lspReadSqlGiftAccounts([id]);

    const profile = accounts.get(id);

    if (!profile) {
      throw new Error("MARKET_PROFILE_UNAVAILABLE");
    }

    return {

      uid: id,

      name: profile.name,

      avatar: normalizeAvatar(profile.avatar)

    };

  }

  let result;

  try {

    result = await lspRunSqlMarketMutation({

      ...req.body,

      actorUid: uid,

      action,

      requestId,

     readProfile,

verifyProductImage: async (ownerUid, url) => {

  if (
    ownerUid !== uid ||
    !sessionValid()
  ) return false;

  return r2MediaCleanup.verifyProductMedia(
    ownerUid,
    url
  );

},

assertAuthorized: authorized

    });

  } catch (error) {

    const code = error.code || error.message;

    console.warn("[SQL MARKET]", code);

    const rejected = new Set([

      "INVALID_MARKET_INTEGER",

      "INVALID_MARKET_TEXT",

      "INVALID_RENT_PLAN",

      "INVALID_TRIAL_PLAN",

      "INVALID_BOOTH_ID",

      "INSUFFICIENT_BALANCE",

      "ALREADY_RENTED",

      "ALREADY_HAVE_BOOTH",

      "TRIAL_USED",

      "OUT_OF_STOCK",

      "PRODUCT_PRICE_CHANGED",

      "PRODUCT_NOT_FOUND",

      "PRODUCT_HAS_ACTIVE_ORDERS",

      "ORDER_NOT_ALLOWED",

      "INVALID_ORDER_STATUS",

      "INVALID_PRODUCT",
"INVALID_PRODUCT_IMAGES",
"PRODUCT_LIMIT_REACHED",
"MARKET_REVISION_CHANGED",
"PRIVATE_EVIDENCE_STORAGE_REQUIRED",
"PRODUCT_MEDIA_OWNER_DENIED",
"PRODUCT_MEDIA_URL_INVALID",
"PRODUCT_MEDIA_CONTENT_DENIED",
"PRODUCT_MEDIA_KEY_INVALID",
"PRODUCT_MEDIA_OWNERSHIP_DENIED",





    ]);

    if (rejected.has(code)) {

      return fail(409, code, false);

    }

    return fail(503, "MARKET_OPERATION_UNCONFIRMED");

  }

  /* Transaction committed */

  const receipt = result.receipt;

  if (

    receipt.requestId !== requestId ||

    receipt.actorUid !== uid ||

    receipt.action !== action

  ) {

    return fail(503, "MARKET_RECEIPT_INVALID");

  }

  if (!result.reused) {

    try {

      for (const id of new Set(

        receipt.entries.map(entry => entry.uid)

      )) {

        emitCoinUpdate(id);

      }

      emitMarketUpdate(

        "market-sql-update",

        receipt.boothId

      );

    } catch {

      console.warn("[MARKET] REALTIME_SYNC_PENDING");

    }

  }

  return res.json({

    ok: true,

    requestId,

    reused: result.reused === true,

    operationId: receipt.operationId,

    boothId: receipt.boothId,

    revision: receipt.marketRevision,

    expireAt: receipt.change.expireAt ??
      receipt.change.booth?.expireAt,

    orderId: receipt.change.order?.id ??
      receipt.change.orderId,

      productId: receipt.change.product?.id,

  });

}


/* ==========================================
   MARKET SQL CUTOVER GUARD
========================================== */



/* ==========================================
   SQL ADMIN MARKET AUTHORITY
   V21F.8C.2
========================================== */

const LSP_MARKET_ADMIN_ACTIONS = Object.freeze({

  "/lock": "booth-lock",

  "/revoke": "booth-revoke",

  "/refund": "refund",

  "/approve-dispute": "approve"

});

async function lspHandleSqlAdminMarket(req, res) {

  const initial = getLspAdminSession(req);

  const uid = req.lspAdminActorUid;

  function sessionValid() {

    const latest = getLspAdminSession(req);

    return Boolean(

      initial &&
      latest &&
      uid &&
      lspMarketRuntimeReady() &&
      lspAdminSameOrigin(req) &&
      latest.key === initial.key &&
      latest.session.actorUid === uid &&
      getLspAdminActorUid() === uid &&
      !lspLoginDeletionBlocked(uid) &&
      !lspSqlAuthMutationPending.has(uid)

    );

  }

  async function authorized(context = null) {

    if (!sessionValid()) return false;

    const participants =
      context?.participants || [uid];

    if (
      context &&
      (
        context.actorUid !== uid ||
        context.admin !== true
      )
    ) return false;

    const accounts =
      await lspReadAdminFinancialAccounts(
        [...new Set([uid, ...participants])]
      );

    const actor = accounts.get(uid);

    return (

      sessionValid() &&

      actor?.role === "admin" &&

      actor.blocked === false &&

      participants.every(id =>

        accounts.has(id) &&

        !lspLoginDeletionBlocked(id) &&

        !lspSqlAuthMutationPending.has(id)

      )

    );

  }

  if (!await authorized()) {

    return res.status(403).json({

      ok: false,

      error: "ADMIN_AUTH_REQUIRED"

    });

  }

  /* PRIVATE DISPUTE DIRECTORY */

  if (
    req.method === "GET" &&
    req.path === "/disputes"
  ) {

    const state = await lspReadSqlMarket();

    const list = [];

    for (const [boothId, booth] of
      Object.entries(state.market)) {

      for (const order of booth?.orders || []) {

        if (order.status !== "dispute") {
          continue;
        }

        list.push({

          boothId,

          boothName: booth.name,

          ownerUid: booth.ownerUid,

          order

        });

      }

    }

    if (!await authorized()) {

      return res.status(403).json({

        ok: false,

        error: "ADMIN_AUTHORIZATION_CHANGED"

      });

    }

    return res.json({
      ok: true,
      list
    });

  }

  /* ADMIN MUTATIONS */

  if (

    req.method !== "POST" ||

    !Object.hasOwn(
      LSP_MARKET_ADMIN_ACTIONS,
      req.path
    )

  ) {

    return res.status(404).json({

      ok: false,

      error: "MARKET_ADMIN_ACTION_NOT_FOUND"

    });

  }

  const action =
    LSP_MARKET_ADMIN_ACTIONS[req.path];

  const requestId = req.body?.requestId;

  if (

    req.body?.expectedActorUid !== uid ||

    typeof requestId !== "string" ||

    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
      .test(requestId)

  ) {

    return res.status(400).json({

      ok: false,

      error: "INVALID_ADMIN_MARKET_REQUEST"

    });

  }

  let result;

  try {

    result = await lspRunSqlMarketMutation({

      ...req.body,

      actorUid: uid,

      requestId,

      action,

      assertAuthorized: authorized

    });

  } catch (error) {

    const code = error.code || error.message;

    const rejected = new Set([

      "BOOTH_HAS_ORDER_HISTORY",

      "BOOTH_OWNER_CHANGED",

      "ORDER_NOT_FOUND",

      "INVALID_ORDER_STATUS",

      "INVALID_BOOTH_LOCK",

      "INVALID_MARKET_TEXT",

      "REQUEST_PAYLOAD_CONFLICT"

    ]);

    console.warn("[SQL ADMIN MARKET]", code);

    return res.status(
      rejected.has(code) ? 409 : 503
    ).json({

      ok: false,

      error: rejected.has(code)
        ? code
        : "MARKET_ADMIN_OPERATION_UNCONFIRMED",

      retryWithSameRequestId:
        !rejected.has(code)

    });

  }

  const receipt = result.receipt;

  if (

    receipt.requestId !== requestId ||

    receipt.actorUid !== uid ||

    receipt.action !== action

  ) {

    return res.status(503).json({

      ok: false,

      error: "INVALID_ADMIN_MARKET_RECEIPT"

    });

  }

  if (!result.reused) {

    try {

      for (const id of new Set(

        receipt.entries.map(entry => entry.uid)

      )) {

        emitCoinUpdate(id);

      }

      const event = action === "booth-lock"

        ? (
            receipt.change.locked
              ? "lock"
              : "unlock"
          )

        : action === "booth-revoke"
          ? "revoke"
          : "order-update";

      emitMarketUpdate(event, receipt.boothId);

      if (action === "booth-lock") {

        io.emit("booth-force-locked", {

          boothId: receipt.boothId,

          locked: receipt.change.locked,

          ts: Date.now()

        });

      }

    } catch {

      console.warn(
        "[MARKET ADMIN] REALTIME_SYNC_PENDING"
      );

    }

  }

  return res.json({

    ok: true,

    requestId,

    operationId: receipt.operationId,

    reused: result.reused === true,

    boothId: receipt.boothId,

    revision: receipt.marketRevision

  });

}


/* ==========================================
   MARKET AUTHORITY ROUTER V21F.8C.1
========================================== */

app.use([

  "/api/market",

  "/api/admin/market"

], async (req, res, next) => {

  if (!lspMarketSqlRequested()) {

    // New SQL-only requests must never fall
    // back to the legacy financial writer.

    if (req.get("x-lsp-market-runtime") === "sql-v1") {

      return res.status(503).json({

        ok: false,

        error: "MARKET_SQL_NOT_READY"

      });

    }

    return next();

  }

  res.set("Cache-Control", "no-store");

  if (!lspMarketRuntimeReady()) {

    return res.status(503).json({

      ok: false,

      error: "MARKET_SQL_RUNTIME_NOT_READY"

    });

  }

  try {

    // Admin operations remain isolated until
    // admin authorization integration is ready.

if (req.baseUrl === "/api/admin/market") {

  return await lspHandleSqlAdminMarket(
    req,
    res
  );

}

if (req.baseUrl !== "/api/market") {

  return res.status(404).json({

    ok: false,

    error: "MARKET_ROUTE_NOT_FOUND"

  });

}

    if (req.method === "GET") {

      return await lspHandleSqlMarketRead(
        req,
        res
      );

    }

    if (

      req.method === "POST" &&

      Object.hasOwn(
        LSP_MARKET_USER_ACTIONS,
        req.path
      )

    ) {

      return await lspHandleSqlMarketWrite(

        req,

        res,

        LSP_MARKET_USER_ACTIONS[req.path]

      );

    }

    return res.status(503).json({

      ok: false,

      error: "MARKET_ACTION_NOT_ACTIVATED"

    });

  } catch (error) {

    console.warn(

      "[MARKET SQL API]",

      error.code || error.name

    );

    if (!res.headersSent) {

      return res.status(503).json({

        ok: false,

        error: "MARKET_UNAVAILABLE"

      });

    }

  }

});

app.post("/api/admin/market/approve-dispute", (req,res)=>{
  const { adminUid, orderId } = req.body;

  const users = loadUsers();
  if(!users[adminUid] || users[adminUid].role !== "admin")
    return res.status(403).json({ error:"not_admin" });

  const market = loadMarket();
  let found, booth, boothId;

  for(const [id,b] of Object.entries(market)){
    const o = (b.orders||[]).find(x=>x.id===orderId);
    if(o){
      found=o; booth=b; boothId=id;
      break;
    }
  }

  if(!found || found.status !== "dispute"){
    return res.json({ ok:false, error:"NOT_DISPUTE" });
  }

  // ✅ set done
  found.status = "done";
  found.doneAt = Date.now();
  found.adminApproved = true;   // 🧑‍⚖️ ĐÁNH DẤU ADMIN DUYỆT
  found.adminApprovedAt = Date.now();


  // 💰 trả tiền cho seller
  const seller = users[booth.ownerUid];
  const amount = Number(found.escrow || 0);

  if(seller?.profile && amount > 0){
    seller.profile.coinReceived =
      (seller.profile.coinReceived || 0) + amount;
    found.escrow = 0;
  }

  saveUsers(users);
  saveMarket(market);

  emitCoinUpdate(booth.ownerUid);

emitMarketUpdate("order-update", boothId);

  // 🔔 notify buyer + seller
  sendPushToUser(found.buyerUid,{
    title:"Dispute resolved",
    body:"An admin has approved the order.",
    tag:"dispute-approved"
  });

  sendPushToUser(booth.ownerUid,{
    title:"Order approved",
    body:`An admin has approved order ${found.productName}`,
    tag:"dispute-approved"
  });

  res.json({ ok:true });
});



app.get("/api/admin/market/disputes", (req,res)=>{
  const adminUid = req.headers["x-uid"];
  const users = loadUsers();

  if(!users[adminUid] || users[adminUid].role !== "admin")
    return res.status(403).json({ error:"not_admin" });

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




/* ==========================================
   SQL ADMIN USER DIRECTORY
   V21F.3
========================================== */

async function lspReadAdminFinancialAccounts(uids = null) {

  if (!lspSqlAccountReady()) {
    throw new Error("SQL_ACCOUNT_NOT_READY");
  }

  const result = await require("./lsp-database").query(`

    SELECT
      c.uid,

      COALESCE(
        c.authorization_data->'account'->>'role',
        'user'
      ) AS role,

      COALESCE(
        c.authorization_data->'profile'->'accountBlocked',
        'false'::jsonb
      ) AS blocked,

      COALESCE(
        NULLIF(c.credential_data->>'authVersion', ''),
        'legacy'
      ) AS auth_version,

      p.profile_data->>'name' AS name,
      p.profile_data->>'avatar' AS avatar,
      p.profile_data->'level' AS level,
      p.profile_data->'exp' AS exp,

      w.coins::text,

w.coin_sent::text,
w.coin_received::text,
w.coin_deposit::text

FROM lsp_accounts.credentials c

    JOIN lsp_accounts.profiles p
      ON p.uid = c.uid

    LEFT JOIN lsp_runtime.wallets w
      ON w.uid = c.uid

    WHERE (
      $1::text[] IS NULL
      OR c.uid = ANY($1::text[])
    )

    AND NOT EXISTS (
      SELECT 1
      FROM lsp_accounts.closures x
      WHERE x.uid = c.uid
    )

    AND NOT EXISTS (
      SELECT 1
      FROM lsp_deletion_stage.tombstones t
      WHERE t.uid_hash = encode(
        sha256(convert_to(c.uid, 'UTF8')),
        'hex'
      )
    )

    ORDER BY c.uid COLLATE "C"

    LIMIT 5001

  `, [uids]);

  if (result.rowCount > 5000) {

    throw new Error(
      "ADMIN_DIRECTORY_LIMIT_EXCEEDED"
    );

  }

  const accounts = new Map();

  for (const row of result.rows) {

    if (
      accounts.has(row.uid) ||
      typeof row.blocked !== "boolean"
    ) {

      throw new Error(
        "INVALID_ADMIN_ACCOUNT"
      );

    }

    accounts.set(row.uid, row);

  }

  return accounts;

}


// ===== ADMIN LIST USERS =====
app.get("/api/admin/users", async (req, res) => {

  res.set("Cache-Control", "no-store");

  const adminUid = req.lspAdminActorUid;

  if (lspSqlAccountReadRequested()) {

    try {

      const session = getLspAdminSession(req);

      if (
        !adminUid ||
        session?.session.actorUid !== adminUid ||
        !lspSqlAccountReady()
      ) {

        return res.status(403).json({
          ok: false,
          error: "ADMIN_AUTH_REQUIRED"
        });

      }

      const accounts =
        await lspReadAdminFinancialAccounts();

      const actor = accounts.get(adminUid);

      const latest = getLspAdminSession(req);

      if (
        actor?.role !== "admin" ||
        actor.blocked !== false ||
        latest?.key !== session.key ||
        getLspAdminActorUid() !== adminUid ||
        lspLoginDeletionBlocked(adminUid)
      ) {

        return res.status(403).json({
          ok: false,
          error: "NOT_ADMIN"
        });

      }

      const users = [];

      for (const row of accounts.values()) {

        const values = [
          row.coins,
          row.coin_sent,
          row.coin_received
        ];

        if (
          values.some(value =>
            typeof value !== "string" ||
            !/^\d+$/.test(value) ||
            !Number.isSafeInteger(Number(value))
          )
        ) {

          throw new Error(
            "INVALID_SQL_WALLET_BALANCE"
          );

        }

        users.push({

          uid: row.uid,

          name: row.name || row.uid,

          avatar: normalizeAvatar(row.avatar),

          coins: Number(row.coins),

          coinSent: Number(row.coin_sent),

          coinReceived: Number(row.coin_received),

          level: Number(row.level ?? 1),

          exp: Number(row.exp ?? 0),

          role: row.role,

          blocked: row.blocked

        });

      }

      return res.json({
        ok: true,
        authority: "POSTGRESQL",
        users
      });

    } catch {

      return res.status(503).json({
        ok: false,
        error: "ADMIN_DIRECTORY_UNAVAILABLE"
      });

    }

  }

  /* LEGACY JSON AUTHORITY */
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
app.get("/api/admin/live-rooms", async (req, res) => {

  res.set("Cache-Control", "no-store");

  try {

    if (!await lspReadAdminRouteAccounts(req)) {

      return res.status(403).json({
        error: "not_admin"
      });

    }

    return res.json({

      ok: true,

      rooms: getLobbyList(),

      ts: Date.now()

    });

  } catch {

    return res.status(503).json({

      ok: false,

      error: "ADMIN_LIVE_UNAVAILABLE"

    });

  }

});


app.get("/api/market", (req, res) => {

  cleanupExpiredBooths();

  const market = loadMarket();

  const result = Object.create(null);

  for (const [id, booth] of Object.entries(market)) {

    result[id] = booth ? {

      boothId: id,

      ownerUid: booth.ownerUid,

      name: booth.name,

      logo: booth.logo,

      expireAt: booth.expireAt,

      locked: Boolean(booth.locked)

    } : null;

  }

  res.set("Cache-Control", "no-store");

  return res.json({

    ok: true,

    market: result

  });

});

app.post("/api/market/order/received", (req,res)=>{
  const uid = req.headers["x-uid"];
  const { orderId } = req.body;

  if(!uid) return res.json({ ok:false, error:"NOT_LOGIN" });

  const market = loadMarket();
  let found, booth, boothId;

  for(const [id,b] of Object.entries(market)){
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

 emitMarketUpdate("order-update", boothId);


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




app.post("/api/market/order/dispute", (req,res)=>{
  const uid = req.headers["x-uid"];
  const { orderId, reason } = req.body;

  if(!uid) return res.json({ ok:false, error:"NOT_LOGIN" });

  const market = loadMarket();
  let found, booth, boothId;

  for(const [id,b] of Object.entries(market)){
    const o = (b.orders||[]).find(x=>x.id===orderId);
    if(o){
      found=o; booth=b; boothId=id;
      break;
    }
  }

  if(!found) return res.json({ ok:false, error:"ORDER_NOT_FOUND" });
  if(found.buyerUid !== uid)
    return res.json({ ok:false, error:"NO_PERMISSION" });

  if(!["contacted","buyer_received"].includes(found.status)){
    return res.json({
      ok:false,
      message:"You cannot file a dispute in the current order status."
    });
  }

  // 🔒 gắn dispute
  found.status = "dispute";

found.dispute = {
  reason,
  evidences: Array.isArray(req.body.evidences)
    ? req.body.evidences
    : [],
  ts: Date.now()
};


  saveMarket(market);

emitMarketUpdate("order-update", boothId);

  // 🔔 notify seller
  sendPushToUser(booth.ownerUid,{
    title:"Order disputed",
    body:`${found.productName} ×${found.qty}`,
    tag:"order-dispute"
  });

  res.json({ ok:true });
});



app.post("/api/admin/market/refund", (req,res)=>{
  const { adminUid, orderId } = req.body;

  const users = loadUsers();
  if(!users[adminUid] || users[adminUid].role!=="admin")
    return res.status(403).json({ error:"not_admin" });

  const market = loadMarket();
  let found, booth, boothId;

  for(const [id,b] of Object.entries(market)){
    const o=(b.orders||[]).find(x=>x.id===orderId);
    if(o){
      found=o; booth=b; boothId=id;
      break;
    }
  }

  if(!found || found.status!=="dispute")
    return res.json({ ok:false, error:"NOT_DISPUTE" });

  const buyer = users[found.buyerUid];
  if(buyer?.profile){
    buyer.profile.coins += found.escrow;
  }

  found.status = "refunded";
  found.escrow = 0;
  found.refundedAt = Date.now();

  saveUsers(users);
  saveMarket(market);

  emitCoinUpdate(found.buyerUid);

  emitMarketUpdate("order-update", boothId);

  res.json({ ok:true });
});


app.post("/api/market/order/hide", (req, res) => {
  const uid = req.headers["x-uid"];
  const { orderId, role } = req.body; 
  // role = "buyer" | "seller"

  if (!uid) return res.json({ ok: false, error: "NOT_LOGIN" });

  const market = loadMarket();
  let order, booth, boothId;

  // ✅ PHẢI LẤY boothId TỪ KEY
  for (const [id, b] of Object.entries(market)) {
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
if (!["done", "cancelled", "refunded"].includes(order.status)) {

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
emitMarketUpdate("order-update", boothId);

  res.json({ ok:true });
});


/* ==========================================
   DISPUTE MEDIA UPLOAD V1.5
========================================== */

app.post(

  "/api/upload-dispute-media",

  spiritAuth,


  (req, res, next) => {

  if (lspMarketSqlRequested()) {

    return res.status(503).json({

      ok: false,

      error: "PRIVATE_EVIDENCE_STORAGE_REQUIRED"

    });

  }

  return next();

},


  lspGuardedUpload(

    postMediaUpload.single("file"),

    async (req, res) => {

      lspDeletionAsyncInFlight++;

      try {

        if (!req.file) {

          return res.status(400).json({

            error: "NO_FILE"

          });

        }

        const safeName = req.file.originalname

          .normalize("NFD")

          .replace(/[\u0300-\u036f]/g, "")

          .replace(/[^a-zA-Z0-9._-]/g, "_");

        const key =
          `disputes/${Date.now()}_${safeName}`;

        const url = await uploadToR2(

          req.file.buffer,

          key,

          req.file.mimetype

        );

        return res.json({

          ok: true,

          url,

          type:
            req.file.mimetype.startsWith("video")

              ? "video"

              : "image"

        });

      } finally {

        lspDeletionAsyncInFlight--;

      }

    }

  )

);



app.post("/api/market/order/done", (req, res) => {
  const uid = req.headers["x-uid"];
  const { orderId } = req.body;

  if (!uid) return res.json({ ok: false, error: "NOT_LOGIN" });

  const market = loadMarket();
  let found, booth, boothId;

  // 🔍 tìm đơn + boothId ĐÚNG
  for (const [id, b] of Object.entries(market)) {
    const o = (b.orders || []).find(x => x.id === orderId);
    if (o) {
      found = o;
      booth = b;
      boothId = id;
      break;
    }
  }

  if (!found) return res.json({ ok: false, error: "ORDER_NOT_FOUND" });

  // 🔒 chỉ chủ shop
  if (booth.ownerUid !== uid)
    return res.json({ ok: false, error: "NO_PERMISSION" });

  // 🔒 chỉ khi người mua đã nhận hàng
  if (found.status !== "buyer_received") {
    return res.json({
      ok: false,
      error: "WAIT_BUYER",
      message: "Waiting for the buyer to confirm receipt."
    });
  }

  // =========================
  // ✅ 1️⃣ cập nhật trạng thái
  // =========================
  found.status = "done";
  found.doneAt = Date.now();

  // =========================
  // 💰 2️⃣ TRẢ TIỀN CHO SELLER
  // =========================
  const users = loadUsers();
  const seller = users[booth.ownerUid];

  const amount = Number(found.escrow || found.totalPrice || 0);

  if (seller && seller.profile && amount > 0) {
    seller.profile.coinReceived =
      (seller.profile.coinReceived || 0) + amount;

    // 🔓 giải phóng escrow
    found.escrow = 0;
  }

  saveUsers(users);
  saveMarket(market);

  // 🔄 realtime update ĐÚNG boothId
 emitMarketUpdate("order-update", boothId);
  // 🔄 realtime update coin cho seller
  emitCoinUpdate(booth.ownerUid);

  // =========================
  // 🔔 notify buyer
  // =========================
 const notifyText = `Order completed: ${found.productName} ×${found.qty}`;

  const sockets = activeUsers.get(found.buyerUid);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("system-notify", {
        type: "order-done",
        boothId,
        text: notifyText,
        ts: Date.now()
      });
    }
  }

  sendPushToUser(found.buyerUid, {
    title: "Order completed",
    body: notifyText,
    tag: "order-done"
  });

  res.json({ ok: true });
});





app.post("/api/market/order/contact", (req, res) => {
  const uid = req.headers["x-uid"];
  const { orderId } = req.body;

  if (!uid) return res.json({ ok:false, error:"NOT_LOGIN" });

  const market = loadMarket();
  let found, booth;

  for (const b of Object.values(market)) {
    const o = (b.orders || []).find(x => x.id === orderId);
    if (o) {
      found = o;
      booth = b;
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
emitMarketUpdate(
  "order-update",
  booth.boothId
);



  // 🔔 notify buyer
  const notifyText = `The seller has contacted the buyer about: ${found.productName}`;

  const sockets = activeUsers.get(found.buyerUid);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit("system-notify", {
        type: "order-contacted",
        boothId: booth.id,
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



app.post("/api/market/order/cancel", (req,res)=>{
  const uid = req.headers["x-uid"];
  const { orderId } = req.body;

  if(!uid) return res.json({ ok:false, error:"NOT_LOGIN" });

  const market = loadMarket();
  let found, booth, product;

  for(const b of Object.values(market)){
    const o = (b.orders || []).find(x => x.id === orderId);
    if(o){
      found = o;
      booth = b;
      product = (b.products || []).find(p => p.id === o.productId);
      break;
    }
  }

  if(!found) return res.json({ ok:false, error:"ORDER_NOT_FOUND" });
  if(found.buyerUid !== uid)
    return res.json({ ok:false, error:"NO_PERMISSION" });

if(found.status === "contacted"){
  return res.json({
    ok:false,
    error:"ORDER_CONTACTED",
    message:"The seller has already contacted the buyer. This order cannot be canceled."
  });
}

if(found.status !== "pending"){
  return res.json({
    ok:false,
    error:"CANNOT_CANCEL",
    message:"This order cannot be canceled."
  });
}


  // =========================
  // 1️⃣ cập nhật trạng thái
  // =========================

if (

  !Number.isSafeInteger(found.totalPrice) ||

  found.totalPrice <= 0 ||

  found.escrow !== found.totalPrice ||

  !Number.isSafeInteger(found.qty) ||

  found.qty <= 0

) {

  return res.status(409).json({

    ok: false,

    error: "INVALID_ORDER_ESCROW"

  });

}


  found.status = "cancelled";
  found.cancelledAt = Date.now();

  // =========================
  // 2️⃣ hoàn stock
  // =========================
  if(product) product.stock += found.qty;

  // =========================
  // 3️⃣ HOÀN / ĐIỀU CHỈNH COIN
  // =========================
  const users = loadUsers();

  // 👤 BUYER
  const buyer = users[found.buyerUid];
  if(buyer && buyer.profile){
    buyer.profile.coins += found.totalPrice;
    buyer.profile.coinSent = Math.max(
      0,
      (buyer.profile.coinSent || 0) - found.totalPrice
    );
  }

/* ==========================================
   ESCROW CANCELLATION

   Seller has not received the escrow yet.
   Never deduct seller's receiving wallet.
========================================== */

found.escrow = 0;

  saveUsers(users);
  saveMarket(market);

  // 🔄 REALTIME UPDATE COIN
  emitCoinUpdate(found.buyerUid);
  emitCoinUpdate(booth.ownerUid);

  // =========================
  // 4️⃣ notify chủ gian
  // =========================
  const notifyText = `Order canceled: ${found.productName} ×${found.qty}`;

  const sockets = activeUsers.get(booth.ownerUid);
  if(sockets){
    for(const sid of sockets){
      io.to(sid).emit("system-notify",{
        type:"order-cancel",
        boothId: booth.id,
        text: notifyText,
        ts: Date.now()
      });
    }
  }

  sendPushToUser(booth.ownerUid,{
    title:"Order canceled",
    body: notifyText,
    tag:"order-cancel"
  });


// 🔄 REALTIME ORDER UPDATE (KHÔNG RELOAD)
emitMarketUpdate(
  "order-update",
  booth.boothId
);




  res.json({ ok:true });
});




/* ==========================================
   PRODUCT IMAGE UPLOAD V1.5
========================================== */

app.post(

  "/api/upload-product-image",

  spiritAuth,

  lspGuardedUpload(

    avatarCoverUpload.single("image"),

    async (req, res) => {

      lspDeletionAsyncInFlight++;

      try {

        if (!req.file) {

          return res.status(400).json({

            error: "No file"

          });

        }


/* ==========================================
   SQL PRODUCT MEDIA AUTHORITY
========================================== */

if (lspMarketSqlRequested()) {

  if (!lspMarketRuntimeReady()) {

    return res.status(503).json({
      error: "MARKET_SQL_NOT_READY"
    });

  }

  const identity = req.auth;
  const uid = identity?.uid;

  function authorized() {

    const latest = securityAuth.getIdentity(
      req.headers.cookie
    );

    return Boolean(

      uid &&
      typeof identity.authVersion === "string" &&
      lspMarketRuntimeReady() &&
      !req.aborted &&
      !res.destroyed &&
      latest?.uid === uid &&
      latest.sessionId === identity.sessionId &&
      latest.authVersion === identity.authVersion &&
      !lspLoginDeletionBlocked(uid) &&
      !lspSqlAuthMutationPending.has(uid)

    );

  }

  if (!authorized()) {

    return res.status(403).json({
      error: "UPLOAD_AUTHORIZATION_DENIED"
    });

  }

  const accounts = await lspReadSqlGiftAccounts([uid]);

  if (
    accounts.get(uid)?.auth_version !==
      identity.authVersion
  ) {

    return res.status(403).json({
      error: "UPLOAD_AUTHORIZATION_DENIED"
    });

  }

  const state = await lspReadSqlMarket();

  const ownsBooth = Object.values(state.market).some(

    booth =>
      booth?.ownerUid === uid &&
      !booth.locked &&
      booth.expireAt > Date.now()

  );

  if (!ownsBooth || !authorized()) {

    return res.status(403).json({
      error: "BOOTH_UNAVAILABLE"
    });

  }

  const url = await r2MediaCleanup.upload(

    uid,

    "product-image",

    req.file

  );

  if (!authorized()) {

    return res.status(403).json({
      error: "UPLOAD_AUTHORIZATION_CHANGED"
    });

  }

  return res.json({
    ok: true,
    url
  });

}

/* LEGACY PRODUCT UPLOAD */

        const safeName = req.file.originalname

          .normalize("NFD")

          .replace(/[\u0300-\u036f]/g, "")

          .replace(/[^a-zA-Z0-9._-]/g, "_");

        const key =
          `products/${Date.now()}_${safeName}`;

        const url = await uploadToR2(

          req.file.buffer,

          key,

          req.file.mimetype

        );

        return res.json({ url });

      } finally {

        lspDeletionAsyncInFlight--;

      }

    }

  )

);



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

  const qty = Number(buyerInfo.qty);

if (
  !Number.isSafeInteger(qty) ||
  qty <= 0
) {

  return res.status(400).json({

    ok: false,

    error: "INVALID_QUANTITY"

  });

}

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

if (

  !Number.isSafeInteger(price) ||

  price <= 0 ||

  !Number.isSafeInteger(totalPrice) ||

  totalPrice <= 0 ||

  !Number.isSafeInteger(product.stock) ||

  booth.ownerUid === buyerUid ||

  !Number.isSafeInteger(booth.expireAt) ||

  booth.expireAt <= Date.now()

) {

  return res.status(400).json({

    ok: false,

    error: "INVALID_PURCHASE"

  });

}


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
    id: "o_" + Date.now(),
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

  saveUsers(users);
  saveMarket(market);

  emitMarketUpdate("product-buy", boothId);
  emitCoinUpdate(buyerUid);
  emitCoinUpdate(booth.ownerUid);

  // 🔔 INBOX CHO CHỦ SHOP
lspAppendLegacyNotification(booth.ownerUid, {
  type: "market-order",
  boothId,
  text: `New order: ${product.name} ×${qty}`,
  time: Date.now(),
  read: false
});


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



/* ==========================================
   VERIFIED WALLET BALANCE API
   V21D.7E
========================================== */

app.get("/api/me/coin", async (req, res) => {

  res.setHeader("Cache-Control", "no-store");

  try {

    const identity =
      securityAuth.getIdentity(req.headers.cookie);

    if (
      !identity ||
      identity.uid !== req.auth?.uid
    ) {

      return res.status(401).json({
        ok: false,
        error: "AUTH_REQUIRED"
      });

    }

    const uid = identity.uid;

    if (lspLoginDeletionBlocked(uid)) {

      return res.status(403).json({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });

    }


    /* ======================================
       POSTGRESQL WALLET AUTHORITY
    ====================================== */

    if (lspSqlAccountReadRequested()) {

      const reader = getSqlAccountReader();

      const wallet = await reader.readOwnWallet(
        uid,
        identity.authVersion
      );

      /* Revalidate after asynchronous query */

      const latest = securityAuth.getIdentity(
        req.headers.cookie
      );

      if (
        !wallet ||
        !latest ||
        latest.uid !== uid ||
        latest.sessionId !== identity.sessionId ||
        latest.authVersion !== identity.authVersion ||
        lspLoginDeletionBlocked(uid) ||
        !lspSqlAccountReady()
      ) {

        return res.status(401).json({
          ok: false,
          error: "ACCOUNT_SESSION_CHANGED"
        });

      }

      return res.json({
        ok: true,
        coins: wallet.coins
      });

    }


    /* ======================================
       LEGACY WALLET AUTHORITY
    ====================================== */

    const users = loadUsers();

    const me = Object.hasOwn(users, uid)
      ? users[uid]
      : null;

    if (
      !me?.profile ||
      me.profile.accountBlocked
    ) {

      return res.json({
        ok: false
      });

    }

    return res.json({
      ok: true,
      coins: Number(me.profile.coins) || 0
    });

  } catch (error) {

    console.error(
      "[ACCOUNT WALLET READ]",
      error.code || error.name
    );

    return res.status(503).json({
      ok: false,
      error: "WALLET_UNAVAILABLE"
    });

  }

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


  if (

  !Number.isSafeInteger(days) ||

  !Number.isSafeInteger(price) ||

  !Object.hasOwn(
    LSP_MARKET_RENT_PLANS,
    days
  ) ||

  LSP_MARKET_RENT_PLANS[days] !== price

) {

  return res.status(400).json({

    ok: false,

    error: "INVALID_EXTENSION_PLAN"

  });

}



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
if (blockIfBoothLockedById(boothId, uid)) {
  return res.status(403).json({ error: "booth_locked" });
}


  
  // ➕ GIA HẠN
  booth.expireAt = Math.max(booth.expireAt, Date.now())
    + days * 24 * 60 * 60 * 1000;

  // ➖ TRỪ COIN
  user.profile.coins -= price;
  user.profile.coinSent = (user.profile.coinSent || 0) + price;

  saveUsers(users);
  saveMarket(market);
  emitCoinUpdate(uid);
  emitMarketUpdate("extend", boothId);

  res.json({
    ok: true,
    expireAt: booth.expireAt,
    coins: user.profile.coins
  });
});


app.get("/api/market/booth/:id", (req, res) => {

  res.set("Cache-Control", "no-store");

  try {

    const boothId = req.params.id;

    const identity = securityAuth.getIdentity(
      req.headers.cookie
    );

    const uid = identity?.uid || null;

    const adminSession =
      getLspAdminSession(req);

    const isAdmin = Boolean(

      adminSession &&

      adminSession.session.actorUid ===
        getLspAdminActorUid()

    );

    const market = loadMarket();

    const booth = Object.hasOwn(market, boothId)
      ? market[boothId]
      : null;

    if (!booth) {

      return res.status(404).json({

        ok: false,

        message: "Booth not found"

      });

    }

    if (booth.locked && !isAdmin) {

      return res.status(403).json({

        ok: false,

        locked: true,

        message: "This booth has been locked by an admin"

      });

    }

    const isOwner =
      Boolean(uid && booth.ownerUid === uid);

    const products = (booth.products || []).map(p => ({

      id: p.id,

      name: p.name,

      price: p.price,

      desc: p.desc,

      stock: p.stock,

      image: p.image,

      images:
        Array.isArray(p.images) && p.images.length

          ? p.images

          : p.image
            ? [p.image]
            : [],

      createdAt: p.createdAt

    }));

    const orders = Array.isArray(booth.orders)

      ? booth.orders.filter(order =>

          isOwner ||

          (uid && order.buyerUid === uid)

        )

      : [];

    return res.json({

      ok: true,

      booth: {

        boothId,

        ownerUid: booth.ownerUid,

        name: booth.name,

        logo: booth.logo,

        locked: Boolean(booth.locked),

        trial: Boolean(booth.trial),

        expireAt: booth.expireAt,

        products,

        orders

      }

    });

  } catch {

    return res.status(503).json({

      ok: false,

      error: "MARKET_UNAVAILABLE"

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
lspAppendLegacyNotification(ownerUid, {
  type: "market-booth",
  boothId,
  action: lock ? "lock" : "unlock",
  text: msg,
  time: Date.now(),
  read: false
});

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


app.post("/api/admin/market/revoke", (req,res)=>{
  const uid = req.headers["x-uid"];
  const { boothId } = req.body || {};

  const users = loadUsers();
  if(!users[uid] || users[uid].role !== "admin")
    return res.status(403).json({ error:"no_permission" });

  const market = loadMarket();
  if(!market[boothId])
    return res.status(404).json({ error:"not_found" });


if (
  market[boothId].orders != null &&
  (
    !Array.isArray(market[boothId].orders) ||
    market[boothId].orders.length > 0
  )
) {

  return res.status(409).json({

    ok: false,

    error: "BOOTH_HAS_ORDER_HISTORY"

  });

}


market[boothId] = null;
saveMarket(market);

emitMarketUpdate("revoke", boothId); // 🔥 REALTIME

res.json({ ok:true });


});



app.post("/api/market/rent", (req,res)=>{
  const uid = req.headers["x-uid"];
  const { boothId, days, price, trial } = req.body || {};

if (
  !lspValidMarketRent(
    days,
    price,
    trial === true
  )
) {

  return res.status(400).json({

    ok: false,

    error: "INVALID_RENT_PLAN"

  });

}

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

    saveUsers(db);
    saveMarket(market);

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
  const cost = Number(price || 0);
  const coins = Number(user.profile.coins || 0);

  if(cost <= 0)
    return res.status(400).json({ error:"invalid_price" });

  if(coins < cost)
    return res.status(400).json({ error:"not_enough_coin" });

  // ➖ TRỪ COIN
  user.profile.coins -= cost;
  user.profile.coinSent = (user.profile.coinSent || 0) + cost;

  market[boothId] = {
    boothId,
    ownerUid: uid,
    name: user.profile.name,
    logo: user.profile.avatar,
    expireAt: Date.now() + days*24*60*60*1000,
    locked: false,
    products: []
  };

  saveUsers(db);
  saveMarket(market);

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

  if (
  lspContentSqlRequested() ||
  lspSqlAccountReadRequested()
) {

  return res.status(503).json({

    error: "CONTENT_ADMIN_RUNTIME_NOT_READY"

  });

}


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

    saveSocial();

    // 🔔 inbox user bị xoá reply
if (reply.uid) {

  lspAppendLegacyNotification(reply.uid, {
    type: "reply-deleted",
    text: `Your reply was deleted by an admin${reason ? `\nReason: ${reason}` : ""}`,
    time: Date.now(),
    read: false
  });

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
  saveSocial();

  // 🔔 inbox user bị xoá comment
if (removed.uid) {

  lspAppendLegacyNotification(removed.uid, {
    type: "comment-deleted",
    text: `Your comment was deleted by an admin${reason ? `\nReason: ${reason}` : ""}`,
    time: Date.now(),
    read: false
  });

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

    // Restore if database save fails
    lpPosts.splice(idx, 0, post);

    return res.status(500).json({
      ok: false,
      error: "SAVE_FAILED"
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

lspAppendLegacyNotification(ownerUid, {
  type: "post-deleted",

  text:
    "Your post was deleted by an admin" +
    (reason ? `\nReason: ${reason}` : ""),

  time: Date.now(),
  read: false
});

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

app.post("/api/admin/close-room", async (req, res) => {

  const { roomId, reason } = req.body || {};

  if (!roomId) {

    return res.status(400).json({
      error: "missing"
    });

  }

  try {

    if (!await lspReadAdminRouteAccounts(req)) {

      return res.status(403).json({
        error: "not_admin"
      });

    }

  } catch {

    return res.status(503).json({

      ok: false,

      error: "ADMIN_LIVE_UNAVAILABLE"

    });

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





/* ==========================================
   DISCONNECT REVOKED ACCOUNT SOCKETS

   Never clear administrator cookies.
========================================== */

function lspDisconnectAccountSockets(uid, message) {

  for (const client of io.sockets.sockets.values()) {

    if (
      client.data.authenticated !== true ||
      client.data.uid !== uid
    ) {
      continue;
    }

    try {

      client.emit("auth-error", {
        message
      });

      client.disconnect(true);

    } catch {

      console.error(
        "[ACCOUNT LIFECYCLE] SOCKET_DISCONNECT_FAILED"
      );

    }

  }

}


/* ==========================================
   SQL ADMIN ACCOUNT LIFECYCLE HANDLER
========================================== */

async function lspHandleSqlAccountBlock(req, res) {

  const actorUid = req.lspAdminActorUid;

  const {
    targetUid,
    lock,
    reason = ""
  } = req.body || {};

  let reserved = false;

  lspDeletionAsyncInFlight++;

  try {

    if (!lspSqlLifecycleReady()) {

      return res.status(503).json({
        ok: false,
        error: "SQL_ACCOUNT_LIFECYCLE_NOT_READY"
      });

    }

    if (
      !lspValidLoginUid(actorUid) ||
      !lspValidLoginUid(targetUid) ||
      actorUid === targetUid ||
      typeof lock !== "boolean" ||
      typeof reason !== "string" ||
      reason.length > 500
    ) {

      return res.status(400).json({
        ok: false,
        error: "INVALID_LIFECYCLE_REQUEST"
      });

    }


    /* Revalidate the server-assigned admin identity */

    const adminSession = getLspAdminSession(req);

    if (
      !adminSession ||
      adminSession.session.actorUid !== actorUid ||
      getLspAdminActorUid() !== actorUid ||
      !isLspAllowedOrigin(req.get("origin") || "")
    ) {

      return res.status(403).json({
        ok: false,
        error: "ADMIN_AUTH_REQUIRED"
      });

    }

    if (lspLoginDeletionBlocked(targetUid)) {

      return res.status(409).json({
        ok: false,
        error: "ACCOUNT_DELETION_PENDING"
      });

    }


    /* Read authoritative account states */

    const lifecycle =
      require("./lsp-account-lifecycle");

    const [actor, target] = await Promise.all([
      lifecycle.readLifecycleState(actorUid),
      lifecycle.readLifecycleState(targetUid)
    ]);

    if (
      !actor ||
      actor.blocked ||
      actor.role !== "admin"
    ) {

      return res.status(403).json({
        ok: false,
        error: "ADMIN_AUTH_REQUIRED"
      });

    }

    if (!target) {

      return res.status(404).json({
        ok: false,
        error: "user_not_found"
      });

    }

    if (target.role !== "user") {

      return res.status(403).json({
        ok: false,
        error: "LIFECYCLE_PROTECTED_ACCOUNT"
      });

    }


    /* Prevent concurrent credential mutations */

    if (
      lspSqlAuthMutationPending.has(targetUid)
    ) {

      return res.status(429).json({
        ok: false,
        error: "LIFECYCLE_UPDATE_BUSY"
      });

    }

    lspSqlAuthMutationPending.add(targetUid);

    reserved = true;


    /* ======================================
       EXECUTE RESTRICTED SQL TRANSACTION
    ====================================== */

    const result =
      await getSqlLifecycleWriter()
        .setAccountBlock({

          uid: targetUid,

          actorUid,

          blocked: lock,

          reason,

          expectedVersion: target.authVersion,

          assertAuthorized: () => {

            const session = getLspAdminSession(req);

            const currentActor =
              lspSqlSessionProvider.get(actorUid);

            return (

              lspSqlLifecycleReady() &&

              session?.key === adminSession.key &&

              session.session.actorUid === actorUid &&

              currentActor?.role === "admin" &&

              currentActor.blocked === false &&

              currentActor.authVersion ===
                actor.authVersion &&

              !lspSqlAuthMutationPending.has(actorUid) &&

              lspSqlAuthMutationPending.has(targetUid) &&

              !lspLoginDeletionBlocked(targetUid)

            );

          }

        });


    /* ======================================
       REVOKE CONNECTED ACCOUNT SESSIONS
    ====================================== */

    if (result.changed) {

      const message = lock

        ? "Your account has been locked."

        : "Your account has been unlocked. Please sign in again.";

      emitToUser(
        targetUid,
        "system-notify",
        {
          type: lock ? "blocked" : "unblocked",
          text: reason
            ? message + "\n" + reason
            : message
        }
      );

      lspDisconnectAccountSockets(
        targetUid,
        message
      );

      pushSubs.delete(targetUid);

    }

    return res.json({
      ok: true,
      uid: targetUid,
      blocked: result.blocked,
      changed: result.changed,
      operationId: result.operationId
    });

  } catch (error) {

    const code = error.code || error.name;

    console.error(
      "[SQL ACCOUNT LIFECYCLE]",
      code
    );

    if (code === "LIFECYCLE_COMMIT_OUTCOME_UNKNOWN") {

      lspDisconnectAccountSockets(
        targetUid,
        "Account state changed. Please sign in again."
      );

      pushSubs.delete(targetUid);

      return res.status(503).json({
        ok: false,
        error: code,
        operationId: error.operationId,
        message:
          "Account update status is uncertain. Verify before retrying."
      });

    }

    const status =

      code === "LIFECYCLE_VERSION_CONFLICT"
        ? 409

        : code === "LIFECYCLE_UPDATE_BUSY"
          ? 429

          : code === "LIFECYCLE_PROTECTED_ACCOUNT" ||
            code === "LIFECYCLE_AUTHORIZATION_DENIED"
            ? 403

            : 503;

    return res.status(status).json({
      ok: false,
      error: /^LIFECYCLE_[A-Z0-9_]+$/.test(code)
        ? code
        : "ACCOUNT_LIFECYCLE_FAILED"
    });

  } finally {

    if (reserved) {

      lspSqlSessionProvider.invalidate();

      lspSqlAuthMutationPending.delete(targetUid);

    }

    lspDeletionAsyncInFlight--;

  }

}


// ===== ADMIN LOCK / UNLOCK USER =====
app.post("/api/admin/lock-user", async (req, res) => {

  res.setHeader("Cache-Control", "no-store");

  /* ======================================
     POSTGRESQL ACCOUNT LIFECYCLE
  ====================================== */

  if (

    lspSqlMutationRequested() ||

    process.env.LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED
      === "true" ||

    process.env.LSP_ACCOUNT_CLOSURE_SQL_ENABLED
      === "true"

  ) {

    return await lspHandleSqlAccountBlock(
      req,
      res
    );

  }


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
  blocked: user.profile.accountBlocked === true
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


    const sqlMode =
  lspSqlAccountReadRequested();

const initialIdentity =
  securityAuth.getIdentity(req.headers.cookie);

if (
  !initialIdentity ||
  initialIdentity.uid !== uid ||
  lspLoginDeletionBlocked(uid)
) {
  return res.status(403).json({
    error: "ACCOUNT_UNAVAILABLE"
  });
}

const account = sqlMode

  ? (
      lspSqlAccountReady()
        ? lspSqlSessionProvider.get(uid)
        : null
    )

  : loadUsers()[uid];

      /* VERIFY ACCOUNT */

if (
  !account ||
  (
    sqlMode
      ? account.blocked !== false
      : (!account.profile || account.profile.accountBlocked)
  ) ||
  lspLoginDeletionBlocked(uid) ||
  lspSqlAuthMutationPending.has(uid)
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


      /* UPLOAD WITH OWNER METADATA */

      const url = await r2MediaCleanup.upload(

        uid,

        kind,

        req.file

      );


      const latestIdentity =
  securityAuth.getIdentity(req.headers.cookie);

if (
  !latestIdentity ||
  latestIdentity.uid !== uid ||
  latestIdentity.sessionId !== initialIdentity.sessionId ||
  lspLoginDeletionBlocked(uid) ||
  lspSqlAuthMutationPending.has(uid)
) {

  return res.status(403).json({
    error: "UPLOAD_AUTHORIZATION_CHANGED"
  });

}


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

lspGuardedUpload(

  chatUpload.single("image"),

  lspOwnedMediaHandler("chat-image")

)

);


/* ==========================================
   CHAT VIDEO
========================================== */

app.post(

  "/api/upload-chat-video",

  spiritAuth,

lspGuardedUpload(

  chatUpload.single("video"),

  lspOwnedMediaHandler("chat-video")

)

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

lspGuardedUpload(

  avatarCoverUpload.single("avatar"),

  lspOwnedMediaHandler("avatar")

)

);


/* ==========================================
   COVER
========================================== */

app.post(

  "/api/upload-cover",

  spiritAuth,

lspGuardedUpload(

  avatarCoverUpload.single("cover"),

  lspOwnedMediaHandler("cover")

)

);


/* ==========================================
   POST IMAGE
========================================== */

app.post(

  "/api/upload-post-image",

  spiritAuth,

lspGuardedUpload(

  postMediaUpload.single("image"),

  lspOwnedMediaHandler("post-image")

)

);


/* ==========================================
   POST VIDEO
========================================== */

app.post(

  "/api/upload-post-video",

  spiritAuth,

lspGuardedUpload(

  postMediaUpload.single("video"),

  lspOwnedMediaHandler("post-video")

)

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
  async (req, res) => {

    res.set("Cache-Control", "no-store");


    if (lspSqlTransferEnabled()) {

  try {

    const wallet = await lspRunSqlTransfer(
      service =>
        service.repository.getWallet(req.auth.uid)
    );

    return res.json({
      ok: true,
      walletDiamonds: Number(wallet.coin_received),
      gameDiamonds: Number(wallet.coins),
      conversionRate: DIAMOND_CONVERT_RATE,
      feePercent: 25
    });

  } catch {

    return res.status(503).json({
      ok: false,
      message: "Wallet temporarily unavailable."
    });

  }

}

    const db = loadUsers();
    const user = db[req.auth.uid];

    if (!user?.profile) {
      return res.status(404).json({
        ok: false,
        message: "Account not found."
      });
    }

    const walletDiamonds = Number(
      user.profile.coinReceived ?? 0
    );

    const gameDiamonds = Number(
      user.profile.coins ?? 0
    );

    if (
      !Number.isSafeInteger(walletDiamonds) ||
      !Number.isSafeInteger(gameDiamonds) ||
      walletDiamonds < 0 ||
      gameDiamonds < 0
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


/* SQL FINANCIAL API AUTHORITY V22.0B.3 */

async function lspReadFinancialSecurity(uid) {

  const r = await require("./lsp-database").query(`

    SELECT

      c.credential_data->>'securityCode'
        AS security_hash,

      COALESCE(
        NULLIF(c.credential_data->>'authVersion',''),
        'legacy'
      ) AS auth_version

    FROM lsp_accounts.credentials c

    JOIN lsp_accounts.profiles p
      ON p.uid = c.uid

    WHERE c.uid = $1

      AND COALESCE(
        c.authorization_data->'profile'->'accountBlocked',
        'false'::jsonb
      ) = 'false'::jsonb

      AND NOT EXISTS (

        SELECT 1
        FROM lsp_accounts.closures x
        WHERE x.uid = c.uid

      )

      AND NOT EXISTS (

        SELECT 1

        FROM lsp_deletion_stage.tombstones t

        WHERE t.uid_hash = encode(
          sha256(convert_to(c.uid,'UTF8')),
          'hex'
        )

      )

  `, [uid]);

  return r.rowCount === 1
    ? r.rows[0]
    : null;

}


async function lspSubmitSqlFinancial(
  req,res,kind,input
) {

  res.set("Cache-Control","no-store");

  const identity = req.auth;
  const uid = identity?.uid;

  const {
    amount,
    securityCode,
    bank
  } = input;

  const requestId =
    input.requestId.toLowerCase();

  const fail = (status,error) =>

    res.status(status).json({
      ok:false,
      error
    });

  const sessionValid = () => {

    const latest = securityAuth.getIdentity(
      req.headers.cookie
    );

    return (

      lspSqlAccountReady() &&
      lspSqlTransferEnabled() &&

      lspLife.state === "ready" &&

      !LSP_MAINTENANCE &&
      !lspDeletionRunning &&

      !lspLoginDeletionBlocked(uid) &&

      !lspSqlAuthMutationPending.has(uid) &&

      latest?.uid === uid &&

      latest.sessionId === identity.sessionId &&

      latest.authVersion === identity.authVersion

    );

  };

  try {

    if (!isLspAllowedOrigin(req.get("origin") || "")) {

      return fail(403,"INVALID_ORIGIN");

    }

    if (
      !lspValidLoginUid(uid) ||
      typeof identity.authVersion !== "string" ||
      !sessionValid()
    ) {

      return fail(503,"FINANCIAL_SQL_UNAVAILABLE");

    }

    if (
      typeof securityCode !== "string" ||
      !securityCode ||
      Buffer.byteLength(securityCode,"utf8") > 72
    ) {

      return fail(400,"INVALID_SECURITY_CODE");

    }

    const initial =
      await lspReadFinancialSecurity(uid);

    if (
      !initial ||
      initial.auth_version !== identity.authVersion ||
      typeof initial.security_hash !== "string" ||
      !initial.security_hash ||
      !sessionValid()
    ) {

      return fail(403,"ACCOUNT_UNAVAILABLE");

    }

    const verification =
      await securityTransaction.verifySecurityCode(

        uid,

        securityCode,

        initial.security_hash,

        (code,hash) => bcrypt.compare(code,hash)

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

      return fail(

        [
          "SECURITY_CODE_LOCKED",
          "TRANSACTION_BUSY",
          "SECURITY_BUSY"
        ].includes(verification.error)
          ? 429
          : 403,

        verification.error

      );

    }

    /* AUTHORIZATION INSIDE TRANSACTION */

    const authorized = async () => {

      if (!sessionValid()) return false;

      const current =
        await lspReadFinancialSecurity(uid);

      return (

        sessionValid() &&

        current?.auth_version === initial.auth_version &&

        current.security_hash === initial.security_hash

      );

    };

    if (!await authorized()) {

      return fail(403,"FINANCIAL_AUTH_DENIED");

    }

    /* HISTORICAL REQUEST PROTECTION */

    const sha = value => crypto.createHash("sha256")
      .update(value).digest("hex");

    const archive =
      await require("./lsp-database").query(`

        SELECT receipt,payload_sha256,operation_type

        FROM lsp_runtime.operations

        WHERE actor_scope = 'archive:financial-requests'

          AND request_id = 'financial-requests-v1'

      `);

    const row = archive.rows[0];
    const data = row?.receipt;

    if (
      archive.rowCount !== 1 ||
      row.operation_type !== "legacy.financial.requests.archive" ||
      data?.legacyImported !== true ||
      data.openingBalanceIncluded !== true ||
      !Array.isArray(data.records) ||
      data.records.length !== data.accounts ||
      sha(JSON.stringify(data.records)) !== row.payload_sha256
    ) {

      return fail(
        503,
        "FINANCIAL_ARCHIVE_UNAVAILABLE"
      );

    }

    const mine = data.records.find(
      item => item[0] === sha(uid)
    );

    const previous = kind === "convert"

      ? mine?.[1].find(
          item => item[0] === requestId
        )

      : mine?.[2].find(
          item => item[0] === uid + "_" + requestId
        );

    if (

      previous &&

      (
        previous[1] !== amount ||

        (
          kind === "withdraw" &&
          previous[2] !== sha(bank)
        )
      )

    ) {

      return fail(409,"REQUEST_PAYLOAD_CONFLICT");

    }

    const output = await lspRunSqlTransfer(

      async service => {

        const repo = service.repository;

        if (!await authorized()) {

          throw Object.assign(
            new Error("FINANCIAL_AUTH_DENIED"),
            {code:"FINANCIAL_AUTH_DENIED"}
          );

        }

        let result;

        /* DIAMOND CONVERSION */

        if (kind === "convert") {

          if (!previous) {

            result = await repo.convertDiamonds({

              uid,

              requestId,

              amount:String(amount),

              assertAuthorized:authorized

            });

          }

          const wallet = await repo.getWallet(uid);

          const balance = value => {

            if (
              typeof value !== "string" ||
              !/^\d+$/.test(value) ||
              !Number.isSafeInteger(Number(value))
            ) {

              throw new Error("INVALID_SQL_WALLET");

            }

            return Number(value);

          };

          return {

            ok:true,

            requestId,

            duplicate:!!previous || result.reused,

            received:previous
              ? previous[2]
              : Number(result.receipt.received),

            fee:previous
              ? previous[3]
              : Number(result.receipt.fee),

            walletDiamonds:
              balance(wallet.coin_received),

            gameDiamonds:
              balance(wallet.coins)

          };

        }

        /* HISTORICAL WITHDRAWAL */

        if (previous) {

          return {

            ok:true,

            requestId,

            id:previous[0],

            status:previous[3],

            duplicate:true

          };

        }

        /* NEW WITHDRAWAL */

        result = await repo.requestWithdrawal({

          uid,

          requestId,

          amount:String(amount),

          bank,

          assertAuthorized:authorized

        });

        const current =
          await repo.findWithdrawal(
            result.receipt.holdId
          );

        if (
          !current ||
          current.uid !== uid ||
          current.amount !== amount
        ) {

          throw new Error(
            "WITHDRAWAL_STATE_UNAVAILABLE"
          );

        }

        return {

          ok:true,

          requestId,

          id:current.id,

          status:current.status,

          duplicate:result.reused

        };

      }

    );

    if (!await authorized()) {

      return fail(401,"SESSION_EXPIRED");

    }

    /* POST-COMMIT NOTIFICATION */

    try {

      emitCoinUpdate(uid);

      if (kind === "withdraw") {
        emitWithdrawUpdate();
      }

      securityTransaction.record(

        output.duplicate
          ? "duplicateRequests"
          : "successfulTransactions",

        uid

      );

    } catch {}

    return res.json(output);

  } catch(error) {

    const statuses = {

      FINANCIAL_AUTH_DENIED:403,

      FINANCIAL_AUTH_REQUIRED:503,

      REQUEST_PAYLOAD_CONFLICT:409,

      WITHDRAWAL_ALREADY_PENDING:409,

      INSUFFICIENT_BALANCE:400,

      INVALID_CONVERSION_AMOUNT:400,

      INVALID_WITHDRAWAL_BANK:400

    };

    const code = error.code;

    return fail(

      Object.hasOwn(statuses,code)
        ? statuses[code]
        : 503,

      code === "INSUFFICIENT_BALANCE" &&
      kind === "withdraw"

        ? "not_enough_received"

        : Object.hasOwn(statuses,code)

          ? code

          : "TRANSACTION_UNCONFIRMED"

    );

  }

}



/* ==========================================
   CONVERT WALLET DIAMONDS
========================================== */

app.post(
  "/api/diamonds/convert",
  spiritAuth,
  async (req, res) => {



  lspDeletionAsyncInFlight++;
  try {


    res.set("Cache-Control", "no-store");




/* ==========================================
   DIAMOND CONVERSION - DOMAIN SECURITY
========================================== */

const requestOrigin = req.get("origin") || "";

if (!isLspAllowedOrigin(requestOrigin)) {

  console.warn("[DIAMOND CONVERT] Origin rejected", {
    origin: requestOrigin || "(missing)",
    allowedOrigins: [...LSP_ALLOWED_ORIGINS]
  });

  return res.status(403).json({
    ok: false,
    message: "Invalid request origin."
  });

}


const uid = req.auth?.uid;

if (!uid || req.body?.expectedUid !== uid) {

  return res.status(409).json({
    ok: false,
    error: "ACCOUNT_STATE_CHANGED"
  });

}

    const amount = req.body?.amount;
    const requestId = String(
      req.body?.requestId || ""
    );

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

    try {


      if (lspGameHistorySqlRequested()) {

  return await lspSubmitSqlFinancial(
    req,
    res,
    "convert",
    {
      amount,
      requestId,
      securityCode
    }
  );

}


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
  currentIdentity.sessionId !== req.auth.sessionId ||
currentIdentity.authVersion !== req.auth.authVersion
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

      const history = Array.isArray(
        profile.diamondConversionHistory
      )
        ? profile.diamondConversionHistory
        : [];

      // Step 4: Idempotency.
const previous = history.find(
  item =>
    String(item.id).toLowerCase() ===
    requestId.toLowerCase()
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
requestId: requestId.toLowerCase(),
received: previous.received,
          fee: previous.fee,
          walletDiamonds:
            Number(profile.coinReceived),
          gameDiamonds:
            Number(profile.coins)
        });
      }




      const walletDiamonds = Number(
        profile.coinReceived ?? 0
      );

      const gameDiamonds = Number(
        profile.coins ?? 0
      );

      if (
        !Number.isSafeInteger(walletDiamonds) ||
        !Number.isSafeInteger(gameDiamonds) ||
        walletDiamonds < 0 ||
        gameDiamonds < 0
      ) {
        return res.status(409).json({
          ok: false,
          message: "Invalid wallet data."
        });
      }

      if (walletDiamonds < amount) {
        return res.status(400).json({
          ok: false,
          message: "Insufficient wallet diamonds."
        });
      }

      const result = diamondConvertResult(amount);

      if (
        result.received < 1 ||
        !Number.isSafeInteger(
          gameDiamonds + result.received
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

      // Central wallet write (no await between final read and commit).
      saveUsers(db);
      securityTransaction.record("successfulTransactions", uid);


      // Step 7: Notify the user's clients.
      emitCoinUpdate(uid);

      return res.json({
ok: true,
requestId: requestId.toLowerCase(),
received: result.received,
fee: result.fee,
        walletDiamonds: profile.coinReceived,
        gameDiamonds: profile.coins
      });

} catch (error) {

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

  
  } finally { lspDeletionAsyncInFlight--; }
}
);

/* ==========================================
   SECURE WITHDRAWAL REQUEST V1.0
========================================== */

app.post("/api/withdraw-request", async (req, res) => {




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


  if (req.body?.expectedUid !== uid) {

  return res.status(409).json({

    ok: false,

    error: "ACCOUNT_STATE_CHANGED"

  });

}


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

  try {

    if (lspGameHistorySqlRequested()) {

  return await lspSubmitSqlFinancial(
    req,
    res,
    "withdraw",
    {
      amount: amt,
      requestId,
      securityCode,
      bank
    }
  );

}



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

    profile.withdrawHold ||= [];

    const list = loadWithdraws();

    /* DUPLICATE TRANSACTION PROTECTION */

    const previousHold =
      profile.withdrawHold.find(
        item => item.id === transactionId
      );

    const previousRequest =
      list.find(
        item => item.id === transactionId
      );

    if (previousHold || previousRequest) {

      const previous =
        previousRequest ||
        previousHold.request;

      if (
        !previous ||
        previous.amount !== amt ||
        JSON.stringify(previous.bank) !==
          JSON.stringify(bank)
      ) {

        return res.status(409).json({
          ok: false,
          error: "TRANSACTION_ID_ALREADY_USED"
        });

      }

      // Repair missing request record if
      // the wallet debit was already saved.
      if (!previousRequest && previousHold?.request) {

        list.unshift(previousHold.request);

        saveWithdraws(list);

      }

      securityTransaction.record(
        "duplicateRequests",
        uid
      );

      return res.json({
        ok: true,
        duplicate: true,
        id: transactionId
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


/* CHECK UNRECOVERED WALLET DEBITS */

const hasUnrecoveredWithdrawal =
  profile.withdrawHold.some(hold =>

    hold?.request &&

    !list.some(
      item => item.id === hold.id
    )

  );

if (hasUnrecoveredWithdrawal) {

  return res.status(409).json({

    ok: false,

    error: "WITHDRAWAL_RECOVERY_REQUIRED",

    message:
      "A previous withdrawal requires reconciliation."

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

    // No await between loading, updating,
    // and saving the balance.
    saveUsers(db);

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

lspAppendLegacyNotification(uid, {
  type: "withdraw-request",

  text:
    `Withdrawal request submitted for ${amt.toLocaleString()} 💎`,

  time: now,
  read: false
});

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


  } finally { lspDeletionAsyncInFlight--; }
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



/* ==========================================
   SQL DIAMOND TRANSFER INTEGRATION V1.0
========================================== */


/* ==========================================
   SHARED LIVE GIFT CONTROLLER V2.0
========================================== */

const lspGiftInFlight = new Set();
const lspGiftCooldown = new Set();

function lspFindLegacyGift(profile, requestId) {

  return (
    profile.lspSfuGiftReceipts?.[requestId] ||
    profile.linkedGiftReceipts?.[requestId] ||
    (
      Array.isArray(profile.liveGiftHistory)
        ? profile.liveGiftHistory.find(
            row =>
              row.id === requestId &&
              row.direction === "sent"
          )
        : null
    ) ||
    null
  );

}


function lspGiftReceiptMatches(row, input) {

  return (
    row.fromUid === input.fromUid &&
    row.toUid === input.toUid &&
    (row.source || "sfu") === input.source &&
    row.roomId === input.roomId &&
    row.giftId === input.giftId &&
    Number(row.quantity) === input.quantity &&
    Number(row.amount) ===
      Number(input.unitCost) * input.quantity &&
    (
      row.liveSession == null ||
      row.liveSession === input.liveSession
    )
  );

}


/* ==========================================
   DURABLE SQL GIFT + POSTCOMMIT EVENTS
========================================== */


async function lspReplayLegacyGift(
  ack,
  profile,
  previous,
  input
) {

  if (!lspGiftReceiptMatches(previous, input)) {

    return ack({
      ok: false,
      error: "Transaction ID already used."
    });

  }

  try {

    const coins = lspSqlTransferEnabled()

      ? Number(
          (
            await lspRunSqlTransfer(
              service =>
                service.repository.getWallet(
                  input.fromUid
                )
            )
          ).coins
        )

      : Number(profile.coins);

    return ack({
      ok: true,
      duplicate: true,
      transactionId: input.requestId,
      coins
    });

  } catch {

    return ack({
      ok: false,
      error: "Gift status unconfirmed.",
      retryWithSameRequestId: true
    });

  }

}


/* ==========================================
   SQL LIVE GIFT ACCOUNT PROVIDER
   V21F.7B
========================================== */

async function lspReadSqlGiftAccounts(uids) {

  if (!lspSqlAccountReady()) {
    throw new Error("GIFT_SQL_NOT_READY");
  }

  const ids = [...new Set(uids)];

  if (
    ids.length > 5000 ||
    ids.some(uid => !lspValidLoginUid(uid))
  ) {
    throw new Error("INVALID_GIFT_ACCOUNTS");
  }

  const result = await require("./lsp-database").query(`

    SELECT

      p.uid,

      p.profile_data->>'name' AS name,

      p.profile_data->>'avatar' AS avatar,

      p.profile_data->'verified' AS verified,

      COALESCE(
        NULLIF(c.credential_data->>'authVersion', ''),
        'legacy'
      ) AS auth_version

    FROM lsp_accounts.profiles p

    JOIN lsp_accounts.credentials c
      ON c.uid = p.uid

    WHERE p.uid = ANY($1::text[])

      AND COALESCE(
        c.authorization_data->'profile'->'accountBlocked',
        'false'::jsonb
      ) = 'false'::jsonb

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_accounts.closures x
        WHERE x.uid = p.uid
      )

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_deletion_stage.tombstones t
        WHERE t.uid_hash = encode(
          sha256(convert_to(p.uid, 'UTF8')),
          'hex'
        )
      )

  `, [ids]);

  return new Map(
    result.rows.map(row => [row.uid, row])
  );

}



async function lspSendSqlGift(
  socket,
  ack,
  input,
  gift,
  senderName,
sfuRoom = null,
authorizeRoom = () => false
) {

  const uid = input.fromUid;
  

  const identity =
  lspVerifiedSocketIdentity(socket);

async function authorized() {

  function sessionValid() {

    const latest =
      lspVerifiedSocketIdentity(socket);

    return Boolean(

      identity &&

      typeof identity.authVersion === "string" &&

      lspSqlAccountReady() &&

      socket.connected &&

      latest?.uid === uid &&

      latest.sessionId === identity.sessionId &&

      latest.authVersion === identity.authVersion &&

      !lspDeletionRunning &&

      !lspLoginDeletionBlocked(uid) &&

      !lspLoginDeletionBlocked(input.toUid) &&

      !lspSqlAuthMutationPending.has(input.toUid) &&

      authorizeRoom() === true

    );

  }

  if (!sessionValid()) return false;

  const accounts = await lspReadSqlGiftAccounts([
    uid,
    input.toUid
  ]);

  return (

    accounts.size === 2 &&

    accounts.get(uid)?.auth_version ===
      identity.authVersion &&

    sessionValid()

  );

}

  const fail = error => ack({
    ok: false,
    error,
    retryWithSameRequestId: true
  });

  if (
    lspGiftInFlight.has(uid) ||
    lspGiftCooldown.has(uid)
  ) {
    return fail("Please wait before retrying.");
  }

  if (
    getVerifiedTransferUid(socket) !== uid
  ) {
    return fail("Session expired.");
  }

  lspGiftInFlight.add(uid);

  let result;
  let wallet;

  try {

    await lspRunSqlTransfer(async service => {

 result = await service.repository
  .sendLiveGift({

    ...input,

    assertAuthorized: authorized

  });
      wallet = await service.repository
        .getWallet(uid);

    });

  } catch (error) {

    console.error(
      "[SQL LIVE GIFT]",
      error.code || error.name
    );

    return fail(
      error.code === "REQUEST_PAYLOAD_CONFLICT"

        ? "Transaction ID already used."

        : error.code === "INSUFFICIENT_BALANCE"

          ? "Insufficient diamonds."

          : "Gift status unconfirmed. Retry the same request."
    );

  } finally {

    lspGiftInFlight.delete(uid);

    lspGiftCooldown.add(uid);

    setTimeout(() => {
      lspGiftCooldown.delete(uid);
    }, 1000).unref();

  }

  const tx = result.receipt;


  /* Refresh scores from committed gift receipts */

if (
  tx.source === "sfu" &&
  tx.pkRoundId
) {

  const match = pkMatches.get(tx.roomId);

  if (match?.sqlRoundId === tx.pkRoundId) {

    void lspRefreshSqlPkScores(match);

  }

}


  /* Receipt already committed */

  ack({
    ok: true,
    duplicate: result.reused,
    transactionId: tx.requestId,
    coins: Number(wallet.coins)
  });

  try {

    emitCoinUpdate(tx.fromUid);
    emitCoinUpdate(tx.toUid);

    if (input.source === "sfu") {

      if (
        !sfuRoom ||
        rooms.get(input.roomId) !== sfuRoom ||
        String(sfuRoom.liveStartTs) !==
          input.liveSession
      ) return;

const stats = await lspGetSfuGiftStats(
  sfuRoom,
  null
);

      if (
        rooms.get(input.roomId) !== sfuRoom ||
        String(sfuRoom.liveStartTs) !==
          input.liveSession
      ) return;

      if (!result.reused) {

        io.to(tx.roomId).emit("sfu:gift:new", {
          roomId: tx.roomId,
          transactionId: tx.requestId,
          donor: senderName,
          giftId: tx.giftId,
          giftName: gift.name,
          emoji: gift.emoji,
          quantity: tx.quantity,
          unitCost: Number(tx.unitCost),
          cost: Number(tx.amount),
          totalCoins: sfuRoom.giftTotal,
          ts: tx.createdAt
        });

      }

      if (stats.latest) {

        io.to(tx.roomId).emit(
          "sfu:supporters:daily",
          {
            roomId: tx.roomId,
            dayTs: stats.dayTs,
            supporters: stats.supporters
          }
        );

      }

    } else if (!result.reused) {

      const transaction = {
        id: tx.requestId,
        source: tx.source,
        roomId: tx.roomId,
        giftId: tx.giftId,
        giftName: gift.name,
        quantity: tx.quantity,
        unitCost: Number(tx.unitCost),
        amount: Number(tx.amount),
        fromUid: tx.fromUid,
        toUid: tx.toUid,
        ts: tx.createdAt
      };

      io.to(
        virtualLiveChannel(tx.roomId)
      ).emit("virtual-live:gift:new", {
        roomId: tx.roomId,
        transactionId: tx.requestId,
        donor: senderName,
        giftId: tx.giftId,
        giftName: gift.name,
        emoji: gift.emoji,
        quantity: tx.quantity,
        cost: Number(tx.amount),
        ts: tx.createdAt
      });

      emitToUser(
        tx.toUid,
        "virtual-live:gift:received",
        transaction
      );

    }

  } catch (error) {

    // A notification error must not undo
    // or repeat a committed wallet transaction.

    console.warn(
      "[SQL GIFT POSTCOMMIT]",
      error.code || error.name
    );

  }

}

function lspSqlTransferEnabled() {
  return (
    lspWalletAuthority.status()
      .sqlAuthoritative === true
  );
}


/* Track asynchronous transaction work */

async function lspRunSqlTransfer(work) {

  if (
    lspLife.state !== "ready" ||
    lspDeletionRunning
  ) {
    throw Object.assign(
      new Error("SERVER_UNAVAILABLE"),
      { code: "SERVER_UNAVAILABLE" }
    );
  }

  lspDeletionAsyncInFlight++;

  try {

    return await work(
      getRuntimeTransferService()
    );

  } finally {

    lspDeletionAsyncInFlight--;

  }

}


/* Restore names for frontend compatibility */


/* ==========================================
   SQL TRANSFER HISTORY PROVIDER
   V21F.6A
========================================== */

async function lspReadSqlTransferProjection(
  ownerUid = null
) {

  if (
    !lspSqlAccountReady() ||
    !lspSqlTransferEnabled()
  ) {
    throw new Error("TRANSFER_SQL_NOT_READY");
  }

  const result = await require("./lsp-database").query(`

    SELECT

      p.uid,

      p.profile_data->>'name' AS name,

      p.profile_data->>'avatar' AS avatar,

      CASE

        WHEN $1::text IS NULL OR p.uid = $1

        THEN a.receipt->'transferHistory'

        ELSE NULL

      END AS transfer_history,

      CASE

        WHEN $1::text IS NULL OR p.uid = $1

        THEN a.receipt->'transferRequests'

        ELSE NULL

      END AS transfer_requests

    FROM lsp_accounts.profiles p

   LEFT JOIN lsp_runtime.operations a

  ON a.actor_scope = 'archive:transfer:' || p.uid

  AND a.request_id = 'transfer-history-v1'

  AND a.operation_type = 'legacy.transfer.archive'

    WHERE NOT EXISTS (

      SELECT 1
      FROM lsp_accounts.closures c
      WHERE c.uid = p.uid

    )

    AND NOT EXISTS (

      SELECT 1
      FROM lsp_deletion_stage.tombstones t

      WHERE t.uid_hash = encode(
        sha256(convert_to(p.uid, 'UTF8')),
        'hex'
      )

    )

    ORDER BY p.uid COLLATE "C"

    LIMIT 5001

  `, [ownerUid]);

  if (result.rowCount > 5000) {
    throw new Error("TRANSFER_DIRECTORY_LIMIT");
  }

  const accounts = Object.create(null);

  for (const row of result.rows) {

    const history = row.transfer_history ?? [];
    const requests = row.transfer_requests ?? [];

    if (
      Object.hasOwn(accounts, row.uid) ||
      !Array.isArray(history) ||
      !Array.isArray(requests)
    ) {
      throw new Error("INVALID_TRANSFER_ARCHIVE");
    }

    accounts[row.uid] = {

      profile: {
        name: row.name || row.uid,
        avatar: normalizeAvatar(row.avatar)
      },

      transferHistory: history,

      transferRequests: requests

    };

  }

  lspAssertNoLegacyPendingTransfers(accounts);

  return accounts;

}



function lspTransferDisplayRow(row, users) {

  return {
    ...row,

    fromName:
      users[row.fromUid]?.profile?.name ||
      row.fromUid,

    toName:
      users[row.toUid]?.profile?.name ||
      row.toUid
  };

}


/* Existing legacy requests must not be
   settled again after SQL cutover. */

function lspAssertNoLegacyPendingTransfers(users) {

  for (const user of Object.values(users)) {

    const requests = user?.transferRequests;

    if (!Array.isArray(requests)) continue;

    if (
      requests.some(item =>
        !["approved", "rejected"]
          .includes(item?.status)
      )
    ) {

      throw Object.assign(
        new Error("LEGACY_PENDING_TRANSFER"),
        { code: "LEGACY_PENDING_TRANSFER" }
      );

    }

  }

}


/* Safe public error mapping */

function lspTransferHttpError(res, error) {

  const code = error?.code;

  const errors = {

    INVALID_TRANSFER_ID: 400,

    INVALID_TRANSFER_ACTION: 400,

    TRANSFER_HOLD_NOT_FOUND: 404,

    HOLD_ALREADY_TERMINAL: 409,

    REQUEST_PAYLOAD_CONFLICT: 409,

    RECIPIENT_UNAVAILABLE: 409,

    LEGACY_PENDING_TRANSFER: 503,

    COMMIT_OUTCOME_UNKNOWN: 503,

    TRANSFER_STATE_UNAVAILABLE: 503,

    SERVER_UNAVAILABLE: 503

  };

  const known = Object.hasOwn(
    errors,
    code
  );

  return res.status(
    known ? errors[code] : 503
  ).json({

    ok: false,

    error: known
      ? code
      : "TRANSFER_UNAVAILABLE"

  });

}

// Lấy danh sách yêu cầu chuyển
app.get("/api/admin/transfer-requests", async (req, res) => {

  if (!req.lspAdminActorUid) {
    return res.status(403).json({
      ok: false,
      error: "NOT_ADMIN"
    });
  }

const sqlMode = lspSqlAccountReadRequested();

const initialSession = getLspAdminSession(req);

let users;

try {

  users = sqlMode

    ? await lspReadSqlTransferProjection()

    : loadUsers();

} catch (error) {

  return lspTransferHttpError(res, error);

}

if (sqlMode) {

  const latestSession = getLspAdminSession(req);

  if (
    !initialSession ||
    latestSession?.key !== initialSession.key ||
    getLspAdminActorUid() !== req.lspAdminActorUid
  ) {

    return res.status(403).json({
      ok: false,
      error: "ADMIN_SESSION_CHANGED"
    });

  }

}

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

  /* ======================================
     SQL + HISTORICAL TRANSFER REQUESTS
  ====================================== */

  let hasMore = false;

  if (lspSqlTransferEnabled()) {

    try {

      const result = await lspRunSqlTransfer(
        service => service.adapter.listAdmin(500)
      );

      hasMore = result.hasMore;

      const sqlIds = new Set(
        result.items.map(item => item.id)
      );

      // SQL records take precedence.
      // Keep historical JSON records visible.

      const historical = list.filter(
        item => !sqlIds.has(item.id)
      );

      list.length = 0;

      for (const item of historical) {
        list.push(item);
      }

      for (const item of result.items) {

        list.push(
          lspTransferDisplayRow(item, users)
        );

      }

    } catch (error) {

      return lspTransferHttpError(res, error);

    }

  }



  if (sqlMode) {

  const latestSession = getLspAdminSession(req);

  if (
    latestSession?.key !== initialSession.key ||
    getLspAdminActorUid() !== req.lspAdminActorUid
  ) {

    return res.status(403).json({
      ok: false,
      error: "ADMIN_SESSION_CHANGED"
    });

  }

}




  list.sort(
    (a, b) =>
      Number(b.createdAt) - Number(a.createdAt)
  );

  res.setHeader("Cache-Control", "no-store");

  return res.json({

    ok: true,

    list,

    hasMore

  });
});


// Shared handler: manual approval and automatic approval
async function handleDiamondTransferAction(req, res) {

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

  /* ==========================================
   POSTGRESQL TRANSFER DECISION
========================================== */

if (lspSqlTransferEnabled()) {

  try {

    const result = await lspRunSqlTransfer(
      async service => {

        const current =
          await service.repository.findTransfer(id);

        if (!current) {

          throw Object.assign(
            new Error("TRANSFER_HOLD_NOT_FOUND"),
            { code: "TRANSFER_HOLD_NOT_FOUND" }
          );

        }

        const accounts = loadUsers();

        lspAssertNoLegacyPendingTransfers(accounts);

        if (action === "approve") {

          const recipient =
            accounts[current.toUid];

          if (
            !recipient?.profile ||
            recipient.profile.accountBlocked
          ) {

            throw Object.assign(
              new Error("RECIPIENT_UNAVAILABLE"),
              { code: "RECIPIENT_UNAVAILABLE" }
            );

          }

        }

        return service.adapter.decide({

          actorUid: adminUid,

          id,

          action

        });

      }
    );


    /* Transaction has already committed */

    const transfer = result.request;

    emitCoinUpdate(transfer.fromUid);

    if (action === "approve") {
      emitCoinUpdate(transfer.toUid);
    }

    io.emit("diamond-transfer-update", {
      ts: Date.now()
    });


    /* Avoid duplicate user notifications
       when an operation is replayed. */

    if (!result.reused) {

      emitToUser(
        transfer.fromUid,
        "notify",
        {
          type:
            action === "approve"
              ? "good"
              : "bad",

          message:
            action === "approve"
              ? "Your diamond transfer has been approved."
              : "Transfer rejected. Your diamonds have been refunded."
        }
      );

      if (action === "approve") {

        emitToUser(
          transfer.toUid,
          "notify",
          {
            type: "good",

            message:
              `You received ${transfer.amount} diamonds.`
          }
        );

      }

    }

    return res.json({

      ok: true,

      id: result.id,

      status: result.status,

      reused: result.reused

    });

  } catch (error) {

    return lspTransferHttpError(res, error);

  }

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

  const recipient = users[request.toUid];
  const amount = Number(request.amount);

  if (!Number.isSafeInteger(amount) || amount <= 0) {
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

    const current = Number(recipient.profile.coins || 0);

    if (
      !Number.isSafeInteger(current) ||
      !Number.isSafeInteger(current + amount)
    ) {
      return res.status(400).json({
        ok: false,
        error: "INVALID_RECIPIENT_BALANCE"
      });
    }

    // Chỉ đến đây mới cộng kim cương
    recipient.profile.coins = current + amount;

    sender.profile.coinSent =
      Number(sender.profile.coinSent || 0) + amount;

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
    const current = Number(sender.profile.coins || 0);

    if (
      !Number.isSafeInteger(current) ||
      !Number.isSafeInteger(current + amount)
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

  try {
    saveUsers(users);
  } catch (err) {
    console.error("[TRANSFER APPROVAL SAVE]", err);

    return res.status(500).json({
      ok: false,
      error: "SAVE_FAILED"
    });
  }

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

async function runTransferAutoApproval() {
  if (!transferAutoSettings.enabled) return;
  if (transferAutoProcessing) return;

transferAutoProcessing = true;

try {

  /* ======================================
     SQL AUTO APPROVAL ENGINE
  ====================================== */

  if (lspSqlTransferEnabled()) {

    if (lspLife.state !== "ready") return;

    await lspRunSqlTransfer(async service => {

      const users = loadUsers();

      lspAssertNoLegacyPendingTransfers(users);

      const cutoff =
        Date.now() - TRANSFER_AUTO_DELAY;

      const result =
        await service.adapter.listPending(
          cutoff,
          50
        );

      for (const item of result.items) {

        if (
          !transferAutoSettings.enabled ||
          lspLife.state !== "ready"
        ) {
          break;
        }

        let response = null;
        let statusCode = 200;

        const internalResponse = {

          status(code) {
            statusCode = code;
            return this;
          },

          json(data) {
            response = data;
            return this;
          }

        };

        try {

          await handleDiamondTransferAction(
            {
              lspAdminActorUid: "SYSTEM_AUTO",

              body: {
                id: item.id,
                action: "approve"
              }
            },

            internalResponse
          );

          if (response?.ok) {

            console.log(
              "[SQL TRANSFER AUTO APPROVED]",
              item.id
            );

          } else if (
            statusCode !== 409 &&
            statusCode !== 404
          ) {

            console.warn(
              "[SQL TRANSFER AUTO FAILED]",
              response?.error || statusCode
            );

          }

        } catch (error) {

          console.error(
            "[SQL AUTO APPROVAL]",
            error.code || error.name
          );

        }

      }

    });

    return;

  }

  const users = loadUsers();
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
await handleDiamondTransferAction(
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

/* ==========================================
   TRANSFER AUTO SCHEDULER V1.4
   SINGLE BACKGROUND TIMER
========================================== */

setInterval(
  runTransferAutoApproval,
  5000
).unref();


app.get(
  "/api/admin/withdraw-requests",
  async (req, res) => {

    res.setHeader("Cache-Control", "no-store");

    const adminUid = req.lspAdminActorUid;

    const db = loadUsers();

    const admin = db[adminUid];

    if (

      !adminUid ||

      admin?.role !== "admin" ||

      admin?.profile?.accountBlocked

    ) {

      return res.status(403).json({

        ok: false,

        error: "not_admin"

      });

    }

    const list = loadWithdraws();

    if (lspSqlTransferEnabled()) {

      try {

        const sqlRows = await lspRunSqlTransfer(
          service =>
            service.repository.listWithdrawals()
        );

        const ids = new Set(
          list.map(row => row.id)
        );

        for (const row of sqlRows) {

          if (ids.has(row.id)) continue;

          const { metaSeq, ...display } = row;

          list.push({

            ...display,

            name:

              db[row.uid]?.profile?.name ||

              row.uid

          });

        }

      } catch {

        return res.status(503).json({

          ok: false,

          error: "WITHDRAWAL_LIST_UNAVAILABLE"

        });

      }

    }

    list.sort(

      (a, b) => b.createdAt - a.createdAt

    );

    return res.json({

      ok: true,

      list

    });

  }
);

/* ==========================================
   ADMIN WITHDRAWAL STATUS + NOTES
   Pending / Processing / Approved / Rejected
========================================== */

app.post("/api/admin/withdraw-action", async (req, res) => {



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

/* ==========================================
   SQL ADMIN WITHDRAWAL ACTION
========================================== */

if (lspSqlTransferEnabled()) {

  const accounts = loadUsers();

  const actor = accounts[adminUid];

  if (

    actor?.role !== "admin" ||

    actor?.profile?.accountBlocked

  ) {

    return res.status(403).json({

      ok: false,

      error: "not_admin"

    });

  }

  /* Never settle historical JSON
     withdrawals using the new SQL wallet. */

  if (!/^withdraw-[a-f0-9]{64}$/.test(wid)) {

    return res.status(409).json({

      ok: false,

      error: "LEGACY_WITHDRAWAL_RECONCILIATION_REQUIRED"

    });

  }

  try {

    const result = await lspRunSqlTransfer(
      async service => {

        const current =

          await service.repository.findWithdrawal(wid);

        if (!current) {

          throw Object.assign(

            new Error("WITHDRAWAL_NOT_FOUND"),

            { code: "WITHDRAWAL_NOT_FOUND" }

          );

        }

        const defaults = {

          pending:
            "Your withdrawal request is awaiting review.",

          processing:
            "Your withdrawal is being processed.",

          approved:
            "Your withdrawal has been approved.",

          rejected:
            "Your withdrawal request was rejected."

        };

        if (
          ["processing", "note"].includes(action)
        ) {

          return service.repository
            .updateWithdrawalMeta({

              actorUid: adminUid,

              uid: current.uid,

              holdId: wid,

              action,

              note

            });

        }

        const status =

          action === "approve"

            ? "approved"

            : "rejected";

        const decision = await service.repository
          .decideWithdrawal({

            actorUid: adminUid,

            uid: current.uid,

            holdId: wid,

            action,

            note: note.trim() || defaults[status]

          });

        return {

          ...decision,

          uid: current.uid,

          status: decision.receipt.status,

          note: decision.receipt.note

        };

      }
    );

    try {

      if (result.uid) {

        emitCoinUpdate(result.uid);

      }

      emitWithdrawUpdate();

    } catch {}

    return res.json({

      ok: true,

      status: result.status,

      note: result.note,

      reused: result.reused

    });

  } catch (error) {

    const status =

      error.code === "WITHDRAWAL_NOT_FOUND"

        ? 404

        : [

            "HOLD_ALREADY_TERMINAL",

            "REQUEST_PAYLOAD_CONFLICT"

          ].includes(error.code)

            ? 409

            : 503;

    return res.status(status).json({

      ok: false,

      error: error.code || "WITHDRAWAL_UNCONFIRMED"

    });

  }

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

      // Balance and refund marker are
      // committed in the same JSON file.
      saveUsers(db);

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



/* PRIVATE BANK AUTHORITY V21F.11C */

function lspBankSqlRequested() {

  return (
    process.env.LSP_BANK_SQL_ENABLED === "true" ||
    lspGameHistorySqlRequested()
  );

}

function lspBankSqlReady() {

  if (
    process.env.LSP_BANK_SQL_ENABLED !== "true" ||
    Number(process.env.LSP_PG_REQUIRED_MANIFEST) < 10 ||
    !lspSqlLifecycleReady()
  ) return false;

  try {

    return require("./lsp-pg-backup")
      .manifestTables(10)
      .some(([table]) =>
        table === "lsp_accounts.bank_defaults"
      );

  } catch {

    return false;

  }

}

function lspNormalizeBankDefault(body) {

  const bank = {};

  for (const [key, max] of [
    ["name", 128],
    ["account", 128],
    ["owner", 160]
  ]) {

    const value = body?.[key];

    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.length > max ||
      /[\x00-\x1f\x7f]/.test(value)
    ) {
      return null;
    }

    bank[key] = value.trim();

  }

  return bank;

}


/* SQL PRIVATE BANK TRANSACTION */

async function lspSqlBankDefault(req, res, bank = null) {

  if (!lspBankSqlReady()) {

    return res.status(503).json({
      error: "BANK_SQL_NOT_READY"
    });

  }

  const identity = req.auth;
  const uid = identity.uid;

  function validSession() {

    const latest = securityAuth.getIdentity(
      req.headers.cookie
    );

    return (
      lspBankSqlReady() &&
      !lspDeletionRunning &&
      !lspLoginDeletionBlocked(uid) &&
      !lspSqlAuthMutationPending.has(uid) &&
      latest?.uid === uid &&
      latest.sessionId === identity.sessionId &&
      latest.authVersion === identity.authVersion
    );

  }

  const client = await require("./lsp-database")
    .getPool().connect();

  let discard = false;

  try {

    await client.query("BEGIN");

    await client.query(
      "SET LOCAL synchronous_commit = on"
    );

    await client.query(`

      SELECT pg_advisory_xact_lock(
        hashtextextended($1,0)
      )

    `, ["lsp-account-lifecycle:" + uid]);

    const account = await client.query(`

      SELECT COALESCE(
        NULLIF(c.credential_data->>'authVersion',''),
        'legacy'
      ) AS auth_version

      FROM lsp_accounts.credentials c

      JOIN lsp_accounts.profiles p
        ON p.uid = c.uid

      WHERE c.uid = $1

        AND COALESCE(
          c.authorization_data->'profile'->'accountBlocked',
          'false'::jsonb
        ) = 'false'::jsonb

        AND NOT EXISTS (
          SELECT 1
          FROM lsp_accounts.closures x
          WHERE x.uid = c.uid
        )

        AND NOT EXISTS (
          SELECT 1
          FROM lsp_deletion_stage.tombstones t
          WHERE t.uid_hash = encode(
            sha256(convert_to(c.uid,'UTF8')),
            'hex'
          )
        )

      FOR SHARE OF c

    `, [uid]);

    if (
      account.rowCount !== 1 ||
      account.rows[0].auth_version !== identity.authVersion ||
      !validSession()
    ) {

      await client.query("ROLLBACK");

      return res.status(403).json({
        error: "ACCOUNT_UNAVAILABLE"
      });

    }

    let response;

    if (bank) {

      await client.query(`

        INSERT INTO lsp_accounts.bank_defaults (
          uid,
          bank_name,
          account_number,
          account_owner
        )

        VALUES ($1,$2,$3,$4)

        ON CONFLICT(uid) DO UPDATE SET

          bank_name = EXCLUDED.bank_name,

          account_number = EXCLUDED.account_number,

          account_owner = EXCLUDED.account_owner,

          updated_at = clock_timestamp()

      `, [
        uid,
        bank.name,
        bank.account,
        bank.owner
      ]);

      response = { ok: true };

    } else {

      const result = await client.query(`

        SELECT
          bank_name AS name,
          account_number AS account,
          account_owner AS owner

        FROM lsp_accounts.bank_defaults

        WHERE uid = $1

      `, [uid]);

      response = {
        ok: true,
        bank: result.rows[0] || null
      };

    }

    if (!validSession()) {
      throw new Error("SESSION_CHANGED");
    }

    const commit = await client.query("COMMIT");

    if (commit.command !== "COMMIT") {
      throw new Error("COMMIT_UNCONFIRMED");
    }

    if (!validSession()) {

      return res.status(401).json({
        error: "SESSION_CHANGED"
      });

    }

    return res.json(response);

  } catch {

    discard = true;

    try {
      await client.query("ROLLBACK");
    } catch {}

    return res.status(503).json({
      error: "BANK_SQL_UNAVAILABLE"
    });

  } finally {

    client.release(discard);

  }

}


/* SAVE PRIVATE BANK DEFAULT */

app.post("/api/profile/bank-default", async (req, res) => {

  res.set("Cache-Control", "no-store");

  const uid = req.auth?.uid;

  if (!uid) {
    return res.status(401).json({ error: "no_auth" });
  }

  const bank = lspNormalizeBankDefault(req.body);

  if (!bank) {
    return res.status(400).json({ error: "missing" });
  }

  try {

    if (lspBankSqlRequested()) {

      return await lspSqlBankDefault(req, res, bank);

    }

    const db = loadUsers();
    const user = db[uid];

    if (
      !user?.profile ||
      user.profile.accountBlocked ||
      lspLoginDeletionBlocked(uid)
    ) {

      return res.status(404).json({
        error: "user_not_found"
      });

    }

    user.profile.bankDefault = bank;

    saveUsers(db);

    return res.json({ ok: true });

  } catch {

    return res.status(503).json({
      error: "BANK_UNAVAILABLE"
    });

  }

});


/* READ PRIVATE BANK DEFAULT */

app.get("/api/profile/bank-default", async (req, res) => {

  res.set("Cache-Control", "no-store");

  const uid = req.auth?.uid;

  if (!uid) {
    return res.status(401).json({ error: "no_auth" });
  }

  try {

    if (lspBankSqlRequested()) {

      return await lspSqlBankDefault(req, res);

    }

    const user = loadUsers()[uid];

    if (
      !user?.profile ||
      user.profile.accountBlocked ||
      lspLoginDeletionBlocked(uid)
    ) {

      return res.status(404).json({
        error: "user_not_found"
      });

    }

    return res.json({
      ok: true,
      bank: user.profile.bankDefault || null
    });

  } catch {

    return res.status(503).json({
      error: "BANK_UNAVAILABLE"
    });

  }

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

async function setSfuVoicePermission(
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

  await service.updateParticipant(
    `lsp_${normRoomId(roomId)}`,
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

  } finally { lspDeletionAsyncInFlight--; }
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



/* ==========================================
   VERIFIED PK HOST AUTHORITY
========================================== */

const identity =
  lspVerifiedSocketIdentity(host);

const ownerUid =
  String(room.ownerUid || "");

if (
  !identity ||
  identity.uid !== ownerUid ||
  lspLoginDeletionBlocked(ownerUid) ||
  lspSqlAuthMutationPending.has(ownerUid)
) {
  return null;
}

if (lspSqlAccountReadRequested()) {

  if (
    !lspSqlAccountReady() ||
    !lspSqlSessionProvider?.get(ownerUid) ||
    lspSqlSessionProvider.get(ownerUid).blocked !== false
  ) {
    return null;
  }

}


  return { id, room, host };
}



/* ==========================================
   PERSISTENT PK PRODUCTION BRIDGE
   V21F.7D.1
========================================== */

async function lspOpenSqlPkRound(
  from,
  target,
  roundId
) {

  if (
    !lspSqlTransferEnabled() ||
    !lspSqlAccountReady()
  ) {
    throw new Error("PK_SQL_NOT_READY");
  }

  const participants = [from, target];

  const hosts = participants.map(
    item => String(item.room.ownerUid)
  );

  const roomIds = participants.map(
    item => item.id
  );

  const sessions = participants.map(
    item => String(item.room.liveStartTs)
  );

  const identities = participants.map(
    item => lspVerifiedSocketIdentity(item.host)
  );

  function sessionsValid() {

    return (

      lspSqlTransferEnabled() &&

      lspSqlAccountReady() &&

      lspLife.state === "ready" &&

      !lspDeletionRunning &&

      participants.every((item, index) => {

        const current = pkHost(
          item.id,
          item.host.id
        );

        const identity =
          lspVerifiedSocketIdentity(item.host);

        const original = identities[index];

        return Boolean(

          current &&

          current.room === item.room &&

          identity &&

          original &&

          typeof original.authVersion === "string" &&

          identity.uid === hosts[index] &&

          identity.sessionId === original.sessionId &&

          identity.authVersion === original.authVersion &&

          String(item.room.liveStartTs) ===
            sessions[index] &&

          !lspLoginDeletionBlocked(hosts[index]) &&

          !lspSqlAuthMutationPending.has(hosts[index])

        );

      })

    );

  }

  async function authorized() {

    if (!sessionsValid()) return false;

    const accounts =
      await lspReadSqlGiftAccounts(hosts);

    return (

      accounts.size === 2 &&

      hosts.every((uid, index) =>

        accounts.get(uid)?.auth_version ===
          identities[index]?.authVersion

      ) &&

      sessionsValid()

    );

  }

  if (!sessionsValid()) {
    throw new Error("PK_AUTHORIZATION_DENIED");
  }

  return lspRunSqlTransfer(

    service => service.repository.openPkRound({

      roundId,

      hosts,

      rooms: roomIds,

      sessions,

      durationMs: PK_DURATION,

      assertAuthorized: authorized

    })

  );

}


/* ==========================================
   SQL PK SCORE PROJECTION
========================================== */

async function lspReadSqlPkRound(roundId) {

  const state = await lspRunSqlTransfer(

    service =>
      service.repository.getPkRound(roundId)

  );

  if (
    state.roundId !== roundId ||
    !Array.isArray(state.scores) ||
    state.scores.length !== 2
  ) {
    throw new Error("INVALID_PK_STATE");
  }

  const scores = state.scores.map(Number);

  if (
    scores.some(value =>
      !Number.isSafeInteger(value) || value < 0
    )
  ) {
    throw new Error("PK_SCORE_OVERFLOW");
  }

  return {

    ...state,

    scores

  };

}


/* ==========================================
   SQL PK SETTLEMENT BRIDGE
========================================== */

async function lspFinishSqlPkRound(
  roundId,
  reason = "timeout"
) {

  return lspRunSqlTransfer(service => {

    if (reason === "timeout") {

      return service.repository
        .settlePkRound(roundId);

    }

    return service.repository
      .cancelPkRound(roundId, reason);

  });

}


/* ==========================================
   PK STARTUP RECOVERY
   V21F.7D.1
========================================== */

async function lspRecoverSqlPkRounds() {

  if (!lspSqlTransferEnabled()) {
    return {
      skipped: true,
      recovered: 0
    };
  }

  /*
   * Startup recovery runs before READY.
   * Do not use lspRunSqlTransfer here.
   */

  const repository =
    getRuntimeTransferService().repository;

  let recovered = 0;
  let finished = 0;
  let cancelled = 0;

  while (true) {

    const rounds =
      await repository.listUnsettledPkRounds(100);

    if (!rounds.length) break;

    if (recovered + rounds.length > 5000) {
      throw new Error("PK_RECOVERY_LIMIT_EXCEEDED");
    }

    for (const round of rounds) {

      const result =
        await repository.cancelPkRound(
          round.roundId,
          "server_restart"
        );

      const receipt = result?.receipt;

      if (
        receipt?.roundId !== round.roundId ||
        !["finished", "cancelled"]
          .includes(receipt?.status)
      ) {
        throw new Error(
          "PK_RECOVERY_NOT_CONFIRMED"
        );
      }

      recovered++;

      if (receipt.status === "finished") {
        finished++;
      } else {
        cancelled++;
      }

    }

  }

  const report = {

    version: "V21F.7D.1",

    recovered,

    finished,

    cancelled

  };

  console.log(
    "[SQL PK RECOVERY]",
    JSON.stringify(report)
  );

  return report;

}



/* ==========================================
   SQL PK SOCKET CONTROLLER
   V21F.7D.2
========================================== */

const lspPkOpening = new Map();

function lspPkSqlRuntimeReady() {

  return (
    lspSqlTransferEnabled() &&
    lspSqlAccountReady() &&
    lspSqlLifecycleReady() &&
    process.env.LSP_PK_SQL_RUNTIME_ENABLED === "true"
  );

}

/* ==========================================
   OPEN / REMATCH SQL ROUND
========================================== */

async function lspStartSqlPkRound(
  from,
  target,
  roundId,
  previousMatch = null
) {

  if (!lspPkSqlRuntimeReady()) {
    return false;
  }

  const participants = previousMatch
    ? previousMatch.rooms.map(
        id => [from, target].find(p => p.id === id)
      )
    : [from, target];

  if (participants.some(p => !p)) return false;

  const roomIds = participants.map(p => p.id);

  const hosts = participants.map(
    p => String(p.room.ownerUid)
  );

  const sessions = participants.map(
    p => String(p.room.liveStartTs)
  );

  if (roomIds.some(id => lspPkOpening.has(id))) {
    return false;
  }

  const token = {
    cancelled: false
  };

  function valid() {

    return (

      !token.cancelled &&

      lspPkSqlRuntimeReady() &&

      participants.every((p, index) => {

        const current = pkHost(p.id, p.host.id);

        return (
          current?.room === p.room &&
          String(p.room.liveStartTs) === sessions[index] &&
          pkMatches.get(p.id) ===
            (previousMatch || undefined)
        );

      }) &&

      (
        !previousMatch ||
        (
          previousMatch.phase === "finished" &&
          !previousMatch.sqlClosing &&
          !previousMatch.sqlFinishing
        )
      )

    );

  }

  if (!valid()) return false;

  for (const id of roomIds) {
    lspPkOpening.set(id, token);
  }

  function release() {

    for (const id of roomIds) {

      if (lspPkOpening.get(id) === token) {
        lspPkOpening.delete(id);
      }

    }

  }

  let attempted = false;

  try {

    const accounts =
      await lspReadSqlGiftAccounts(hosts);

    if (accounts.size !== 2 || !valid()) {
      throw new Error("PK_HOST_UNAVAILABLE");
    }

    attempted = true;

    const result = await lspOpenSqlPkRound(
      participants[0],
      participants[1],
      roundId
    );

    const receipt = result.receipt;

    if (
      receipt.roundId !== roundId ||
      receipt.status !== "playing" ||
      !Number.isSafeInteger(receipt.endAt) ||
      !valid()
    ) {
      throw new Error("PK_OPEN_NOT_CONFIRMED");
    }

    const match = previousMatch || {

      id: roundId,

      rooms: roomIds,

      round: 0,

      peerParticipants: new Map(),

      sharedComments: []

    };

    clearTimeout(match.timer);

    match.names = hosts.map(uid =>
      String(accounts.get(uid)?.name || "Host")
        .slice(0, 50)
    );

    match.avatars = hosts.map(uid =>
      normalizeAvatar(accounts.get(uid)?.avatar)
    );

    match.sqlRoundId = roundId;
    match.sqlClosing = null;
    match.sqlRemoving = false;

    match.round++;
    match.phase = "playing";
    match.scores = [0, 0];
    match.winnerRoom = null;
    match.rematchInvite = null;

    match.endAt = receipt.endAt;

    for (const id of roomIds) {
      pkMatches.set(id, match);
    }

    match.timer = setTimeout(
      () => pkCompleteRound(match),
      Math.max(0, receipt.endAt - Date.now())
    );

    release();

    pkBroadcast(

      match,

      previousMatch
        ? "sfu:pk:rematch-started"
        : "sfu:pk:started",

      pkPublicState(match)

    );

    void lspRefreshSqlPkScores(match);

    return true;

  } catch (error) {

    console.warn(
      "[SQL PK OPEN]",
      error.code || error.message
    );

    if (!attempted) {

      release();

    } else {

      /*
       * Resolve a possibly committed round before
       * allowing another PK invitation.
       */

      async function cancelOpening() {

        try {

          await lspFinishSqlPkRound(
            roundId,
            "open_aborted"
          );

          release();

        } catch (error) {

          if (error.code === "PK_ROUND_NOT_FOUND") {
            release();
            return;
          }

          setTimeout(
            () => void cancelOpening(),
            2000
          ).unref();

        }

      }

      void cancelOpening();

    }

    return false;

  }

}


/* ==========================================
   READ COMMITTED PK SCORES
========================================== */

async function lspRefreshSqlPkScores(match) {

  if (
    !match?.sqlRoundId ||
    match.phase !== "playing" ||
    match.sqlClosing
  ) return;

  const roundId = match.sqlRoundId;

  try {

    const state =
      await lspReadSqlPkRound(roundId);

    if (
      match.sqlRoundId !== roundId ||
      pkMatches.get(match.rooms[0]) !== match ||
      match.phase !== "playing" ||
      match.sqlClosing
    ) return;

    if (state.status !== "playing") {

      void lspFinalizeSqlPkMatch(match);

      return;

    }

    // Older asynchronous responses must not
    // overwrite newer committed scores.

    match.scores = state.scores.map(
      (score, i) => Math.max(score, match.scores[i])
    );

    pkBroadcast(
      match,
      "sfu:pk:score",
      pkPublicState(match)
    );

  } catch (error) {

    console.warn(
      "[SQL PK SCORE]",
      error.code || error.message
    );

  }

}


/* ==========================================
   FINISH / CANCEL SQL PK ROUND
========================================== */

async function lspFinalizeSqlPkMatch(
  match,
  reason = "timeout"
) {

  if (
    !match?.sqlRoundId ||
    pkMatches.get(match.rooms[0]) !== match
  ) return false;

  if (reason !== "timeout") {

    match.sqlClosing = reason;

    for (const id of match.rooms) {

      const opening = lspPkOpening.get(id);

      if (opening) opening.cancelled = true;

    }

  }

  if (match.sqlFinishing) {
    return match.sqlFinishing;
  }

  const roundId = match.sqlRoundId;

  clearTimeout(match.timer);

  match.sqlFinishing = (async () => {

    try {

      const result = await lspFinishSqlPkRound(

        roundId,

        match.sqlClosing || reason

      );

      const receipt = result.receipt;

      const scores = receipt.scores.map(Number);

      if (

        receipt.roundId !== roundId ||

        scores.length !== 2 ||

        scores.some(n =>
          !Number.isSafeInteger(n) || n < 0
        ) ||

        !["finished", "cancelled"]
          .includes(receipt.status)

      ) {
        throw new Error("INVALID_PK_SETTLEMENT");
      }

      match.scores = scores;
      match.winnerRoom = receipt.winnerRoom;
      match.phase = "finished";

      if (
        match.sqlClosing ||
        receipt.status === "cancelled"
      ) {

        match.sqlRemoving = true;

        pkFinish(
          match,
          match.sqlClosing || receipt.reason
        );

      } else {

        pkBroadcast(
          match,
          "sfu:pk:round-ended",
          pkPublicState(match)
        );

      }

      return true;

    } catch (error) {

      console.warn(
        "[SQL PK SETTLEMENT]",
        error.code || error.message
      );

      match.timer = setTimeout(

        () => void lspFinalizeSqlPkMatch(
          match,
          match.sqlClosing || reason
        ),

        2000

      ).unref();

      return false;

    }

  })();

  try {

    return await match.sqlFinishing;

  } finally {

    match.sqlFinishing = null;

  }

}




function pkPublicState(match) {
  return {
    id: match.id,

    rooms: [...match.rooms],
    names: [...match.names],
    avatars: [...(match.avatars || ["", ""])],
    scores: [...match.scores],

    endAt: match.endAt,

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

  if (match?.sqlRoundId) {

  return lspFinalizeSqlPkMatch(match);

}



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



function pkFinish(match, reason = "timeout") {

  if (
  match?.sqlRoundId &&
  !match.sqlRemoving
) {

  return lspFinalizeSqlPkMatch(
    match,
    reason
  );

}


  if (!match || pkMatches.get(match.rooms[0]) !== match) {
    return;
  }

  clearTimeout(match.timer);

  // Cancel any pending rematch invitation.
if (match.rematchInvite?.timer) {
  clearTimeout(match.rematchInvite.timer);
}

match.rematchInvite = null;

// Remove outstanding PK invitations.
pkClearInvitesFor(match.rooms[0]);
pkClearInvitesFor(match.rooms[1]);

// Disconnect PK-only video subscribers.
// Normal livestream participants remain connected.
void pkRevokePeerParticipants(match);

  const [a, b] = match.scores;


 const winnerRoom = match.sqlRoundId

  ? match.winnerRoom

  : (
      a === b
        ? null
        : match.rooms[a > b ? 0 : 1]
    );

  const result = {
    ...pkPublicState(match),
    reason,
    winnerRoom
  };

  for (const id of match.rooms) {
    pkMatches.delete(id);
  }

  pkBroadcast(match, "sfu:pk:ended", result);
}


function pkRecordGift(roomId, amount) {

  if (lspSqlTransferEnabled()) {
  return;
}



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
const lpPosts =
  lspContentStorageSqlSelected()
    ? []
    : loadSocial();



// 🔴🟢 EMIT REALTIME ONLINE / OFFLINE ĐẠI LÝ
/* AGENT STATUS SQL AUTHORITY V21F.11F.1 */

function emitAgentStatus(uid, online) {

  if (!uid) return;

  if (lspGameHistorySqlRequested()) {

    if (!lspSqlAccountReady()) return;

    void (async () => {

      const agents = await lspReadSqlTopupAgents(
        require("./lsp-database")
      );

      if (
        !lspSqlAccountReady() ||
        lspDeletionRunning ||
        lspLoginDeletionBlocked(uid) ||
        lspSqlAuthMutationPending.has(uid) ||
        !agents.some(row => row.uid === uid) ||
        activeUsers.has(uid) !== online
      ) return;

      io.emit("agent-status", {

        uid,

        online,

        ts: Date.now()

      });

    })().catch(error => {

      console.warn(
        "[AGENT STATUS SQL]",
        error.code || error.name
      );

    });

    return;

  }

  const db = loadUsers();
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
   LIVESTREAM PRO
   SOCIAL POST - FRIENDS + FOLLOW
========================================== */

function canViewSocialPost(viewerUid, post, db) {

  if (!viewerUid || !post?.uid) return false;


  /* POSTGRESQL SOCIAL READ AUTHORITY */

  if (lspSocialSqlRequested()) {

    return lspCanViewSqlSocialPost(

      String(viewerUid),

      String(post.uid)

    );

  }

  db ??= loadUsers();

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


/* ==========================================
   AUTHORITATIVE SQL SOCIAL FEED
========================================== */

let lspContentFeedEpoch = 0;

async function lspSendSqlContentFeeds(sockets) {

  if (!lspContentRuntimeReady()) {
    throw new Error(
      "CONTENT_SQL_RUNTIME_NOT_READY"
    );
  }

  const epoch = lspContentFeedEpoch;

  const targets = [];

  for (const client of sockets) {

if (
  client.data.lspContentFeedSubscribed !== true
) {
  continue;
}


    const identity =
      lspVerifiedSocketIdentity(client);

    if (!identity) continue;

    const sequence =
      (client.data.lspContentFeedSequence || 0) + 1;

    client.data.lspContentFeedSequence =
      sequence;

    targets.push({
      client,
      identity,
      sequence
    });

  }

  if (!targets.length) return;

  /* One SQL query for this refresh batch */

  const rows =
    await lspContentReader.readPosts(200);

  if (
    epoch !== lspContentFeedEpoch ||
    !lspContentRuntimeReady()
  ) {
    return;
  }

  await lspRelationshipProvider.refresh();

  if (
    epoch !== lspContentFeedEpoch ||
    !lspContentRuntimeReady()
  ) {
    return;
  }

  for (const target of targets) {

    const {
      client,
      identity,
      sequence
    } = target;

    const latest =
      lspVerifiedSocketIdentity(client);

    if (

      !client.connected ||

      !latest ||

      latest.uid !== identity.uid ||

      latest.sessionId !== identity.sessionId ||

      latest.authVersion !== identity.authVersion ||

      client.data.lspContentFeedSequence !==
        sequence

    ) {
      continue;
    }

    const posts = rows

      .filter(row =>

        lspCanViewSqlSocialPost(
          latest.uid,
          row.post.uid
        )

      )

      .slice(0, 50)

      .map(row => ({

        ...row.post,

        contentRevision: row.revision

      }));

    client.emit("lp-init", posts, {

  authority: "POSTGRESQL",

  protocolVersion: 2

});

  }

}


function getVisibleSocialPosts(uid, db) {

  if (!lspSocialSqlRequested()) {

    db ??= loadUsers();

  }

  return lpPosts
    .filter(post => canViewSocialPost(uid, post, db))
    .slice(0, 50);
}



/* ==========================================
   SOCIAL REALTIME ENGINE V1.2
   LAZY DATABASE LOADING
========================================== */

function emitSocialPostToAllowedUsers(
  event,
  post,
  payload
) {

  let db;

  for (
    const client
    of io.sockets.sockets.values()
  ) {

    if (!client.data.uid) continue;

    // Chỉ đọc khi có người nhận
  if (!lspSocialSqlRequested()) {

  db ??= loadUsers();

}

    if (
      canViewSocialPost(
        client.data.uid,
        post,
        db
      )
    ) {

      client.emit(event, payload);

    }

  }

}


/* ==========================================
   SOCIAL FEED OPTIMIZATION V1.2
========================================== */

function refreshSocialFeedForUser(uid) {

if (lspContentSqlRequested()) {

  const clients = [

    ...io.sockets.sockets.values()

  ].filter(client =>

    client.data.uid === uid

  );

  void lspSendSqlContentFeeds(clients)

    .catch(error => {

      console.error(
        "[SQL SOCIAL FEED]",
        error.code || error.name
      );

    });

  return;

}



  let posts;

  for (
    const client
    of io.sockets.sockets.values()
  ) {

    if (
      String(client.data.uid || "") !==
      String(uid)
    ) {

      continue;

    }

    // Chỉ tải và lọc bài đăng một lần
posts ??= getVisibleSocialPosts(uid);

    client.emit(
      "lp-init",
      posts
    );

  }

}

/* ==========================================
   SOCIAL - CHECK INTERACTION PERMISSION
========================================== */

function canInteractSocialPost(socket, post) {

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (!identity || !post) return false;

  return canViewSocialPost(
    identity.uid,
    post
  );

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

/* ==========================================
   UNIFIED ACCOUNT DIRECTORY V21D.7E
========================================== */

function lspReadLegacyDirectory() {

  const db = loadUsers();
  const list = [];

  for (const [uid, account] of Object.entries(db)) {

    if (
      !account?.profile ||
      lspDeletionTombstones.has(uid)
    ) {
      continue;
    }

    const p = account.profile;

    list.push({

      uid,

      name: p.name || uid,

      avatar: p.avatar || "",

      cover: p.cover || "",

      bio: p.bio || "",

      level: p.level || 1,

      verified: Boolean(p.verified),

      role: account.role || "user",

      roles: account.roles || []

    });

  }

  return list;

}


/* ==========================================
   DIRECTORY RESPONSE PROJECTION
========================================== */

function lspProjectDirectory(list, includeRoles) {

  return list.map(account => {

    const item = {

      uid: account.uid,

      name: account.name,

      avatar: normalizeAvatar(account.avatar),

      cover: normalizeCover(account.cover),

      level: account.level,

      role: account.role

    };

    if (includeRoles) {

      item.roles = [...account.roles];

    } else {

      item.bio = account.bio;

      item.verified = account.verified;

    }

    return item;

  });

}


/* ==========================================
   REALTIME ACCOUNT DIRECTORY
========================================== */

let lspDirectoryGeneration = 0;

function emitAllUsers() {

  const generation = ++lspDirectoryGeneration;

  /* Existing JSON authority */

  if (!lspSqlAccountReadRequested()) {

    const list = lspReadLegacyDirectory();

    io.emit(
      "all-users",
      lspProjectDirectory(list, true)
    );

    return;

  }

  /* PostgreSQL authority */

  void (async () => {

    try {

      const list = await getSqlAccountReader()
        .readDirectory();

      if (
        generation !== lspDirectoryGeneration ||
        !lspSqlAccountReady() ||
        !LSP_PROFILE_SQL_READ_ENABLED
      ) {
        return;
      }

      io.emit(
        "all-users",
        lspProjectDirectory(list, true)
      );

    } catch (error) {

      console.error(
        "[ACCOUNT DIRECTORY]",
        error.code || error.name
      );

    }

  })();

}


/* SQL SYSTEM NOTIFICATION AUTHORITY V21F.11F.3 */

function lspEmitVerifiedInboxEvent(uid, event, payload) {

  for (const sid of activeUsers.get(uid) || []) {

    const client = io.sockets.sockets.get(sid);

    if (
      client?.connected &&
      lspVerifiedSocketIdentity(client)?.uid === uid
    ) {

      client.emit(event, payload);

    }

  }

}


function pushNotify(uid, payload) {

  const time = Date.now();

  if (!lspContentStorageSqlSelected()) {

    return lspAppendLegacyNotification(uid, {
      ...payload,
      ts: time
    });

  }

  const actor = lspGetSqlSocialAccount(uid);

  if (
    !actor ||
    typeof actor.authVersion !== "string"
  ) return false;

  const authVersion = actor.authVersion;

  const authorized = () =>

    lspContentRuntimeReady() &&
    lspLife.state === "ready" &&
    !LSP_MAINTENANCE &&
    !lspDeletionRunning &&
    lspGetSqlSocialAccount(uid)?.authVersion
      === authVersion;

  if (!authorized()) return false;

  lspDeletionAsyncInFlight++;

  void (async () => {

    try {

      const result =
        await getSqlContentWriter().appendNotification({

          actorUid: uid,

          authVersion,

          targetUid: uid,

          eventId: crypto.randomUUID(),

          payload: {
            ...payload,
            time
          },

          assertAuthorized: authorized

        });

      if (result.committed && authorized()) {

        lspEmitVerifiedInboxEvent(
          uid,
          "inbox-new"
        );

      }

    } catch (error) {

      console.warn(
        "[SQL SYSTEM NOTIFICATION]",
        error.code || error.name
      );

    } finally {

      lspDeletionAsyncInFlight--;

    }

  })();

  return true;

}

/* ==========================================
   LIVESTREAM PRO
   DAILY SOCIAL POST REWARD
   1 POST / DAY = 100 DIAMONDS
========================================== */

/* ==========================================
   SOCIAL FINANCIAL POLICY
   V21F.5
========================================== */

const LSP_POST_GIFT_PRICES = Object.freeze({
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

function lspGetPostGiftCost(giftId) {

  if (
    typeof giftId !== "string" ||
    !Object.hasOwn(LSP_POST_GIFT_PRICES, giftId)
  ) {
    return null;
  }

  return LSP_POST_GIFT_PRICES[giftId];

}


const DAILY_SOCIAL_REWARD = 100;

function getSocialMissionDay() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function rewardDailySocialPost(user, postId) {

  if (!user?.profile || !postId) {
    return {
      rewarded: false,
      reason: "INVALID_ACCOUNT"
    };
  }

  const profile = user.profile;
  const day = getSocialMissionDay();

  const existing =
    profile.dailyMissions?.socialPost;

  // Đã nhận thưởng hôm nay.
  if (existing?.day === day) {
    return {
      rewarded: false,
      reason: "ALREADY_COMPLETED"
    };
  }

  const balance = Number(profile.coins ?? 0);

  if (
    !Number.isSafeInteger(balance) ||
    balance < 0 ||
    !Number.isSafeInteger(
      balance + DAILY_SOCIAL_REWARD
    )
  ) {
    return {
      rewarded: false,
      reason: "INVALID_BALANCE"
    };
  }

  if (
    !profile.dailyMissions ||
    typeof profile.dailyMissions !== "object"
  ) {
    profile.dailyMissions = {};
  }

  // Cộng Diamonds vào ví hiện tại.
  profile.coins =
    balance + DAILY_SOCIAL_REWARD;

  // Ghi nhận đã hoàn thành trong ngày.
  profile.dailyMissions.socialPost = {
    day,
    postId: String(postId),
    reward: DAILY_SOCIAL_REWARD,
    completedAt: new Date().toISOString()
  };

  return {
    rewarded: true,
    amount: DAILY_SOCIAL_REWARD,
    balance: profile.coins,
    day
  };
}



/* ==========================================
   PROTECTED DATABASE READ V1.7
========================================== */

/* GLOBAL JSON DEPENDENCY GUARD V21F.11A */

function lspAssertJsonReadAllowed() {

  const authority = lspWalletAuthority.status();

  if (
    process.env.LSP_WALLET_AUTHORITY === "POSTGRESQL" ||
    authority.sqlAuthoritative === true
  ) {

lspLifeLog("LEGACY_JSON_READ_BLOCKED");

throw Object.assign(
  new Error("LEGACY_JSON_READ_BLOCKED"),
  { code: "LEGACY_JSON_READ_BLOCKED" }
);

  }

}

function loadUsers() {

  lspAssertJsonReadAllowed();

  try {

    return lspPerformance.measure(

      "read",

      loadUsersRaw

    );

  } catch (error) {

    lspFatalStorage(
      "read",
      error
    );

  }

}

/* ==========================================
   UNIFIED ACCOUNT READ PROVIDER
   V21C.4
========================================== */

function loadUsersRaw() {

  lspAssertJsonReadAllowed();

  const db = lspReadUsersFile();


  for (const [uid, user] of

    Object.entries(db)

  ) {

    if (!user?.profile) continue;


    /* ======================================
       SQL DISPLAY PROFILE OVERLAY
    ====================================== */

    if (LSP_PROFILE_SQL_READ_ENABLED) {

      user.profile =

        lspProfileProvider.overlay(

          uid,

          user.profile

        );

    }


    /* ======================================
       LEGACY DEFAULT AVATAR
    ====================================== */

    const avatar = user.profile.avatar;

    if (

      !avatar ||

      (

        typeof avatar === "string" &&

        avatar.startsWith(

          LEGACY_DEFAULT_AVATAR

        )

      )

    ) {

      user.profile.avatar = DEFAULT_AVATAR;

    }

  }

  return db;

}




/* ==========================================
   PROTECTED DATABASE WRITE V1.7
========================================== */

function saveUsers(db) {

  /* ======================================
     WALLET AUTHORITY PROTECTION
  ====================================== */

  lspWalletAuthority.assertLegacyWriteAllowed();

  lspAssertUsersObject(db);

  // Preserve Account Deletion Protection
  lspDeletionGuardUserSave(db);
  try {

    return lspPerformance.measure(

      "write",

      () => saveUsersRaw(db)

    );

  } catch (error) {

    lspFatalStorage(
      "write",
      error
    );

  }

}


function saveUsersRaw(db) {

  lspWalletAuthority.assertLegacyWriteAllowed();

  /* ==========================================
   SQL PROFILE FIELD ISOLATION
========================================== */

let diskDb = db;

if (LSP_PROFILE_SQL_READ_ENABLED) {

  const original = lspReadUsersFile();

  diskDb = structuredClone(db);

  const originalUids = Object.keys(original);

  const nextUids = Object.keys(diskDb);


  /* ========================================
     ACCOUNT LIFECYCLE PROTECTION
  ======================================== */

  if (

    originalUids.length !== nextUids.length ||

    !nextUids.every(uid =>

      Object.hasOwn(original, uid)

    )

  ) {

    throw new Error(

      "SQL_PROFILE_ACCOUNT_LIFECYCLE_REQUIRED"

    );

  }


  /* ========================================
     PRESERVE LEGACY DISPLAY SNAPSHOT

     Never persist SQL cache values through
     an unrelated JSON wallet save.
  ======================================== */

  for (const uid of nextUids) {

    const oldProfile =
      original[uid]?.profile;

    const nextProfile =
      diskDb[uid]?.profile;

    if (!oldProfile || !nextProfile) {

      throw new Error(

        "INVALID_LEGACY_PROFILE"

      );

    }

    for (const field of

      lspProfileAuthority.FIELDS

    ) {

      if (Object.hasOwn(oldProfile, field)) {

        nextProfile[field] =
          oldProfile[field];

      } else {

        delete nextProfile[field];

      }

    }

  }

}


  // Never silently recreate a missing database.

  if (!fs.statSync(USERS_FILE).isFile()) {

    throw new Error(
      "INVALID_USERS_FILE"
    );

  }

  const tempFile =
    USERS_FILE + "." + crypto.randomUUID() + ".tmp";

  let fd;

  try {

    fd = fs.openSync(tempFile, "wx", 0o600);

fs.writeFileSync(

  fd,

  JSON.stringify(diskDb, null, 2),

  "utf8"

);

    fs.fsyncSync(fd);
    fs.closeSync(fd);

    fd = undefined;

    fs.renameSync(tempFile, USERS_FILE);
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

  /* V21F.10A — PRESERVE MIGRATION BASELINE */

if (
  LSP_MAINTENANCE ||
  lspSqlAccountReadRequested()
) {
  return;
}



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

  /* Preserve persistent idempotency records */

  if (

    typeof r?.id === "string" &&

    /^transfer-[a-f0-9]{64}$/.test(r.id)

  ) {

    return true;

  }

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


const {
  NEW_TOPUP_AGENTS,
  readAgents: lspReadSqlTopupAgents
} = require("./lsp-topup-agent-config");

/* ĐĂNG KÝ ĐẠI LÝ VÀO USERS.JSON */
/* STARTUP AGENT AUTHORITY GUARD V21F.11E.1 */

function registerTopupAgents() {

  if (
    LSP_MAINTENANCE ||
    lspGameHistorySqlRequested()
  ) return;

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
   REALTIME COIN SYNC V1.2
   DATABASE I/O OPTIMIZATION
========================================== */

/* ==========================================
   POSTGRESQL REALTIME WALLET SYNC
========================================== */

const lspSqlCoinUpdateJobs = new Map();

function lspEmitSqlCoinUpdate(uid) {

  if (
    !uid ||
    !activeUsers.get(uid)?.size ||
    lspLife.state !== "ready"
  ) {
    return;
  }

  const existing =
    lspSqlCoinUpdateJobs.get(uid);

  if (existing) {

    // Coalesce overlapping wallet refreshes.

    existing.dirty = true;

    return;

  }

  const job = {
    dirty: true
  };

  lspSqlCoinUpdateJobs.set(uid, job);

  void (async () => {

    try {

      while (
        job.dirty &&
        activeUsers.get(uid)?.size &&
        lspLife.state === "ready"
      ) {

        job.dirty = false;

        const wallet = await lspRunSqlTransfer(
          service =>
            service.repository.getWallet(uid)
        );

        if (!wallet) {
          throw new Error("WALLET_NOT_FOUND");
        }

    /* ==========================================
   SQL PROFILE PROGRESSION READER

   No users.json dependency.
========================================== */

if (
  !lspSqlAccountReady() ||
  lspLoginDeletionBlocked(uid)
) {

  return;

}

const account =
  lspSqlSessionProvider.get(uid);

if (
  !account ||
  account.blocked !== false
) {

  return;

}

const profileResult =
  await require("./lsp-database").query(`

    SELECT

      profile_data->'level' AS level,

      profile_data->'exp' AS exp

    FROM lsp_accounts.profiles

    WHERE uid = $1

      AND NOT EXISTS (

        SELECT 1

        FROM lsp_accounts.closures c

        WHERE c.uid =
          lsp_accounts.profiles.uid

      )

  `, [uid]);

if (profileResult.rowCount !== 1) {

  throw new Error(
    "SQL_PROFILE_NOT_FOUND"
  );

}

const profile = {

  level:
    Number(profileResult.rows[0].level ?? 1),

  exp:
    Number(profileResult.rows[0].exp ?? 0)

};

if (
  !Number.isSafeInteger(profile.level) ||
  profile.level < 1 ||
  !Number.isSafeInteger(profile.exp) ||
  profile.exp < 0
) {

  throw new Error(
    "INVALID_SQL_PROFILE_PROGRESSION"
  );

}

const latestAccount =
  lspSqlSessionProvider.get(uid);

if (
  latestAccount?.blocked !== false ||
  latestAccount.authVersion !== account.authVersion ||
  lspLoginDeletionBlocked(uid)
) {

  return;

}

        // A newer refresh was requested.
        // Do not publish the older snapshot.

        if (job.dirty) continue;

        const payload = {

          coins: Number(wallet.coins),

          coinSent: Number(wallet.coin_sent),

          coinReceived:
            Number(wallet.coin_received),

          coinDeposit:
            Number(wallet.coin_deposit),

          revision:
            Number(wallet.revision),

          level:
            Math.floor(Number(profile.level || 1)),

          exp:
            Math.floor(Number(profile.exp || 0))

        };

        for (const key of [

          "coins",
          "coinSent",
          "coinReceived",
          "coinDeposit",
          "revision"

        ]) {

          if (
            !Number.isSafeInteger(payload[key]) ||
            payload[key] < 0
          ) {

            throw new Error(
              "INVALID_SQL_WALLET_BALANCE"
            );

          }

        }

        if (lspLife.state !== "ready") return;

        const sockets = activeUsers.get(uid);

        if (!sockets) return;

        for (const sid of sockets) {

          const socket =
            io.sockets.sockets.get(sid);

     if (
  !socket ||
  lspVerifiedSocketIdentity(socket)?.uid !== uid
) {

  continue;

}

          socket.emit("coin-update", payload);

        }

      }

    } catch (error) {

      console.error(
        "[SQL COIN UPDATE]",
        error.code || error.name
      );

      // Never fallback to the old JSON balance.

    } finally {

      lspSqlCoinUpdateJobs.delete(uid);

    }

  })();

}



/* ==========================================
   REALTIME WALLET SYNC V2.0

   COMMITTED SNAPSHOT OPTIMIZATION
   JSON / POSTGRESQL AUTHORITY
========================================== */

function emitCoinUpdate(uid, committedDb = null) {

  if (!uid) return;

  /* ======================================
     POSTGRESQL WALLET AUTHORITY
  ====================================== */

  if (lspSqlTransferEnabled()) {

    lspEmitSqlCoinUpdate(uid);

    return;

  }

  /* ======================================
     SKIP OFFLINE USERS
  ====================================== */

  const sockets = activeUsers.get(uid);

  if (!sockets?.size) return;

  /* ======================================
     REUSE COMMITTED DATABASE SNAPSHOT
  ====================================== */

  const db = committedDb ?? loadUsers();

  const user = db[uid];

  if (!user?.profile) return;

  // Do not mutate the supplied database.
  const profile = { ...user.profile };

  const payload = {

    coins: Math.max(
      0,
      Math.floor(Number(profile.coins || 0))
    ),

    coinSent:
      Math.floor(Number(profile.coinSent || 0)),

    coinReceived:
      Math.floor(Number(profile.coinReceived || 0)),

    coinDeposit:
      profile.coinDeposit || 0,

    level:
      Math.floor(Number(profile.level || 1)),

    exp:
      Math.floor(Number(profile.exp || 0))

  };

  /* ======================================
     REALTIME WALLET BROADCAST
  ====================================== */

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


/* ==========================================
   ADMIN TOPUP - SHARED TRANSACTION PATH
========================================== */

app.post("/api/admin/topup", async (req, res) => {

  return lspAdminTopupRequest(
    req,
    res,
    req.body?.targetUid,
    req.body?.amount,
    req.body?.note ?? ""
  );

});


/* ==========================================
   SQL ADMIN DEDUCTION HANDLER
   V21F.2
========================================== */

async function lspHandleSqlAdminFinancial(
  req,
  res,
  action,
  input = req.body || {}
) {

  if (!["topup", "deduction"].includes(action)) {

    return res.status(400).json({
      ok: false,
      error: "INVALID_FINANCIAL_ACTION"
    });

  }

  const isTopup = action === "topup";

  const actorUid = req.lspAdminActorUid;

const {
  targetUid,
  amount,
  requestId,
  expectedAdminUid,
  note = ""
} = input;

  const fail = (status, error) =>
    res.status(status).json({

      ok: false,

      success: false,

      error,

      retryWithSameRequestId: true

    });

if (
  !lspSqlAccountReady() ||
  !lspSqlTransferEnabled() ||
  process.env.LSP_ADMIN_RECEIPTS_SQL_READY !== "true"
) {

    return fail(
      503,
      "ADMIN_DEDUCTION_SQL_NOT_READY"
    );

  }

  if (
    !actorUid ||
    expectedAdminUid !== actorUid ||
    !lspValidLoginUid(targetUid)
  ) {

    return fail(
      403,
      "ADMIN_IDENTITY_CHANGED"
    );

  }

  if (
    typeof requestId !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
      .test(requestId) ||
    typeof note !== "string" ||
    note.length > 1000
  ) {

    return fail(
      400,
      "INVALID_DEDUCTION_REQUEST"
    );

  }

  const sub =
    securityTransaction.parseAmount(
      amount,
      targetUid
    );

  if (
    !Number.isSafeInteger(sub) ||
    sub <= 0
  ) {

    return fail(
      400,
      "INVALID_AMOUNT"
    );

  }

  const session =
    getLspAdminSession(req);

  if (
    !session ||
    session.session.actorUid !== actorUid ||
    getLspAdminActorUid() !== actorUid ||
    !isLspAllowedOrigin(req.get("origin") || "")
  ) {

    return fail(
      403,
      "ADMIN_AUTH_REQUIRED"
    );

  }

  let result;
  let wallet = null;

  try {

    await lspRunSqlTransfer(async service => {

const accounts =
  await lspReadAdminFinancialAccounts([
    actorUid,
    targetUid
  ]);

const actor = accounts.get(actorUid);

const target = accounts.get(targetUid);

      if (
        !actor ||
        actor.role !== "admin" ||
        actor.blocked !== false
      ) {

        throw Object.assign(
          new Error("ADMIN_AUTH_REQUIRED"),
          { code: "ADMIN_AUTH_REQUIRED" }
        );

      }

      if (
        !target ||
        target.blocked !== false ||
        lspLoginDeletionBlocked(targetUid)
      ) {

        throw Object.assign(
          new Error("ACCOUNT_UNAVAILABLE"),
          { code: "ACCOUNT_UNAVAILABLE" }
        );

      }


      /* ======================================
         ATOMIC WALLET DEDUCTION
      ====================================== */

  const execute = isTopup

  ? service.repository.creditAdminTopup

  : service.repository.debitAdminWallet;

result = await execute({

          actorUid,

          targetUid,

          requestId,

          amount: String(sub),

          note,

          assertAuthorized: async () => {

const accounts =
  await lspReadAdminFinancialAccounts([
    actorUid,
    targetUid
  ]);

const latestSession =
  getLspAdminSession(req);

const currentActor =
  accounts.get(actorUid);

const currentTarget =
  accounts.get(targetUid);

            return (

              lspSqlAccountReady() &&

              latestSession?.key === session.key &&

              latestSession.session.actorUid ===
                actorUid &&

              currentActor?.role === "admin" &&

              currentActor.blocked === false &&

              currentActor.auth_version ===
  actor.auth_version &&

              currentTarget?.blocked === false &&

              currentTarget.auth_version ===
  target.auth_version &&

              !lspSqlAuthMutationPending.has(actorUid) &&

              !lspSqlAuthMutationPending.has(targetUid) &&

              !lspLoginDeletionBlocked(actorUid) &&

              !lspLoginDeletionBlocked(targetUid)

            );

          }

        });


      /* Balance refresh is post-commit.
         Failure here must not cancel the receipt. */

      try {

        wallet =
          await service.repository.getWallet(
            targetUid
          );

      } catch {

        console.warn(
          "[SQL DEDUCTION] Wallet refresh pending"
        );

      }

    });

  } catch (error) {

    const code =
      error.code || "DEDUCTION_UNAVAILABLE";

    if ([
      "ADMIN_AUTH_REQUIRED",
      "ADMIN_AUTHORIZATION_CHANGED"
    ].includes(code)) {

      return fail(403, code);

    }

    if ([
      "ACCOUNT_UNAVAILABLE",
      "WALLET_NOT_FOUND"
    ].includes(code)) {

      return fail(404, code);

    }

    if ([
      "INSUFFICIENT_BALANCE",
      "REQUEST_PAYLOAD_CONFLICT",
      "WALLET_OVERFLOW"
    ].includes(code)) {

      return fail(409, code);

    }

    return fail(
      503,
      "DEDUCTION_STATUS_UNCONFIRMED"
    );

  }


  /* ==========================================
     POST-COMMIT REALTIME
  ========================================== */

  try {

    emitCoinUpdate(targetUid);

    if (!result.reused) {

      securityTransaction.record(
        "successfulTransactions",
        targetUid
      );

      emitToUser(
        targetUid,
        "system-notify",
        {

type: isTopup ? "topup" : "withdraw",

text: isTopup

  ? `You have received ${sub.toLocaleString()} coins` +
    (note ? `\nNote: ${note}` : "")

  : `➖ ${sub.toLocaleString()} coins have been deducted` +
    (note ? `\nReason: ${note}` : ""),

amount: sub

        }
      );

    }

  } catch {

    console.warn(
      "[SQL DEDUCTION] Realtime synchronization pending"
    );

  }


  return res.json({

    ok: true,

    success: true,

    uid: targetUid,

    coins: wallet
      ? Number(wallet.coins)
      : null,

    synchronizationPending: !wallet,

    operationId:
      result.receipt.operationId,

    requestId:
      result.receipt.requestId,

    reused: result.reused

  });

}

// ===== ADMIN WITHDRAW COIN =====
app.post("/api/admin/withdraw", async (req, res) => {

  /* ======================================
     UNIFIED DEDUCTION AUTHORITY
     V21F.2
  ====================================== */

  if (lspSqlTransferEnabled()) {

return lspHandleSqlAdminFinancial(
  req,
  res,
  "deduction"
);

  }

  if (lspSqlAccountReadRequested()) {

    return res.status(503).json({

      ok: false,

      error: "ADMIN_DEDUCTION_SQL_NOT_READY"

    });

  }

  /* LEGACY JSON COMPATIBILITY */

  const adminUid = req.lspAdminActorUid;


const {
  targetUid,
  amount,
  note = "",
  requestId,
  expectedAdminUid
} = req.body || {};

if (
  expectedAdminUid !== adminUid ||
  !lspValidLoginUid(targetUid) ||
  typeof requestId !== "string" ||
  !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
    .test(requestId) ||
  typeof note !== "string" ||
  note.length > 1000
) {

  return res.status(400).json({
    ok: false,
    error: "INVALID_DEDUCTION_REQUEST"
  });

}

  if (!adminUid || !targetUid || !amount) {
    return res.status(400).json({ error: "missing" });
  }

  const db = loadUsers();
  const admin = db[adminUid];
  const user  = db[targetUid];

  // 🔐 chỉ admin
if (
  !admin ||
  admin.role !== "admin" ||
  admin.profile?.accountBlocked ||
  lspLoginDeletionBlocked(adminUid)
) {
    return res.status(403).json({ error: "not_admin" });
  }

  if (!user || !user.profile) {
    return res.status(404).json({ error: "user_not_found" });
  }

const sub =
  securityTransaction.parseAmount(
    amount,
    targetUid
  );

const cur =
  securityTransaction.parseBalance(
    user.profile.coins,
    targetUid
  );

if (sub === null || cur === null) {

  return res.status(400).json({

    ok: false,

    error: "INVALID_TRANSACTION"

  });

}

if (sub <= 0) {
  return res.status(400).json({ error: "invalid_amount" });
}

/* ==========================================
   PERSISTENT DEDUCTION RECEIPT
========================================== */

const id = requestId.toLowerCase();

const payloadHash = crypto
  .createHash("sha256")
  .update(JSON.stringify([
    "wallet.admin.deduction",
    adminUid,
    targetUid,
    id,
    String(sub),
    note
  ]))
  .digest("hex");

const receipts =
  admin.lspAdminDeductionReceipts ?? {};

if (
  !receipts ||
  typeof receipts !== "object" ||
  Array.isArray(receipts)
) {

  return res.status(503).json({
    ok: false,
    error: "INVALID_DEDUCTION_RECEIPTS"
  });

}

const previous = Object.hasOwn(receipts, id)
  ? receipts[id]
  : null;

if (previous) {

  if (previous.payloadHash !== payloadHash) {

    return res.status(409).json({
      ok: false,
      error: "REQUEST_PAYLOAD_CONFLICT"
    });

  }

  return res.json({
    ok: true,
    success: true,
    requestId: id,
    uid: targetUid,
    coins: cur,
    reused: true
  });

}

if (cur < sub) {
  return res.status(400).json({ error: "not_enough_coin" });
}

// ➖ TRỪ COIN (không cho âm)
user.profile.coins = cur - sub;

// 🧾 LOG ADMIN
user.profile.adminLogs ||= [];
user.profile.adminLogs.unshift({
  requestId: id,
  type: "withdraw",
  by: adminUid,
  amount: sub,
  note: note || "",
  before: cur,
  after: user.profile.coins,
  ts: Date.now()
});


/* Balance and receipt in the same write */

admin.lspAdminDeductionReceipts = receipts;

receipts[id] = {

  requestId: id,

  targetUid,

  amount: sub,

  payloadHash,

  coinsBefore: cur,

  coinsAfter: user.profile.coins,

  createdAt: Date.now()

};


  saveUsers(db);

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
lspAppendLegacyNotification(targetUid, {
  type: "withdraw",
  from: adminUid,
  text: notifyText,
  amount: sub,
  time: Date.now(),
  read: false
});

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

res.json({
  ok: true,
  success: true,
  uid: targetUid,
  requestId: id,
  coins: user.profile.coins,
  reused: false
});
});



/* ==========================================
   ACCOUNT REGISTRATION V21D.2

   LEGACY AUTHORITY COMPATIBILITY
   SQL-READY INPUT VALIDATION
========================================== */

app.post("/api/register", async (req, res) => {

  lspDeletionAsyncInFlight++;

  try {

    const {

      username,

      password,

      securityCode

    } = req.body || {};


    if (

      !username ||

      !password ||

      !securityCode

    ) {

      return res.json({
        error: "missing"
      });

    }


    /* ======================================
       VALIDATE ACCOUNT UID
    ====================================== */

    const registration =

      require("./lsp-account-registration");

    try {

      registration.validateUid(username);

    } catch {

      return res.status(400).json({

        error: "invalid"

      });

    }


    /* ======================================
       VALIDATE BCRYPT INPUT LIMIT
    ====================================== */

    if (

      typeof password !== "string" ||

      typeof securityCode !== "string" ||

      Buffer.byteLength(
        password, "utf8"
      ) > 72 ||

      Buffer.byteLength(
        securityCode, "utf8"
      ) > 72

    ) {

      return res.status(400).json({

        error: "invalid"

      });

    }


    /* ==========================================
   POSTGRESQL REGISTRATION V21D.7B
========================================== */

if (

  process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED
    === "true"

) {

  if (

    !lspSqlAccountReady() ||

    !LSP_PROFILE_SQL_READ_ENABLED ||

    !LSP_PROFILE_SQL_WRITER_ENABLED

  ) {

    return res.status(503).json({

      error: "ACCOUNT_LIFECYCLE_NOT_READY"

    });

  }


  function registrationAllowed() {

    return (

      lspSqlAccountReady() &&

      process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED
        === "true" &&

      !lspDeletionTombstones.has(username) &&

      !readAccountDeleteRequest(username)

    );

  }


  if (!registrationAllowed()) {

    return res.json({
      error: "exists"
    });

  }


  const [passwordHash, securityHash] =
    await Promise.all([

      bcrypt.hash(password, 10),

      bcrypt.hash(securityCode, 10)

    ]);


  if (!registrationAllowed()) {

    return res.status(503).json({
      error: "SERVER_UNAVAILABLE"
    });

  }


  if (!lspSqlRegistration) {

    lspSqlRegistration =
      registration.createRegistrationService();

  }


  try {

    const created =
      await lspSqlRegistration.registerAccount({

        uid: username,

        passwordHash,

        securityHash,

        assertAuthorized: registrationAllowed

      });

    if (

      created?.ok !== true ||

      created.created !== true ||

      created.uid !== username

    ) {

      throw new Error("INVALID_REGISTRATION_RESULT");

    }

  } catch (error) {

    if (error.code === "ACCOUNT_ALREADY_EXISTS") {

      return res.json({
        error: "exists"
      });

    }

    if (error.code === "ACCOUNT_COMMIT_OUTCOME_UNKNOWN") {

      lspSqlSessionProvider?.invalidate();

      lspProfileProvider.invalidate();

      return res.status(503).json({

        error: "REGISTRATION_OUTCOME_UNKNOWN"

      });

    }

    throw error;

  }


  /* Refresh account caches after durable commit */

  lspSqlSessionProvider.invalidate();

  lspProfileProvider.invalidate();


  const refresh = await Promise.allSettled([

    lspSqlSessionProvider.refresh(),

    lspProfileProvider.initialize()

  ]);

  if (refresh.some(item => item.status === "rejected")) {

    console.error(

      "[SQL REGISTRATION] CACHE_REFRESH_REQUIRED"

    );

  }


  return res.json({

    ok: true

  });

}


    /* ======================================
       ACCOUNT AUTHORITY GUARD
    ====================================== */

    const authority =
      lspWalletAuthority.status();

    if (

      !authority.jsonAuthoritative ||

      LSP_PROFILE_SQL_READ_ENABLED ||

      process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED
        === "true"

    ) {

      return res.status(503).json({

        error: "ACCOUNT_LIFECYCLE_NOT_READY"

      });

    }


    /* ======================================
       ACCOUNT EXISTENCE CHECK
    ====================================== */

    function unavailable(users) {

      return (

        Object.hasOwn(users, username) ||

        lspDeletionTombstones.has(username) ||

        Boolean(
          readAccountDeleteRequest(username)
        )

      );

    }

    if (unavailable(loadUsers())) {

      return res.json({
        error: "exists"
      });

    }


    /* ======================================
       ASYNCHRONOUS CREDENTIAL HASHING
    ====================================== */

    const [hash, secHash] = await Promise.all([

      bcrypt.hash(password, 10),

      bcrypt.hash(securityCode, 10)

    ]);


    /* ======================================
       RECHECK SERVER STATUS
    ====================================== */

    if (

      lspLife.state !== "ready" ||

      LSP_MAINTENANCE ||

      !lspWalletAuthority.status()
        .jsonAuthoritative

    ) {

      return res.status(503).json({

        error: "SERVER_UNAVAILABLE"

      });

    }


    /* ======================================
       FRESH DATABASE READ
    ====================================== */

    const users = loadUsers();

    if (unavailable(users)) {

      return res.json({

        error: "exists"

      });

    }


    /* ======================================
       SERVER-CONTROLLED ACCOUNT DEFAULTS
    ====================================== */

    users[username] = {

      password: hash,

      securityCode: secHash,

      authVersion: crypto

        .randomBytes(32)

        .toString("hex"),

      role: "user",

      roles: [],

      profile: {

        uid: username,

        name: "User",

        avatar: DEFAULT_AVATAR,

        cover: "",

        bio: "",

        coins: 0,

        coinDeposit: 0,

        coinSent: 0,

        coinReceived: 0,

        level: 1,

        exp: 0,

        accountBlocked: false,

        showTopName: false

      }

    };


    /*
      Legacy authority remains active.
      No SQL dual-write.
    */

    saveUsers(users);

    return res.json({

      ok: true

    });

  } catch (error) {

    console.warn(

      "[ACCOUNT REGISTRATION]",

      "REGISTRATION_FAILED"

    );

    return res.status(503).json({

      error: "REGISTRATION_FAILED"

    });

  } finally {

    lspDeletionAsyncInFlight--;

  }

});


/* ==========================================
   ACCOUNT LOGIN RUNTIME HELPERS
   V21D.7A
========================================== */


/* ==========================================
   SQL ACCOUNT SESSION REVOCATION
   V21D.7C
========================================== */

function lspFinishSqlRevocation(uid, res) {

  pushSubs.delete(String(uid));

  for (const client of io.sockets.sockets.values()) {

    if (
      client.data.authenticated === true &&
      client.data.uid === uid
    ) {

      try {

        client.emit("auth-error", {
          message:
            "Account security updated. Please sign in again."
        });

        client.disconnect(true);

      } catch {

        console.error("[SQL AUTH] SOCKET_DISCONNECT_FAILED");

      }

    }

  }

  for (const cookie of [
    "lsp_spirit_sid",
    "mh_session"
  ]) {

    res.clearCookie(cookie, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/"
    });

  }

}


/* ==========================================
   SQL CREDENTIAL MUTATION ERROR RESPONSE
========================================== */

function lspSqlCredentialDenied(req, res, result) {

  const code =
    result.error || "AUTH_UNAVAILABLE";

  if (code === "INVALID_SECURITY_CODE") {

    securityIDS.record(
      "TRANSACTION_AUTH_FAILED",
      lspIDSClientIp(req)
    );

  }

  if (
    Number.isSafeInteger(result.retryAfter) &&
    result.retryAfter > 0
  ) {

    res.setHeader(
      "Retry-After",
      String(result.retryAfter)
    );

  }

  const busy = [
    "SECURITY_CODE_LOCKED",
    "TRANSACTION_BUSY",
    "SECURITY_BUSY",
    "AUTH_UPDATE_BUSY"
  ].includes(code);

  return res.status(busy ? 429 : 403).json({
    ok: false,
    error: code,
    message: busy
      ? "Too many attempts. Please try again later."
      : "Account verification failed."
  });

}


/* ==========================================
   UNIFIED SQL CREDENTIAL MUTATION HANDLER
========================================== */

async function lspHandleSqlCredentialMutation(
  req,
  res,
  options
) {

  const {
    uid,
    action,
    securityCode = null,
    newSecret = null,
    requireSession = true
  } = options;

  let reserved = false;

  lspDeletionAsyncInFlight++;

  res.setHeader("Cache-Control", "no-store");

  try {

    if (
      !lspSqlAccountReady() ||
      !lspSqlSessionProvider
    ) {

      return res.status(503).json({
        ok: false,
        error: "SQL_ACCOUNT_AUTHORITY_NOT_READY"
      });

    }

    if (
      !isLspAllowedOrigin(req.get("origin") || "")
    ) {

      return res.status(403).json({
        ok: false,
        error: "INVALID_ORIGIN"
      });

    }

    if (
      !lspValidLoginUid(uid) ||
      lspLoginDeletionBlocked(uid)
    ) {

      return res.status(403).json({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });

    }

    if (
      lspSqlAuthMutationPending.has(uid)
    ) {

      return res.status(429).json({
        ok: false,
        error: "AUTH_UPDATE_BUSY"
      });

    }

    let identity = null;

    if (requireSession) {

      identity = securityAuth.getIdentity(
        req.headers.cookie
      );

      if (
        !identity ||
        identity.uid !== uid ||
        identity.sessionId !== req.auth?.sessionId
      ) {

        return res.status(401).json({
          ok: false,
          error: "AUTH_REQUIRED"
        });

      }

    }

    let expectedVersion =
      identity?.authVersion || null;

    let newHash = null;

    /* ======================================
       VERIFY CURRENT SECURITY CODE
    ====================================== */

    if (action !== "revoke_sessions") {

      if (
        !lspValidLoginSecret(securityCode) ||
        !lspValidLoginSecret(newSecret)
      ) {

        return res.status(400).json({
          ok: false,
          error: "INVALID_CREDENTIAL_FORMAT"
        });

      }

      const runtime = require("./lsp-auth-runtime");

      const proof =
        await runtime.verifySecurityCodeForMutation({

          uid,

          securityCode,

          expectedVersion,

          verifyCode: (accountUid, code, hash) =>

            securityTransaction.verifySecurityCode(
              accountUid,
              code,
              hash,
              (value, storedHash) =>
                bcrypt.compare(value, storedHash)
            )

        });

      if (proof?.ok !== true) {

        return lspSqlCredentialDenied(
          req,
          res,
          proof
        );

      }

      expectedVersion = proof.authVersion;

      newHash = await bcrypt.hash(newSecret, 10);

    }

    /* ======================================
       FINAL AUTHORIZATION
    ====================================== */

    if (
      !lspSqlAccountReady() ||
      lspLoginDeletionBlocked(uid) ||
      !expectedVersion
    ) {

      return res.status(409).json({
        ok: false,
        error: "ACCOUNT_STATE_CHANGED"
      });

    }

    if (requireSession) {

      const latestIdentity =
        securityAuth.getIdentity(req.headers.cookie);

      if (
        !latestIdentity ||
        latestIdentity.uid !== uid ||
        latestIdentity.sessionId !== identity.sessionId ||
        latestIdentity.authVersion !== expectedVersion
      ) {

        return res.status(401).json({
          ok: false,
          error: "AUTH_REQUIRED"
        });

      }

    }

    /* Reserve mutation without awaiting */

    if (lspSqlAuthMutationPending.has(uid)) {

      return res.status(429).json({
        ok: false,
        error: "AUTH_UPDATE_BUSY"
      });

    }

    lspSqlAuthMutationPending.add(uid);

    reserved = true;

    lspSqlSessionProvider.invalidate();

    const writer = getSqlAuthWriter();

    /* ======================================
       TRANSACTIONAL CREDENTIAL MUTATION
    ====================================== */

    const outcome =
      await writer.mutateVerifiedCredential({

        uid,

        action,

        expectedVersion,

        newHash,

        assertAuthorized: () => {

          if (
            !lspSqlAccountReady() ||
            lspLoginDeletionBlocked(uid) ||
            !lspSqlAuthMutationPending.has(uid)
          ) {
            return false;
          }

          if (!requireSession) {
            return true;
          }

          /*
           * Cache is intentionally blocked during
           * mutation. Verify signed cookie instead.
           * SQL function verifies current authVersion.
           */

          const signed = securityAuth.verifySession(
            req.headers.cookie
          );

          return (
            signed?.uid === uid &&
            signed.sessionId === identity.sessionId &&
            (signed.sessionVersion || "legacy")
              === expectedVersion &&
            signed.expiresAt > Date.now()
          );

        }

      });

    if (
      outcome?.ok !== true ||
      outcome.uid !== uid ||
      outcome.sessionsRevoked !== true ||
      typeof outcome.authVersion !== "string" ||
      outcome.authVersion === expectedVersion
    ) {

      throw Object.assign(
        new Error("AUTH_COMMIT_OUTCOME_UNKNOWN"),
        { code: "AUTH_COMMIT_OUTCOME_UNKNOWN" }
      );

    }

    /* ======================================
       CONFIRMED SQL COMMIT
    ====================================== */

    lspFinishSqlRevocation(uid, res);

    return res.json({

      ok: true,

      sessionsRevoked: true,

      requiresLogin: true,

      message:
        action === "change_password"
          ? "Password updated successfully."
          : action === "change_security_code"
            ? "Security code updated successfully."
            : "Signed out successfully."

    });

  } catch (error) {

    const code = error.code || error.name;

    console.error("[SQL CREDENTIAL MUTATION]", code);

    if (code === "AUTH_COMMIT_OUTCOME_UNKNOWN") {

      /*
       * Never retry automatically.
       * The transaction may already be committed.
       */

      lspFinishSqlRevocation(uid, res);

      return res.status(503).json({
        ok: false,
        error: code,
        requiresLogin: true,
        message:
          "Update status is uncertain. Please sign in again."
      });

    }

    return res.status(
      code === "AUTH_VERSION_CONFLICT" ? 409 : 503
    ).json({

      ok: false,

      error:
        code === "AUTH_VERSION_CONFLICT"
          ? code
          : "AUTH_UPDATE_FAILED"

    });

  } finally {

    if (reserved) {

      /*
       * Reject any snapshot started during mutation.
       * The refresh timer loads authoritative state.
       */

      lspSqlSessionProvider.invalidate();

      lspSqlAuthMutationPending.delete(uid);

    }

    lspDeletionAsyncInFlight--;

  }

}


function lspValidLoginUid(uid) {

  return (

    typeof uid === "string" &&

    uid.length >= 1 &&

    uid.length <= 128 &&

    !/[\x00-\x1f\x7f]/.test(uid)

  );

}


function lspValidLoginSecret(value) {

  return (

    typeof value === "string" &&

    value.length > 0 &&

    Buffer.byteLength(value, "utf8") <= 72

  );

}


function lspLoginRuntimeReady() {

  return (

    lspLife.state === "ready" &&

    !LSP_MAINTENANCE

  );

}


function lspLoginDeletionBlocked(uid) {

  if (lspDeletionTombstones.has(uid)) {

    return true;

  }

  const deletion =
    readAccountDeleteRequest(uid);

  return (

    deletion?.stage === "ready" ||

    deletion?.status === "completed"

  );

}


function lspRecordLoginFailure(req) {

  securityIDS.record(

    "LOGIN_FAILED",

    lspIDSClientIp(req)

  );

}

/* ==========================================
   ACCOUNT PRELOGIN V21D.7A

   SQL AUTHORITY READY
   NO SILENT JSON FALLBACK
========================================== */

app.post("/api/prelogin", async (req, res) => {

  lspDeletionAsyncInFlight++;

  res.setHeader("Cache-Control", "no-store");

  try {

    const {
      username,
      password
    } = req.body || {};


    if (

      !lspValidLoginUid(username) ||

      !lspValidLoginSecret(password)

    ) {

      lspRecordLoginFailure(req);

      return res.json({

        ok: false

      });

    }


    if (!lspLoginRuntimeReady()) {

      return res.status(503).json({

        ok: false,

        error: "SERVER_UNAVAILABLE"

      });

    }


    if (lspLoginDeletionBlocked(username)) {

      return res.status(403).json({

        ok: false,

        error: "blocked"

      });

    }


    /* ======================================
       POSTGRESQL AUTHORITY

       Startup guard currently prevents
       production activation.
    ====================================== */

    if (

      process.env.LSP_AUTH_SQL_ENABLED

        === "true"

    ) {

      const runtime =
        require("./lsp-auth-runtime");

      const result = await runtime.verifyPassword(

        username,

        password

      );


      if (result?.ok !== true) {

        lspRecordLoginFailure(req);

        return res.json({

          ok: false

        });

      }


      if (

        !lspLoginRuntimeReady() ||

        lspLoginDeletionBlocked(username)

      ) {

        return res.status(403).json({

          ok: false,

          error: "blocked"

        });

      }

      return res.json({

        ok: true

      });

    }


    /* ======================================
       LEGACY JSON AUTHORITY
    ====================================== */

    const users = loadUsers();

    const account =

      Object.hasOwn(users, username)

        ? users[username]

        : null;


    if (!account?.profile) {

      lspRecordLoginFailure(req);

      return res.json({

        ok: false

      });

    }


    if (account.profile.accountBlocked) {

      return res.status(403).json({

        ok: false,

        error: "blocked",

        message: "Your account has been locked"

      });

    }


    /* ======================================
       CAPTURE AUTHORIZATION SNAPSHOT
    ====================================== */

    const originalPassword =
      account.password;

    const originalSecurityCode =
      account.securityCode;

    const originalVersion =
      account.authVersion;


    if (typeof originalPassword !== "string") {

      return res.status(503).json({

        ok: false,

        error: "AUTH_UNAVAILABLE"

      });

    }


    const verified = await bcrypt.compare(

      password,

      originalPassword

    );


    if (!verified) {

      lspRecordLoginFailure(req);

      return res.json({

        ok: false

      });

    }


    /* ======================================
       REVALIDATE AFTER ASYNC PASSWORD CHECK
    ====================================== */

    if (

      !lspLoginRuntimeReady() ||

      lspLoginDeletionBlocked(username) ||

      process.env.LSP_AUTH_SQL_ENABLED === "true"

    ) {

      return res.status(403).json({

        ok: false,

        error: "blocked"

      });

    }


    const latestUsers = loadUsers();

    const latest =

      Object.hasOwn(latestUsers, username)

        ? latestUsers[username]

        : null;


    if (

      !latest?.profile ||

      latest.profile.accountBlocked ||

      latest.password !== originalPassword ||

      latest.securityCode !== originalSecurityCode ||

      latest.authVersion !== originalVersion

    ) {

      return res.status(403).json({

        ok: false,

        error: "blocked",

        message: "Account unavailable. Sign in again."

      });

    }


    return res.json({

      ok: true

    });


  } catch (error) {

    console.error(

      "[ACCOUNT PRELOGIN]",

      error.code || error.name

    );

    return res.status(503).json({

      ok: false,

      error: "AUTH_UNAVAILABLE"

    });

  } finally {

    lspDeletionAsyncInFlight--;

  }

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


res.setHeader("Cache-Control", "no-store");

const {

  username,

  password,

  securityCode,

  trustedToken

} = req.body || {};


/* ==========================================
   LOGIN INPUT VALIDATION
========================================== */

if (

  !lspValidLoginUid(username) ||

  !lspValidLoginSecret(password)

) {

  lspRecordLoginFailure(req);

  return res.json({

    error: "invalid"

  });

}


if (

  typeof securityCode === "string" &&

  Buffer.byteLength(securityCode, "utf8") > 72

) {

  return res.json({

    error: "invalid"

  });

}


if (!lspLoginRuntimeReady()) {

  return res.status(503).json({

    error: "SERVER_UNAVAILABLE"

  });

}


/* ==========================================
   PREVENT MIXED AUTHORITY WRITES
========================================== */

/* ==========================================
   POSTGRESQL LOGIN AUTHORITY V21D.7B
========================================== */

if (

  LSP_AUTH_SQL_ENABLED ||

  process.env.LSP_AUTH_SQL_WRITER_ENABLED === "true"

) {

  if (!lspSqlAccountReady()) {

    return res.status(503).json({
      error: "SQL_LOGIN_RUNTIME_NOT_READY"
    });

  }

  if (lspLoginDeletionBlocked(username)) {

    return res.status(403).json({
      error: "blocked"
    });

  }


if (lspSqlAuthMutationPending.has(username)) {

  return res.status(429).json({
    error: "AUTH_UPDATE_BUSY"
  });

}

  const writer = getSqlAuthWriter();

  const result = await writer.loginAndIssueDevice({

    uid: username,

    password,

    securityCode,

    trustedToken,

assertAuthorized: () =>

  lspSqlAccountReady() &&

  !lspLoginDeletionBlocked(username) &&

  !lspSqlAuthMutationPending.has(username)

  });


  if (result?.ok !== true) {

    lspRecordLoginFailure(req);

    return res.json({
      error: "invalid"
    });

  }


  /* Load authoritative session snapshot */

  await lspSqlSessionProvider.refresh();


  /* Read profile using confirmed auth version */

  const profile = await require(
    "./lsp-auth-runtime"
  ).readLoginProfile(

    username,

    result.authVersion

  );


const identity =
  lspSqlSessionProvider.get(username);


if (

  !profile ||

  !identity ||

  identity.blocked ||

  lspSqlAuthMutationPending.has(username) ||

  identity.authVersion !== result.authVersion ||

  identity.role !== profile.role ||

  !lspSqlAccountReady() ||

  lspLoginDeletionBlocked(username)

) {

    return res.status(403).json({

      error: "blocked",

      message: "Account unavailable. Sign in again."

    });

  }


  /* Issue cookie only after confirmed SQL commit */

  const spiritSession =
    spiritCreateSessionFromIdentity(identity);


  res.setHeader(

    "Set-Cookie",

    `lsp_spirit_sid=${spiritSession}; ` +

    "HttpOnly; Secure; SameSite=Lax; Path=/; " +

    "Max-Age=604800"

  );


  return res.json({

    ok: true,

    profile: {

      ...profile,

      avatar: normalizeAvatar(profile.avatar),

      cover: normalizeCover(profile.cover)

    },

    trustedToken: result.trustedToken

  });

}


if (lspLoginDeletionBlocked(username)) {

  return res.status(403).json({

    error: "blocked",

    message: "Account unavailable"

  });

}


const db = loadUsers();

const acc =

  Object.hasOwn(db, username)

    ? db[username]

    : null;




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



if (typeof acc.password !== "string") {

  return res.status(503).json({

    error: "AUTH_UNAVAILABLE"

  });

}


const okPass = await bcrypt.compare(

  password,

  acc.password

);


if (!okPass) {

  lspRecordLoginFailure(req);

  return res.json({

    error: "invalid"

  });

}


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

/* ==========================================
   REVALIDATE RUNTIME AUTHORITY
========================================== */

if (

  !lspLoginRuntimeReady() ||

  lspLoginDeletionBlocked(username) ||

  process.env.LSP_AUTH_SQL_ENABLED === "true" ||

  process.env.LSP_AUTH_SQL_WRITER_ENABLED === "true"

) {

  return res.status(403).json({

    error: "blocked",

    message: "Account unavailable. Sign in again."

  });

}


const latestDb = loadUsers();

const latest =

  Object.hasOwn(latestDb, username)

    ? latestDb[username]

    : null;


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

    typeof trustedToken === "string" &&

    /^[a-f0-9]{48}$/.test(trustedToken) &&

    latest.trusted &&

    Object.hasOwn(

      latest.trusted,

      trustedToken

    ) &&

    Number.isSafeInteger(

      Number(latest.trusted[trustedToken])

    ) &&

    Number(latest.trusted[trustedToken]) >

      Date.now()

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


/* ==========================================
   PREPARE VERIFIED SESSION

   NO ADDITIONAL USERS.JSON READ
========================================== */

const spiritSession =

  spiritCreateSessionFromIdentity({

    uid: username,

    blocked: false,

    authVersion:

      latest.authVersion || "legacy"

  });


/* ==========================================
   PERSIST TRUSTED DEVICE BEFORE ISSUANCE
========================================== */

saveUsers(latestDb);


/* ==========================================
   ISSUE SESSION AFTER DURABLE SAVE
========================================== */

res.setHeader(

  "Set-Cookie",

  `lsp_spirit_sid=${spiritSession}; ` +

  "HttpOnly; Secure; SameSite=Lax; Path=/; " +

  "Max-Age=604800"

);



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


  } catch (error) {

    console.error(

      "[ACCOUNT LOGIN]",

      error.code || error.name

    );

    if (!res.headersSent) {

      return res.status(503).json({

        error: "AUTH_UNAVAILABLE"

      });

    }

  } finally {

    lspDeletionAsyncInFlight--;

  }

});

/* ==========================================
   TRUSTED DEVICE AUTHORITY V21D.3

   READ ONLY
   ACCOUNT STATUS PROTECTION
   SQL READY
========================================== */

app.post("/api/check-trusted", async (req, res) => {

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  try {

    const {

      username,

      trustedToken

    } = req.body || {};


    if (

      typeof username !== "string" ||

      !username ||

      username.length > 128 ||

      typeof trustedToken !== "string" ||

      !/^[a-f0-9]{48}$/.test(trustedToken)

    ) {

      return res.json({
        ok: false
      });

    }


    /* ======================================
       ACCOUNT DELETION GUARD
    ====================================== */

    const deletion =
      readAccountDeleteRequest(username);

    if (

      lspDeletionTombstones.has(username) ||

      deletion?.stage === "ready" ||

      deletion?.status === "completed"

    ) {

      return res.json({
        ok: false
      });

    }


    /* ======================================
       SQL AUTHORITY PATH

       Protected by startup cutover guard.
    ====================================== */

    if (

      process.env.LSP_AUTH_SQL_ENABLED

        === "true"

    ) {

      const runtime =

        require("./lsp-auth-runtime");

      const ok = await runtime.checkTrusted(

        username,

        trustedToken

      );

      return res.json({ ok });

    }


    /* ======================================
       LEGACY AUTHORITY
    ====================================== */

    const users = loadUsers();

    const account =

      Object.hasOwn(users, username)

        ? users[username]

        : null;

    if (

      !account?.profile ||

      account.profile.accountBlocked ||

      !account.trusted ||

      !Object.hasOwn(

        account.trusted,

        trustedToken

      )

    ) {

      return res.json({
        ok: false
      });

    }

    const expiresAt = Number(

      account.trusted[trustedToken]

    );

    return res.json({

      ok:

        Number.isSafeInteger(expiresAt) &&

        expiresAt > Date.now()

    });

  } catch {

    return res.status(503).json({

      ok: false,

      error: "AUTH_UNAVAILABLE"

    });

  }

});



/* ==========================================
   RUNTIME SHADOW READ V3.0I.2B

   Feature flag protected.
   PostgreSQL never controls responses.
========================================== */
const lspRuntimeShadow = (() => {

  if (
    process.env.LSP_WALLET_AUTHORITY === "POSTGRESQL" ||

    process.env.LSP_RUNTIME_SHADOW_ENABLED
      !== "true"
  ) {


    console.log(
      "[LSP RUNTIME SHADOW] DISABLED"
    );

    return null;
  }

  try {

    const engine = require(
      "./lsp-runtime-shadow"
    ).createShadow();

    console.log(
      "[LSP RUNTIME SHADOW] ENABLED",
      {
        sampleRate: 0.10,
        maxConcurrent: 1,
        mode: "STAGING_READ_ONLY"
      }
    );

    return engine;

  } catch {

    console.error(
      "[LSP RUNTIME SHADOW] INIT_FAILED"
    );

    return null;

  }

})();



/* ==========================================
   RUNTIME WALLET SHADOW READ V1.0
========================================== */

const lspRuntimeWalletShadow = (() => {

  if (
    process.env.LSP_WALLET_AUTHORITY === "POSTGRESQL" ||

    process.env.LSP_RUNTIME_WALLET_SHADOW_ENABLED
      !== "true"
  ) {

    console.log(
      "[LSP WALLET SHADOW] DISABLED"
    );

    return null;

  }

  try {

    const engine = require(
      "./lsp-runtime-wallet-reader"
    ).createShadow();

    console.log(
      "[LSP WALLET SHADOW] ENABLED",
      {
        sampleRate: 0.10,
        maxConcurrent: 1,
        mode: "RUNTIME_READ_ONLY"
      }
    );

    return engine;

  } catch {

    console.error(
      "[LSP WALLET SHADOW] INIT_FAILED"
    );

    return null;

  }

})();



/* SQL PROFILE API V21F.11B */

async function lspHandleSqlProfile(
  req, res, identity, targetUid
) {

  if (
    !lspSqlAccountReady() ||
    !LSP_PROFILE_SQL_READ_ENABLED ||
    !lspSocialRuntimeReady() ||
    lspDeletionRunning
  ) {
    return res.status(503).json({
      error: "SQL_PROFILE_UNAVAILABLE"
    });
  }

  if (!lspValidLoginUid(targetUid)) {
    return res.status(400).json({
      error: "INVALID_PROFILE_UID"
    });
  }

  const viewerUid = identity?.uid || null;
  const own = viewerUid === targetUid;

  if (
    identity &&
    (
      !lspValidLoginUid(viewerUid) ||
      typeof identity.authVersion !== "string"
    )
  ) {
    return res.status(401).json({
      error: "SESSION_CHANGED"
    });
  }

  if (identity) {
    await lspRelationshipProvider.refresh();
  }

  const ids = [...new Set(
    [targetUid, viewerUid].filter(Boolean)
  )];

  const result = await require("./lsp-database").query(`

    SELECT
      p.uid,
      p.profile_data AS display,

      c.authorization_data->'account'->>'role'
        AS role,

      c.authorization_data->'account'->'roles'
        AS roles,

      COALESCE(
        NULLIF(c.credential_data->>'authVersion',''),
        'legacy'
      ) AS auth_version,

      w.coins::text,
      w.coin_deposit::text,
      w.coin_sent::text,
      w.coin_received::text

    FROM lsp_accounts.profiles p

    JOIN lsp_accounts.credentials c
      ON c.uid = p.uid

    LEFT JOIN lsp_runtime.wallets w
      ON w.uid = p.uid
      AND p.uid = $2::text

    WHERE p.uid = ANY($1::text[])

      AND COALESCE(
        c.authorization_data->'profile'->'accountBlocked',
        'false'::jsonb
      ) = 'false'::jsonb

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_accounts.closures x
        WHERE x.uid = p.uid
      )

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_deletion_stage.tombstones t
        WHERE t.uid_hash = encode(
          sha256(convert_to(p.uid,'UTF8')),
          'hex'
        )
      )

  `, [ids, own ? viewerUid : null]);

  const accounts = new Map(
    result.rows.map(row => [row.uid, row])
  );

  const target = accounts.get(targetUid);

  if (
    !lspSqlAccountReady() ||
    !lspSocialRuntimeReady() ||
    lspDeletionRunning
  ) {
    return res.status(503).json({
      error: "SQL_PROFILE_UNAVAILABLE"
    });
  }

  /* SESSION REVALIDATION */

  if (identity) {

    const latest = securityAuth.getIdentity(
      req.headers.cookie
    );

    if (
      !latest ||
      latest.uid !== viewerUid ||
      latest.sessionId !== identity.sessionId ||
      latest.authVersion !== identity.authVersion ||
      accounts.get(viewerUid)?.auth_version
        !== identity.authVersion ||
      lspLoginDeletionBlocked(viewerUid) ||
      lspSqlAuthMutationPending.has(viewerUid)
    ) {
      return res.status(401).json({
        error: "SESSION_CHANGED"
      });
    }

  }

  /* TARGET ACCOUNT VALIDATION */

  if (
    !target ||
    lspLoginDeletionBlocked(targetUid) ||
    lspSqlAuthMutationPending.has(targetUid)
  ) {
    return res.status(404).json({
      error: "User not found"
    });
  }

  /* RELATIONSHIP PROTECTION */

  if (viewerUid && !own) {

    const relation =
      lspGetSqlRelationship(viewerUid, targetUid);

    if (
      !relation ||
      relation.blockedByViewer ||
      relation.blockedByTarget
    ) {
      return res.status(403).json({
        error: "blocked"
      });
    }

  }

  const p = target.display;

  if (!p || p.uid !== targetUid) {
    throw new Error("INVALID_SQL_PROFILE");
  }

  /* PUBLIC PROFILE */

  const profile = {

    uid: targetUid,

    name: p.name || "User",

    avatar: normalizeAvatar(p.avatar),

    cover: normalizeCover(p.cover),

    bio: p.bio || "",

    level: p.level || 1,

    verified: p.verified === true

  };

  if (!own) {
    return res.json({ profile });
  }

  /* PRIVATE PROFILE */

  const social =
    lspRelationshipProvider.get(targetUid);

  if (!social) {
    throw new Error("SOCIAL_PROFILE_UNAVAILABLE");
  }

  function amount(value) {

    if (
      typeof value !== "string" ||
      !/^\d+$/.test(value) ||
      !Number.isSafeInteger(Number(value))
    ) {
      throw new Error("INVALID_SQL_WALLET");
    }

    return Number(value);

  }

  return res.json({

    profile: {

      ...profile,

      exp: p.exp ?? 0,

      showTopName: p.showTopName ?? false,

      accountBlocked: false,

      coins: amount(target.coins),

      coinDeposit: amount(target.coin_deposit),

      coinSent: amount(target.coin_sent),

      coinReceived: amount(target.coin_received),

      role: target.role || "user",

      roles: Array.isArray(target.roles)
        ? target.roles
        : [],

      friends: [...social.friends],

      friendRequests: [...social.friendRequests],

      blockedUsers: [...social.blockedUsers]

    }

  });

}


/* ==========================================
   SECURE PUBLIC / PRIVATE PROFILE
========================================== */

app.get("/api/me/:uid", async (req, res) => {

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

/* POSTGRESQL PROFILE AUTHORITY V21F.11B */

if (lspGameHistorySqlRequested()) {

  return await lspHandleSqlProfile(
    req,
    res,
    identity,
    targetUid
  );

}


/* ======================================
   SQL DISPLAY PROFILE PROVIDER
====================================== */

if (

  !targetUid ||

  targetUid.length > 256

) {

  return res.status(400).json({

    error: "INVALID_PROFILE_UID"

  });

}
/* ==========================================
   USE UNIFIED PROFILE RAM PROVIDER

   Avoid duplicate SQL profile query.
========================================== */

const sqlProfile =

  LSP_PROFILE_SQL_READ_ENABLED

    ? lspProfileProvider.get(targetUid)

    : null;

/*
  Load legacy account state AFTER SQL read.

  Do not use a stale JSON snapshot for
  wallet or authorization fields.
*/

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

    /* ======================================
   PROTECT DELETED ACCOUNTS
====================================== */

if (lspDeletionTombstones.has(targetUid)) {

  return res.status(404).json({

    error: "User not found"

  });

}


/* ======================================
   PROFILE SQL READ AUTHORITY
====================================== */

if (

  LSP_PROFILE_SQL_READ_ENABLED &&

  !sqlProfile

) {

  return res.status(503).json({

    error: "SQL_PROFILE_UNAVAILABLE"

  });

}

const profile =

  LSP_PROFILE_SQL_READ_ENABLED

    ? {

        ...target.profile,

        name: sqlProfile.name,

        bio: sqlProfile.bio,

        avatar: sqlProfile.avatar,

        cover: sqlProfile.cover

      }

    : target.profile;

    /* ======================================
       BLOCK CHECK
    ====================================== */

    if (lspSocialSqlRequested()) {

  if (
    !lspGetSqlSocialAccount(targetUid) ||
    (viewerUid && !lspGetSqlSocialAccount(viewerUid))
  ) {

    return res.status(403).json({
      error: "PROFILE_UNAVAILABLE"
    });

  }

  if (viewerUid && viewerUid !== targetUid) {

    const relation =
      lspGetSqlRelationship(viewerUid, targetUid);

    if (

      !relation ||

      relation.blockedByViewer ||

      relation.blockedByTarget

    ) {

      return res.status(403).json({
        error: "blocked"
      });

    }

  }

} else if (viewerUid && db[viewerUid]?.profile) {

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

  /* ======================================
     RUNTIME SHADOW READ V3.0I.2B
  ====================================== */

/* ==========================================
   MIGRATION SHADOW READ
========================================== */

try {

lspRuntimeShadow?.observe(
  targetUid,
  target.profile
);

} catch {}


/* ==========================================
   RUNTIME WALLET SHADOW READ
========================================== */

try {

  lspRuntimeWalletShadow?.observe(
    targetUid,
    profile
  );

} catch {}

  return res.json({

        profile: {

       ...profile,

       ...(lspSocialSqlRequested()

  ? (() => {

      const state =
        lspRelationshipProvider.get(targetUid);

      if (!state) {

        throw new Error(
          "SOCIAL_PROFILE_UNAVAILABLE"
        );

      }

      return {

        friends: [...state.friends],

        friendRequests: [...state.friendRequests],

        blockedUsers: [...state.blockedUsers]

      };

    })()

  : {}
),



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

function pgAtomicSave(filename, data) {
  if (filename === USERS_FILE) return saveUsers(data);
  const temp = filename + "." + process.pid + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(temp, filename);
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

if (!isLspAllowedOrigin(origin)) {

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

 /* ==========================================
   PAYMENT ORDER AUTHORITY
========================================== */

if (lspSqlTransferEnabled()) {

  if (PG_MODE !== "production") {

    return res.status(503).json({
      ok: false,
      message: "SQL sandbox checkout unavailable."
    });

  }

  if (Object.hasOwn(pgLoadOrders(), invoice)) {

    throw new Error(
      "LEGACY_PAYMENT_INVOICE_COLLISION"
    );

  }

  await lspRunSqlTransfer(service =>

    service.repository.createPaymentOrder({

      invoice,

      uid,

      packageId: String(pkg.id),

      amountVnd: pkg.amountVnd,

      diamonds: pkg.diamonds,

      method,

      mode: PG_MODE

    })

  );

} else {

  const orders = pgLoadOrders();

  if (Object.hasOwn(orders, invoice)) {

    throw new Error("PAYMENT_INVOICE_COLLISION");

  }

  orders[invoice] = {
    uid,
    packageId: pkg.id,
    amountVnd: pkg.amountVnd,
    diamonds: pkg.diamonds,
    method,
    mode: PG_MODE,
    status: "pending",
    createdAt: now
  };

  pgAtomicSave(PG_ORDERS_FILE, orders);

}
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

      return res.json({
        ok: true,
        invoice,
        checkoutUrl: client.checkout.initCheckoutUrl(),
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
   PAYMENT IPN - SEPAY
========================================== */

app.post("/api/card-topup/ipn", async (req, res) => {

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

let order = orders[invoice];

let sqlOrder = false;

if (lspSqlTransferEnabled()) {

  const storedOrder = await lspRunSqlTransfer(
    service =>
      service.repository.getPaymentOrder(invoice)
  );

  if (storedOrder) {

    if (order) {
      throw new Error("PAYMENT_AUTHORITY_CONFLICT");
    }

    order = storedOrder;

    sqlOrder = true;

  }

}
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


/* ==========================================
   PAYMENT ENVIRONMENT CONSISTENCY
========================================== */

if (
  order.mode &&
  order.mode !== PG_MODE
) {

  return res.status(409).json({
    success: false,
    error: "PAYMENT_ENVIRONMENT_MISMATCH"
  });

}

if (
  PG_MODE === "production" &&
  order.status === "sandbox_confirmed"
) {

  return res.status(409).json({
    success: false,
    error: "SANDBOX_PAYMENT_CREDIT_DENIED"
  });

}

if (
  PG_MODE !== "production" &&
  lspSqlTransferEnabled()
) {

  return res.status(503).json({
    success: false,
    error: "SQL_SANDBOX_PAYMENT_UNAVAILABLE"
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


/* ==========================================
   SQL PAYMENT SETTLEMENT
========================================== */

if (lspSqlTransferEnabled()) {

  /* LEGACY PAYMENT RECONCILIATION V21F.11F.4 */

if (!sqlOrder) {

  return res.status(503).json({

    success: false,

    error: "LEGACY_PAYMENT_RECONCILIATION_REQUIRED"

  });

}

  const providerTransactionId = String(
    txn.transaction_id ||
    txn.id ||
    ""
  );

  const result = await lspRunSqlTransfer(
    service =>
      service.repository.creditPaymentOrder({
        invoice,
        paidAmountVnd: paidAmount,
        providerTransactionId
      })
  );

  try {

    emitCoinUpdate(result.receipt.uid);

    if (!result.reused) {

      securityTransaction.record(
        "successfulTransactions",
        result.receipt.uid
      );

    }

  } catch {

    console.warn(
      "[SQL PAYMENT] Postcommit refresh failed"
    );

  }

  return res.json({
    success: true
  });

}

    const users = loadUsers();
    const user = users[order.uid];

    if (!user?.profile) {
      return res.status(409).json({
        success: false,
        message: "User unavailable."
      });
    }

    // A persistent marker prevents ordinary replay.
    user.profile.creditedPaymentInvoices ||= {};

    const existingCredit =
  user.profile.creditedPaymentInvoices[invoice];

if (
  existingCredit &&
  Number(existingCredit.diamonds) !==
    order.diamonds
) {

  return res.status(409).json({
    success: false,
    error: "PAYMENT_RECEIPT_MISMATCH"
  });

}

if (
  !existingCredit &&
  (
    order.status === "paid" ||
    order.mode !== "production"
  )
) {

  return res.status(409).json({
    success: false,
    error: "PAYMENT_RECONCILIATION_REQUIRED"
  });

}


    if (!user.profile.creditedPaymentInvoices[invoice]) {

      const balance = Number(user.profile.coins || 0);
      const deposit = Number(
        user.profile.coinDeposit || 0
      );

      if (
        !Number.isSafeInteger(balance) ||
        balance < 0 ||
        !Number.isSafeInteger(deposit) ||
        deposit < 0 ||
        !Number.isSafeInteger(balance + order.diamonds) ||
        !Number.isSafeInteger(deposit + order.diamonds)
      ) {
        return res.status(409).json({
          success: false,
          message: "Invalid wallet data."
        });
      }

      user.profile.coins = balance + order.diamonds;
      user.profile.coinDeposit =
        deposit + order.diamonds;

      user.profile.creditedPaymentInvoices[invoice] = {
        diamonds: order.diamonds,
        at: Date.now()
      };

      pgAtomicSave(USERS_FILE, users);
    }

    if (order.status !== "paid") {

      orders[invoice] = {
        ...order,
        status: "paid",
        paidAt: Date.now(),
        providerTransactionId: String(
          txn.transaction_id || txn.id || ""
        )
      };

      pgAtomicSave(PG_ORDERS_FILE, orders);
    }

    emitCoinUpdate(order.uid);

    return res.json({ success: true });

  } catch (error) {

    console.error("[PAYMENT IPN]", error.message);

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
  async (req, res) => {

    res.set("Cache-Control", "no-store");

    try {

      const invoice = String(req.params.id);

/* ==========================================
   SQL PAYMENT STATUS
========================================== */

if (!/^LSP[A-F0-9]{20}$/.test(invoice)) {

  return res.status(400).json({
    ok: false,
    message: "Invalid payment invoice."
  });

}

if (lspSqlTransferEnabled()) {

  const sqlOrder = await lspRunSqlTransfer(
    service =>
      service.repository.getPaymentOrder(invoice)
  );

  if (sqlOrder) {

    if (sqlOrder.uid !== String(req.spiritUid)) {

      return res.status(404).json({
        ok: false,
        message: "Payment order not found."
      });

    }

    return res.json({
      ok: true,
      invoice,
      status: sqlOrder.status,
      diamonds: sqlOrder.diamonds,
      amountVnd: sqlOrder.amountVnd
    });

  }

}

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
app.get("/api/topup-agents", async (req, res) => {

  res.set("Cache-Control", "no-store");

  if (lspGameHistorySqlRequested()) {

    try {

      if (
        !lspSqlAccountReady() ||
        lspDeletionRunning
      ) {
        throw new Error("TOPUP_AGENT_SQL_NOT_READY");
      }

      const rows = await lspReadSqlTopupAgents(
        require("./lsp-database")
      );

      if (
        !lspSqlAccountReady() ||
        lspDeletionRunning
      ) {
        throw new Error("TOPUP_AGENT_SQL_NOT_READY");
      }

      const agents = rows.filter(row =>

        !lspLoginDeletionBlocked(row.uid) &&
        !lspSqlAuthMutationPending.has(row.uid) &&
        lspGetSqlSocialAccount(row.uid)

      ).map(row => ({

        ...row,

        avatar: normalizeAvatar(row.avatar),

        online: activeUsers.has(row.uid)

      }));

      return res.json({
        ok: true,
        agents
      });

    } catch {

      return res.status(503).json({
        ok: false,
        error: "TOPUP_AGENT_SQL_UNAVAILABLE"
      });

    }

  }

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



/* ==========================================
   PUBLIC ACCOUNT DIRECTORY API
   V21D.7E
========================================== */

app.get("/api/all-users", async (req, res) => {

  res.setHeader("Cache-Control", "no-store");

  try {

    let list;

    if (lspSqlAccountReadRequested()) {

      list = await getSqlAccountReader()
        .readDirectory();

      if (
        !lspSqlAccountReady() ||
        !LSP_PROFILE_SQL_READ_ENABLED
      ) {
        return res.status(503).json({
          error: "ACCOUNT_DIRECTORY_UNAVAILABLE"
        });
      }

    } else {

      list = lspReadLegacyDirectory();

    }

    return res.json(
      lspProjectDirectory(list, false)
    );

  } catch (error) {

    console.error(
      "[API ALL USERS]",
      error.code || error.name
    );

    return res.status(503).json({
      error: "ACCOUNT_DIRECTORY_UNAVAILABLE"
    });

  }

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
      !isLspAllowedOrigin(
        req.get("origin") || ""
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

      Buffer.byteLength(newCode, "utf8") > 72 ||

      newCode !== newCode.trim()

    ) {

      return res.status(400).json({

        ok: false,

        message: "Invalid security code format."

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

      /* ==========================================
   POSTGRESQL SECURITY CODE UPDATE
   V21D.7C
========================================== */

if (lspSqlMutationRequested()) {

  return await lspHandleSqlCredentialMutation(
    req,
    res,
    {

      uid,

      action: "change_security_code",

      securityCode: currentCode,

      newSecret: newCode,

      requireSession: true

    }
  );

}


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

      user.securityCode = newHash;

      user.securityCodeChangedAt = Date.now();


      saveUsers(db);


      console.log(

        "[ACCOUNT SECURITY] Security code updated:",

        uid

      );


      return res.json({

        ok: true,

        message: "Security code updated successfully."

      });


    } catch (error) {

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

      !isLspAllowedOrigin(
        req.get("origin") || ""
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

  /* ======================================
   BLOCK DELETION UNTIL SQL ACCOUNT
   DELETION ENGINE IS READY
====================================== */

if (lspSqlTransferEnabled()) {

  return [
    "SQL account deletion requires migration."
  ];

}


  const account = users[uid];

  const profile = account?.profile;

  const issues = [];


  if (!profile) {

    return ["Không tìm thấy tài khoản"];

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

          o.buyerUid === uid &&

          !["done", "refunded", "cancelled"]
            .includes(o.status)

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


  if (lspMarketSqlRequested()) {
  return res.status(503).json({
    ok: false,
    error: "SQL_ACCOUNT_CLOSURE_REQUIRED"
  });
}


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
function lspDeletionApplyCache(name, value) {
  // Refresh the corresponding RAM cache immediately after its atomic disk write.
  if (name === "social") {
    lpPosts.length = 0;
    for (const post of value) lpPosts.push(post);
  } else if (name === "inbox") {
    userInbox = new Map(Object.entries(value));
  } else if (name === "wheel") {
    wheel8UserHistory = value;
  }
}
function lspRunDeletionQueue() {

  /* V21F.8D — LEGACY DELETION GUARD */

if (
  LSP_MAINTENANCE ||
  lspMarketSqlRequested() ||
  lspLife.state !== "ready"
) {
  return;
}


  if (lspLife.state === "draining") {

  return;

}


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
    const liveCaches = {
      social: lpPosts,
      inbox: Object.fromEntries(userInbox),
      wheel: wheel8UserHistory
    };
    // No await from final check through commit and RAM refresh.
    function afterCommit() {
      lspDeletionTombstones.add(uid);
      pushSubs.delete(uid);
      activeUsers.delete(uid);
      securityAuth.invalidateCache();
    }
    try {
      lspDeletionEngine(lspDeletionDataDir, deletionBlockers, {
        uid,
        commitUsers: saveUsers,
        liveCaches,
        onCacheWritten: lspDeletionApplyCache,
        afterCommit
      });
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


  if (lspLife.state === "draining") {

  return;

}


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

/* ==========================================
   R2 CLEANUP - SQL REFERENCE PROTECTION
   V21C.2
========================================== */

const result = await r2MediaCleanup.cleanup(

  job.uid,

  async key => {

    /* Prevent concurrent deletion work */

    if (

      lspDeletionRunning ||

      lspDeletionAsyncInFlight

    ) {

      throw new Error(
        "R2_REFERENCE_CHECK_BUSY"
      );

    }


    /* ======================================
       POSTGRESQL PROFILE REFERENCE
    ====================================== */

    const sqlReferenced =

      await lspProfileRuntime
        .hasSqlProfileMediaReference(key);


    /* Recheck after asynchronous SQL read */

    if (

      lspDeletionRunning ||

      lspDeletionAsyncInFlight

    ) {

      throw new Error(

        "R2_REFERENCE_CHECK_BUSY"

      );

    }


    /* Preserve SQL referenced media */

    if (sqlReferenced) {

      return true;

    }


    /* ======================================
       LEGACY RAM AND JSON REFERENCES
    ====================================== */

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



app.post("/api/change-password", async (req,res)=>{
  lspDeletionAsyncInFlight++;
  try {

/* ==========================================
   SECURE PASSWORD UPDATE V21D.1

   FRESH ACCOUNT SNAPSHOT
   CONCURRENT UPDATE PROTECTION
   SESSION REVOCATION
========================================== */

const {

  username,

  securityCode,

  newPassword

} = req.body || {};


/* ==========================================
   VALIDATE INPUT
========================================== */

if (

  typeof username !== "string" ||

  !username ||

  username.length > 256 ||

  typeof securityCode !== "string" ||

  !securityCode ||

  typeof newPassword !== "string" ||

  !newPassword ||

  Buffer.byteLength(newPassword, "utf8") > 72

) {

  return res.status(400).json({

    error: "invalid"

  });

}


/* ==========================================
   INITIAL ACCOUNT SNAPSHOT
========================================== */


/* ==========================================
   POSTGRESQL PASSWORD RECOVERY V21D.7C
========================================== */

if (lspSqlMutationRequested()) {

  return await lspHandleSqlCredentialMutation(
    req,
    res,
    {
      uid: username,

      action: "change_password",

      securityCode,

      newSecret: newPassword,

      requireSession: false
    }
  );

}



const initialDb = loadUsers();

const initial =

  Object.hasOwn(initialDb, username)

    ? initialDb[username]

    : null;


if (

  !initial?.profile ||

  initial.profile.accountBlocked ||

  lspDeletionTombstones.has(username)

) {

  return res.json({

    error: "invalid"

  });

}


const originalPassword = initial.password;

const originalSecurityCode = initial.securityCode;

const originalAuthVersion = initial.authVersion;


if (

  typeof originalPassword !== "string" ||

  typeof originalSecurityCode !== "string"

) {

  return res.json({

    error: "invalid"

  });

}


/* ==========================================
   VERIFY SECURITY CODE
========================================== */

const ok = await bcrypt.compare(

  securityCode,

  originalSecurityCode

);

if (!ok) {

  return res.json({

    error: "invalid"

  });

}


/* ==========================================
   HASH NEW PASSWORD
========================================== */

const newHash = await bcrypt.hash(

  newPassword,

  10

);


/* ==========================================
   REVALIDATE SERVER STATE
========================================== */

if (

  lspLife.state !== "ready" ||

  LSP_MAINTENANCE

) {

  return res.status(503).json({

    error: "SERVER_UNAVAILABLE"

  });

}


/* ==========================================
   RELOAD LATEST DATABASE

   Never save initialDb after await.
========================================== */

const db = loadUsers();

const acc =

  Object.hasOwn(db, username)

    ? db[username]

    : null;


const deletion =

  readAccountDeleteRequest(username);


if (

  !acc?.profile ||

  acc.profile.accountBlocked ||

  lspDeletionTombstones.has(username) ||

  deletion?.stage === "ready" ||

  deletion?.status === "completed" ||

  acc.password !== originalPassword ||

  acc.securityCode !== originalSecurityCode ||

  acc.authVersion !== originalAuthVersion

) {

  return res.status(409).json({

    error: "ACCOUNT_STATE_CHANGED"

  });

}


/* ==========================================
   COMMIT PASSWORD AND SESSION REVOCATION

   No await between latest read and save.
========================================== */

acc.password = newHash;

securityAuth.revokeAccount(acc);

saveUsers(db);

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

  } finally { lspDeletionAsyncInFlight--; }
});




/* ==========================================
   LIVESTREAM PRO
   SINGLE ACCOUNT PUSH NOTIFICATION V2.0
========================================== */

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

    res.setHeader("Cache-Control", "no-store");

    return res.json({
      ok: true,
      uid: String(req.auth.uid)
    });

  }

);



// ♻️ RESTORE LIVE ROOMS AFTER SERVER RESTART
const persisted = loadLiveState();

for (const roomId in persisted) {
  const data = persisted[roomId];

rooms.set(roomId, {
  broadcasterId: null,
  viewers: new Set(),
  viewerProfiles: new Map(),
  liveStartTs: null,
  pinnedNote: null,
  hostProfile: null,
  giftTotal: 0,
  giftByUser: new Map(),
  releaseTimer: null,
  pendingRelease: false,
  streamReady: false // ✅ THÊM
});


}

console.log("♻️ Restored live rooms:", Object.keys(persisted));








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


/* SFU TOKEN SQL AUTHORITY V21F.11F.1 */

const sqlMode = lspGameHistorySqlRequested();

const account = sqlMode

  ? {
      profile: lspProfileProvider.get(uid)
    }

  : loadUsers()[uid];

if (

  !account?.profile ||

  (
    sqlMode

      ? (
          !lspSqlAccountReady() ||
          !lspSocialRuntimeReady() ||
          lspGetSqlSocialAccount(uid)?.authVersion
            !== req.auth.authVersion
        )

      : account.profile.accountBlocked
  ) ||

  lspLoginDeletionBlocked(uid) ||

  lspSqlAuthMutationPending.has(uid)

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

/* PK TOKEN SQL AUTHORITY V21F.11F.1 */

const sqlMode = lspGameHistorySqlRequested();

const pkUsers = sqlMode
  ? null
  : loadUsers();

const account = sqlMode
  ? lspGetSqlSocialAccount(uid)
  : pkUsers[uid];

if (

  !account ||

  (
    sqlMode

      ? (
          !lspPkSqlRuntimeReady() ||
          !lspSocialRuntimeReady() ||
          account.authVersion !== req.auth.authVersion
        )

      : (
          !account.profile ||
          account.profile.accountBlocked
        )
  ) ||

  lspLoginDeletionBlocked(uid) ||

  lspSqlAuthMutationPending.has(uid)

) {
      
      return res.status(403).json({
        ok: false,
        error: "ACCOUNT_UNAVAILABLE"
      });
    }

    const peer = rooms.get(peerId);


    /* FRIENDS ONLY - PK MEDIA ACCESS */



if (
  !canAccessFriendLiveRoom(
    room,
    uid,
    pkUsers
  ) ||

  !canAccessFriendLiveRoom(
    peer,
    uid,
    pkUsers
  )
) {

  return res.status(403).json({

    ok: false,

    error: "FRIENDS_ONLY_PK"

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


/* ==========================================
   SFU SQL STATISTICS PROJECTION
========================================== */

async function lspGetSfuGiftStats(room, profile) {

  if (!lspSqlTransferEnabled()) {

    return {
      ...getSfuDailySupporters(room, profile),
      latest: true
    };

  }

  // Recover actual room ID from the room map.
  const roomId = [...rooms].find(
    ([, value]) => value === room
  )?.[0];

  if (!roomId || !room.liveStartTs) {
    throw new Error("LIVE_SESSION_UNAVAILABLE");
  }

  const session = String(room.liveStartTs);

  const dayTs = getTodayStartTsVN();

  const seq =
    (room.lspGiftStatsSeq || 0) + 1;

  room.lspGiftStatsSeq = seq;

  const summary = await lspRunSqlTransfer(
    service =>
      service.repository.getSfuGiftSummary({
        hostUid: String(room.ownerUid),
        roomId,
        liveSession: session,
        dayTs
      })
  );

  if (
    rooms.get(roomId) !== room ||
    String(room.liveStartTs) !== session ||
    getTodayStartTsVN() !== dayTs
  ) {
    throw new Error("LIVE_SESSION_CHANGED");
  }

  const latest = room.lspGiftStatsSeq === seq;

  // Room totals are caches, not financial records.

  if (
    latest &&
    summary.totalCoins >= Number(room.giftTotal || 0)
  ) {

    room.giftTotal = summary.totalCoins;

    room.giftByUser = new Map(
      summary.room.map(row => [
        row.uid,
        row.amount
      ])
    );

  }

  // Preserve the historical JSON baseline
  // if cutover occurs during the same day.

/* ==========================================
   HISTORICAL DAILY SUPPORTER ARCHIVE
========================================== */

const archived = await require("./lsp-database").query(`

  SELECT receipt->'sfuDailySupporters' AS daily

  FROM lsp_runtime.operations

  WHERE actor_scope = $1

    AND request_id = 'live-gift-history-v1'

    AND operation_type = 'legacy.live.gift.archive'

`, ["archive:live-gift:" + String(room.ownerUid)]);

const legacy =
  archived.rows[0]?.daily ?? null;

  const entries = new Map();

  if (
    legacy?.dayTs === dayTs &&
    Array.isArray(legacy.entries)
  ) {

    for (const row of legacy.entries) {

      entries.set(String(row.uid), {
        ...row
      });

    }

  }

const users = await lspReadSqlGiftAccounts(
  summary.daily.map(row => row.uid)
);

if (
  rooms.get(roomId) !== room ||
  String(room.liveStartTs) !== session ||
  getTodayStartTsVN() !== dayTs
) {
  throw new Error("LIVE_SESSION_CHANGED");
}

for (const row of summary.daily) {

    const old = entries.get(row.uid);

    const donor = users.get(row.uid);

    const amount =
      Number(old?.amount || 0) + row.amount;

    if (!Number.isSafeInteger(amount)) {
      throw new Error("GIFT_SUMMARY_OVERFLOW");
    }

    entries.set(row.uid, {
      uid: row.uid,
      name: donor?.name || old?.name || "Viewer",
      avatar: donor?.avatar || old?.avatar || "",
      amount
    });

  }

  return {
    ...getSfuDailySupporters(room, {
      sfuDailySupporters: {
        dayTs,
        entries: [...entries.values()]
      }
    }),
latest: room.lspGiftStatsSeq === seq
  };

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

setInterval(async () => {

  const dayTs = getTodayStartTsVN();

  if (dayTs === sfuSupporterDayTs) return;

  sfuSupporterDayTs = dayTs;

  try {

   const db = lspSqlAccountReadRequested()
  ? null
  : loadUsers();

    for (const [id, room] of rooms) {

      if (
        !room.liveStartTs ||
        !room.broadcasterId
      ) continue;

    const profile =
  db?.[room.ownerUid]?.profile;

const stats = await lspGetSfuGiftStats(
  room,
  profile
);

if (
  stats.latest &&
  rooms.get(id) === room &&
  room.liveStartTs
) {

  io.to(id).emit("sfu:supporters:daily", {
    roomId: id,
    dayTs: stats.dayTs,
    supporters: stats.supporters
  });

}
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



/* ==========================================
   VIEWER LIST OPTIMIZATION V1.3
========================================== */

function emitFullViewerList(room) {

  const viewers = Array.from(
    safeMap(room.viewerProfiles).values()
  ).filter(v => !v.mini);

  const ids = [

    ...new Set(

      viewers
        .map(v => v.socketId)
        .filter(id =>
          typeof id === "string" &&
          id.length > 0
        )

    )

  ];

  // Không có người nhận thì không gửi
  if (ids.length === 0) return;

  io.to(ids).emit("viewer-list", {

    viewers

  });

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
   LIVE ROOM ACCESS SECURITY V2.0
   FRIENDS + EXACT ROOM ID
========================================== */

function canAccessLiveRoomById(room, uid, db) {

/* ==========================================
   SQL LIVE ROOM ACCESS AUTHORITY
========================================== */

if (lspSocialSqlRequested()) {

  if (!room || !uid || !room.ownerUid) {
    return false;
  }

  const viewerUid = String(uid);

  const hostUid = String(room.ownerUid);

  const relation =
    lspGetSqlRelationship(
      viewerUid,
      hostUid
    );

  return (

    relation !== null &&

    !relation.blockedByViewer &&

    !relation.blockedByTarget

  );

}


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


if (lspSocialSqlRequested()) {

  if (!canAccessLiveRoomById(room, uid)) {
    return false;
  }

  const viewerUid = String(uid);

  const hostUid = String(room.ownerUid);

  if (viewerUid === hostUid) return true;

  const relation =
    lspGetSqlRelationship(
      viewerUid,
      hostUid
    );

  return relation?.friends === true;

}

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


  if (lspSocialSqlRequested()) {

  if (!canAccessLiveRoomById(room, uid)) {
    return false;
  }

  const viewerUid = String(uid);

  const hostUid = String(room.ownerUid);

  if (viewerUid === hostUid) return true;

  const relation =
    lspGetSqlRelationship(
      viewerUid,
      hostUid
    );

  return relation?.canDiscover === true;

}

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

/* LOBBY SQL AUTHORITY V21F.11F.4 */

function lspLobbySqlSelected() {

  return (
    lspGameHistorySqlRequested() ||
    lspSocialSqlRequested()
  );

}

function getFriendLobbyList(socket, list, db) {

  if (
    lspLobbySqlSelected() &&
    (
      !lspSocialRuntimeReady() ||
      !lspVerifiedSocketIdentity(socket)
    )
  ) {

    return [];

  }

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

    if (!room.broadcasterId || !room.liveStartTs) {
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
   SMART LOBBY SCHEDULER V1.3
========================================== */

let lspLobbyRefreshTimer = null;

let lspLobbyRefreshRequests = 0;

let lspLobbyRefreshMerged = 0;


function scheduleLobbyUpdate() {

  lspLobbyRefreshRequests++;

  // Đã có lịch cập nhật thì gom chung
  if (lspLobbyRefreshTimer !== null) {

    lspLobbyRefreshMerged++;

    return;

  }

  lspLobbyRefreshTimer = setTimeout(() => {

    lspLobbyRefreshTimer = null;

    try {

      emitLobbyUpdate();

    } catch (error) {

      console.error(
        "[LSP LOBBY REFRESH]",
        error.message
      );

    }

  }, 100);

  lspLobbyRefreshTimer.unref();

}


function emitLobbyUpdate() {

  // Cập nhật ngay được ưu tiên hơn lịch chờ
  if (lspLobbyRefreshTimer !== null) {

    clearTimeout(lspLobbyRefreshTimer);

    lspLobbyRefreshTimer = null;

    lspLobbyRefreshMerged++;

  }

  let db;

  let list;

  let ts;

  for (
    const client
    of io.sockets.sockets.values()
  ) {

    // Bỏ qua kết nối không hoạt động
    if (!client.connected) continue;

    // Chỉ xử lý người đang sử dụng Lobby
    if (!client.data.liveLobbySubscribed) {

      continue;

    }

    // Chỉ tạo danh sách phòng một lần
    if (!list) {

      list = getLobbyList();

      ts = Date.now();

    }

    // Chỉ đọc database khi có phòng live
if (
  list.length > 0 &&
  !lspLobbySqlSelected()
) {

  db ??= loadUsers();

}

    client.emit("lobby-update", {

      query:
        client.data.liveLobbyQuery || "",

      rooms: list.length

        ? getFriendLobbyList(
            client,
            list,
            db
          )

        : [],

      ts

    });

  }

}


/* ==========================================
   SECURE PUSH DELIVERY V2.0
========================================== */

async function sendPushToUser(uid, payload) {
  lspDeletionAsyncInFlight++;
  try {


  uid = String(uid);

  const subscriptions = [
    ...(pushSubs.get(uid) || [])
  ];

  for (const sub of subscriptions) {

    // Kiểm tra thiết bị còn thuộc tài khoản này
    const current = pushSubs.get(uid) || [];

    if (!current.includes(sub)) {
      continue;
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



clearSfuVoiceRoom(roomId);


  // 🔔 notify host
  if(room.hostProfile?.uid){
    pushNotify(room.hostProfile.uid,{
      type:"system",
      text:"Your livestream room has been closed"
    });
  }

  // 💾 xóa live_state
  const state = loadLiveState();
  delete state[roomId];
  saveLiveState(state);

  // 🚨 báo cho toàn bộ viewer + guest
  io.to(roomId).emit("room-closed", { reason });

  // clear state
  room.broadcasterId = null;
  room.liveStartTs = null;
  room.viewers.clear();
  safeMap(room.viewerProfiles).clear();


  room.giftTotal = 0;
  room.giftByUser = new Map();

  emitLobbyUpdate();


setTimeout(() => {

  // Do not delete a newly created room
  // that happens to use the same room ID.
  if (rooms.get(roomId) === room) {
    rooms.delete(roomId);
  }

}, 1000);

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


socket.on("disconnect", () => {

  const uid = socket.data.uid;
  if (!uid) return;

  const set = activeUsers.get(uid);
  if (!set) return;

  set.delete(socket.id);

  if (set.size === 0) {

    activeUsers.delete(uid);

    // Agent offline only when no active socket remains
    emitAgentStatus(uid, false);

    emitActiveUsers();
  }


});




/* TOPUP NOTIFICATION AUTHORITY V21F.11F.3 */

socket.on("topup-transferred", async (data, ack) => {

  const reply = result => {
    if (typeof ack === "function") ack(result);
  };

  const identity =
    lspVerifiedSocketIdentity(socket);

  const fromUid = identity?.uid;
  const agentUid = data?.agentUid;

  if (
    !identity ||
    !lspValidLoginUid(fromUid) ||
    !lspValidLoginUid(agentUid) ||
    fromUid === agentUid ||
    (
      data?.fromUid != null &&
      data.fromUid !== fromUid
    )
  ) {

    return reply({
      ok: false,
      error: "INVALID_TOPUP_REQUEST"
    });

  }

  const sql = lspContentStorageSqlSelected();

  const authorized = () => {

    const latest =
      lspVerifiedSocketIdentity(socket);

    return (
      socket.connected &&
      lspLife.state === "ready" &&
      !LSP_MAINTENANCE &&
      !lspDeletionRunning &&
      latest?.uid === fromUid &&
      latest.sessionId === identity.sessionId &&
      latest.authVersion === identity.authVersion &&
      !lspLoginDeletionBlocked(fromUid) &&
      !lspLoginDeletionBlocked(agentUid) &&
      !lspSqlAuthMutationPending.has(agentUid) &&
      (
        !sql ||
        (
          lspContentRuntimeReady() &&
          !!lspGetSqlSocialAccount(agentUid)
        )
      )
    );

  };

  if (!authorized()) {

    return reply({
      ok: false,
      error: "TOPUP_UNAVAILABLE"
    });

  }

  /* RATE LIMIT */

  const ts = Date.now();

  for (const [uid, until] of lspTopupNoticeCooldown) {

    if (until <= ts) {
      lspTopupNoticeCooldown.delete(uid);
    }

  }

  if (
    lspTopupNoticeCooldown.has(fromUid) ||
    lspTopupNoticeCooldown.size >= 5000
  ) {

    return reply({
      ok: false,
      error: "TOPUP_NOTICE_RATE_LIMIT"
    });

  }

  lspTopupNoticeCooldown.set(
    fromUid,
    ts + 30000
  );

  lspDeletionAsyncInFlight++;

  try {

    /* VERIFY AGENT AUTHORITY */

    let legacyUsers;

    if (sql) {

      const agents =
        await lspReadSqlTopupAgents(
          require("./lsp-database")
        );

      if (
        !agents.some(row => row.uid === agentUid) ||
        !authorized()
      ) {

        return reply({
          ok: false,
          error: "INVALID_AGENT"
        });

      }

    } else {

      legacyUsers = loadUsers();

      const agent = legacyUsers[agentUid];

      if (
        !agent?.profile ||
        agent.profile.accountBlocked ||
        !(
          agent.role === "agent" ||
          (
            Array.isArray(agent.roles) &&
            agent.roles.includes("agent")
          )
        )
      ) {

        return reply({
          ok: false,
          error: "INVALID_AGENT"
        });

      }

    }

    /* PERSIST NOTIFICATION */

    const payload = {

      type: "topup-waiting",

      from: fromUid,

      text:
        `${fromUid} reported a transfer — please check`,

      time: ts,

      read: false

    };

    if (!authorized()) {

      return reply({
        ok: false,
        error: "TOPUP_UNAVAILABLE"
      });

    }

    if (sql) {

      const result =
        await getSqlContentWriter().appendNotification({

          actorUid: fromUid,

          authVersion: identity.authVersion,

          targetUid: agentUid,

          eventId: crypto.randomUUID(),

          payload,

          assertAuthorized: authorized

        });

      if (result.committed !== true) {

        throw new Error(
          "TOPUP_NOTICE_NOT_COMMITTED"
        );

      }

    } else if (
      !lspAppendLegacyNotification(agentUid, payload)
    ) {

      throw new Error(
        "TOPUP_NOTICE_NOT_COMMITTED"
      );

    }

    /* POST-COMMIT REALTIME DELIVERY */

    if (authorized()) {

      lspEmitVerifiedInboxEvent(
        agentUid,
        "inbox-new"
      );

      lspEmitVerifiedInboxEvent(
        agentUid,
        "topup-user-waiting",
        {
          fromUid,
          time: ts
        }
      );

      /* VERIFIED ADMIN SESSIONS */

      for (const [uid, sockets] of activeUsers) {

        if (
          lspLoginDeletionBlocked(uid) ||
          lspSqlAuthMutationPending.has(uid)
        ) continue;

        for (const sid of sockets) {

          const client =
            io.sockets.sockets.get(sid);

          const admin =
            client?.connected &&
            lspVerifiedSocketIdentity(client);

          if (
            admin?.uid === uid &&
            admin.role === "admin"
          ) {

            client.emit("topup-admin-notify", {

              fromUid,

              agentUid,

              time: ts

            });

          }

        }

      }

      /* PUSH DELIVERY */

      void sendPushToUser(agentUid, {

        title: "Coin top-up request",

        body: `${fromUid} reported a transfer`,

        url: "/lsp-admin-128995.html#topup",

        tag: "topup-waiting"

      }).catch(() => {});

    }

    return reply({ ok: true });

  } catch (error) {

    console.warn(
      "[TOPUP NOTICE]",
      error.code || error.name
    );

    return reply({
      ok: false,
      error: "TOPUP_NOTICE_UNAVAILABLE"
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


socket.on("auth-login", () => {

  const uid = socket.data.uid;

  if (!bindSocketToUser(uid, socket)) {
    return;
  }

  emitAgentStatus(uid, true);
});



/* ==========================================
   SQL SOCIAL GIFT RUNTIME
   V21F.5D.2
========================================== */

async function lspRunSqlPostGift(socket, input, ack) {

  if (typeof ack !== "function") {

    socket.emit("gift-failed", {
      reason: "CONTENT_ACK_REQUIRED"
    });

    return;
  }

  lspDeletionAsyncInFlight++;

  let result;
  let identity;

  try {

    identity = lspVerifiedSocketIdentity(socket);

    const {
      postId,
      toUid,
      fromUid,
      giftId,
      requestId,
      coin
    } = input;

    const cost = lspGetPostGiftCost(giftId);

    if (
      !identity ||
      typeof identity.authVersion !== "string" ||
      identity.uid !== fromUid ||
      fromUid === toUid ||
      !lspValidLoginUid(toUid) ||
      cost === null ||
      coin !== cost
    ) {
      throw new Error("CONTENT_INVALID_GIFT");
    }

    function authorized() {

      const latest =
        lspVerifiedSocketIdentity(socket);

      return (

        lspContentRuntimeReady() &&

        lspSqlTransferEnabled() &&

        lspLife.state === "ready" &&

        !lspDeletionRunning &&

        socket.connected === true &&

        latest?.uid === identity.uid &&

        latest.sessionId === identity.sessionId &&

        latest.authVersion === identity.authVersion &&

        Boolean(lspGetSqlSocialAccount(fromUid)) &&

        Boolean(lspGetSqlSocialAccount(toUid))

      );

    }

    if (!authorized()) {
      throw new Error("CONTENT_AUTHORIZATION_DENIED");
    }

    result = await getSqlContentWriter()
      .sendPostGift({

        actorUid: identity.uid,

        authVersion: identity.authVersion,

        targetUid: toUid,

        postId,

        requestId,

        giftId,

        assertAuthorized: authorized

      });

    lspContentFeedEpoch++;

  } catch (error) {

    const code = error.code || error.message;

    return ack({

      ok: false,

      error: /^CONTENT_[A-Z0-9_]+$/.test(code)
        ? code
        : "CONTENT_GIFT_FAILED"

    });

  } finally {

    lspDeletionAsyncInFlight--;

  }


  /* Transaction committed */

  ack({
    ...result,
    ok: true
  });

  try {

    emitCoinUpdate(result.fromUid);
    emitCoinUpdate(result.toUid);

    await lspSendSqlContentFeeds(
      io.sockets.sockets.values()
    );

  } catch {

    console.warn(
      "[SQL SOCIAL GIFT] Synchronization pending"
    );

  }

}

socket.on("lp-gift-post", async (input, ack) => {

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    return;
  }

  if (lspContentSqlRequested()) {

    return lspRunSqlPostGift(
      socket,
      input,
      ack
    );

  }

  const {
    postId,
    toUid,
    fromUid,
    giftId,
    coin
  } = input;


if (
  lspContentSqlRequested() ||
  lspSqlAccountReadRequested() ||
  lspWalletAuthority.status().sqlAuthoritative
) {

  socket.emit("gift-failed", {
    reason: "CONTENT_GIFT_RUNTIME_NOT_READY"
  });

  return;

}


  lspDeletionAsyncInFlight++;
  try {


  // 🔒 CHẶN USER BỊ KHOÁ
  if (blockIfLocked(socket)) return;

  // 🚫 CHẶN GUEST
  if (String(socket.data.uid || "").startsWith("guest_")) {
    socket.emit("need-login", { feature: "gift" });
    return;
  }

const identity =
  lspVerifiedSocketIdentity(socket);

if (
  !identity ||
  identity.uid !== fromUid ||
  !lspValidLoginUid(toUid) ||
  !postId ||
  fromUid === toUid ||
  lspLoginDeletionBlocked(fromUid) ||
  lspLoginDeletionBlocked(toUid)
) {
  return;
}

const db = loadUsers();

if (
  !Object.hasOwn(db, fromUid) ||
  !Object.hasOwn(db, toUid)
) {
  return;
}

const from = db[fromUid];
const to = db[toUid];
const post = getPost(postId);

if (
  !from?.profile ||
  !to?.profile ||
  !post ||
  from.profile.accountBlocked ||
  to.profile.accountBlocked
) {
  return;
}


if (!socket.data.uid) return;

if (String(fromUid) !== String(socket.data.uid)) {
  return;
}

if (String(toUid) !== String(post.uid)) {
  return;
}

if (!canInteractSocialPost(socket, post)) {
  return;
}


  // 🚫 không cho tự tặng chính mình
  if (fromUid === toUid) return;

const cost = lspGetPostGiftCost(giftId);

if (
  cost === null ||
  !Number.isSafeInteger(coin) ||
  coin !== cost
) {

  socket.emit("gift-failed", {
    reason: "INVALID_GIFT_PRICE"
  });

  return;

}

  // 🚫 không đủ kim cương
  if ((from.profile.coins || 0) < cost) {
    socket.emit("gift-failed", { reason: "not_enough_coin" });
    return;
  }

  // =========================
  // 💰 TRỪ / CỘNG COIN
  // =========================
  from.profile.coins -= cost;
  from.profile.coinSent = (from.profile.coinSent || 0) + cost;

  to.profile.coinReceived =
    (to.profile.coinReceived || 0) + cost;

  // =========================
  // ⭐ EXP + LEVEL (NGƯỜI NHẬN)
  // =========================
  let toLevelUp = false;

  to.profile.exp = (to.profile.exp || 0) + cost;

  while (to.profile.exp >= (to.profile.level || 1) * 100) {
    to.profile.exp -= (to.profile.level || 1) * 100;
    to.profile.level = (to.profile.level || 1) + 1;
    toLevelUp = true;
  }

  // =========================
  // ⭐ EXP + LEVEL (NGƯỜI TẶNG)
  // =========================
  let fromLevelUp = false;

  // tặng quà nhận ít exp hơn
  from.profile.exp =
    (from.profile.exp || 0) + Math.floor(cost * 0.5);

  while (from.profile.exp >= (from.profile.level || 1) * 100) {
    from.profile.exp -= (from.profile.level || 1) * 100;
    from.profile.level = (from.profile.level || 1) + 1;
    fromLevelUp = true;
  }

  // =========================
  // 🎁 LƯU GIFT VÀO POST
  // =========================
  post.gifts ||= { total: 0, byUser: {} };

  post.gifts.total += cost;

  post.gifts.byUser[fromUid] =
    (post.gifts.byUser[fromUid] || 0) + cost;

  saveUsers(db);
  saveSocial();

  // =========================
  // 🔄 REALTIME UPDATE
  // =========================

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


  emitCoinUpdate(fromUid);
  emitCoinUpdate(toUid);

  // =========================
  // 🔔 INBOX + PUSH
  // =========================
  const giftText =
    `🎁 ${from.profile.name} gifted you ${cost.toLocaleString()} 💎`;

lspAppendLegacyNotification(toUid, {
  type: "post-gift",
  from: fromUid,
  text: giftText,
  postId,
  amount: cost,
  time: Date.now(),
  read: false
});

  await sendPushToUser(toUid, {
    title: "You received a gift",
    body: giftText,
    url: `/social.html#post-${postId}`,
    tag: "post-gift"
  });


  } finally { lspDeletionAsyncInFlight--; }
});



/* ==========================================
   DIAMOND TRANSFER - ADMIN APPROVAL
   PLAYER REQUEST / HOLD BALANCE
========================================== */




/* ==========================================
   SQL TRANSFER SECURITY PROVIDER
   V21F.6B
========================================== */

async function lspReadTransferSecurity(
  fromUid,
  toUid
) {

  if (
    !lspSqlAccountReady() ||
    !lspValidLoginUid(fromUid) ||
    !lspValidLoginUid(toUid) ||
    fromUid === toUid
  ) {
    throw new Error("TRANSFER_ACCOUNT_UNAVAILABLE");
  }

  const result = await require("./lsp-database").query(`

    SELECT

      c.uid,

      CASE WHEN c.uid = $1

        THEN c.credential_data->>'securityCode'

        ELSE NULL

      END AS security_hash,

      COALESCE(
        NULLIF(c.credential_data->>'authVersion', ''),
        'legacy'
      ) AS auth_version

    FROM lsp_accounts.credentials c

    JOIN lsp_accounts.profiles p
      ON p.uid = c.uid

    WHERE c.uid IN ($1, $2)

      AND COALESCE(

        c.authorization_data
          ->'profile'
          ->'accountBlocked',

        'false'::jsonb

      ) = 'false'::jsonb

      AND NOT EXISTS (

        SELECT 1
        FROM lsp_accounts.closures x
        WHERE x.uid = c.uid

      )

      AND NOT EXISTS (

        SELECT 1
        FROM lsp_deletion_stage.tombstones t
        WHERE t.uid_hash = encode(
          sha256(convert_to(c.uid, 'UTF8')),
          'hex'
        )

      )

  `, [fromUid, toUid]);

  const accounts = new Map(
    result.rows.map(row => [row.uid, row])
  );

  const sender = accounts.get(fromUid);

  if (
    accounts.size !== 2 ||
    !sender ||
    !accounts.has(toUid) ||
    typeof sender.security_hash !== "string"
  ) {
    throw new Error("TRANSFER_ACCOUNT_UNAVAILABLE");
  }

  return sender;

}


/* ==========================================
   SQL DIAMOND TRANSFER REQUEST
   V21F.6B
========================================== */

async function lspSubmitSqlTransfer({

  socket,
  fromUid,
  toUid,
  amount,
  requestId,
  securityCode,
  respond

}) {

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (

    !lspSqlAccountReady() ||

    !identity ||

    identity.uid !== fromUid ||

    typeof identity.authVersion !== "string" ||

    !socket.connected ||

    !securityCode ||

    Buffer.byteLength(securityCode, "utf8") > 72 ||

    lspLoginDeletionBlocked(fromUid) ||

    lspLoginDeletionBlocked(toUid)

  ) {

    return respond({

      ok: false,

      error: "TRANSFER_AUTHORIZATION_DENIED",

      message: "Transfer authorization failed."

    });

  }

  let result;
  let status;

  try {

    await lspRunSqlTransfer(async service => {

      const initial = await lspReadTransferSecurity(
        fromUid,
        toUid
      );

      if (initial.auth_version !== identity.authVersion) {
        throw new Error("TRANSFER_AUTHORIZATION_DENIED");
      }

      const verification =
        await securityTransaction.verifySecurityCode(

          fromUid,

          securityCode,

          initial.security_hash,

          (code, hash) => bcrypt.compare(code, hash)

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

        throw Object.assign(
          new Error(verification.error),
          { code: verification.error }
        );

      }

      async function authorized() {

        function sessionValid() {

          const latest =
            lspVerifiedSocketIdentity(socket);

          return (

            lspSqlAccountReady() &&

            socket.connected === true &&

            !lspDeletionRunning &&

            latest?.uid === fromUid &&

            latest.sessionId === identity.sessionId &&

            latest.authVersion === identity.authVersion &&

            !lspLoginDeletionBlocked(fromUid) &&

            !lspLoginDeletionBlocked(toUid) &&

            !lspSqlAuthMutationPending.has(toUid)

          );

        }

        if (!sessionValid()) return false;

        const current = await lspReadTransferSecurity(
          fromUid,
          toUid
        );

        return (

          sessionValid() &&

          current.auth_version === initial.auth_version &&

          current.security_hash === initial.security_hash

        );

      }

      result = await service.repository.requestTransfer({

        fromUid,

        toUid,

        requestId,

        amount: String(amount),

        assertAuthorized: authorized

      });

      if (result.historical === true) {

        status = result.receipt.status;

      } else {

        const transfer =
          await service.repository.findTransfer(requestId);

        if (

          !transfer ||

          transfer.fromUid !== fromUid ||

          transfer.toUid !== toUid ||

          transfer.amount !== amount

        ) {

          throw new Error(
            "TRANSFER_STATE_UNAVAILABLE"
          );

        }

        status = transfer.status;

      }

      if (
        !["pending", "approved", "rejected"].includes(status)
      ) {
        throw new Error("TRANSFER_STATE_UNAVAILABLE");
      }

    });

  } catch (error) {

    const code =
      error.code || error.message;

    const publicErrors = [

      "INVALID_SECURITY_CODE",

      "SECURITY_CODE_LOCKED",

      "TRANSACTION_BUSY",

      "SECURITY_BUSY",

      "TRANSFER_AUTHORIZATION_DENIED",

      "TRANSFER_ACCOUNT_UNAVAILABLE",

      "REQUEST_PAYLOAD_CONFLICT",

      "INSUFFICIENT_BALANCE",

      "WALLET_OVERFLOW",

      "TRANSFER_STATE_UNAVAILABLE",

      "COMMIT_OUTCOME_UNKNOWN"

    ];

    return respond({

      ok: false,

      error: publicErrors.includes(code)
        ? code
        : "TRANSFER_UNAVAILABLE",

      retryWithSameRequestId: true,

      message: "Unable to confirm transfer."

    });

  }

  /* Financial transaction confirmed */

  respond({

    ok: true,

    id: requestId,

    status,

    reused: result.reused === true,

    message: result.reused

      ? "Transfer request already recorded."

      : "Transfer request submitted for admin approval."

  });

  if (!result.reused) {

    try {

      securityTransaction.record(
        "successfulTransactions",
        fromUid
      );

      emitCoinUpdate(fromUid);

      io.emit("diamond-transfer-update", {
        ts: Date.now()
      });

    } catch {

      console.warn(
        "[SQL TRANSFER] Synchronization pending"
      );

    }

  }

}



socket.on("coin-transfer", async (payload = {}, ack) => {
  lspDeletionAsyncInFlight++;
  try {


  const respond = (data) => {
    if (typeof ack === "function") ack(data);
  };

 const fromUid =
  securityAuth.getSocketIdentity(socket)?.uid;

  if (!fromUid) {
    return respond({
      ok: false,
      message: "Authentication required."
    });
  }

  const target = String(payload.target || "").trim();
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

/* ==========================================
   PERSISTENT TRANSFER REQUEST ID
========================================== */

const clientRequestId = payload.requestId;

if (
  typeof clientRequestId !== "string" ||
  !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
    .test(clientRequestId)
) {

  return respond({
    ok: false,
    error: "INVALID_TRANSFER_REQUEST_ID",
    message: "Please refresh the application."
  });

}

/* Client UID is only an account consistency check.
   Actual identity still comes from the session. */

if (payload.expectedSenderUid !== fromUid) {

  return respond({
    ok: false,
    error: "ACCOUNT_CHANGED",
    message: "Please sign in again."
  });

}

const stableTransferId = require(
  "./lsp-diamond-transfer-adapter"
).transferId(
  fromUid,
  clientRequestId
);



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

/* ==========================================
   POSTGRESQL TRANSFER AUTHORITY
   NO LEGACY ACCOUNT READ
========================================== */

if (lspSqlTransferEnabled()) {

  return await lspSubmitSqlTransfer({

    socket,

    fromUid,

    toUid: target,

    amount,

    requestId: stableTransferId,

    securityCode,

    respond

  });

}

if (lspSqlAccountReadRequested()) {

  return respond({

    ok: false,

    error: "TRANSFER_SQL_NOT_READY",

    message: "Transfer temporarily unavailable."

  });

}

/* LEGACY JSON AUTHORITY */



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
  currentIdentity.uid !== fromUid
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



/* ==========================================
   PERSISTENT JSON TRANSFER REPLAY GUARD

   Must run after authentication
   and security code verification.
========================================== */

const previousTransfer =

  Array.isArray(from.transferRequests)

    ? from.transferRequests.find(
        item => item.id === stableTransferId
      )

    : null;

if (previousTransfer) {

  if (

    previousTransfer.fromUid !== fromUid ||

    previousTransfer.toUid !== target ||

    Number(previousTransfer.amount) !== amount

  ) {

    return respond({

      ok: false,

      error: "REQUEST_PAYLOAD_CONFLICT",

      message:
        "This request ID belongs to another transfer."

    });

  }

  if (
    !["pending", "approved", "rejected"]
      .includes(previousTransfer.status)
  ) {

    return respond({

      ok: false,

      error: "TRANSFER_STATE_UNAVAILABLE",

      message: "Please contact support."

    });

  }

  return respond({

    ok: true,

    id: previousTransfer.id,

    status: previousTransfer.status,

    reused: true,

    message: "Transfer request already recorded."

  });

}

/* ==========================================
   EXACT RECIPIENT UID
========================================== */

const toUid = Object.hasOwn(users, target)

  ? target

  : null;

  const to = toUid ? users[toUid] : null;

  if (!to?.profile || to.profile.accountBlocked) {
    return respond({
      ok: false,
      message: "Recipient not found or unavailable."
    });
  }

  if (toUid === fromUid) {
    return respond({
      ok: false,
      message: "You cannot transfer to yourself."
    });
  }

 

  const balance = Number(from.profile.coins || 0);

  if (
    !Number.isSafeInteger(balance) ||
    balance < amount
  ) {
    return respond({
      ok: false,
      message: "Insufficient diamonds."
    });
  }

/* Deterministic ID shared by JSON and SQL */

const id = stableTransferId;

const now = Date.now();

  // Trừ khỏi số dư khả dụng để giữ chỗ
  // Chưa cộng kim cương cho người nhận
  from.profile.coins = balance - amount;

  // Danh sách yêu cầu thuộc người gửi
  from.transferRequests ||= [];

from.transferRequests.unshift({

  id,

  clientRequestId:
    clientRequestId.toLowerCase(),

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

  saveUsers(users);

  securityTransaction.record(
    "successfulTransactions",
    fromUid
  );

} catch (err) {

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
    message: "Unable to save transfer request."
  });

}

  emitCoinUpdate(fromUid);

  respond({
    ok: true,
    id,
    status: "pending",
    message: "Transfer request submitted for admin approval."
  });

  // Gửi tín hiệu cập nhật tới admin dashboard
  io.emit("diamond-transfer-update", {
    ts: now
  });

  } finally { lspDeletionAsyncInFlight--; }
});


/* ==========================================
   VERIFIED TRANSFER RECIPIENT PREVIEW
========================================== */

socket.on("transfer-preview", async (payload = {}) => {

 const initialIdentity =
  lspVerifiedSocketIdentity(socket);

const senderUid = initialIdentity?.uid;

  const target =
    typeof payload?.target === "string"
      ? payload.target.trim()
      : "";

  const previewId =
    typeof payload?.previewId === "string"
      ? payload.previewId
      : "";

  const fail = () => {

    socket.emit("transfer-preview-result", {

      ok: false,

      target,

      previewId

    });

  };

  if (

    !senderUid ||

    !target ||

    target.length > 128

  ) {

    return fail();

  }


  /* ==========================================
   SQL TRANSFER RECIPIENT DIRECTORY
========================================== */

if (lspSqlAccountReadRequested()) {

  try {

    if (!lspSqlAccountReady()) {
      return fail();
    }

    const directory =
      await getSqlAccountReader().readDirectory();

    const latestIdentity =
      lspVerifiedSocketIdentity(socket);

    if (
      !socket.connected ||
      latestIdentity?.uid !== senderUid ||
      latestIdentity.sessionId !==
        initialIdentity.sessionId ||
      latestIdentity.authVersion !==
        initialIdentity.authVersion
    ) {
      return;
    }

    const sender =
      lspSqlSessionProvider.get(senderUid);

    if (!sender || sender.blocked !== false) {
      return fail();
    }

    let recipient = directory.find(
      account => account.uid === target
    );

    if (!recipient) {

      const matches = directory.filter(
        account =>
          String(account.name || "").toLowerCase() ===
          target.toLowerCase()
      );

      if (matches.length !== 1) {
        return fail();
      }

      recipient = matches[0];

    }

    const account =
      lspSqlSessionProvider.get(recipient.uid);

    if (
      !account ||
      account.blocked !== false ||
      recipient.uid === senderUid ||
      lspLoginDeletionBlocked(recipient.uid) ||
      lspSqlAuthMutationPending.has(recipient.uid)
    ) {
      return fail();
    }

    return socket.emit("transfer-preview-result", {

      ok: true,

      target,

      previewId,

      uid: recipient.uid,

      name: recipient.name || recipient.uid,

      avatar: normalizeAvatar(recipient.avatar),

      level: recipient.level || 1

    });

  } catch {

    return fail();

  }

}

/* LEGACY JSON AUTHORITY */


  const users = loadUsers();

  const sender = users[senderUid];

  if (
    !sender?.profile ||
    sender.profile.accountBlocked
  ) {

    return fail();

  }

  let uid = null;

  if (Object.hasOwn(users, target)) {

    uid = target;

  } else {

    const matches = Object.keys(users)

      .filter(key =>

        users[key]?.profile?.name
          ?.toLowerCase() === target.toLowerCase()

      );

    if (matches.length === 1) {

      uid = matches[0];

    }

  }

  const user = uid ? users[uid] : null;

  if (

    !user?.profile ||

    user.profile.accountBlocked ||

    uid === senderUid

  ) {

    return fail();

  }

  socket.emit("transfer-preview-result", {

    ok: true,

    target,

    previewId,

    uid,

    name: user.profile.name,

    avatar: user.profile.avatar,

    level: user.profile.level

  });

});


/* ==========================================
   DIAMOND HISTORY WITH APPROVAL STATUS
========================================== */

socket.on("coin-transfer-history", async () => {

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

const sqlMode = lspSqlAccountReadRequested();

const initialIdentity =
  lspVerifiedSocketIdentity(socket);

let users;

try {

  users = sqlMode

    ? await lspReadSqlTransferProjection(uid)

    : loadUsers();

} catch {

  return socket.emit(
    "coin-transfer-history-result",
    {
      ok: false,
      history: [],
      error: "TRANSFER_HISTORY_UNAVAILABLE"
    }
  );

}

if (sqlMode) {

  const latestIdentity =
    lspVerifiedSocketIdentity(socket);

  if (
    !initialIdentity ||
    !socket.connected ||
    latestIdentity?.uid !== uid ||
    latestIdentity.sessionId !==
      initialIdentity.sessionId ||
    latestIdentity.authVersion !==
      initialIdentity.authVersion
  ) {
    return;
  }

}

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

/* ==========================================
   SQL TRANSFER HISTORY
   PRESERVE LEGACY TRANSACTIONS
========================================== */

let hasMore = false;

if (lspSqlTransferEnabled()) {

  try {

    const result = await lspRunSqlTransfer(
      service =>
        service.adapter.listHistory(uid, 500)
    );

    // Verify the session again after await.

    if (
      !socket.connected ||
      getVerifiedTransferUid(socket) !== uid
    ) {
      return;
    }

    hasMore = result.hasMore;

    const sqlHistory = result.history

      .filter(item =>

        item.status === "pending" ||

        (
          item.time >= todayStart &&
          item.time < todayEnd
        )

      )

      .map(item => ({

        ...item,

        name:
          users[item.uid]?.profile?.name ||
          item.uid,

        avatar:
          users[item.uid]?.profile?.avatar ||
          ""

      }));

    const sqlIds = new Set(
      sqlHistory.map(item => item.id)
    );

    const historical = merged.filter(
      item => !sqlIds.has(item.id)
    );

    merged.length = 0;

    merged.push(
      ...historical,
      ...sqlHistory
    );

  } catch (error) {

    return socket.emit(
      "coin-transfer-history-result",
      {
        ok: false,
        history: [],
        error: "TRANSFER_HISTORY_UNAVAILABLE"
      }
    );

  }

}

if (sqlMode) {

  const latestIdentity =
    lspVerifiedSocketIdentity(socket);

  if (
    !socket.connected ||
    latestIdentity?.uid !== uid ||
    latestIdentity.sessionId !==
      initialIdentity.sessionId ||
    latestIdentity.authVersion !==
      initialIdentity.authVersion
  ) {
    return;
  }

}


merged.sort((a, b) => b.time - a.time);

socket.emit("coin-transfer-history-result", {

  ok: true,

  history: merged,

  hasMore

});
});




/* ==========================================
   LOCAL HISTORY CLEAR POLICY
========================================== */

socket.on("clear-my-messages", (_data, ack) => {

  // History clear is local to the device.
  // Never delete messages from another inbox.

  if (typeof ack === "function") {

    ack({

      ok: false,

      error: "LOCAL_HISTORY_ONLY"

    });

  }

});


  // 🚫 THU HỒI TIN NHẮN
/* ==========================================
   VERIFIED MESSAGE REVOCATION
   V21E.6C.2D
========================================== */

socket.on("revoke-message", async (data, ack) => {

  const identity =
    lspVerifiedSocketIdentity(socket);

  const msgId = data?.msgId;

  const peer = data?.peer;

  function respond(payload) {

    if (typeof ack === "function") {

      ack(payload);

    } else if (!payload.ok) {

      socket.emit("inbox-error", payload);

    }

  }

  if (

    !identity ||

    !lspValidLoginUid(peer) ||

    identity.uid === peer ||

    typeof msgId !== "string" ||

    msgId.length < 1 ||

    msgId.length > 128

  ) {

    return respond({

      ok: false,

      error: "INBOX_INVALID_REVOKE_REQUEST"

    });

  }

  const uid = identity.uid;

  function authorized() {

    const latest =
      lspVerifiedSocketIdentity(socket);

    return (

      socket.connected === true &&

      latest?.uid === uid &&

      latest.sessionId === identity.sessionId &&

      latest.authVersion === identity.authVersion &&

      !lspLoginDeletionBlocked(uid)

    );

  }

  lspDeletionAsyncInFlight++;

  try {

    /* SQL AUTHORITY */

    if (lspContentSqlRequested()) {

      await getSqlContentWriter()
        .controlMessage({

          actorUid: uid,

          authVersion: identity.authVersion,

          peer,

          msgId,

          action: "revoke_message",

          assertAuthorized: () =>

            lspContentRuntimeReady() &&

            authorized()

        });

    } else {

      /* JSON COMPATIBILITY */

      if (lspSqlAccountReadRequested()) {

        throw new Error(
          "INBOX_SQL_RUNTIME_NOT_READY"
        );

      }

      const ownInbox =
        userInbox.get(uid) || [];

      const ownMatches = ownInbox.filter(m =>

        m.id === msgId &&

        m.from === uid &&

        m.to === peer

      );

      if (

        ownMatches.length !== 1 ||

        !authorized()

      ) {

        throw new Error(
          "INBOX_MESSAGE_ACCESS_DENIED"
        );

      }

      const original = new Map();

      for (const ownerUid of [uid, peer]) {

        const inbox = userInbox.get(ownerUid);

        if (!Array.isArray(inbox)) continue;

        original.set(ownerUid, inbox);

        const updated = inbox.map(m =>

          m.id === msgId &&
          m.from === uid &&
          m.to === peer

            ? {

                ...m,

                text: "__REVOKED__",

                revoked: true

              }

            : m

        );

        userInbox.set(ownerUid, updated);

      }

      try {

        saveInbox(
          Object.fromEntries(userInbox)
        );

      } catch (error) {

        for (const [ownerUid, inbox] of original) {

          userInbox.set(ownerUid, inbox);

        }

        throw error;

      }

    }


    /* Realtime only after successful storage */

    const payload = {

      msgId,

      fromUid: uid,

      toUid: peer

    };

    respond({

      ok: true,

      ...payload

    });

    for (const ownerUid of [uid, peer]) {

      const targets = activeUsers.get(ownerUid);

      if (!targets) continue;

      for (const sid of targets) {

        const client =
          io.sockets.sockets.get(sid);

        if (

          client &&

          lspVerifiedSocketIdentity(client)?.uid
            === ownerUid

        ) {

          client.emit(
            "revoke-message",
            payload
          );

        }

      }

    }

  } catch (error) {

    respond({

      ok: false,

      error:

        error.code === "CONTENT_COMMIT_OUTCOME_UNKNOWN"

          ? error.code

          : "INBOX_REVOKE_FAILED"

    });

  } finally {

    lspDeletionAsyncInFlight--;

  }

});

/* ==========================================
   SOCIAL RELATIONSHIP SOCKET ROUTER
   V21E.2
========================================== */


/* BLOCK USER */

socket.on("user-block", (data, ack) => {

  lspRunRelationshipAction(
    socket,
    data?.uid,
    "block",
    ack
  );

});


/* UNBLOCK USER */

socket.on("user-unblock", (data, ack) => {

  lspRunRelationshipAction(
    socket,
    data?.uid,
    "unblock",
    ack
  );

});


/* FRIEND REQUEST / FOLLOW */

socket.on("friend-request", (data, ack) => {

  lspRunRelationshipAction(
    socket,
    data?.to,
    "request",
    ack
  );

});


/* ACCEPT / REJECT FRIEND REQUEST */

socket.on("friend-respond", (data, ack) => {

  if (typeof data?.accept !== "boolean") {
    return;
  }

  lspRunRelationshipAction(
    socket,
    data.from,
    data.accept ? "accept" : "reject",
    ack
  );

});


/* CANCEL FOLLOW REQUEST */

socket.on("friend-cancel", (data, ack) => {

  lspRunRelationshipAction(
    socket,
    data?.uid,
    "cancel",
    ack
  );

});


/* REMOVE FRIENDSHIP */

socket.on("friend-remove", (data, ack) => {

  lspRunRelationshipAction(
    socket,
    data?.uid,
    "remove",
    ack
  );

});


lspRegisterPostAction(socket, "lp-like-reply", async ({ postId, commentIndex, replyId, uid }) => {
  lspDeletionAsyncInFlight++;
  try {

  const post = getPost(postId);
  if (!post) return;


if (!socket.data.uid) return;
if (String(uid) !== String(socket.data.uid)) return;
if (!canInteractSocialPost(socket, post)) return;



  const c = post.comments?.[commentIndex];
  if (!c || !c.replies) return;

  const r = c.replies.find(x => x.id === replyId);
  if (!r) return;

  r.likes = r.likes || [];

  const i = r.likes.indexOf(uid);
  const liked = i === -1;

  if (liked) r.likes.push(uid);
  else r.likes.splice(i, 1);

  saveSocial();


emitPrivateSocialEvent(
  "lp-like-reply",
  post,
  {
    postId,
    commentIndex,
    replyId,
    likes: r.likes.length
  }
);


  // 🔔 PUSH cho chủ reply
  if (liked && r.uid && r.uid !== uid) {
    await sendPushToUser(r.uid, {
      	title: "❤️ Reply liked",
      body: `${socket.data.profile?.name || "Someone"} liked your reply`,
      url: `/social.html#post-${postId}`
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});

lspRegisterPostAction(socket, "lp-reply-child",({ postId, commentIndex, replyId, uid, name, avatar, text })=>{
  const post = getPost(postId);
  if(!post) return;


if (!socket.data.uid) return;
if (String(uid) !== String(socket.data.uid)) return;
if (!canInteractSocialPost(socket, post)) return;


  const c = post.comments?.[commentIndex];
  if(!c || !c.replies) return;

  const parent = c.replies.find(r => r.id === replyId);
  if(!parent) return;

  parent.replies = parent.replies || [];

  const child = {
    id: Date.now() + "_" + Math.random().toString(36).slice(2),
    uid, name, avatar,
    text: String(text).slice(0,200),
    time: Date.now(),
    likes: [],
    replies:[]
  };

  parent.replies.push(child);
  saveSocial();


emitPrivateSocialEvent(
  "lp-reply-child",
  post,
  {
    postId,
    commentIndex,
    replyId,
    child
  }
);

});

lspRegisterPostAction(socket, "lp-like-comment", async ({ postId, index, uid }) => {
  lspDeletionAsyncInFlight++;
  try {

  const post = getPost(postId);
  if (!post || !post.comments || !post.comments[index]) return;

  
if (!socket.data.uid) return;
if (String(uid) !== String(socket.data.uid)) return;
if (!canInteractSocialPost(socket, post)) return;


  const c = post.comments[index];
  c.likes = c.likes || [];

  const i = c.likes.indexOf(uid);
  const liked = i === -1;

  if (liked) c.likes.push(uid);
  else c.likes.splice(i, 1);

  saveSocial();


emitPrivateSocialEvent(
  "lp-like-comment",
  post,
  {
    postId,
    index,
    likes: c.likes.length
  }
);


  // 🔔 PUSH cho chủ comment
  if (liked && c.uid && c.uid !== uid) {
    await sendPushToUser(c.uid, {
      	title: "❤️ Comment liked",
     body: `${socket.data.profile?.name || "Someone"} liked your comment`,
      url: `/social.html#post-${postId}`
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});


lspRegisterPostAction(socket, "lp-delete", ({ postId, uid }) => {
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

  // Gửi sự kiện trước khi xóa bài
  emitPrivateSocialEvent(
    "lp-delete",
    post,
    { postId }
  );

  lpPosts.splice(idx, 1);
  saveSocial();
});



  // ===== LIVESTREAM PRO SOCIAL =====


/* ==========================================
   LOAD SOCIAL FEED - FRIENDS ONLY
========================================== */

socket.on("lp-request-feed", () => {

  socket.data.lspContentFeedSubscribed = true;

if (lspContentSqlRequested()) {

  void lspSendSqlContentFeeds([socket])

    .catch(error => {

      socket.emit("content-error", {
        error: "CONTENT_FEED_UNAVAILABLE"
      });

    });

  return;

}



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




lspRegisterPostAction(socket, "lp-edit-post", ({ postId, uid, text, images })=>{
  const post = getPost(postId);
  if(!post) return;

if (!socket.data.uid ||
    String(post.uid) !== String(socket.data.uid)) {
  return;
}

  post.text = String(text || "").slice(0,500);

  // 🔥 QUAN TRỌNG: cập nhật ảnh
  if (Array.isArray(images)) {
    post.images = images;
    delete post.image; // xoá legacy field nếu còn
  }

  post.edited = Date.now();

  saveSocial();

emitSocialPostToAllowedUsers(
  "lp-edit-post",
  post,
  {
    postId,
    text: post.text,
    images: post.images || []
  }
);
});



/* ==========================================
   ATOMIC SQL POST RUNTIME
   V21F.5C
========================================== */

async function lspRunSqlRewardedPost(socket, post, ack) {

  if (typeof ack !== "function") {

    socket.emit("content-error", {
      error: "CONTENT_ACK_REQUIRED"
    });

    return;

  }

  lspDeletionAsyncInFlight++;

  let identity;
  let result;

  try {

    identity = lspVerifiedSocketIdentity(socket);

    if (
      !identity ||
      !lspContentRuntimeReady() ||
      !lspSqlTransferEnabled() ||
      lspLife.state !== "ready" ||
      lspDeletionRunning
    ) {
      throw new Error("CONTENT_SQL_RUNTIME_NOT_READY");
    }

    if (
      !post ||
      typeof post !== "object" ||
      Array.isArray(post)
    ) {
      throw new Error("CONTENT_INVALID_REWARD_POST");
    }

const images = post.images ?? [];
const video = post.video ?? "";

if (
  !Array.isArray(images) ||
  images.length > 5 ||
  new Set(images).size !== images.length ||
  typeof video !== "string"
) {
  throw new Error("CONTENT_INVALID_POST_MEDIA");
}

await Promise.all([

  ...images.map(url =>

    r2MediaCleanup.verifyOwnedMedia(
      identity.uid,
      "post-image",
      url
    )

  ),

  ...(video ? [

    r2MediaCleanup.verifyOwnedMedia(
      identity.uid,
      "post-video",
      video
    )

  ] : [])

]);

    function authorized() {

      const latest =
        lspVerifiedSocketIdentity(socket);

      return (
        lspContentRuntimeReady() &&
        lspSqlTransferEnabled() &&
        lspLife.state === "ready" &&
        !lspDeletionRunning &&
        socket.connected === true &&
        latest?.uid === identity.uid &&
        latest.sessionId === identity.sessionId &&
        latest.authVersion === identity.authVersion &&
        !lspLoginDeletionBlocked(identity.uid)
      );

    }

    result = await getSqlContentWriter()
      .createRewardedPost({

        actorUid: identity.uid,

        authVersion: identity.authVersion,

        requestId: post.requestId,

      text: post.text,

images,

video,

assertAuthorized: authorized

      });

    lspContentFeedEpoch++;

  } catch (error) {

    const code = error.code || error.message;

    console.error("[SQL REWARD POST]", code);

    return ack({

      ok: false,

      error: /^CONTENT_[A-Z0-9_]+$/.test(code)
        ? code
        : "CONTENT_POST_FAILED"

    });

  } finally {

    lspDeletionAsyncInFlight--;

  }

  // Transaction has already committed.

  ack({

    ok: true,

    requestId: post.requestId,

    postId: result.postId,

    revision: result.revision,

    rewarded: result.rewarded,

    amount: result.amount,

    day: result.day,

    replayed: result.replayed

  });

  try {

    emitCoinUpdate(identity.uid);

    await lspSendSqlContentFeeds(
      io.sockets.sockets.values()
    );

  } catch (error) {

    console.warn(
      "[SQL POST] Synchronization pending"
    );

  }

}


socket.on("lp-post", async (post, ack) => {

if (lspContentSqlRequested()) {

  return lspRunSqlRewardedPost(
    socket,
    post,
    ack
  );

}

if (
  lspSqlAccountReadRequested() ||
  lspWalletAuthority.status().sqlAuthoritative
) {

  socket.emit("content-error", {
    error: "CONTENT_POST_REWARD_RUNTIME_NOT_READY"
  });

  return;

}


const identity =
  lspVerifiedSocketIdentity(socket);

const uid = identity?.uid;

if (
  !uid ||
  lspLoginDeletionBlocked(uid) ||
  !post ||
  typeof post !== "object" ||
  Array.isArray(post)
) {
  return;
}

const db = loadUsers();

if (!Object.hasOwn(db, uid)) return;

const user = db[uid];

if (
  !user?.profile ||
  user.profile.accountBlocked
) {
  return;
}



  const text = String(post.text || "").trim();

  const images = Array.isArray(post.images)
    ? post.images.slice(0, 5)
    : [];

  const video = String(post.video || "");

  if (!text && !images.length && !video) return;

  const clean = {
    id: Date.now() + "_" +
      Math.random().toString(36).slice(2),

    uid: String(uid),

    name: String(
      user.profile?.name || "User"
    ).slice(0, 20),

    avatar: String(
      user.profile?.avatar || ""
    ),

    text: text.slice(0, 500),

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



// Chỉ tiếp tục nếu bài viết đã được lưu.
if (!saveSocial()) {

  const index = lpPosts.findIndex(
    item => item.id === clean.id
  );

  if (index !== -1) {
    lpPosts.splice(index, 1);
  }

  socket.emit("lp-post-save-error", {
    message: "Unable to save your post."
  });

  return;
}


// Chỉ phát bài mới tới người có quyền xem.
emitSocialPostToAllowedUsers(
  "lp-post",
  clean,
  clean
);

/* =====================================
   DAILY SOCIAL POST REWARD
===================================== */

try {

  const reward = rewardDailySocialPost(
    user,
    clean.id
  );

  if (reward.rewarded) {

    // Lưu số dư và nhiệm vụ vào users.json.
    saveUsers(db);

    // Đồng bộ số dư tới các thiết bị.
    emitCoinUpdate(uid);

    // Chỉ thông báo tới người vừa đăng bài.
    socket.emit("daily-social-reward", {
      amount: reward.amount,
      balance: reward.balance,
      day: reward.day,

      message:
        "Daily mission completed! " +
        "+100 Diamonds have been added to your wallet."
    });

    console.log(
      "[DAILY SOCIAL REWARD]",
      uid,
      reward.day,
      reward.amount
    );

  }

} catch (error) {

  console.error(
    "[DAILY SOCIAL REWARD ERROR]",
    error
  );

}


});



lspRegisterPostAction(socket, "lp-like", async ({ postId, uid }) => {
  lspDeletionAsyncInFlight++;
  try {


const post = getPost(postId);
const actorUid = socket.data.uid;

if (!actorUid || !post) return;
if (String(uid) !== String(actorUid)) return;
if (!canInteractSocialPost(socket, post)) return;


  
  post.likes = post.likes || [];

  const i = post.likes.indexOf(uid);
  const liked = i < 0;

  if (liked) post.likes.push(uid);
  else post.likes.splice(i, 1);

  saveSocial();


emitPrivateSocialEvent(
  "lp-like",
  post,
  {
    postId,
    likes: post.likes.length
  }
);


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


lspRegisterPostAction(socket, "lp-comment", async ({ postId, uid, name, avatar, text }) => {
  lspDeletionAsyncInFlight++;
  try {

 
const post = getPost(postId);
const actorUid = socket.data.uid;

if (!post || !actorUid || !text) return;
if (String(uid) !== String(actorUid)) return;
if (!canInteractSocialPost(socket, post)) return;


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
  saveSocial();

 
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



lspRegisterPostAction(socket, "lp-reply", async ({ postId, commentIndex, uid, name, avatar, text }) => {
  lspDeletionAsyncInFlight++;
  try {


const post = getPost(postId);
const actorUid = socket.data.uid;

if (!post || !actorUid || !text) return;
if (String(uid) !== String(actorUid)) return;
if (!canInteractSocialPost(socket, post)) return;


  const c = post.comments?.[commentIndex];
  if (!c) return;

  c.replies = c.replies || [];

  const r = {
    id: Date.now()+"_"+Math.random().toString(36).slice(2),
    uid, name, avatar,
    text: text.slice(0,200),
    time: Date.now(),
    likes:[]
  };

  c.replies.push(r);
  saveSocial();


emitPrivateSocialEvent(
  "lp-reply",
  post,
  {
    postId,
    commentIndex,
    reply: r,
    count: c.replies.length
  }
);


  // 🔔 PUSH cho người bị reply
  if (c.uid && c.uid !== uid) {
    await sendPushToUser(c.uid, {
      title: "💬 Comment reply",
      body: `${name}: ${text.slice(0,60)}`,
      url: `/social.html#post-${postId}`
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});



lspRegisterPostAction(socket, "lp-delete-comment", ({ postId, index, uid })=>{
  const post = getPost(postId);
  if(!post || !post.comments || !post.comments[index]) return;

  if (!socket.data.uid) return;
if (String(uid) !== String(socket.data.uid)) return;
if (!canInteractSocialPost(socket, post)) return;

  const c = post.comments[index];

  // 🔐 chỉ cho chủ comment hoặc chủ bài
  if(c.uid !== uid && post.uid !== uid) return;

  post.comments.splice(index,1);
  saveSocial();

  
emitPrivateSocialEvent(
  "lp-delete-comment",
  post,
  {
    postId,
    index
  }
);

});



lspRegisterPostAction(socket, "lp-delete-reply", ({ postId, commentIndex, replyId, uid })=>{
  const post = getPost(postId);
  if(!post) return;

  if (!socket.data.uid) return;
if (String(uid) !== String(socket.data.uid)) return;
if (!canInteractSocialPost(socket, post)) return;

  const c = post.comments?.[commentIndex];
  if(!c || !c.replies) return;

  const idx = c.replies.findIndex(r=>r.id===replyId);
  if(idx < 0) return;

  const r = c.replies[idx];

  // 🔐 chỉ chủ reply hoặc chủ bài
  if(r.uid !== uid && post.uid !== uid) return;

  c.replies.splice(idx,1);
  saveSocial();


emitPrivateSocialEvent(
  "lp-delete-reply",
  post,
  {
    postId,
    commentIndex,
    replyId
  }
);

});



lspRegisterPostAction(socket, "lp-delete-reply-child", ({ postId, commentIndex, replyId, childId, uid })=>{
  const post = getPost(postId);
  if(!post) return;

  if (!socket.data.uid) return;
if (String(uid) !== String(socket.data.uid)) return;
if (!canInteractSocialPost(socket, post)) return;

  const c = post.comments?.[commentIndex];
  if(!c || !c.replies) return;

  const parent = c.replies.find(r=>r.id===replyId);
  if(!parent || !parent.replies) return;

  const idx = parent.replies.findIndex(x=>x.id===childId);
  if(idx < 0) return;

  const child = parent.replies[idx];

  // 🔐 chỉ chủ reply-of-reply hoặc chủ bài
  if(child.uid !== uid && post.uid !== uid) return;

  parent.replies.splice(idx,1);
  saveSocial();


emitPrivateSocialEvent(
  "lp-delete-reply-child",
  post,
  {
    postId,
    commentIndex,
    replyId,
    childId
  }
);

});


lspRegisterPostAction(socket, "lp-like-reply-child", async ({ postId, commentIndex, replyId, childId, uid }) => {
  lspDeletionAsyncInFlight++;
  try {

  const post = getPost(postId);
  if (!post) return;


if (!socket.data.uid) return;
if (String(uid) !== String(socket.data.uid)) return;
if (!canInteractSocialPost(socket, post)) return;


  const c = post.comments?.[commentIndex];
  if (!c || !c.replies) return;

  const parent = c.replies.find(r => r.id === replyId);
  if (!parent || !parent.replies) return;

  const child = parent.replies.find(x => x.id === childId);
  if (!child) return;

  child.likes = child.likes || [];

  const i = child.likes.indexOf(uid);
  const liked = i === -1;

  if (liked) child.likes.push(uid);
  else child.likes.splice(i, 1);

  saveSocial();


emitPrivateSocialEvent(
  "lp-like-reply-child",
  post,
  {
    postId,
    commentIndex,
    replyId,
    childId,
    likes: child.likes.length
  }
);


  // 🔔 PUSH cho chủ reply-child
  if (liked && child.uid && child.uid !== uid) {
    await sendPushToUser(child.uid, {
      title: "❤️ Reply liked",
      body: `${socket.data.profile?.name || "Someone"} liked your reply`,
      url: `/social.html#post-${postId}`
    });
  }

  } finally { lspDeletionAsyncInFlight--; }
});




socket.on("private-message", async (data, ack) => {

  /* SQL authority */

  if (lspContentSqlRequested()) {

    return lspRunSqlPrivateMessage(
      socket,
      data,
      ack
    );

  }


  /* No mixed authority */

  if (lspSqlAccountReadRequested()) {

    if (typeof ack === "function") {

      ack({

        ok: false,

        error: "INBOX_SQL_RUNTIME_NOT_READY"

      });

    }

    return;

  }


  /* ======================================
     LEGACY JSON COMPATIBILITY
  ====================================== */

  const {
    to,
    text,
    type,
    media,
    msgId
  } = data || {};

  let acknowledged = false;

  function respond(payload) {

    if (acknowledged) return;

    acknowledged = true;

    if (typeof ack === "function") {

      ack(payload);

    }

  }

  lspDeletionAsyncInFlight++;

  try {



  if (blockIfLocked(socket)) return;


const fromUid =
  lspVerifiedSocketIdentity(socket)?.uid;

if (

  !fromUid ||

  !lspValidLoginUid(to) ||

  fromUid === to ||

  lspLoginDeletionBlocked(to)

) {

  return;

}



// 🔒 CHỈ CHO PHÉP NHẮN TIN VỚI BẠN BÈ
const db = loadUsers();
const me = db[fromUid];
const you = db[to];

if (!me || !you) return;


/* ==========================================
   SQL PRIVATE MESSAGE PERMISSION
========================================== */

if (lspSocialSqlRequested()) {

  const relation =
    lspGetSqlRelationship(fromUid, to);

  const sender =
    lspGetSqlSocialAccount(fromUid);

  const receiver =
    lspGetSqlSocialAccount(to);

  if (

    !relation ||

    !sender ||

    !receiver ||

    relation.blockedByViewer ||

    relation.blockedByTarget

  ) {

    socket.emit("msg-blocked", {
      reason: "blocked",
      to
    });

    return;

  }

  const isSqlAdmin =

    sender.role === "admin" ||

    receiver.role === "admin";

  if (!isSqlAdmin && !relation.canChat) {

    socket.emit("msg-blocked", {
      reason: "not_friend",
      to
    });

    return;

  }

} else {


// 🚫 BLOCK CHECK (2 chiều)
me.profile.blockedUsers ||= [];
you.profile.blockedUsers ||= [];

const blockedMe = me.profile.blockedUsers.includes(to);
const blockedByYou = you.profile.blockedUsers.includes(fromUid);


if (blockedMe || blockedByYou) {
  socket.emit("msg-blocked", {
    reason: "blocked",
    to
  });
  return;
}

// 🔧 NORMALIZE FRIEND LIST (FIX BUG)
const myFriends = Array.isArray(me.profile.friends)
  ? me.profile.friends
  : [];

const yourFriends = Array.isArray(you.profile.friends)
  ? you.profile.friends
  : [];

const isAdmin =
  me.role === "admin" ||
  me.profile?.role === "admin" ||
  you.role === "admin" ||
  you.profile?.role === "admin";




// 🔒 USER THƯỜNG → BẮT BUỘC LÀ BẠN 2 CHIỀU
if (
  !isAdmin &&
  (!myFriends.includes(to) || !yourFriends.includes(fromUid))
) {
  socket.emit("msg-blocked", {
    reason: "not_friend",
    to
  });
  return;
}


}


// 🔥 CHUẨN HOÁ NỘI DUNG TIN NHẮN
let payloadText = text || "";

if (type === "image" && media) {
  payloadText = "/img " + media;
}

if (type === "video" && media) {
  payloadText = "/video " + media;
}



 const id = msgId || Date.now() + "_" + Math.random().toString(36).slice(2);


 /* ==========================================
   PRIVATE MESSAGE - DUPLICATE PROTECTION
========================================== */

const existingMessage = (
  userInbox.get(to) || []
).find(item =>

  item.id === id &&
  item.from === fromUid &&
  item.to === to

);

if (existingMessage) {


  if (existingMessage.text !== payloadText) {

  respond({

    ok: false,

    error: "INBOX_REQUEST_CONFLICT"

  });

  return;

}

respond({

  ok: true,

  message: { ...existingMessage },

  replayed: true

});



  console.log(
    "[CHAT] Duplicate message ignored:",
    id
  );

  socket.emit("msg-status", {
    msgId: id,
    status: existingMessage.delivered
      ? "delivered"
      : "stored"
  });

  return;

}


  const msg = {
    id,
    from: fromUid,
    to,
    text: payloadText,
    peer: fromUid, 
    time: Date.now(),
    seen: false,
    delivered: false
  };

// SAVE MESSAGE WITHOUT DUPLICATES

for (const uid of new Set([fromUid, to])) {

  if (!userInbox.has(uid)) {
    userInbox.set(uid, []);
  }

  const inbox = userInbox.get(uid);

  const exists = inbox.some(
    item =>
      item.id === msg.id &&
      item.from === fromUid &&
      item.to === to
  );

  if (!exists) {
    inbox.push({ ...msg });
  }

}

saveInbox(Object.fromEntries(userInbox));

respond({

  ok: true,

  message: {

    ...msg,

    seen: true

  },

  replayed: false

});



  // 2️⃣ GỬI REALTIME NẾU ONLINE
  const sockets = activeUsers.get(to);

  if (sockets) {
    const db = loadUsers();
    const user = db[fromUid];

    const fromProfile = {
      ...(socket.data.profile || {}),
      uid: fromUid,
      verified: !!user?.profile?.verified
    };

    for (const sid of sockets) {

io.to(sid).emit("private-message", {
  from: fromProfile,
  text: payloadText,
  msgId: id,
  time: msg.time
});

      io.to(sid).emit("inbox-new");
    }

    msg.delivered = true;
  }


/* ==========================================
   PRIVATE MESSAGE - SECURE PUSH V3.0
========================================== */

await sendPushToUser(to, {

  title: `💬 ${me.profile?.name || "New message"}`,

  body:
    type === "image" ? "📷 Image"
    : type === "video" ? "🎥 Video"
    : payloadText,

  tag: `chat-${fromUid}-${id}`,

  data: {

    type: "chat",

    fromUid,

    msgId: id

  },

  url: `/messages.html?openChat=${encodeURIComponent(fromUid)}`

});




  // 4️⃣ BÁO NGƯỜI GỬI TRẠNG THÁI
  socket.emit("msg-status", {
    msgId: id,
    status: sockets ? "delivered" : "stored"
  });

  } catch (error) {

    console.error(

      "[PRIVATE MESSAGE]",

      error.code || error.name

    );

  } finally {

    if (!acknowledged) {

      respond({

        ok: false,

        error: "INBOX_SEND_FAILED"

      });

    }

    lspDeletionAsyncInFlight--;

  }

});





/* ==========================================
   SQL FRIENDS API RESPONSE BUILDER
========================================== */

async function lspReadSqlFriendsResponse(req) {

  const identity = req.auth;

  const uid = identity.uid;

  if (!lspGetSqlSocialAccount(uid)) {

    throw new Error("SOCIAL_ACCOUNT_UNAVAILABLE");

  }

  const directory =
    await getSqlAccountReader().readDirectory();

  await lspRelationshipProvider.refresh();

  const latest =
    securityAuth.getIdentity(req.headers.cookie);

  if (

    !latest ||

    latest.uid !== uid ||

    latest.sessionId !== identity.sessionId ||

    latest.authVersion !== identity.authVersion ||

    !lspGetSqlSocialAccount(uid)

  ) {

    throw new Error("SOCIAL_SESSION_CHANGED");

  }


  const me = lspRelationshipProvider.get(uid);

  if (!me) {

    throw new Error("SOCIAL_ACCOUNT_UNAVAILABLE");

  }

  const accounts = new Map(

    directory.map(account => [
      account.uid,
      account
    ])

  );

  function project(uid, request = false) {

    const account = accounts.get(uid);

    if (
      !account ||
      lspLoginDeletionBlocked(uid)
    ) {
      return null;
    }

    const profile = {

      uid,

      name: account.name,

      avatar: request
        ? account.avatar
        : normalizeAvatar(account.avatar),

      level: account.level || 1

    };

    if (!request) {

      profile.verified =
        account.verified === true;

    }

    return profile;

  }


  const sentRequests = [];

  for (const account of directory) {

    if (account.uid === uid) continue;

    const relation =
      lspRelationshipProvider.get(
        account.uid
      );

    if (
      relation?.friendRequests.includes(uid)
    ) {

      sentRequests.push(account.uid);

    }

  }

  return {

    friends:
      me.friends
        .map(uid => project(uid))
        .filter(Boolean),

    requests:
      me.friendRequests
        .map(uid => project(uid, true))
        .filter(Boolean),

    sentRequests,

    blocked: [...me.blockedUsers],

    blockedProfiles:
      me.blockedUsers
        .map(uid => project(uid))
        .filter(Boolean)

  };

}


app.get(
  "/api/friends/:uid",
  securityAuth.requireAuth,
  securityAuth.requireSelf,
  async (req, res) => {

  const uid = req.auth.uid;

  if (lspSocialSqlRequested()) {

    res.setHeader("Cache-Control", "no-store");

    try {

      const data =
        await lspReadSqlFriendsResponse(req);

      return res.json({

        friends: data.friends,

        requests: data.requests,

        sentRequests: data.sentRequests,

        blocked: data.blocked

      });

    } catch {

      return res.status(503).json({

        error: "SOCIAL_RUNTIME_UNAVAILABLE"

      });

    }

  }

  const db = loadUsers();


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
  async (req, res) => {

  const uid = req.auth.uid;

  if (lspSocialSqlRequested()) {

    res.setHeader("Cache-Control", "no-store");

    try {

      const data =
        await lspReadSqlFriendsResponse(req);

      return res.json({

        blocked: data.blockedProfiles

      });

    } catch {

      return res.status(503).json({

        error: "SOCIAL_RUNTIME_UNAVAILABLE"

      });

    }

  }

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
   VERIFIED MESSAGE SEEN AUTHORITY
   V21E.6C.2C
========================================== */

socket.on("msg-seen", async (data, ack) => {

  const identity =
    lspVerifiedSocketIdentity(socket);

  const peer = data?.to;
  const msgId = data?.msgId;

  function respond(payload) {
    if (typeof ack === "function") {
      ack(payload);
    }
  }

  if (
    !identity ||
    !lspValidLoginUid(peer) ||
    identity.uid === peer ||
    typeof msgId !== "string" ||
    msgId.length < 1 ||
    msgId.length > 128
  ) {

    return respond({
      ok: false,
      error: "INBOX_INVALID_SEEN_REQUEST"
    });

  }

  const uid = identity.uid;

  function authorized() {

    const latest =
      lspVerifiedSocketIdentity(socket);

    return (
      socket.connected === true &&
      latest?.uid === uid &&
      latest.sessionId === identity.sessionId &&
      latest.authVersion === identity.authVersion &&
      !lspLoginDeletionBlocked(uid)
    );

  }

  lspDeletionAsyncInFlight++;

  try {

    /* ======================================
       POSTGRESQL AUTHORITY
    ====================================== */

    if (lspContentSqlRequested()) {

      if (!lspContentRuntimeReady()) {
        throw new Error(
          "CONTENT_SQL_RUNTIME_NOT_READY"
        );
      }

await getSqlContentWriter()
  .controlMessage({

    actorUid: uid,

    authVersion: identity.authVersion,

    peer,

    msgId,

    action: "seen_message",

    assertAuthorized: () =>

      lspContentRuntimeReady() &&

      authorized()

  });


    } else {

      /* ====================================
         LEGACY JSON AUTHORITY
      ==================================== */

      if (lspSqlAccountReadRequested()) {
        throw new Error(
          "INBOX_SQL_RUNTIME_NOT_READY"
        );
      }

      const inbox = userInbox.get(uid);

      if (!Array.isArray(inbox)) {
        throw new Error(
          "INBOX_MESSAGE_NOT_FOUND"
        );
      }

      const matches = inbox.filter(m =>

        m.id === msgId &&
        m.from === peer &&
        m.to === uid

      );

      if (matches.length !== 1) {
        throw new Error(
          "INBOX_MESSAGE_ACCESS_DENIED"
        );
      }

      if (!authorized()) {
        throw new Error(
          "INBOX_AUTH_REQUIRED"
        );
      }

      if (matches[0].seen !== true) {

        const updated = inbox.map(m =>

          m === matches[0]

            ? { ...m, seen: true }

            : m

        );

        userInbox.set(uid, updated);

        try {

          saveInbox(
            Object.fromEntries(userInbox)
          );

        } catch (error) {

          userInbox.set(uid, inbox);

          throw error;

        }

      }

    }

    /* ======================================
       REALTIME AFTER CONFIRMED WRITE
    ====================================== */

    if (!authorized()) return;

    const targets = activeUsers.get(peer);

    if (targets) {

      for (const sid of targets) {

        const client =
          io.sockets.sockets.get(sid);

        if (!client) continue;

        const verified =
          lspVerifiedSocketIdentity(client);

        if (verified?.uid !== peer) continue;

client.emit("msg-status", {

  msgId,

  peer: uid,

  status: "seen"

});

      }

    }

    respond({

      ok: true,

      msgId,

      status: "seen"

    });

  } catch (error) {

    const code = error.code || error.message;

    console.error(
      "[MESSAGE SEEN]",
      code
    );

    respond({

      ok: false,

      error:
        code === "CONTENT_COMMIT_OUTCOME_UNKNOWN"

          ? code

          : "INBOX_SEEN_FAILED"

    });

  } finally {

    lspDeletionAsyncInFlight--;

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


function blockIfLocked(socket) {

  const uid = socket.data.uid;

  if (!uid) return false;

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (!identity) {

    socket.emit("account-blocked", {
      message:
        "Your account is unavailable. Please sign in again."
    });

    return true;

  }

  return false;

}


if(socket.data.uid?.startsWith("guest_")){
  socket.data.role = "guest";
}


socket.on("get-inbox", async () => {

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (!identity) {

    socket.emit("inbox-data", []);

    return;

  }

  try {

    const list =
      await lspReadOwnInboxRuntime(identity);

    const latest =
      lspVerifiedSocketIdentity(socket);

    if (

      !socket.connected ||

      !latest ||

      latest.uid !== identity.uid ||

      latest.sessionId !== identity.sessionId ||

      latest.authVersion !== identity.authVersion

    ) {

      return;

    }

    socket.emit("inbox-data", list);

  } catch {

    socket.emit("inbox-error", {

      error: "INBOX_RUNTIME_UNAVAILABLE"

    });

  }

});



socket.on("msg-seen-all", async () => {

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (!identity) return;

  const uid = identity.uid;


  /* ======================================
     SQL INBOX SEEN AUTHORITY
  ====================================== */

  if (lspContentSqlRequested()) {

    lspDeletionAsyncInFlight++;

    try {

      if (!lspContentRuntimeReady()) {

        throw new Error(
          "CONTENT_SQL_RUNTIME_NOT_READY"
        );

      }

      const rows =
        await lspContentReader.readOwnInbox(

          uid,

          identity.authVersion

        );

      const unread = rows.filter(

        row => row.item.seen !== true

      );


      if (unread.length) {

        await getSqlContentWriter()
          .markOwnInboxSeen({

            actorUid: uid,

            authVersion: identity.authVersion,

            rows: unread,

            assertAuthorized: () => {

              const latest =
                lspVerifiedSocketIdentity(socket);

              return (

                lspContentRuntimeReady() &&

                socket.connected === true &&

                latest?.uid === uid &&

                latest.sessionId ===
                  identity.sessionId &&

                latest.authVersion ===
                  identity.authVersion &&

                !lspLoginDeletionBlocked(uid)

              );

            }

          });

      }


      /* Recheck unread items after COMMIT */

      const latestRows =
        await lspContentReader.readOwnInbox(

          uid,

          identity.authVersion

        );

      const latest =
        lspVerifiedSocketIdentity(socket);

      if (

        latest?.uid === uid &&

        latest.sessionId === identity.sessionId &&

        latest.authVersion === identity.authVersion &&

        latestRows.every(
          row => row.item.seen === true
        )

      ) {

        emitToUser(
          uid,
          "inbox-clear",
          {}
        );

      }

    } catch (error) {

      console.error(

        "[INBOX SEEN]",

        error.code || error.name

      );

      socket.emit("inbox-error", {

        error:
          error.code ===
            "CONTENT_COMMIT_OUTCOME_UNKNOWN"

            ? error.code

            : "INBOX_SEEN_FAILED"

      });

    } finally {

      lspDeletionAsyncInFlight--;

    }

    return;

  }


  /* Never write stale JSON under SQL authority */

  if (lspSqlAccountReadRequested()) {

    return;

  }


  /* ======================================
     LEGACY JSON COMPATIBILITY
  ====================================== */

  const inbox = userInbox.get(uid);

  if (!inbox) return;

  const changed = inbox.some(

    item => item.seen !== true

  );

  if (!changed) return;

  const updated = inbox.map(item => ({

    ...item,

    seen: true

  }));

  userInbox.set(uid, updated);

  try {

    saveInbox(
      Object.fromEntries(userInbox)
    );

  } catch {

    userInbox.set(uid, inbox);

    socket.emit("inbox-error", {

      error: "INBOX_SAVE_FAILED"

    });

    return;

  }

  emitToUser(
    uid,
    "inbox-clear",
    {}
  );

});




socket.on("auth-ping", ({ uid }) => {
  const currentUid = socket.data.uid;

  if (!currentUid) return;
  if (String(uid) !== String(currentUid)) return;

  if (!activeUsers.has(currentUid)) {
    activeUsers.set(currentUid, new Set());
    emitActiveUsers();
  }

  activeUsers.get(currentUid).add(socket.id);
});




socket.on("auth-login", () => {

  const uid = socket.data.uid;

  if (!socket.data.authenticated || !uid) {
    return;
  }

  if (!bindSocketToUser(uid, socket)) {
    return;
  }
  

const db = lspSqlAccountReadRequested()

  ? null

  : loadUsers();

if (!LSP_AUTH_SQL_ENABLED && db?.[uid]?.profile) {

  socket.data.profile = {
    ...socket.data.profile,
    ...db[uid].profile,
    uid
  };

}
/* ==========================================
   CONNECTION ROLE PROTECTION V1.6
========================================== */

const identity =
  lspVerifiedSocketIdentity(socket);

if (!identity) {

  socket.disconnect(true);

  return;

}

lspApplySocketAccountRole(
  socket,
  identity.role
);


  // ✅ KHÔNG ĐÁ – CHỈ GHI ĐÈ SOCKET MỚI
 if (!activeUsers.has(uid)) {
  activeUsers.set(uid, new Set());
}
activeUsers.get(uid).add(socket.id);


/* ==========================================
   LEGACY OFFLINE MESSAGE DELIVERY
   V21E.6C.2B
========================================== */

if (
  !lspContentSqlRequested() &&
  !lspSqlAccountReadRequested()
) {

  const inbox = userInbox.get(uid);

  if (inbox && inbox.length) {

    // Chỉ lấy tin nhắn chưa gửi
    const toSend = inbox.filter(m => !m.delivered);

    if (toSend.length) {

      // Gắn verified cho sender
      for (const m of toSend) {

        const u = db?.[m.from];

        m.verified = !!u?.profile?.verified;

      }

      socket.emit("offline-messages", toSend);

      // Đánh dấu đã gửi
      for (const m of toSend) {

        m.delivered = true;

      }

      saveInbox(Object.fromEntries(userInbox));

      // Badge tin nhắn chưa xem
      const unread = inbox.filter(m => !m.seen).length;

      if (unread > 0) {

        socket.emit("inbox-new", {
          count: unread
        });

      }

    }

  }

}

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

  if (!room || !room.liveStartTs) {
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

    if (activeHost?.connected) {
      return reply({
        ok: false,
        code: "HOST_ACTIVE",
        error: "Another host connection is active."
      });
    }
  }

  const sameHostSocket =
  room.broadcasterId === socket.id;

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


socket.on("host-profile-update", ({ roomId, level }) => {
  const room = getRoom(roomId);
  if (!room) return;
  if (room.broadcasterId !== socket.id) return;

  if (!room.hostProfile) room.hostProfile = {};

  room.hostProfile.level = Number(level) || room.hostProfile.level || 1;

  io.to(roomId).emit("host-profile-sync", room.hostProfile);
  emitLobbyUpdate();
});


socket.on("profile-update", async (data) => {

  lspDeletionAsyncInFlight++;

  try {

    /* ======================================
       SQL PROFILE AUTHORITY DISPATCH

       V22.0D.3B.3B.3B

       SQL requested -> SQL handler only.
       Never fall back to users.json.
    ====================================== */

    if (lspSqlProfileSocketRequested()) {

      await lspHandleSqlProfileSocket(
        socket,
        data
      );

      return;

    }

    /* ========================================
       VERIFIED SESSION
    ======================================== */

    const identity =
      securityAuth.getSocketIdentity(socket);

    const uid = identity?.uid;

    if (

      !uid ||

      socket.data.authenticated !== true ||

      socket.data.uid !== uid ||

      lspDeletionTombstones.has(uid)

    ) {

      return;

    }


    /* ========================================
       PROFILE AUTHORITY GUARD
    ======================================== */

    if (

      LSP_PROFILE_SQL_READ_ENABLED ||

      !lspWalletAuthority.status()
        .jsonAuthoritative

    ) {

      return socket.emit(
        "profile-update-fail",
        {

          code: "PROFILE_SQL_RUNTIME_NOT_READY"

        }
      );

    }


    /* ========================================
       INPUT VALIDATION
    ======================================== */

    if (

      !data ||

      typeof data !== "object" ||

      Array.isArray(data)

    ) {

      return;

    }


    /* ========================================
       INITIAL PROFILE SNAPSHOT
    ======================================== */

    const initialDb = loadUsers();

    const initialAccount =

      Object.hasOwn(initialDb, uid)

        ? initialDb[uid]

        : null;

    if (

      !initialAccount?.profile ||

      initialAccount.profile.accountBlocked

    ) {

      return;

    }

    const initialProfile =
      initialAccount.profile;


    /* ========================================
       NORMALIZE EDITABLE TEXT FIELDS
    ======================================== */

    const textPatch = {};

    if (

      typeof data.name === "string" &&

      data.name.trim()

    ) {

      textPatch.name = data.name;

    }

    if (typeof data.bio === "string") {

      textPatch.bio = data.bio;

    }

    const normalized =

      lspProfileRuntime.normalizeTextPatch(
        textPatch
      );

    const changes = {};


    /* Only process genuinely changed fields */

    for (const [key, value] of

      Object.entries(normalized)

    ) {

      if (initialProfile[key] !== value) {

        changes[key] = value;

      }

    }


    /* ========================================
       SECURE AVATAR / COVER PATCH
    ======================================== */

    for (const kind of [

      "avatar",

      "cover"

    ]) {

      if (!Object.hasOwn(data, kind)) {

        continue;

      }

      const value = data[kind];

      if (

        typeof value !== "string" ||

        !value.length ||

        value.length > 2048

      ) {

        continue;

      }

      const current = initialProfile[kind];

      const normalizedCurrent =

        kind === "avatar"

          ? normalizeAvatar(current)

          : normalizeCover(current);


      /*
        Preserve existing and legacy media.
        Do not verify unchanged references.
      */

      if (

        value === current ||

        value === normalizedCurrent

      ) {

        continue;

      }

      changes[kind] = value;

    }


    /* ========================================
       EXPECTED FIELD SNAPSHOT
    ======================================== */

    const expected = {};

    for (const key of Object.keys(changes)) {

      expected[key] =

        initialProfile[key] ?? null;

    }


    /* ========================================
       R2 MEDIA OWNERSHIP VALIDATION
    ======================================== */

    for (const kind of [

      "avatar",

      "cover"

    ]) {

      if (!Object.hasOwn(changes, kind)) {

        continue;

      }

      const value = changes[kind];

      const defaultValue =

        kind === "avatar"

          ? DEFAULT_AVATAR

          : DEFAULT_COVER;


      /* Server-approved local default */

      if (value === defaultValue) {

        continue;

      }


      /* Physical object and owner verification */

      await r2MediaCleanup.verifyProfileMedia(

        uid,

        kind,

        value

      );

    }


    /* ========================================
       REVALIDATE SESSION AFTER ASYNC WORK
    ======================================== */

    const latestIdentity =

      securityAuth.getSocketIdentity(socket);

    if (

      !socket.connected ||

      latestIdentity?.uid !== uid ||

      socket.data.uid !== uid ||

      socket.data.authenticated !== true ||

      lspDeletionTombstones.has(uid) ||

      lspLife.state !== "ready" ||

      LSP_MAINTENANCE

    ) {

      return;

    }

    if (

      LSP_PROFILE_SQL_READ_ENABLED ||

      !lspWalletAuthority.status()
        .jsonAuthoritative

    ) {

      throw new Error(

        "PROFILE_SQL_RUNTIME_NOT_READY"

      );

    }


    /* ========================================
       FRESH ACCOUNT SNAPSHOT

       IMPORTANT:
       NEVER SAVE initialDb AFTER AWAIT.
    ======================================== */

    const db = loadUsers();

    const account =

      Object.hasOwn(db, uid)

        ? db[uid]

        : null;

    if (

      !account?.profile ||

      account.profile.accountBlocked

    ) {

      return;

    }

    const deletion =
      readAccountDeleteRequest(uid);

    if (

      deletion?.stage === "ready" ||

      deletion?.status === "completed"

    ) {

      throw new Error(
        "PROFILE_ACCOUNT_UNAVAILABLE"
      );

    }

    const profile = account.profile;


    /* ========================================
       CONCURRENT UPDATE PROTECTION
    ======================================== */

    for (const key of Object.keys(changes)) {

      const current = profile[key] ?? null;


      /* Desired value already committed */

      if (current === changes[key]) {

        continue;

      }


      /* Reject conflicting field updates */

      if (current !== expected[key]) {

        throw new Error(

          "PROFILE_UPDATE_CONFLICT"

        );

      }

    }


    /* ========================================
       ATOMIC LEGACY COMMIT

       No await from fresh read through save.
       Preserve latest wallet and metadata.
    ======================================== */

    const changed = Object.entries(changes)

      .some(([key, value]) =>

        profile[key] !== value

      );

    if (changed) {

      Object.assign(profile, changes);

      saveUsers(db);

    }


    /* ========================================
       TRUSTED SYNC VALUES
    ======================================== */

    const name = changes.name;

    const avatar = changes.avatar;

    const cover = changes.cover;

    const level = profile.level || 1;

  /* ========================================
     SYNC SOCKET AFTER SUCCESSFUL SAVE
  ======================================== */

  socket.data.profile ||= {};

  if (name) socket.data.profile.name = name;

  if (avatar) socket.data.profile.avatar = avatar;

  if (cover) socket.data.profile.cover = cover;

  socket.data.profile.level = level;

  if (Object.hasOwn(changes, "bio")) {

    socket.data.profile.bio = changes.bio;

  }


  /* ========================================
   MULTI-DEVICE PROFILE SYNC
======================================== */

const profileSockets =
  activeUsers.get(uid);

if (profileSockets) {

  for (const sid of profileSockets) {

    const peer =
      io.sockets.sockets.get(sid);

    if (

      !peer ||

      peer.data.authenticated !== true ||

      peer.data.uid !== uid

    ) {

      continue;

    }

    peer.data.profile ||= {};

    Object.assign(

      peer.data.profile,

      {

        name: profile.name,

        bio: profile.bio,

        avatar: normalizeAvatar(
          profile.avatar
        ),

        cover: normalizeCover(
          profile.cover
        ),

        level

      }

    );

  }

}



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

    if (changed) saveSocial();

    // 🔥 broadcast cho client update DOM
    io.emit("social-avatar-sync", { uid, avatar });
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

  if (changed) saveSocial();

  // 🔥 broadcast cho client update DOM
  io.emit("social-name-sync", { uid, name: safeName(name) });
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
      if (level)  p.level  = Number(level) || p.level;
      break;
    }
  }


emitFullViewerList(room);

      
    }
  }

    /* ========================================
       REFRESH PLAYER LOBBY
    ======================================== */

    emitActiveUsers();

    emitAllUsers();


    /* ========================================
       PROFILE UPDATE CONFIRMATION
    ======================================== */

    socket.emit("profile-update-ok", {

      ok: true,

      changed,

      profile: {

        uid,

        name: profile.name,

        bio: profile.bio,

        avatar: normalizeAvatar(profile.avatar),

        cover: normalizeCover(profile.cover)

      }

    });

  } catch (error) {

    const raw = String(

      error?.code ||

      error?.message ||

      ""

    );

    const code =

      /^PROFILE_[A-Z0-9_]{1,64}$/.test(raw)

        ? raw

        : "PROFILE_UPDATE_FAILED";

    console.warn(

      "[LSP PROFILE UPDATE]",

      code

    );

    socket.emit("profile-update-fail", {

      ok: false,

      code

    });

  } finally {

    lspDeletionAsyncInFlight--;

  }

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

  // 👻 CHỐNG MULTI-TAB: kick socket cũ
  const old = room.viewerProfiles.get(uid);
  if (old && old.socketId && old.socketId !== socket.id) {
    io.to(old.socketId).emit("force-disconnect", { reason: "multi_tab" });

    const oldSocket = io.sockets.sockets.get(old.socketId);
    if (oldSocket) oldSocket.disconnect(true);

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
    level: Number(profile?.level) || 1,
    coins: Number(profile?.coins) || 0,
    coinSentRoom: old?.coinSentRoom || room.giftByUser.get(uid) || 0,
    coinReceivedRoom: old?.coinReceivedRoom || 0,
    mini: false   // 👈 thêm
  });

  emitViewerCount(roomId);

emitFullViewerList(room);

scheduleLobbyUpdate();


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






/* LIVE JOIN ACCOUNT AUTHORITY V21F.11F.2 */

async function lspReadLiveJoinAccount(includeWallet = false) {

  const identity = lspVerifiedSocketIdentity(socket);

  if (!identity) return null;

  const uid = identity.uid;

  const sql =
    lspGameHistorySqlRequested() ||
    lspSocialSqlRequested();

  try {

    let profile;

    if (sql) {

      if (
        !lspSqlAccountReady() ||
        !lspSocialRuntimeReady() ||
        !await lspGameHistoryAccountValid(identity)
      ) return null;

      profile = lspProfileProvider.get(uid);

      if (!profile) return null;

      if (includeWallet) {

        const wallet = await getSqlAccountReader()
          .readOwnWallet(uid, identity.authVersion);

/* STRICT WALLET VALIDATION V22.0A */

if (
  !wallet ||
  !(
    typeof wallet.coins === "number" ||
    (
      typeof wallet.coins === "string" &&
      /^\d+$/.test(wallet.coins)
    )
  ) ||
  !Number.isSafeInteger(Number(wallet.coins)) ||
  Number(wallet.coins) < 0
) return null;

        profile = {
          ...profile,
          coins: Number(wallet.coins)
        };

      }

    } else {

      profile = loadUsers()[uid]?.profile;

      if (
        !profile ||
        profile.accountBlocked
      ) return null;

    }

    const latest =
      lspVerifiedSocketIdentity(socket);

    if (
      !socket.connected ||
      lspLife.state !== "ready" ||
      LSP_MAINTENANCE ||
      lspDeletionRunning ||
      lspLoginDeletionBlocked(uid) ||
      latest?.uid !== uid ||
      latest.sessionId !== identity.sessionId ||
      latest.authVersion !== identity.authVersion ||
      (
        sql &&
        (
          !lspSqlAccountReady() ||
          !lspSocialRuntimeReady()
        )
      )
    ) return null;

    return { uid, profile, sql };

  } catch {

    return null;

  }

}


/* ==========================================
   SERVER GENERATED ROOM ID
========================================== */

socket.on("room-generate-id", async (_, cb) => {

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

const account = await lspReadLiveJoinAccount();

if (
  !account?.profile ||
  account.uid !== uid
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

const db = lspLobbySqlSelected()

  ? null

  : loadUsers();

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
socket.on("live-start", ({ roomId }) => {
  if (!roomId) return;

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

if (!room.liveStartTs) {

  room.liveStartTs = Date.now();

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



// Thông báo livestream đã bắt đầu
// tới Host và tất cả Viewer trong phòng.
io.to(roomId).emit("sfu:chat:live-state", {
  roomId,
  live: true
});

emitLobbyUpdate();


});



socket.on("live-stop", ({ roomId }) => {
  if (!roomId) return;
  const room = getRoom(roomId);
  if (room.broadcasterId !== socket.id) return;

const currentPk = pkMatches.get(normRoomId(roomId));

if (currentPk) {
  pkFinish(currentPk, "host_stopped");
}

pkClearInvitesFor(normRoomId(roomId));

// 📊 Thống kê buổi live
  const stats = {
    durationMs: room.liveStartTs ? Date.now() - room.liveStartTs : 0,
    viewers: safeSet(room.viewers).size,

    giftsCoins: room.giftTotal || 0,
    topDonors: roomGiftTop(room, 5),
  };

 // ⛔ dừng live
room.liveStartTs = null;

// Ẩn CHAT ngay trên tất cả thiết bị.
io.to(roomId).emit("sfu:chat:live-state", {
  roomId,
  live: false
});

  // 🔔 gửi cho riêng HOST
  socket.emit("live-ended-stats", stats);

  emitLobbyUpdate();

const state = loadLiveState();
delete state[roomId];
saveLiveState(state);

  closeRoom(roomId, "host_stop");
});



  // Join room with role: broadcaster | viewer | guest
socket.on("join-room", async (data = {}) => {

  let { roomId, role } = data || {};

  if (blockIfLocked(socket)) return;


  roomId = normRoomId(roomId);

  if (
    !roomId ||
    !["broadcaster", "viewer"].includes(role)
  ) {
    return;
  }



  if (socket.data.lspLiveJoinPending) return;

socket.data.lspLiveJoinPending = true;

let verifiedAccount;

try {

  verifiedAccount =
    await lspReadLiveJoinAccount(true);

} finally {

  socket.data.lspLiveJoinPending = false;

}

if (
  !verifiedAccount ||
  !socket.connected ||
  verifiedAccount.uid !== socket.data.uid
) {

  socket.emit("room-error", {
    message: "Account unavailable."
  });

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

   const account = verifiedAccount;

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

socket.data.userName = safeName(

  verifiedAccount.profile.name ||

  (role === "broadcaster" ? "Host" : "Viewer")

);

socket.data.coins = verifiedAccount.sql

  ? verifiedAccount.profile.coins

  : clampInt(
      verifiedAccount.profile.coins,
      0,
      1_000_000_000
    );

if (verifiedAccount.sql) {

  emitCoinUpdate(verifiedAccount.uid);

} else {

  socket.emit("wallet-sync", {
    coins: socket.data.coins
  });

}


    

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

const hostUid = verifiedAccount.uid;

const hostAccount = verifiedAccount;

room.ownerUid = hostUid;

room.hostProfile = {
  uid: hostUid,
  name: safeName(hostAccount.profile.name || "Host"),
  avatar: hostAccount.profile.avatar || "",
  level: Number(hostAccount.profile.level) || 1,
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

  room.streamReady = true;

  io.to(roomId).emit("host-stream-ready");

  reply({
    ok: true,
    roomId
  });
});




socket.on("disconnect", () => {

  const roomId = socket.data.roomId;

  if (!roomId) return;

  const room = rooms.get(roomId);

  if (!room) return;


  /* ==========================================
     VERIFIED VIEWER CLEANUP V1.6
  ========================================== */

  if (room.viewers.has(socket.id)) {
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

emitFullViewerList(room);

scheduleLobbyUpdate();
   

  }




/* ==========================================
   VERIFIED HOST CLEANUP V1.6
========================================== */

if (room.broadcasterId === socket.id) {

  // Mark the host as offline immediately.
  room.broadcasterId = null;
  room.streamReady = false;
  room.pendingRelease = true;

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

  }, ROOM_RELEASE_DELAY);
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




/* ==========================================
   W8 SHARE ACCOUNT AUTHORITY V21F.11A
========================================== */

async function lspW8ShareIdentity(socket) {

  try {

    const identity =
      lspVerifiedSocketIdentity(socket);

    if (
      !identity ||
      !socket.connected ||
      lspLife.state !== "ready" ||
      LSP_MAINTENANCE ||
      lspLoginDeletionBlocked(identity.uid)
    ) return null;

    if (lspGameHistorySqlRequested()) {

      if (!await lspGameHistoryAccountValid(identity)) {
        return null;
      }

    } else {

      const user = loadUsers()[identity.uid];

      if (
        !user?.profile ||
        user.profile.accountBlocked
      ) return null;

    }

    const latest =
      lspVerifiedSocketIdentity(socket);

    if (
      !socket.connected ||
      lspLife.state !== "ready" ||
      LSP_MAINTENANCE ||
      lspDeletionRunning ||
      latest?.uid !== identity.uid ||
      latest.sessionId !== identity.sessionId ||
      latest.authVersion !== identity.authVersion ||
      lspLoginDeletionBlocked(identity.uid)
    ) return null;

    return latest;

  } catch {

    return null;

  }

}


async function getW8ActiveShareList() {

  const active = [...wheel8ScreenShares].filter(
    ([, session]) =>
      session.hostId &&
      io.sockets.sockets.has(session.hostId)
  );

  if (!active.length) return [];

  const ids = [...new Set(
    active.map(([, session]) => session.hostUid)
  )];

  const sql = lspGameHistorySqlRequested();

  const accounts = sql

    ? await lspReadSqlGiftAccounts(ids)

    : loadUsers();

  const result = [];

  for (const [token, session] of active) {

    if (
      wheel8ScreenShares.get(token) !== session ||
      !session.hostId ||
      !io.sockets.sockets.has(session.hostId) ||
      lspLoginDeletionBlocked(session.hostUid)
    ) continue;

    const profile = sql

      ? accounts.get(session.hostUid)

      : accounts[session.hostUid]?.profile;

    if (!profile || profile.accountBlocked) {
      continue;
    }

    result.push({

      token,

      uid: String(session.hostUid),

      name: String(
        profile.name || "Player"
      ).slice(0, 60),

      viewers: session.viewers.size

    });

  }

  return result;

}


let lspW8ShareDirectoryGeneration = 0;

function emitW8ShareDirectory() {

  const generation =
    ++lspW8ShareDirectoryGeneration;

  void getW8ActiveShareList()

    .then(shares => {

      if (
        generation !== lspW8ShareDirectoryGeneration
      ) return;

      io.to(W8_SHARE_DIRECTORY_ROOM).emit(
        "w8share:directory:update",
        shares
      );

    })

    .catch(() => {

      console.warn(
        "[W8 SHARE DIRECTORY] UNAVAILABLE"
      );

    });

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




socket.on("sfu:join-ack", async (data, cb) => {

  if (typeof cb !== "function") return;

  const accounts =
    await lspReadSfuRoomAccounts(data?.roomId);

  if (!accounts) {

    return cb({
      ok: false,
      error: "ACCESS_DENIED"
    });

  }

  const { access, host } = accounts;
  const room = access.room;

  const expectedRole =
    access.isHost ? "host" : "viewer";

  if (data?.role !== expectedRole) {

    return cb({
      ok: false,
      error: "INVALID_ROOM_ROLE"
    });

  }

  const viewers =
    getSfuActiveViewers(room);

  return cb({

    ok: true,

    viewerCount: viewers.length,

    viewers,

    host,

    ...(!access.isHost
      ? {
          cameraFacing:
            room.sfuCameraFacing || "environment"
        }
      : {})

  });

});


/* ==========================================
   SFU PK - SOCKET ACTIONS
========================================== */

socket.on("sfu:pk:invite", async (data, ack) => {
  if (typeof ack !== "function") return;

if (
lspGameHistorySqlRequested() &&
!lspPkSqlRuntimeReady()
) {

  return ack({
    ok: false,
    error: "PK_SQL_INTEGRATION_REQUIRED"
  });

}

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


  let name;

if (lspSqlTransferEnabled()) {

  try {

    const accounts = await lspReadSqlGiftAccounts([

      String(from.room.ownerUid),

      String(target.room.ownerUid)

    ]);

    if (
      accounts.size !== 2 ||
      pkHost(from.id, socket.id)?.room !== from.room ||
      pkHost(targetId, target.host.id)?.room !== target.room
    ) {

      return ack({
        ok: false,
        error: "PK_HOST_UNAVAILABLE"
      });

    }

    name = String(
      accounts.get(String(from.room.ownerUid))?.name ||
      "Host"
    ).slice(0, 50);

  } catch {

    return ack({
      ok: false,
      error: "PK_SQL_UNAVAILABLE"
    });

  }

} else {

  name = String(
    loadUsers()[from.room.ownerUid]?.profile?.name ||
    "Host"
  ).slice(0, 50);

}

if (
  lspPkOpening.has(from.id) ||
  lspPkOpening.has(targetId)
) {

  return ack({
    ok: false,
    error: "PK_OPENING"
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
  pkMatches.has(from.id) ||
  pkMatches.has(targetId) ||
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

if (
lspGameHistorySqlRequested() &&
!lspPkSqlRuntimeReady()
) {

  return ack({
    ok: false,
    error: "PK_SQL_INTEGRATION_REQUIRED"
  });

}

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
    pkMatches.has(from.id) ||
    pkMatches.has(target.id)
  ) {
    return ack({ ok: false, error: "PK already active." });
  }

if (lspSqlTransferEnabled()) {

  const started = await lspStartSqlPkRound(
    from,
    target,
    invite.id
  );

  return ack({

    ok: started,

    ...(started
      ? {}
      : { error: "PK_OPEN_FAILED" })

  });

}


// Legacy PK only: SQL branch has already returned.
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
});



/* ==========================================
   PK - REQUEST REMATCH
========================================== */

socket.on("sfu:pk:rematch-invite", (data, ack) => {

  if (typeof ack !== "function") return;

 if (
lspGameHistorySqlRequested() &&
!lspPkSqlRuntimeReady()
) {

  return ack({
    ok: false,
    error: "PK_SQL_INTEGRATION_REQUIRED"
  });

}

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

socket.on("sfu:pk:rematch-respond", async (data, ack) => {

  if (typeof ack !== "function") return;

if (
lspGameHistorySqlRequested() &&
!lspPkSqlRuntimeReady()
) {

  return ack({
    ok: false,
    error: "PK_SQL_INTEGRATION_REQUIRED"
  });

}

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

const started = lspSqlTransferEnabled()

  ? await lspStartSqlPkRound(
      inviter,
      receiver,
      invite.id,
      match
    )

  : pkStartNextRound(match);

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

socket.on("sfu:pk:stop", async (data, ack) => {
  if (typeof ack !== "function") return;

  const host = pkHost(data?.roomId, socket.id);

  if (!host) {
    return ack({ ok: false });
  }

  const match = pkMatches.get(host.id);

const opening = lspPkOpening.get(host.id);

if (opening) {
  opening.cancelled = true;
}

if (match?.sqlRoundId) {

  const finished = await lspFinalizeSqlPkMatch(
    match,
    "host_stopped"
  );

  if (!finished) {

    return ack({
      ok: false,
      error: "PK_SETTLEMENT_PENDING"
    });

  }

} else if (match) {

  pkFinish(match, "host_stopped");

}

pkClearInvitesFor(host.id);

  ack({ ok: true });
});

// ==========================================
// PK - HOST DISCONNECT HANDLING
// ==========================================

socket.on("disconnect", () => {

  const roomId = socket.data.roomId;
  const room = rooms.get(roomId);

  // Viewer disconnect must not end the battle.
  if (!room || room.broadcasterId !== socket.id) {
    return;
  }

  const match = pkMatches.get(roomId);

  if (match) {
    pkFinish(match, "host_disconnected");
  }

  pkClearInvitesFor(roomId);
});



/* ==========================================
   SFU LIVESTREAM - REALTIME COMMENTS
========================================== */


/* ==========================================
   SFU ACCOUNT AUTHORITY V21F.11D
========================================== */

async function lspReadSfuRoomAccounts(roomId) {

  try {

    const identity =
      lspVerifiedSocketIdentity(socket);

    const access =
      getAuthorizedSfuChatRoom(roomId);

    if (
      !identity ||
      !access ||
      identity.uid !== String(access.uid) ||
      !socket.connected ||
      lspLife.state !== "ready" ||
      LSP_MAINTENANCE ||
      lspDeletionRunning
    ) return null;

    const uid = identity.uid;
    const hostUid = String(access.room.ownerUid || "");
    const liveSession = access.room.liveStartTs;

    if (
      !lspValidLoginUid(hostUid) ||
      lspLoginDeletionBlocked(uid) ||
      lspLoginDeletionBlocked(hostUid)
    ) return null;

    const sql =
      lspGameHistorySqlRequested() ||
      lspSocialSqlRequested();

    let actor;
    let host;
    let relation;

    if (sql) {

      if (
        !lspSqlAccountReady() ||
        !lspSocialRuntimeReady()
      ) return null;

      const accounts =
        await lspReadSqlGiftAccounts([uid, hostUid]);

      actor = accounts.get(uid);
      host = accounts.get(hostUid);

      if (
        !actor ||
        !host ||
        actor.auth_version !== identity.authVersion
      ) return null;

      if (uid === hostUid) {

        if (!lspGetSqlSocialAccount(uid)) return null;

        relation = {
          friends: false,
          following: false
        };

      } else {

        relation =
          lspGetSqlRelationship(uid, hostUid);

        if (
          !relation ||
          relation.blockedByViewer ||
          relation.blockedByTarget
        ) return null;

      }

    } else {

      const users = loadUsers();

      actor = users[uid]?.profile;
      host = users[hostUid]?.profile;

      if (
        !actor ||
        !host ||
        actor.accountBlocked ||
        host.accountBlocked ||
        !canAccessLiveRoomById(access.room, uid, users)
      ) return null;

      relation = {

        friends:
          Array.isArray(actor.friends) &&
          actor.friends.includes(hostUid),

        following:
          Array.isArray(host.friendRequests) &&
          host.friendRequests.includes(uid)

      };

    }

    /* REVALIDATE AFTER DATABASE READ */

    const latest =
      lspVerifiedSocketIdentity(socket);

    const current =
      getAuthorizedSfuChatRoom(roomId);

    if (
      !latest ||
      !current ||
      !socket.connected ||
      lspLife.state !== "ready" ||
      LSP_MAINTENANCE ||
      lspDeletionRunning ||
      latest.uid !== uid ||
      latest.sessionId !== identity.sessionId ||
      latest.authVersion !== identity.authVersion ||
      current.room !== access.room ||
      current.isHost !== access.isHost ||
      current.room.liveStartTs !== liveSession ||
      String(current.room.ownerUid) !== hostUid ||
      lspLoginDeletionBlocked(uid) ||
      lspLoginDeletionBlocked(hostUid) ||
      lspSqlAuthMutationPending.has(uid) ||
      lspSqlAuthMutationPending.has(hostUid)
    ) return null;

    if (
      !current.isHost &&
      !canSocketAccessPrivateRoom(current.room, socket)
    ) return null;

    return {

      access: current,

      actor: {
        uid,
        name: String(actor.name || "Viewer").slice(0,50),
        avatar: normalizeAvatar(actor.avatar),
        verified: actor.verified === true
      },

      host: {
        uid: hostUid,
        name: String(host.name || "Live Host").slice(0,50),
        avatar: normalizeAvatar(host.avatar),
        isFriend: relation.friends === true,
        requested: relation.following === true
      }

    };

  } catch {

    return null;

  }

}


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

/* ==========================================
   SFU LIVE - UNIFIED FRIEND REQUEST
========================================== */

socket.on("sfu:friend:request", (data, ack) => {

  if (typeof ack !== "function") return;

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (!identity) {

    return ack({
      ok: false,
      error: "AUTH_REQUIRED"
    });

  }


  /* Verify real room membership */

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (
    !access ||
    String(access.uid) !== identity.uid
  ) {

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


  /* Target UID always comes from server room state */

  const targetUid = String(
    access.room.ownerUid || ""
  );

  if (
    !targetUid ||
    targetUid === identity.uid
  ) {

    return ack({
      ok: false,
      error: "Invalid host account."
    });

  }


  return lspRunRelationshipAction(

    socket,

    targetUid,

    "request",

    ack

  );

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


socket.on("sfu:voice:request", async (data, ack) => {

  if (typeof ack !== "function") return;

  const accounts =
    await lspReadSfuRoomAccounts(data?.roomId);

  const access = accounts?.access;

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

const name = accounts.actor.name;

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
socket.on("sfu:chat:send", async (data, ack) => {

  if (typeof ack !== "function") return;

  const accounts =
    await lspReadSfuRoomAccounts(data?.roomId);

  const access = accounts?.access;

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

const account = {
  profile: accounts.actor
};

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
/* ==========================================
   UNIFIED LINKED LIVE GIFT CATALOG
   V21F.7C
========================================== */

socket.on("virtual-live:gift:catalog", async (data, ack) => {

  if (typeof ack !== "function") return;

  const fail = error => ack({
    ok: false,
    error
  });

  try {

    const roomId = String(data?.roomId || "");

    function roomValid() {

      return (
        socket.connected &&
        Object.hasOwn(VIRTUAL_LIVE_ROOMS, roomId) &&
        socket.rooms.has(
          virtualLiveChannel(roomId)
        )
      );

    }

    if (!roomValid()) {
      return fail("Room access required.");
    }

    const identity =
      lspVerifiedSocketIdentity(socket);

    const uid = identity?.uid || null;

    const sqlMode =
      lspSqlAccountReadRequested() ||
      lspSqlTransferEnabled();

    let owner = null;
    let authenticated = false;
    let coins = 0;

    /* ======================================
       POSTGRESQL AUTHORITY
    ====================================== */

    if (sqlMode) {

      if (!lspSqlAccountReady()) {
        return fail("Gift service unavailable.");
      }

      owner = await lspReadLinkedLiveOwner(roomId);

      if (uid) {

        const accounts =
          await lspReadSqlGiftAccounts([uid]);

        authenticated = accounts.has(uid);

        if (authenticated) {

          const wallet = await lspRunSqlTransfer(
            service =>
              service.repository.getWallet(uid)
          );

          coins = Number(wallet.coins);

        }

      }

    } else {

      /* LEGACY JSON AUTHORITY */

      const db = loadUsers();

      owner = getLinkedLiveOwner(roomId, db);

      const account = uid ? db[uid] : null;

      authenticated = Boolean(
        uid &&
        account?.profile &&
        !account.profile.accountBlocked
      );

      coins = authenticated
        ? Number(account.profile.coins || 0)
        : 0;

    }

    /* Revalidate after asynchronous SQL reads */

    const latest =
      lspVerifiedSocketIdentity(socket);

    if (

      !roomValid() ||

      (latest?.uid || null) !== uid ||

      latest?.sessionId !== identity?.sessionId ||

      latest?.authVersion !== identity?.authVersion ||

      (uid && lspLoginDeletionBlocked(uid)) ||

      (
        owner &&
        (
          lspLoginDeletionBlocked(owner.uid) ||
          String(
            VIRTUAL_LIVE_ROOMS[roomId]?.ownerUid || ""
          ).trim() !== owner.uid
        )
      ) ||

      !Number.isSafeInteger(coins) ||

      coins < 0

    ) {

      return fail("Session changed.");

    }

    return ack({

      ok: true,

      owner,

      authenticated,

      enabled: Boolean(
        authenticated &&
        owner &&
        owner.uid !== uid &&
        isLinkedLiveActive(roomId)
      ),

      senderUid: authenticated ? uid : null,

      coins,

      gifts: Object.entries(SFU_LIVE_GIFTS)
        .map(([id, gift]) => ({

          id,

          name: gift.name,

          emoji: gift.emoji,

          cost: gift.cost

        }))

    });

  } catch (error) {

    console.error(
      "[LINKED GIFT CATALOG]",
      error.code || error.name
    );

    return fail("Unable to load gifts.");

  }

});


/* ==========================================
   LINKED LIVE - SECURE GIFT TRANSACTION
========================================== */

socket.on("virtual-live:gift:send", async (data, ack) => {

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


if (data?.expectedSenderUid !== uid) {

  return fail(
    "Account changed. Please verify the transaction."
  );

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

  const requestId = String(
  data?.requestId || ""
).toLowerCase();

    if (
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
        .test(requestId)
    ) {
      return fail("Invalid transaction ID.");
    }


    /* ==========================================
   SQL LINKED LIVE GIFT ROUTER
========================================== */

if (lspSqlAccountReadRequested()) {

  if (!lspSqlAccountReady()) {
    return fail("Gift service unavailable.");
  }

  const hostUid = String(
    VIRTUAL_LIVE_ROOMS[roomId]?.ownerUid || ""
  ).trim();

  if (
    !hostUid ||
    hostUid === uid ||
    data.expectedOwnerUid !== hostUid ||
    data.expectedCost !== cost ||
    !isLinkedLiveActive(roomId)
  ) {
    return fail("Gift details changed.");
  }

  const videoId =
    getLinkedLiveState(roomId)?.videoId;

  const accounts = await lspReadSqlGiftAccounts([
    uid,
    hostUid
  ]);

  if (accounts.size !== 2) {
    return fail("Account unavailable.");
  }

  function authorizeRoom() {

    return Boolean(

      socket.rooms.has(
        virtualLiveChannel(roomId)
      ) &&

      String(
        VIRTUAL_LIVE_ROOMS[roomId]?.ownerUid || ""
      ).trim() === hostUid &&

      isLinkedLiveActive(roomId) &&

      getLinkedLiveState(roomId)?.videoId === videoId

    );

  }

  if (!authorizeRoom()) {
    return fail("Livestream session changed.");
  }

  return await lspSendSqlGift(

    socket,

    ack,

    {
      fromUid: uid,
      toUid: hostUid,
      requestId,
      source: "linked-live",
      roomId,
      giftId,
      quantity,
      unitCost: String(gift.cost)
    },

    gift,

    String(
      accounts.get(uid)?.name || "Viewer"
    ).slice(0, 50),

    null,

    authorizeRoom

  );

}

/* LEGACY JSON AUTHORITY */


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


    /* PREVENT DUPLICATE PAYMENT */

const previous = lspFindLegacyGift(
  sp,
  requestId
);

if (previous) {

  if (
    Number(data.expectedCost) !==
      Number(previous.amount)
  ) {
    return fail("Transaction ID already used.");
  }

  return lspReplayLegacyGift(
    ack,
    sp,
    previous,
    {
      fromUid: uid,
      toUid: data.expectedOwnerUid,
      requestId,
      source: "linked-live",
      roomId,
      giftId,
      quantity,
      unitCost: String(gift.cost),
      liveSession: null
    }
  );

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

    const balance = Number(sp.coins ?? 0);

    const received = Number(rp.coinReceived ?? 0);

    const sent = Number(sp.coinSent ?? 0);

    if (
      !Number.isSafeInteger(balance) ||
      balance < cost
    ) {
      return fail("Insufficient diamonds.");
    }

    if (
      !Number.isSafeInteger(received) ||
      received < 0 ||
      !Number.isSafeInteger(received + cost) ||
      !Number.isSafeInteger(sent) ||
      sent < 0 ||
      !Number.isSafeInteger(sent + cost)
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


   sp.linkedGiftReceipts ||= {};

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

    return ack({
  ok: false,
  error: "Gift status unconfirmed.",
  retryWithSameRequestId: true
});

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
socket.on("sfu:gift:balance", async (data, ack) => {

  if (typeof ack !== "function") return;

  const access = getAuthorizedSfuChatRoom(
    data?.roomId
  );

  if (
    !access ||
    access.isHost ||
    !access.room.liveStartTs ||
    getVerifiedTransferUid(socket) !== access.uid
  ) {

    return ack({
      ok: false,
      error: "Viewer access required."
    });

  }

const sqlMode =
  lspSqlAccountReadRequested();

const account = sqlMode

  ? null

  : loadUsers()[access.uid];

if (

  sqlMode

    ? (
        !lspSqlAccountReady() ||
        !lspGetSqlSocialAccount(access.uid)
      )

    : (
        !account?.profile ||
        account.profile.accountBlocked
      )

) {

    return ack({
      ok: false,
      error: "Account unavailable."
    });

  }

  const ownerUid = String(access.room.ownerUid);

  const liveSession = String(
    access.room.liveStartTs
  );

  try {

    const coins = lspSqlTransferEnabled()

      ? Number(
          (
            await lspRunSqlTransfer(
              service =>
                service.repository.getWallet(
                  access.uid
                )
            )
          ).coins
        )

      : Number(account.profile.coins);

    if (
      !Number.isSafeInteger(coins) ||
      coins < 0 ||
      getVerifiedTransferUid(socket) !== access.uid ||
      getAuthorizedSfuChatRoom(data?.roomId)?.room !==
        access.room ||
      String(access.room.liveStartTs) !== liveSession ||
      String(access.room.ownerUid) !== ownerUid
    ) {

      return ack({
        ok: false,
        error: "Wallet unavailable."
      });

    }

    return ack({
      ok: true,
      coins,
      senderUid: access.uid,
      ownerUid,
      liveSession
    });

  } catch {

    return ack({
      ok: false,
      error: "Wallet temporarily unavailable."
    });

  }

});

/* ==========================================
   SFU - GET DAILY SUPPORTERS
========================================== */

socket.on("sfu:supporters:get", async (data, ack) => {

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

const db = lspSqlAccountReadRequested()
  ? null
  : loadUsers();

const profile =
  db?.[access.room.ownerUid]?.profile;

const stats = await lspGetSfuGiftStats(
  access.room,
  profile
);

if (
  getVerifiedTransferUid(socket) !== access.uid ||
  getAuthorizedSfuChatRoom(data?.roomId)?.room !==
    access.room
) {
  return ack({ ok: false });
}

return ack({
  ok: true,
  roomId: access.id,
  dayTs: stats.dayTs,
  supporters: stats.supporters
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



socket.on("sfu:gift:send", async (data, ack) => {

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

if (
  !Number.isSafeInteger(cost) ||
  cost <= 0
) {
  return reply("Invalid combo total.");
}



const requestId = String(
  data?.requestId || ""
).toLowerCase();

if (

  getVerifiedTransferUid(socket) !== access.uid ||

  data?.expectedSenderUid !== access.uid ||

  data?.expectedOwnerUid !== hostUid ||

  data?.expectedCost !== cost ||

  data?.expectedLiveSession !==
    String(room.liveStartTs)

) {

  return reply(
    "Gift details changed. Please verify the transaction."
  );

}

  if (
  !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
    .test(requestId)
) {


    return reply("Invalid transaction ID.");
  }


  /* ==========================================
   AUTHORITATIVE SFU GIFT ROUTER
========================================== */

if (lspSqlAccountReadRequested()) {

  try {

    if (!lspSqlAccountReady()) {
      return reply("Gift service unavailable.");
    }

    const liveSession = String(room.liveStartTs);

    const accounts = await lspReadSqlGiftAccounts([
      access.uid,
      hostUid
    ]);

    if (accounts.size !== 2) {
      return reply("Account unavailable.");
    }

    function authorizeRoom() {

      const current =
        getAuthorizedSfuChatRoom(access.id);

      const host = io.sockets.sockets.get(
        room.broadcasterId
      );

      return Boolean(

        current &&

        !current.isHost &&

        current.uid === access.uid &&

        current.room === room &&

        rooms.get(access.id) === room &&

        String(room.liveStartTs) === liveSession &&

        String(room.ownerUid) === hostUid &&

        host?.connected &&

        lspVerifiedSocketIdentity(host)?.uid === hostUid &&

        (
  lspPkSqlRuntimeReady() ||
  pkMatches.get(access.id)?.phase !== "playing"
)

      );

    }

    if (!authorizeRoom()) {
      return reply("Room or gift session changed.");
    }

    return await lspSendSqlGift(

      socket,

      ack,

      {
        fromUid: access.uid,
        toUid: hostUid,
        requestId,
     source: "sfu",
roomId: access.id,
liveSession,
giftId,
quantity,
unitCost: String(gift.cost),

autoPk: true
      },

      gift,

      String(
        accounts.get(access.uid)?.name || "Viewer"
      ).slice(0, 50),

      room,

      authorizeRoom

    );

  } catch {

    return reply("Gift service unavailable.");

  }

}

/* LEGACY JSON AUTHORITY */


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

  const history = Array.isArray(senderProfile.liveGiftHistory)
    ? senderProfile.liveGiftHistory
    : [];



/* ==========================================
   UNIFIED GIFT REQUEST
========================================== */

const input = {
  fromUid: access.uid,
  toUid: hostUid,
  requestId,
  source: "sfu",
  roomId: access.id,
  liveSession: String(room.liveStartTs),
  giftId,
  quantity,
  unitCost: String(gift.cost)
};

const previous = lspFindLegacyGift(
  senderProfile,
  requestId
);

if (previous) {

  return lspReplayLegacyGift(
    ack,
    senderProfile,
    previous,
    input
  );

}



  const now = Date.now();

  if (now - (socket.data.lastSfuGiftAt || 0) < 1000) {
    return reply("Please wait before sending another gift.");
  }

  
  const balance = Math.floor(Number(senderProfile.coins));

  if (!Number.isSafeInteger(balance) || balance < 0) {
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

const hostWallet = Number(
  hostProfile.coinReceived ?? 0
);

if (
  !Number.isSafeInteger(hostWallet) ||
  hostWallet < 0 ||
  hostWallet > Number.MAX_SAFE_INTEGER - cost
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
senderProfile.coinSent =
  (Number(senderProfile.coinSent) || 0) + cost;

// Host receives gifts into receiving Wallet.
hostProfile.coinReceived = hostWallet + cost;

// IMPORTANT:
// Do NOT increase hostProfile.coins.
// Received gifts belong to the Wallet,
// not the usable diamond balance.


    

const transaction = {
  id: requestId,
  source: "sfu",
  roomId: access.id,
  liveSession: String(room.liveStartTs),

  giftId,
  giftName: gift.name,

  quantity,
  unitCost: gift.cost,
  amount: cost,

  fromUid: access.uid,
  toUid: hostUid,
  ts
};


/* Persistent receipt: do not prune with history */

senderProfile.lspSfuGiftReceipts ||= {};

senderProfile.lspSfuGiftReceipts[requestId] =
  transaction;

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

const donorRecord = {

  uid: String(access.uid),

  name: senderName,

  avatar: String(
    senderProfile.avatar || ""
  ),

  amount:

    (Number(
      dailyEntries[donorIndex]?.amount
    ) || 0) + cost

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
    saveUsers(db);
  } catch (error) {
    console.error("[SFU GIFT SAVE]", error);
   return ack({
  ok: false,
  error: "Gift status unconfirmed.",
  retryWithSameRequestId: true
});
  }

  socket.data.lastSfuGiftAt = now;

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

  ack({
    ok: true,
    transactionId: requestId,
    coins: senderProfile.coins
  });

});





// ======================================
// ACTIVE SCREEN SHARE DIRECTORY
// ======================================

socket.on("w8share:directory:join", async (ack) => {

  if (typeof ack !== "function") return;

  try {

    const identity =
      await lspW8ShareIdentity(socket);

    if (!identity) {

      return ack({
        ok: false,
        error: "Login required."
      });

    }

    const shares = await getW8ActiveShareList();

    const latest =
      await lspW8ShareIdentity(socket);

    if (
      !latest ||
      latest.uid !== identity.uid ||
      latest.sessionId !== identity.sessionId ||
      latest.authVersion !== identity.authVersion
    ) {

      return ack({
        ok: false,
        error: "Session changed."
      });

    }

    socket.join(W8_SHARE_DIRECTORY_ROOM);

    ack({
      ok: true,
      shares
    });

  } catch {

    ack({
      ok: false,
      error: "Directory unavailable."
    });

  }

});



socket.on("w8share:directory:leave", () => {
  socket.leave(W8_SHARE_DIRECTORY_ROOM);
});



  // Người chơi bắt đầu chia sẻ
socket.on("w8share:start", async (_data, ack) => {

    if (typeof ack !== "function") return;

    const identity =
      await lspW8ShareIdentity(socket);

    const uid = identity?.uid;

    if (!uid) {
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
socket.on("w8share:resume", async (data, ack) => {

  if (typeof ack !== "function") return;

  const token = String(data?.token || "");

  const identity =
    await lspW8ShareIdentity(socket);

  const uid = identity?.uid;

  const session = wheel8ScreenShares.get(token);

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
    session.hostUid !== uid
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

function spiritTickUser(user, now) {
  if (!Array.isArray(user.spiritBeasts)) {
    user.spiritBeasts = [];
  }

  let changed = false;
  let earned = 0;

  for (const pet of user.spiritBeasts) {
    if (pet.dead) continue;

    const kind = SPIRIT_TYPES[pet.type];
    if (!kind) continue;

    const deathAt = pet.lastFedAt + SPIRIT_DEATH;

    // Không trả thưởng sau thời điểm lẽ ra đã chết.
    const maxTime = Math.min(now, deathAt);

    while (
      pet.rewardCycles < SPIRIT_MAX_REWARDS &&
      pet.nextRewardAt <= maxTime
    ) {
      const due = pet.nextRewardAt;

      // Phải cho ăn và vệ sinh trong 24 giờ
      // tính tới thời điểm trả thưởng.
const fed =
  pet.lastFedAt <= due &&
  due - pet.lastFedAt <= SPIRIT_FEED;

const clean =
  pet.lastCleanAt <= due &&
  due - pet.lastCleanAt <= SPIRIT_CLEAN;


/* ==========================================
   SPIRIT BEAST - REWARD EVERY 8 HOURS
   90 CYCLES / 30 DAYS
   KEEP ORIGINAL TOTAL REWARD
========================================== */

if (fed && clean) {

  // Tổng thưởng theo chính sách cũ:
  // 30 ngày x thưởng mỗi ngày
  const maxTotalReward = kind.reward * 30;

  const nextCycle = pet.rewardCycles + 1;

  // Phân bổ nguyên kim cương cho 90 chu kỳ
  const previousTarget = Math.floor(
    maxTotalReward * pet.rewardCycles /
    SPIRIT_MAX_REWARDS
  );

  const currentTarget = Math.floor(
    maxTotalReward * nextCycle /
    SPIRIT_MAX_REWARDS
  );

  const plannedReward =
    currentTarget - previousTarget;

  // Không cho vượt tổng thưởng đã quy định
  const alreadyEarned = Math.max(
    0,
    Number(pet.totalEarned || 0)
  );

  const remainingBudget = Math.max(
    0,
    maxTotalReward - alreadyEarned
  );

  const rewardAmount = Math.max(
    0,
    Math.min(plannedReward, remainingBudget)
  );

  if (rewardAmount > 0) {
    earned += rewardAmount;

    pet.totalEarned =
      alreadyEarned + rewardAmount;
  }
}


      pet.rewardCycles++;
      pet.nextRewardAt += SPIRIT_DAY;
      changed = true;
    }

    if (now >= deathAt) {
      pet.dead = true;
      pet.diedAt = deathAt;
      changed = true;
    }
  }


/* ==========================================
   SPIRIT BEAST - AUTO REMOVE DEAD BEASTS
   RELEASE HABITAT SLOTS
========================================== */

// Remove deceased beasts from the active habitat.
// Rewards earned before death remain unchanged.

const originalCount = user.spiritBeasts.length;

user.spiritBeasts = user.spiritBeasts.filter(
  pet => pet && pet.dead !== true
);

const removedCount =
  originalCount - user.spiritBeasts.length;

if (removedCount > 0) {
  changed = true;

  console.log(
    `[SPIRIT] Removed ${removedCount} deceased beast(s).`
  );
}

// Preserve all earned diamonds.
if (earned > 0) {
  user.profile.coins =
    Number(user.profile.coins || 0) + earned;
}

return {
  changed,
  earned,
  removedCount
};

}

function spiritPublicState(user) {
  return {
    balance: Math.floor(Number(user.profile.coins || 0)),
    pets: user.spiritBeasts || [],
    types: SPIRIT_TYPES,
    serverTime: Date.now()
  };
}


/* ==========================================
   SPIRIT BEAST AUTHORITY GUARD
   V21F.9A
========================================== */


/* ==========================================
   SPIRIT SQL RUNTIME BRIDGE V21F.9B
========================================== */

function lspSpiritRuntimeReady() {

  return (

    process.env.LSP_SPIRIT_SQL_ENABLED === "true" &&

    lspSqlAccountReady() &&

    lspSqlLifecycleReady() &&

    lspSqlTransferEnabled() &&

    lspLife.state === "ready" &&

    !LSP_MAINTENANCE &&

    !lspDeletionRunning

  );

}

async function lspRunSqlSpiritMutation(input) {

  if (!lspSpiritRuntimeReady()) {

    throw new Error(
      "SPIRIT_SQL_RUNTIME_NOT_READY"
    );

  }

  return lspRunSqlTransfer(service => {

    const runtime =
      service.repository.spiritRuntime;

    if (!runtime) {

      throw new Error(
        "SPIRIT_RUNTIME_UNAVAILABLE"
      );

    }

    return runtime.execute(input);

  });

}

async function lspReadSqlSpiritOwners() {

  if (!lspSpiritRuntimeReady()) {

    throw new Error(
      "SPIRIT_SQL_RUNTIME_NOT_READY"
    );

  }

  return lspRunSqlTransfer(service => {

    const runtime =
      service.repository.spiritRuntime;

    if (!runtime) {

      throw new Error(
        "SPIRIT_RUNTIME_UNAVAILABLE"
      );

    }

    return runtime.listActiveOwners();

  });

}



/* ==========================================
   SPIRIT SQL API CONTROLLER V21F.9C
========================================== */

function lspSpiritAccountAvailable(uid) {

  return Boolean(

    uid &&
    lspSpiritRuntimeReady() &&
    !lspLoginDeletionBlocked(uid) &&
    !lspSqlAuthMutationPending.has(uid)

  );

}

async function lspHandleSqlSpirit(req, res) {

  res.set("Cache-Control", "no-store");

  const identity = req.auth;
  const uid = identity?.uid;

  const fail = (status, code) =>

    res.status(status).json({
      ok: false,
      code,
      message: "Spirit Beast operation unavailable."
    });

  if (
    !uid ||
    typeof identity.authVersion !== "string"
  ) {
    return fail(401, "AUTH_REQUIRED");
  }

  function sessionValid() {

    const latest = securityAuth.getIdentity(
      req.headers.cookie
    );

    return Boolean(

      lspSpiritAccountAvailable(uid) &&
      !req.aborted &&
      !res.destroyed &&
      latest?.uid === uid &&
      latest.sessionId === identity.sessionId &&
      latest.authVersion === identity.authVersion

    );

  }

  async function authorized(accountUid) {

    if (
      accountUid !== uid ||
      !sessionValid()
    ) return false;

    const accounts =
      await lspReadSqlGiftAccounts([uid]);

    return (

      sessionValid() &&

      accounts.get(uid)?.auth_version ===
        identity.authVersion

    );

  }

  const actions = {

    "/buy": "buy",
    "/care": "care",
    "/release": "release"

  };

  const isRead =
    req.method === "GET" &&
    req.path === "/state";

  const isWrite =
    req.method === "POST" &&
    Object.hasOwn(actions, req.path);

  if (!isRead && !isWrite) {
    return fail(404, "SPIRIT_ROUTE_NOT_FOUND");
  }

  const action = isRead
    ? "tick"
    : actions[req.path];

  const requestId = isRead
    ? crypto.randomUUID()
    : req.body?.requestId;

  if (isWrite) {

    if (
      req.body?.expectedActorUid !== uid ||
      !isLspAllowedOrigin(req.get("origin"))
    ) {
      return fail(403, "IDENTITY_CHANGED");
    }

    if (

      typeof requestId !== "string" ||

      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
        .test(requestId)

    ) {
      return fail(400, "INVALID_REQUEST_ID");
    }

  }

  try {

    const result = await lspRunSqlSpiritMutation({

      uid,
      action,
      requestId,

      type: req.body?.type,
      expectedPrice: req.body?.expectedPrice,

      id: req.body?.id,
      care: req.body?.action,

      assertAuthorized: authorized

    });

    const receipt = result.receipt;

    if (

      receipt.ownerUid !== uid ||
      receipt.requestId !== requestId ||
      receipt.action !== action

    ) {
      throw new Error("INVALID_SPIRIT_RECEIPT");
    }

    if (
      !result.reused &&
      receipt.entries.length
    ) {
      emitCoinUpdate(uid);
    }

    /* Never return an old wallet snapshot
       from a replayed operation. */

    let current = receipt;

    if (result.reused) {

      const fresh =
        await lspRunSqlSpiritMutation({

          uid,

          action: "tick",

          requestId: crypto.randomUUID(),

          assertAuthorized: authorized

        });

      current = fresh.receipt;

      if (
        !fresh.reused &&
        current.entries.length
      ) {
        emitCoinUpdate(uid);
      }

    }

    if (!await authorized(uid)) {
      return fail(401, "SESSION_CHANGED");
    }

    const messages = {

      HABITAT_FULL:
        "Your habitat is full.",

      INSUFFICIENT_BALANCE:
        "Not enough diamonds.",

      BEAST_PRICE_CHANGED:
        "The beast price has changed.",

      BEAST_NOT_FOUND:
        "Spirit beast not found.",

      CARE_COOLDOWN:
        "Please wait before caring again."

    };

    return res.status(
      receipt.ok ? 200 : 409
    ).json({

      ok: receipt.ok,

      confirmed: true,

      requestId,

      reused: result.reused === true,

      viewerUid: uid,

      code: receipt.error || null,

      message: receipt.ok
        ? "Success."
        : messages[receipt.error] ||
          "Operation rejected.",

      remainingMs: receipt.remainingMs || 0,

      balance: Number(current.balance),

      walletRevision: current.walletRevision,

      spiritRevision: current.spiritRevision,

      pets: current.pets,

      types: SPIRIT_TYPES,

      serverTime: current.createdAt

    });

  } catch (error) {

    console.warn(
      "[SQL SPIRIT API]",
      error.code || error.message
    );

    return fail(
      503,
      "SPIRIT_OPERATION_UNCONFIRMED"
    );

  }

}



function lspSpiritSqlRequested() {
  return (
    lspSqlAccountReadRequested() ||
    lspSqlTransferEnabled() ||
    process.env.LSP_SPIRIT_SQL_ENABLED === "true"
  );
}

/* ==========================================
   SPIRIT AUTHORITY ROUTER V21F.9C
========================================== */

app.use("/api/spirit", (req, res, next) => {

  if (!lspSpiritSqlRequested()) {

    if (
      req.get("x-lsp-spirit-runtime") === "sql-v1"
    ) {

      return res.status(503).json({

        ok: false,

        error: "SPIRIT_SQL_NOT_READY"

      });

    }

    return next();

  }

  if (!lspSpiritRuntimeReady()) {

    return res.status(503).json({

      ok: false,

      error: "SPIRIT_SQL_RUNTIME_NOT_READY"

    });

  }

  return spiritAuth(req, res, () => {

    void lspHandleSqlSpirit(req, res)
      .catch(error => {

        console.warn(
          "[SPIRIT ROUTER]",
          error.code || error.name
        );

        if (!res.headersSent) {

          res.status(503).json({
            ok: false,
            error: "SPIRIT_UNAVAILABLE"
          });

        }

      });

  });

});

app.get("/api/spirit/state", spiritAuth, (req, res) => {
  try {
    const db = loadUsers();
    const user = db[req.spiritUid];

    const result = spiritTickUser(user, Date.now());

    if (result.changed) {
      saveUsers(db);
      if (result.earned) emitCoinUpdate(req.spiritUid);
    }

    res.json({
      ok: true,
      ...spiritPublicState(user)
    });

  } catch (error) {
    console.error("[SPIRIT STATE]", error);
    res.status(500).json({
      ok: false,
      message: "Unable to load spirit beasts."
    });
  }
});

app.post("/api/spirit/buy", spiritAuth, (req, res) => {
  try {
    const type = String(req.body?.type || "");
    const kind = SPIRIT_TYPES[type];

    if (!kind) {
      return res.status(400).json({
        ok: false, message: "Invalid beast type."
      });
    }

    const db = loadUsers();
    const user = db[req.spiritUid];

  
const now = Date.now();

// Update rewards and remove deceased beasts.
const tickResult = spiritTickUser(user, now);

// Persist changes even if the purchase is rejected later.
if (tickResult.changed) {
  saveUsers(db);

  if (tickResult.earned > 0) {
    emitCoinUpdate(req.spiritUid);
  }
}

// The habitat now contains only living beasts.
const pets = user.spiritBeasts;


    if (pets.length >= SPIRIT_MAX) {
      return res.status(400).json({
        ok: false, message: "Your habitat is full."
      });
    }

    const balance = Number(user.profile.coins || 0);

    if (!Number.isSafeInteger(balance) ||
        balance < kind.price) {
      return res.status(400).json({
        ok: false, message: "Not enough diamonds."
      });
    }

    user.profile.coins = balance - kind.price;

    pets.push({
      id: crypto.randomUUID(),
      type,
      name: kind.name,
      level: 1,
      createdAt: now,
      lastFedAt: now,
      lastCleanAt: now,
      lastRestAt: now,

// Lần chăm sóc đầu tiên không cần chờ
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

    saveUsers(db);
    emitCoinUpdate(req.spiritUid);

    res.json({
      ok: true,
      message: "Beast purchased successfully.",
      ...spiritPublicState(user)
    });

  } catch (error) {
    console.error("[SPIRIT BUY]", error);
    res.status(500).json({
      ok: false, message: "Purchase failed."
    });
  }
});




/* ==========================================
   SPIRIT BEAST - RELEASE BEAST API
   REMOVE OWNED BEAST / FREE HABITAT SLOT
========================================== */

app.post("/api/spirit/release", spiritAuth, (req, res) => {

  try {

    // Beast ID supplied by the client
    const id = String(req.body?.id || "");

    if (!id || id.length > 128) {
      return res.status(400).json({
        ok: false,
        message: "Invalid beast ID."
      });
    }

    // Get authenticated user from server session
    const uid = req.spiritUid;

    const db = loadUsers();
    const user = db[uid];

    if (!user || !user.profile) {
      return res.status(404).json({
        ok: false,
        message: "Account not found."
      });
    }

    const now = Date.now();

    // Process pending rewards and remove dead beasts
    const tickResult = spiritTickUser(user, now);

    const pets = user.spiritBeasts;

    // Find beast owned by this user
    const index = pets.findIndex(
      pet => pet && pet.id === id
    );

    if (index === -1) {

      if (tickResult.changed) {
        saveUsers(db);

        if (tickResult.earned > 0) {
          emitCoinUpdate(uid);
        }
      }

      return res.status(404).json({
        ok: false,
        message: "Spirit beast not found."
      });
    }

    // Remove ONLY the selected beast
    const [releasedBeast] = pets.splice(index, 1);

    // Save updated user data
    saveUsers(db);

    // Notify balance change only if pending rewards were added
    if (tickResult.earned > 0) {
      emitCoinUpdate(uid);
    }

    console.log(
      "[SPIRIT RELEASE]",
      uid,
      releasedBeast.type,
      releasedBeast.id
    );

    // Return updated state to client
    return res.json({
      ok: true,
      message: "Spirit beast released successfully.",
      ...spiritPublicState(user)
    });

  } catch (error) {

    console.error("[SPIRIT RELEASE]", error);

    return res.status(500).json({
      ok: false,
      message: "Unable to release spirit beast."
    });

  }

});



app.post("/api/spirit/care", spiritAuth, (req, res) => {
  try {
    const id = String(req.body?.id || "");
    const action = String(req.body?.action || "");

    if (!["feed", "clean", "rest"].includes(action)) {
      return res.status(400).json({
        ok: false, message: "Invalid care action."
      });
    }

    const db = loadUsers();
    const user = db[req.spiritUid];
    const now = Date.now();

    const result = spiritTickUser(user, now);
    const pet = user.spiritBeasts.find(p => p.id === id);

    if (!pet) {
      if (result.changed) saveUsers(db);
      if (result.earned) emitCoinUpdate(req.spiritUid);
      return res.status(404).json({
        ok: false, message: "Beast not found."
      });
    }

    if (pet.dead) {
      if (result.changed) saveUsers(db);
      if (result.earned) emitCoinUpdate(req.spiritUid);
      return res.status(400).json({
        ok: false,
        message: "This spirit beast has died."
      });
    }

    const field = {
      feed: "lastFedAt",
      clean: "lastCleanAt",
      rest: "lastRestAt"
    }[action];

    

/* ==========================================
   SPIRIT BEAST - CARE COOLDOWN V2
   First care is immediately available
========================================== */

if (!pet.careActions ||
    typeof pet.careActions !== "object") {
  pet.careActions = {};
}

const lastActionAt = Number(
  pet.careActions[action] || 0
);

const CARE_COOLDOWN = 60 * 60 * 1000;

const remaining =
  CARE_COOLDOWN - (now - lastActionAt);

if (lastActionAt > 0 && remaining > 0) {

  if (result.changed) saveUsers(db);
  if (result.earned) emitCoinUpdate(req.spiritUid);

  return res.status(400).json({
    ok: false,
    code: "CARE_COOLDOWN",
    remainingMs: remaining,

message:
  "Please wait another " +
  Math.ceil(remaining / 60000) +
  " minute(s) before caring for your beast again."

  });
}

// Ghi nhận thời gian thực hiện hành động
pet.careActions[action] = now;

// Cập nhật trạng thái chăm sóc
pet[field] = now;


    saveUsers(db);
    if (result.earned) emitCoinUpdate(req.spiritUid);

    res.json({
      ok: true,
      message: "Care completed.",
      ...spiritPublicState(user)
    });

  } catch (error) {
    console.error("[SPIRIT CARE]", error);
    res.status(500).json({
      ok: false, message: "Care action failed."
    });
  }
});


/* ==========================================
   SQL SPIRIT OFFLINE REWARD WORKER
   V21F.9C
========================================== */

let lspSpiritWorkerRunning = false;

async function lspRunSpiritRewardWorker() {

  if (
    lspSpiritWorkerRunning ||
    !lspSpiritRuntimeReady()
  ) return;

  lspSpiritWorkerRunning = true;

  try {

    const owners =
      await lspReadSqlSpiritOwners();


      if (!owners.length) return;


    const accounts =
      await lspReadSqlGiftAccounts(owners);

    for (const uid of owners) {

      if (!lspSpiritRuntimeReady()) break;

      if (
        !accounts.has(uid) ||
        !lspSpiritAccountAvailable(uid)
      ) continue;

      async function authorized(accountUid) {

        if (

          accountUid !== uid ||

          !lspSpiritAccountAvailable(uid)

        ) return false;

        const latest =
          await lspReadSqlGiftAccounts([uid]);

        return (

          latest.has(uid) &&

          lspSpiritAccountAvailable(uid)

        );

      }

      try {

        const result =
          await lspRunSqlSpiritMutation({

            uid,

            action: "tick",

            requestId: crypto.randomUUID(),

            assertAuthorized: authorized

          });

        const receipt = result.receipt;

        if (

          !result.reused &&

          receipt.entries.length

        ) {

          emitCoinUpdate(uid);

        }

      } catch (error) {

        console.warn(

          "[SPIRIT WORKER ACCOUNT]",

          error.code || error.message

        );

      }

    }

  } catch (error) {

    console.warn(

      "[SPIRIT SQL WORKER]",

      error.code || error.message

    );

  } finally {

    lspSpiritWorkerRunning = false;

  }

}

const lspSpiritRewardTimer = setInterval(

  () => void lspRunSpiritRewardWorker(),

  60000

);

lspSpiritRewardTimer.unref();


// SPIRIT BEAST — SAFE BACKGROUND WORKER

setInterval(() => {

  if (
    LSP_MAINTENANCE ||
    lspSpiritSqlRequested() ||
    lspLife.state !== "ready" ||
    lspDeletionRunning
  ) {
    return;
  }

  try {
    const db = loadUsers();
    let changed = false;
    const credited = [];

    for (const [uid, user] of Object.entries(db)) {
      if (!user?.profile ||
          !Array.isArray(user.spiritBeasts)) continue;

      const result = spiritTickUser(user, Date.now());

      if (result.changed) changed = true;
      if (result.earned) credited.push(uid);
    }

    if (changed) {
      saveUsers(db);

      for (const uid of credited) {
        emitCoinUpdate(uid);
      }
    }

  } catch (error) {
    console.error("[SPIRIT ENGINE]", error);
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

/* ==========================================
   LINKED LIVE SQL OWNER PROVIDER
   V21F.7C
========================================== */

async function lspReadLinkedLiveOwner(roomId) {

  if (!Object.hasOwn(VIRTUAL_LIVE_ROOMS, roomId)) {
    return null;
  }

  if (!lspSqlAccountReadRequested()) {
    return getLinkedLiveOwner(roomId);
  }

  if (!lspSqlAccountReady()) {
    throw new Error("LINKED_LIVE_SQL_NOT_READY");
  }

  const uid = String(
    VIRTUAL_LIVE_ROOMS[roomId].ownerUid || ""
  ).trim();

  if (
    !lspValidLoginUid(uid) ||
    lspLoginDeletionBlocked(uid) ||
    lspSqlAuthMutationPending.has(uid)
  ) {
    return null;
  }

  const accounts =
    await lspReadSqlGiftAccounts([uid]);

  const account = accounts.get(uid);

  if (
    !account ||
    lspLoginDeletionBlocked(uid) ||
    lspSqlAuthMutationPending.has(uid) ||
    String(
      VIRTUAL_LIVE_ROOMS[roomId]?.ownerUid || ""
    ).trim() !== uid
  ) {
    return null;
  }

  return {

    uid,

    name: account.name || "User",

    avatar: normalizeAvatar(account.avatar),

    verified: account.verified === true

  };

}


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

return await response.json();

  } finally { lspDeletionAsyncInFlight--; }
}

async function refreshYoutube3() {

  if (lspLife.state === "draining") {
  return yt3State;
}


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

  if (lspLife.state === "draining") {
  return yt2State;
}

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

  if (lspLife.state === "draining") {
  return yt1State;
}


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

let linkedOwner;

try {

  linkedOwner =
    await lspReadLinkedLiveOwner(roomId);

} catch (error) {

  return res.status(503).json({

    error: "LINKED_LIVE_OWNER_UNAVAILABLE"

  });

}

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


/* ==========================================
   LIVESTREAM PRO
   SOCKET TRAFFIC MONITOR V1.3
========================================== */

function lspSocketTrafficStats() {

  const result = {

    connected: 0,

    websocket: 0,

    polling: 0,

    other: 0,

    notWritable: 0,

    queueKnown: 0,

    queuedPackets: 0,

    maxQueuedPackets: 0,

    congestedSockets: 0

  };

  for (
    const client
    of io.sockets.sockets.values()
  ) {

    if (!client.connected) continue;

    result.connected++;

    const transport =
      client.conn?.transport;


    /* TRANSPORT TYPE */

    if (transport?.name === "websocket") {

      result.websocket++;

    } else if (
      transport?.name === "polling"
    ) {

      result.polling++;

    } else {

      result.other++;

    }


    /* WRITABLE STATUS */

    if (transport?.writable === false) {

      result.notWritable++;

    }


    /* ENGINE.IO WRITE BUFFER */

    const queue =
      client.conn?.writeBuffer;

    if (!Array.isArray(queue)) continue;

    result.queueKnown++;

    result.queuedPackets += queue.length;

    result.maxQueuedPackets = Math.max(

      result.maxQueuedPackets,

      queue.length

    );

    if (queue.length >= 50) {

      result.congestedSockets++;

    }

  }

  return result;

}


/* ==========================================
   LIVESTREAM PRO
   GRACEFUL SHUTDOWN ENGINE V1.7
========================================== */

function lspPendingWork() {

  return {

    http:
      lspLife.httpActive,

    asyncJobs:
      lspDeletionAsyncInFlight,

    uploads:
      lspUploadJobs.size,

    deletion:
      lspDeletionRunning,

    r2Cleanup:
      lspR2CleanupBusy

  };

}


/* ==========================================
   CHECK ACTIVE WORK
========================================== */

function lspDrainIdle() {

  const work = lspPendingWork();

  return Object.values(work)

    .every(value => !value);

}


/* ==========================================
   CONTROLLED SHUTDOWN
========================================== */

function lspShutdown(signal) {

  // Prevent duplicate shutdown handlers.

  if (lspLife.state === "draining") {

    return;

  }


  lspLife.state = "draining";

  stopSqlSessionProvider();
  stopSqlSocialProvider();

/* Stop accepting new wallet shadow reads */

void lspRuntimeWalletShadow?.close()
  .catch(() => {});

  lspLifeLog("DRAIN_START", {

    signal,

    ...lspPendingWork()

  });


  let closing = false;

  let transportClosed = false;

  let finished = false;

let writerPoolClosing = false;
let writerPoolClosed = false;

let accountPoolsClosing = false;

let accountPoolsClosed = false;
  /* MAXIMUM SHUTDOWN DEADLINE */

  const deadline = setTimeout(

    () => finish(
      1,
      "DRAIN_TIMEOUT"
    ),

    25000

  );


  /* CHECK ACTIVE REQUESTS */

  const poll = setInterval(
    check,
    250
  );


  /* ==========================================
     FINISH PROCESS
  ========================================== */

  function finish(code, event) {

    if (finished) return;

    finished = true;

    clearTimeout(deadline);

    clearInterval(poll);

    lspLifeLog(

      event,

      lspPendingWork()

    );

    process.exit(code);

  }


  /* ==========================================
     WAIT FOR ACTIVE TASKS
  ========================================== */

function check() {

  if (!lspDrainIdle()) return;

  /* ==========================================
   CLOSE ACCOUNT SQL CONNECTION POOLS
========================================== */

if (

(
  lspSqlAuthWriter ||
  lspSqlRegistration ||
  lspSqlLifecycleWriter ||
lspSqlSocialWriter ||
lspSqlContentWriter
) &&

  !accountPoolsClosed

) {

  if (!accountPoolsClosing) {

    accountPoolsClosing = true;

void Promise.all([

  lspSqlAuthWriter?.close(),

  lspSqlRegistration?.close(),

  lspSqlLifecycleWriter?.close(),

 lspSqlSocialWriter?.close(),

lspSqlContentWriter?.close()

])

      .then(() => {

        accountPoolsClosed = true;

      })

      .catch(() => {

        finish(
          1,
          "ACCOUNT_POOL_CLOSE_FAILED"
        );

      });

  }

  return;

}

  /* ======================================
     WAIT FOR SQL TRANSACTIONS
     BEFORE CLOSING WRITER POOL
  ====================================== */

  if (
    lspRuntimeTransferService &&
    !writerPoolClosed
  ) {

    if (!writerPoolClosing) {

      writerPoolClosing = true;

      void lspRuntimeTransferService

        .repository

        .close()

        .then(() => {

          writerPoolClosed = true;

        })

        .catch(() => {

          finish(
            1,
            "WRITER_POOL_CLOSE_FAILED"
          );

        });

    }

    return;

  }


    /* CLOSE SOCKET.IO AND HTTP SERVER */

    if (!closing) {

      closing = true;

      try {

        Promise.resolve(

          io.close(error => {

            if (

              error &&

              error.code !==
                "ERR_SERVER_NOT_RUNNING"

            ) {

              return finish(
                1,
                "CLOSE_FAILED"
              );

            }

            transportClosed = true;

          })

        ).catch(() => {

          finish(
            1,
            "CLOSE_FAILED"
          );

        });

      } catch {

        finish(
          1,
          "CLOSE_FAILED"
        );

      }

      return;

    }


    /* VERIFY BEFORE EXIT */

    if (transportClosed) {

      finish(
        0,
        "DRAIN_COMPLETE"
      );

    }

  }


  check();

}


/* ==========================================
   RENDER RESTART SIGNALS
========================================== */

process.on("SIGTERM", () => {

  lspShutdown("SIGTERM");

});


process.on("SIGINT", () => {

  lspShutdown("SIGINT");

});



const PORT = process.env.PORT || 3000;

server.listen(PORT, async () => {

  if (lspLife.state === "draining") {

  return;

}


/* ==========================================
   ACCOUNT RUNTIME STARTUP
========================================== */

try {


  /* POSTGRESQL STARTUP PREFLIGHT V21F.11E.2 */

if (
  process.env.LSP_WALLET_AUTHORITY === "POSTGRESQL"
) {

  const authority = lspWalletAuthority.status();

  if (
    !authority.sqlAuthoritative ||
    !authority.cutoverReady ||
    !authority.runtimeWriterEnabled
  ) {
    throw new Error(
      "SQL_STARTUP_AUTHORITY_NOT_READY"
    );
  }

  const backup = require("./lsp-pg-backup");
  const database = require("./lsp-database");

  const client = await database.getPool().connect();

  try {

    await client.query(
      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    const manifest =
      await backup.selectBackupManifest(client);

    if (
      backup.minimumManifest() < 10 ||
      manifest < 10
    ) {
      throw new Error(
        "SQL_STARTUP_MANIFEST_NOT_READY"
      );
    }

    await backup.fingerprint(client, manifest);

    await client.query("ROLLBACK");

    lspLifeLog(
      "SQL_DATABASE_PREFLIGHT_OK",
      { manifest }
    );

  } finally {

    client.release(true);

  }

}


  await startSqlSessionProvider();

  await startSqlSocialProvider();



  if (LSP_PROFILE_SQL_READ_ENABLED) {

    await lspProfileProvider.initialize();

  }

  if (lspLife.state === "draining") {

    stopSqlSessionProvider();

    stopSqlSocialProvider();
    return;

  }

} catch (error) {

  console.error(

    "[ACCOUNT RUNTIME STARTUP FAILED]",

    error.code || error.name

  );

  stopSqlSessionProvider();
  stopSqlSocialProvider();

  lspShutdown("ACCOUNT_RUNTIME_STARTUP_FAILED");

  return;

}




  console.log(
    `Server running on http://localhost:${PORT}`
  );


  /* ========================================
     DATABASE BACKUP SERVICE
  ======================================== */

  /* ==========================================
   START PERFORMANCE ENGINE V1.0
========================================== */

lspPerformance.start(
  () => io.sockets.sockets.size
);



/* ==========================================
   START MEMORY CLEANUP V1.1
========================================== */

setInterval(() => {

  const removed = lspSweepTransientMemory();

  console.log("[LSP MEMORY V1.1]", JSON.stringify({

    removed,

    maps: {

      adminAttempts:
        lspAdminAttempts.size,

      adminSessions:
        lspAdminSessions.size,

      paymentAttempts:
        pgCreateAttempts.size,

      transferAttempts:
        transferSecurityAttempts.size,

      activeUsers:
        activeUsers.size,

      rooms:
        rooms.size,

      roomReservations:
        autoRoomReservations.size,

      voiceRooms:
        sfuVoiceRooms.size,

      pkInviteEntries:
        pkInvites.size,

      pkMatchEntries:
        pkMatches.size,

      inboxUsers:
        userInbox.size,

      pushUsers:
        pushSubs.size

    }

  }));

}, 60000).unref();

console.log(
  "[LSP MEMORY V1.1] ENABLED"
);

console.log(
  "[LSP DATABASE I/O V1.2] OPTIMIZED"
);


/* ==========================================
   START SOCKET TRAFFIC MONITOR V1.3
========================================== */

setInterval(() => {

  const lobby = {

    requests:
      lspLobbyRefreshRequests,

    merged:
      lspLobbyRefreshMerged

  };

  lspLobbyRefreshRequests = 0;

  lspLobbyRefreshMerged = 0;

  console.log(

    "[LSP SOCKET V1.3]",

    JSON.stringify({

      ...lspSocketTrafficStats(),

      lobby

    })

  );

}, 60000).unref();


console.log(
  "[LSP SOCKET V1.3] ENABLED"
);

/* ==========================================
   BACKGROUND TASK OPTIMIZATION V1.4
========================================== */

console.log(
  "[LSP BACKGROUND V1.4] OPTIMIZED"
);


/* ==========================================
   START MEDIA UPLOAD MONITOR V1.5
========================================== */

setInterval(() => {

  console.log(

    "[LSP UPLOAD V1.5]",

    JSON.stringify(

      lspUploadStats()

    )

  );

}, 60000).unref();


console.log(

  "[LSP UPLOAD V1.5] ENABLED"

);

/* ==========================================
   START CONNECTION MONITOR V1.6
========================================== */

setInterval(() => {

  console.log(

    "[LSP CONNECTION V1.6]",

    JSON.stringify({

      ...lspConnectionCounters,

      connected:
        io.sockets.sockets.size

    })

  );

}, 60000).unref();


console.log(

  "[LSP CONNECTION V1.6] ENABLED"

);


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


  /* ==========================================
     LSP LIFECYCLE READY V1.7
  ========================================== */

  /* ==========================================
   SQL PK RECOVERY BEFORE SERVER READY
========================================== */

if (lspSqlTransferEnabled()) {

  try {

   /* ==========================================
   PRODUCTION GAME RECOVERY GATE
   V21F.10C.1
========================================== */

const recovery =
  getRuntimeTransferService()
    .repository.gameRecovery;

if (!recovery) {

  throw new Error(
    "GAME_RECOVERY_READER_UNAVAILABLE"
  );

}


/* DTP RECOVERY BEFORE SERVER READY */

if (

  !LSP_MAINTENANCE &&

  process.env.LSP_DTP_SQL_ENABLED === "true"

) {

  const runtime =
    getRuntimeTransferService()
      .repository.dtpRuntime;

  lspDtpSqlService =
    require("./lsp-dtp-round-service")
      .createDtpRoundService(

        runtime,

        process.env.LSP_DTP_RESULT_SECRET

      );

  await lspDtpSqlService.recoverExisting();

}


const report = await recovery.assertClear();

lspLifeLog(
  "GAME_RECOVERY_CLEAR",
  report
);

await lspRecoverSqlPkRounds();

  } catch (error) {

    lspLifeLog("SQL_RECOVERY_FAILED", {

      code: error.code || error.name

    });

    process.exit(1);

  }

}


  lspLife.state = "ready";


  lspLifeLog("READY", {

    maintenance:
      LSP_MAINTENANCE

  });


/* ==========================================
   CRASH & LIFECYCLE MONITOR V1.7.1
========================================== */

setInterval(() => {

  lspLifeLog("STATUS", {

    state:
      lspLife.state,

    ...lspPendingWork(),

    youtubeChecks:

      Number(Boolean(yt1Checking)) +

      Number(Boolean(yt2Checking)) +

      Number(Boolean(yt3Checking))

  });

}, 60000).unref();

});


// ⏱ kiểm tra gian hết hạn mỗi 60 giây
setInterval(()=>{
  try{
    cleanupExpiredBooths();
  }catch(e){
    console.error("cleanupExpiredBooths error", e);
  }
}, 60 * 1000);





/* ==========================================
   POSTGRESQL AUTOMATIC BACKUP V3.0H.7
========================================== */

if (
  process.env.LSP_PG_BACKUP_ENABLED === "true"
) {

  require(
    "./lsp-pg-backup-scheduler"
  ).start();

}
