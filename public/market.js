

/* ==========================================
   LSP MARKET I18N V1.0J
========================================== */

function lspMarketT(key, fallback, params = {}) {

  let value = fallback;

  try {

    if (typeof window.LSPi18n?.t === "function") {

      const translated =
        window.LSPi18n.t(
          key,
          params,
          fallback
        );

      if (
        typeof translated === "string" &&
        translated &&
        translated !== key
      ) {

        value = translated;

      }

    }

  } catch (_) {}

  return String(value).replace(
    /\{([a-zA-Z0-9_]+)\}/g,
    (all, name) =>
      Object.hasOwn(params, name)
        ? String(params[name])
        : all
  );

}

// 🔔 SOCKET AUTH + FORCE LOGOUT (MARKET)
let socket = null;

const floor = document.getElementById("marketFloor");


let lspMarketModalRefresh = null;

function showModal(options) {

  const getOptions =
    typeof options === "function"
      ? options
      : () => options;

  const {
    confirm = false
  } = getOptions();
  return new Promise(resolve => {
    const modal = document.getElementById("lpModal");
    const titleEl = document.getElementById("lpModalTitle");
    const contentEl = document.getElementById("lpModalContent");
    const okBtn = document.getElementById("lpModalOk");
    const cancelBtn = document.getElementById("lpModalCancel");

    function renderModalText() {

      const {
        title = lspMarketT(
          "market.v10j.notification",
          "Notification"
        ),
        content = ""
      } = getOptions();

      titleEl.textContent = String(title);
      contentEl.innerHTML = String(content);

    }

    renderModalText();

    lspMarketModalRefresh = renderModalText;

    cancelBtn.classList.toggle("hidden", !confirm);

    modal.classList.remove("hidden");

    okBtn.onclick = () => {
      modal.classList.add("hidden");
      lspMarketModalRefresh = null;
      resolve(true);
    };

    cancelBtn.onclick = () => {
      modal.classList.add("hidden");
      lspMarketModalRefresh = null;
      resolve(false);
    };
  });
}




let booths = []; // sẽ load từ server
/* ===== STATE MODAL ===== */
let currentBoothId = null;
let selectedPlan = { days: 7, price: 1000 };
let rentMode = "rent"; // "rent" | "extend"
const BOOTHS_PER_TAB = 8;
let currentTab = 0;
// ===== MOBILE SWIPE TAB =====
let touchStartX = 0;
let touchEndX = 0;

const PRICE_PER_DAY = 150; // 💎 / ngày (tuỳ bạn chỉnh)


function goToTab(tabIndex){
  const totalTabs = Math.ceil(booths.length / BOOTHS_PER_TAB);
  if(totalTabs === 0) return;

  let target = tabIndex;

  // 🔁 VÒNG TRÒN
  if(tabIndex < 0) target = totalTabs - 1;
  if(tabIndex >= totalTabs) target = 0;

  const direction =
    target === 0 && currentTab === totalTabs - 1
      ? "left"   // cuối → đầu
      : target === totalTabs - 1 && currentTab === 0
        ? "right" // đầu → cuối
        : target > currentTab
          ? "left"
          : "right";

  // 🎞 animation
  floor.classList.add(
    direction === "left"
      ? "market-slide-left"
      : "market-slide-right"
  );

  setTimeout(()=>{
    currentTab = target;
    renderMarket();

    floor.classList.remove("market-slide-left", "market-slide-right");
  }, 200);
}






function daysLeft(ts){
  return Math.ceil((ts - Date.now()) / (24*60*60*1000));
}


/* ==========================================
   MARKET - XÁC THỰC ADMIN BẰNG MẬT KHẨU
========================================== */

let marketAdminVerified = false;

function isAdmin() {
  return marketAdminVerified;
}

async function checkMarketAdminSession() {
  let authorized = false;

  try {
    const response = await fetch(
      "/api/admin/auth/status",
      {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      }
    );

    const data = await response.json();

    authorized = response.ok && data.ok === true;

  } catch (error) {
    console.error("Market admin session:", error);
  }

  const changed = marketAdminVerified !== authorized;

  marketAdminVerified = authorized;

  if (changed && booths.length > 0) {
    renderMarket();
  }

  return authorized;
}


function updateRentCoin(){
  const me = JSON.parse(localStorage.getItem("user_profile"));
  const coin = me?.coins ?? 0;

  const el = document.getElementById("rentCoinVal");
  if(el){
    el.textContent = coin.toLocaleString("en-US");
  }
}


function checkRentAffordable(){
  const me = JSON.parse(localStorage.getItem("user_profile"));
  const coin = me?.coins ?? 0;

  const btn = document.getElementById("confirmRent");
  const topupBtn = document.getElementById("btnTopupCoin");
  if(!btn) return;

  // 🔴 tô đỏ giá nếu thiếu
  if(priceVal){
    if(selectedPlan.price > coin){
      priceVal.classList.add("rent-price-over");
    }else{
      priceVal.classList.remove("rent-price-over");
    }
  }

  if(selectedPlan.trial){
  btn.disabled = false;
  btn.classList.remove("disabled");
  btn.textContent = lspMarketT("market.v10j.startTrial", "Start Trial");
  if(topupBtn) topupBtn.classList.add("hidden");
  priceVal.classList.remove("rent-price-over");
  return;
}


  if(selectedPlan.price > coin){
    btn.disabled = true;
    btn.classList.add("disabled");
    btn.textContent = lspMarketT("market.v10j.insufficientDiamonds", "Insufficient Diamonds");

    if(topupBtn){
      topupBtn.classList.remove("hidden");
    }

  }else{
    btn.disabled = false;
    btn.classList.remove("disabled");
    btn.textContent = lspMarketT("market.v10j.rent", "Rent");

    if(topupBtn){
      topupBtn.classList.add("hidden");
    }
  }
}





async function loadMarketFromServer(){
  try{
    const res = await fetch("/api/market");
    const data = await res.json();
    if(!data.ok) return;

    const market = data.market || {};

    // xác định số gian (tối thiểu 12)
    const totalSlots = Math.max(12, Object.keys(market).length);

    booths = Array.from({ length: totalSlots }, (_, i)=>{
      const id = i + 1;
      const booth = market[id];

      if(!booth){
        return { id, owner: null };
      }

      return {
        id,
        owner: {
          uid: booth.ownerUid,
          name: booth.name,
          logo: booth.logo,
          expireAt: booth.expireAt,
marketState: booth.marketState,
locked: booth.locked
        }
      };
    });

    renderMarket();
  }catch(e){
    console.error("Load market failed", e);
  }
}




function sortBoothsSmart(list){
  const me = JSON.parse(localStorage.getItem("user_profile"));
  const myUid = me?.uid;

  return [...list].sort((a,b)=>{
    // Gian trống luôn xuống cuối
    if(!a.owner && b.owner) return 1;
    if(a.owner && !b.owner) return -1;
    if(!a.owner && !b.owner) return 0;

    // 1) Gian của tôi lên đầu
    const aMine = a.owner.uid === myUid;
    const bMine = b.owner.uid === myUid;
    if(aMine !== bMine) return aMine ? -1 : 1;

    // 2) Sắp hết hạn lên trước
    const aDL = a.owner.expireAt ? daysLeft(a.owner.expireAt) : Infinity;
    const bDL = b.owner.expireAt ? daysLeft(b.owner.expireAt) : Infinity;

    const aUrgent = aDL <= 3;
    const bUrgent = bDL <= 3;
    if(aUrgent !== bUrgent) return aUrgent ? -1 : 1;

    // 3) Càng gần hết hạn càng lên trước
    return aDL - bDL;
  });
}


function renderMarketTabs(totalBooths){
  const tabWrapId = "marketTabs";
  let wrap = document.getElementById(tabWrapId);

  if(!wrap){
    wrap = document.createElement("div");
    wrap.id = tabWrapId;
    wrap.className = "market-tabs";
    floor.parentNode.insertBefore(wrap, floor);
  }

  wrap.innerHTML = "";

  const totalTabs = Math.ceil(totalBooths / BOOTHS_PER_TAB);

  for(let i = 0; i < totalTabs; i++){
    const btn = document.createElement("button");
    btn.className = "market-tab" + (i === currentTab ? " active" : "");

btn.textContent =
  `${i * BOOTHS_PER_TAB + 1} – ${Math.min(
    (i + 1) * BOOTHS_PER_TAB,
    totalBooths
  )}`;

    btn.onclick = ()=>{
      currentTab = i;
      renderMarket();
    };

    wrap.appendChild(btn);
  }
}



function escapeMarketHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]
  );
}



/* ===== RENDER ===== */
function renderMarket(){
  floor.innerHTML = "";

  const sorted = sortBoothsSmart(booths);

  // 🔹 render tab bar
  renderMarketTabs(sorted.length);

  // 🔹 cắt danh sách theo tab
  const start = currentTab * BOOTHS_PER_TAB;
  const end = start + BOOTHS_PER_TAB;
  const pageBooths = sorted.slice(start, end);

  pageBooths.forEach(b=>{


    const div = document.createElement("div");


if (!b.owner) {
  div.className = "booth empty";

  div.innerHTML = `
    <div class="booth-card-content">

      <div class="booth-index">
        ${String(b.id).padStart(2, "0")}
      </div>

      <div class="booth-plus">+</div>

     <div class="booth-text">${escapeMarketHtml(lspMarketT("market.v10j.rent", "Rent"))}</div>

      <div class="booth-hint">
        ${escapeMarketHtml(lspMarketT("market.v10j.createSpace", "Create your own space"))}
      </div>

    </div>
  `;

  div.onclick = () => rentBooth(b.id);
}


    else{

  const me = JSON.parse(localStorage.getItem("user_profile"));
  const isMine = me && b.owner.uid === me.uid;

  let expireBadge = "";
if (b.owner.marketState === "expired") {

  expireBadge = `
    <div class="booth-expire-badge danger">
      ${escapeMarketHtml(lspMarketT("market.v10j.expired", "EXPIRED"))}
    </div>
  `;

} else if (b.owner.marketState === "invalid") {

  expireBadge = `
    <div class="booth-expire-badge danger">
      ${escapeMarketHtml(lspMarketT("market.v10j.underReviewUpper", "UNDER REVIEW"))}
    </div>
  `;

} else if(b.owner.expireAt){

  const d = daysLeft(b.owner.expireAt);
    if(d <= 1){
      expireBadge = `<div class="booth-expire-badge danger">${escapeMarketHtml(lspMarketT("market.v10j.expiringSoon", "EXPIRING SOON"))}</div>`;
    }else if(d <= 3){
      expireBadge = `<div class="booth-expire-badge">${escapeMarketHtml(lspMarketT("market.v10j.nearExpiry", "NEAR EXPIRY"))}</div>`;
    }
  }

const admin = isAdmin();

let adminControls = "";


if (admin) {
  adminControls = `
    <div class="booth-admin">

      <button
        type="button"
        onclick="event.stopPropagation(); toggleLock(
          ${b.id},
          ${b.owner.locked ? "false" : "true"}
        )"
      >
        ${b.owner.locked ? lspMarketT("market.v10j.unlock", "Unlock") : lspMarketT("market.v10j.lock", "Lock")}
      </button>

      <button
        type="button"
        onclick="event.stopPropagation(); revokeBooth(${b.id})"
      >
            ${escapeMarketHtml(lspMarketT("market.v10j.revoke", "Revoke"))}
      </button>

    </div>
  `;
}


div.className =
  "booth" +
  (isMine ? " booth-mine" : "") +
  (b.owner.locked && !isAdmin() ? " booth-locked" : "");




const boothName = escapeMarketHtml(
  b.owner.name || lspMarketT("market.v10j.shop", "Shop")
);

const boothLogo = escapeMarketHtml(
  b.owner.logo || ""
);

const boothStatus = b.owner.locked
  ? lspMarketT("market.v10j.temporarilyLocked", "Temporarily Locked")
  : b.owner.marketState === "expired"
    ? lspMarketT("market.v10j.existingOrdersOnly", "Existing Orders Only")
    : b.owner.marketState === "invalid"
      ? lspMarketT("market.v10j.underReview", "Under Review")
      : isMine
        ? lspMarketT("market.v10j.yourBooth", "Your Booth")
        : lspMarketT("market.v10j.tapVisit", "Tap to Visit");

div.innerHTML = `
  ${isMine ? `
    <div class="booth-mine-badge">
          ${escapeMarketHtml(lspMarketT("market.v10j.mine", "MINE"))}
    </div>
  ` : ""}

  ${expireBadge}
  ${adminControls}

  <div class="booth-card-content">

    <div class="booth-index">
      ${String(b.id).padStart(2, "0")}
    </div>

    <div class="booth-logo-shell">

      <span class="booth-placeholder">LP</span>

      ${boothLogo ? `
        <img
          class="booth-logo"
          src="${boothLogo}"
          alt=""
          loading="lazy"
          onerror="this.remove()"
        >
      ` : ""}

    </div>

    <div class="booth-name"
         title="${boothName}">
      ${boothName}
    </div>

    <div class="booth-hint">
      ${escapeMarketHtml(boothStatus)}
    </div>

  </div>
`;


// nếu bị khoá → không cho click
if (!b.owner.locked || isAdmin()) {
  div.onclick = ()=> openBooth(b.id);
} else {
div.onclick = () => showModal(() => ({

  title: lspMarketT("market.v10j.boothLocked", "Booth Locked"),

  content:
    lspMarketT("market.v10j.lockedByAdmin", "This booth has been locked by an administrator.")

}));
}




}


    floor.appendChild(div);
  });

   updateMarketStats();
}


function enableMarketSwipe(){
  // chỉ bật cho thiết bị cảm ứng
  if(!("ontouchstart" in window)) return;

  floor.addEventListener("touchstart", e=>{
    // ❌ không swipe khi đang mở modal
    if(!document.getElementById("rentBackdrop").classList.contains("hidden")) return;
    if(!document.getElementById("lpModal").classList.contains("hidden")) return;

    touchStartX = e.changedTouches[0].screenX;
  }, { passive:true });

  floor.addEventListener("touchend", e=>{
    touchEndX = e.changedTouches[0].screenX;
    handleMarketSwipe();
  }, { passive:true });
}

function handleMarketSwipe(){
  const delta = touchEndX - touchStartX;

  // cần vuốt đủ xa để tránh chạm nhầm
  if(Math.abs(delta) < 60) return;

  if(delta < 0){
    // 👉 vuốt trái → tab kế
    goToTab(currentTab + 1);
  }else{
    // 👈 vuốt phải → tab trước
    goToTab(currentTab - 1);
  }
}







/* ==========================================
   MARKET STATISTICS - ENGLISH
========================================== */

function updateMarketStats() {

  const total = booths.length;

  const active = booths.filter(b => b.owner).length;

  const empty = total - active;

  const el = document.getElementById("marketStats");

  if (el) {

    el.textContent =
  lspMarketT("market.v10j.marketStats", "{active} occupied · {empty} available", { active, empty });

  }

}


/* ===== OPEN RENT MODAL ===== */
function rentBooth(id){
  const me = JSON.parse(localStorage.getItem("user_profile"));

  // 🔒 Ẩn gói dùng thử nếu đã sử dụng
  const trialOpt = document.querySelector('.rent-option[data-trial="true"]');
  if(trialOpt){
  if(me?.hasUsedTrial === true){
    trialOpt.style.display = "none";
  }else{
    trialOpt.style.display = "";
  }
}



  if(!me || !me.uid){
showModal(() => ({

  title: lspMarketT("market.v10j.signInRequired", "Sign In Required"),

  content:
    lspMarketT("market.v10j.pleaseSignIn", "Please sign in to use this feature.")

}));

    return;
  }

  // 🔒 đã có gian thì không cho thuê thêm
  const alreadyHaveBooth = booths.some(
    b => b.owner && b.owner.uid === me.uid
  );


 if(alreadyHaveBooth){
showModal(() => ({

  title: lspMarketT("market.v10j.rentalLimit", "Rental Limit Reached"),

  content:
    lspMarketT("market.v10j.oneBoothOnly", "You can only rent one booth at a time.")

}));
  return;
}


  rentMode = "rent";
  currentBoothId = id;
  document.getElementById("rentBoothId").textContent = id;
  document.getElementById("rentBackdrop").classList.remove("hidden");

  // 💎 cập nhật số dư kim cương trong modal
  updateRentCoin();
  checkRentAffordable();


// reset gói mặc định
selectedPlan = { days: 7, price: 1000 };

if(range){
  range.value = 7;
  daysVal.textContent = 7;
  priceVal.textContent = "1,000";
}

document.querySelectorAll(".rent-option")
  .forEach(o=>o.classList.remove("active"));

document
  .querySelector('.rent-option[data-days="7"]')
  ?.classList.add("active");

checkRentAffordable();



}





/* ===== CLOSE MODAL ===== */
document.getElementById("closeRent").onclick = ()=>{
  document.getElementById("rentBackdrop").classList.add("hidden");
};

/* ===== SELECT PLAN ===== */
document.querySelectorAll(".rent-option").forEach(opt=>{
  opt.onclick = ()=>{
    document.querySelectorAll(".rent-option")
      .forEach(o=>o.classList.remove("active"));
    opt.classList.add("active");

    const days = +opt.dataset.days;
    const price = +opt.dataset.price;
    const isTrial = opt.dataset.trial === "true";

    selectedPlan = {
  days,
  price,
  trial: isTrial
};

    if(range){
      range.value = days;
      daysVal.textContent = days;
      priceVal.textContent = price.toLocaleString("en-US");
    }

    checkRentAffordable(); // 👈 thêm dòng này
  };
});


const range = document.getElementById("rentDaysRange");
const daysVal = document.getElementById("rentDaysVal");
const priceVal = document.getElementById("rentPriceVal");

if(range){
  range.oninput = ()=>{
    const days = +range.value;
    const price = days * PRICE_PER_DAY;

    daysVal.textContent = days;
    priceVal.textContent = price.toLocaleString("en-US");

    selectedPlan = { days, price };

    // bỏ active quick plan
    document.querySelectorAll(".rent-option")
      .forEach(o=>o.classList.remove("active"));

      checkRentAffordable(); // 👈 thêm dòng này
  };
}


/* ===== CONFIRM RENT ===== */
document.getElementById("confirmRent").onclick = async ()=>{




const me = JSON.parse(localStorage.getItem("user_profile"));
if(!me || !me.uid){
showModal(() => ({

  title: lspMarketT("market.v10j.signInRequired", "Sign In Required"),

  content:
    lspMarketT("market.v10j.pleaseSignIn", "Please sign in to use this feature.")

}));

  return;
}


const uid = me.uid;


try{
  const api = "/api/market/rent";

const data = await lspMarketPost(api, uid, {
  boothId: currentBoothId,
  days: selectedPlan.days,
  price: selectedPlan.price,
  trial: selectedPlan.trial === true
});



if (!data.ok) {

  let msg = lspMarketT("market.v10j.requestError", "Unable to complete your request.");

  if (data.error === "already_have_booth") {

    msg = lspMarketT("market.v10j.oneBoothOnly", "You can only rent one booth at a time.");

  } else if (data.error === "not_enough_coin") {

    msg = lspMarketT("market.v10j.notEnoughCoin", "Insufficient diamonds.");

  } else if (data.error === "not_owner") {

    msg = lspMarketT("market.v10j.notOwner", "You are not the owner of this booth.");

  } else if (data.error === "trial_used") {

    msg = lspMarketT("market.v10j.trialUsed", "You have already used your free trial.");

  }

  // ⛔ Ẩn modal thuê trước
document.getElementById("rentBackdrop")
  ?.classList.add("hidden");

  await showModal(() => ({
    title: lspMarketT("market.v10j.requestFailed", "Request Failed"),
    content: msg
  }));

  // 🔄 Mở lại modal thuê nếu cần
document.getElementById("rentBackdrop")
  ?.classList.remove("hidden");

  return;
}


  document.getElementById("rentBackdrop").classList.add("hidden");
  loadMarketFromServer();

await showModal(() => ({

  title: lspMarketT("market.v10j.success", "Success"),

  content:
    rentMode === "extend"
      ? lspMarketT("market.v10j.extendSuccess", "Your booth rental has been extended successfully.")
      : lspMarketT("market.v10j.rentSuccess", "Your booth has been rented successfully.")

}));


}catch(e){
await showModal(() => ({

  title: lspMarketT("market.v10j.connectionError", "Connection Error"),

  content:
    lspMarketT("market.v10j.connectionFailed", "Unable to connect to the server. Please try again.")

}));
}


};




/* ==========================================
   OPEN BOOTH - SMOOTH TRANSITION
========================================== */

function openBooth(id) {

  if (!id) return;

  const url =
    `/booth.html?booth=${encodeURIComponent(id)}`;

  if (window.LSPTransition?.go) {

    LSPTransition.go(url, {
      label: lspMarketT("market.v10j.openingBooth", "Opening Booth...")
    });

  } else {

    window.location.href = url;

  }

}



/* ==========================================
   MARKET ADMIN - LOCK / UNLOCK / REVOKE
========================================== */

/* ==========================================
   MARKET ADMIN ACTIONS
   ENGLISH NOTIFICATIONS
========================================== */

async function marketAdminAction(id, action, lock = false) {

  // VERIFY ADMIN SESSION
  const authorized = await checkMarketAdminSession();

  if (!authorized) {

    await showModal(() => ({

      title: lspMarketT("market.v10j.adminVerification", "Admin Verification Required"),

      content:
        lspMarketT("market.v10j.adminInvalid", "Your Admin session is invalid or has expired. Please sign in again through the Admin Dashboard.")

    }));

    return;
  }


  const isRevoke = action === "revoke";


  // ACTION TITLE
  const title = () => isRevoke
    ? lspMarketT("market.v10j.revokeBooth", "Revoke Booth")
    : lock
      ? lspMarketT("market.v10j.lockBooth", "Lock Booth")
      : lspMarketT("market.v10j.unlockBooth", "Unlock Booth");


  // CONFIRM ACTION
  const confirmed = await showModal(() => ({

    title: title(),

    content: isRevoke
      ? lspMarketT("market.v10j.confirmRevoke", "Are you sure you want to revoke booth #{id}?", { id })
      : lock
        ? lspMarketT("market.v10j.confirmLock", "Are you sure you want to lock booth #{id}?", { id })
        : lspMarketT("market.v10j.confirmUnlock", "Are you sure you want to unlock booth #{id}?", { id }),

    confirm: true

  }));


  if (!confirmed) return;


  // KEEP ORIGINAL API ROUTES
  const url = isRevoke
    ? "/api/admin/market/revoke"
    : "/api/admin/market/lock";


  const payload = isRevoke
    ? { boothId: id }
    : {
        boothId: id,
        lock: Boolean(lock)
      };


  try {

    const response = await fetch(url, {

      method: "POST",

      credentials: "same-origin",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(payload)

    });


    const data = await response.json().catch(() => ({}));


    console.log("MARKET ADMIN RESPONSE:", {

      action,

      boothId: id,

      status: response.status,

      data

    });


    // REQUEST FAILED
    if (!response.ok || data.ok !== true) {

      let errorMessage =
        lspMarketT("market.v10j.actionError", "Unable to complete this action.");


      if (response.status === 401) {

        errorMessage =
          lspMarketT("market.v10j.adminExpired", "Your Admin session has expired. Please sign in again using your Admin password.");

      } else if (response.status === 403) {

        errorMessage =
          lspMarketT("market.v10j.permissionDenied", "You do not have permission to perform this action.");

      } else if (response.status === 404) {

        errorMessage =
          lspMarketT("market.v10j.boothNotFound", "The booth or API endpoint could not be found.");

      } else if (
  data.error === "BOOTH_HAS_UNSETTLED_ORDERS"
) {

  errorMessage =
    lspMarketT("market.v10j.unsettledOrders", "Resolve all outstanding orders and escrow before revoking this booth.");

} else if (response.status >= 500) {

        errorMessage =
          lspMarketT("market.v10j.serverError", "A server error occurred while updating the booth.");

      }


      const errorCode = escapeMarketHtml(
        String(data.error || "UNKNOWN_ERROR")
      );


      await showModal(() => ({

        title: lspMarketT("market.v10j.actionFailed", "Action Failed"),

        content:
          `${errorMessage}` +
          `<div style="margin-top:10px;opacity:.7">` +
          `HTTP ${response.status} · ${errorCode}` +
          `</div>`

      }));


      return;
    }


    // RELOAD MARKET AFTER SUCCESS
    await loadMarketFromServer();


    await showModal(() => ({

      title: lspMarketT("market.v10j.success", "Success"),

      content: isRevoke
        ? lspMarketT("market.v10j.revokedSuccess", "Booth #{id} has been revoked.", { id })
        : lock
          ? lspMarketT("market.v10j.lockedSuccess", "Booth #{id} has been locked.", { id })
          : lspMarketT("market.v10j.unlockedSuccess", "Booth #{id} has been unlocked.", { id })

    }));


  } catch (error) {

    console.error("Market admin error:", error);


    await showModal(() => ({

      title: lspMarketT("market.v10j.connectionError", "Connection Error"),

      content:
        lspMarketT("market.v10j.connectionFailed", "Unable to connect to the server. Please try again.")

    }));

  }

}
async function toggleLock(id, lock) {
  return marketAdminAction(id, "lock", lock);
}

async function revokeBooth(id) {
  return marketAdminAction(id, "revoke");
}



/* ===== TAB BAR ===== */

/* ==========================================
   MARKET TAB BAR
   LIVESTREAM PRO SMOOTH TRANSITION
========================================== */

document.querySelectorAll(".lp-tab").forEach(tab => {

  tab.onclick = () => {

    const t = tab.dataset.tab;

    // Đang ở Market
    if (t === "market") return;

const routes = {

  social: {
    url: "/social.html",
    label: lspMarketT("market.v10j.openingSocial", "Opening News Feed...")
  },

  lobby: {
    url: "/lobby.html",
    label: lspMarketT("market.v10j.openingLobby", "Opening LIVE Lobby...")
  },

  messages: {
    url: "/messages.html",
    label: lspMarketT("market.v10j.openingChat", "Opening Messages...")
  },

  profile: {
    url: "/profile.html",
    label: lspMarketT("market.v10j.openingProfile", "Opening Your Profile...")
  }

};

    const route = routes[t];

    if (!route) return;

    // Chạy hoạt cảnh chuyển trang
    if (window.LSPTransition?.go) {

      LSPTransition.go(route.url, {
        label: route.label
      });

    } else {

      // Dự phòng nếu script hiệu ứng chưa tải
      window.location.href = route.url;

    }

  };

});



/* INIT */
(async function initMarket() {
  await checkMarketAdminSession();
  await loadMarketFromServer();
  enableMarketSwipe();
})();


/* ===== AUTO REFRESH MARKET ===== */
let marketAutoTimer = null;

function startMarketAutoRefresh(){
  if(marketAutoTimer) clearInterval(marketAutoTimer);

  marketAutoTimer = setInterval(()=>{
    // không refresh khi đang mở modal thuê
    const modalOpen = !document
      .getElementById("rentBackdrop")
      .classList.contains("hidden");

    if(modalOpen) return;

    // chỉ refresh khi tab đang active
    if(document.hidden) return;

    loadMarketFromServer();
  }, 30000); // ⏱ 30s (có thể đổi 60000)
}

// start auto refresh
startMarketAutoRefresh();


// pause / resume khi user chuyển tab
document.addEventListener("visibilitychange", ()=>{
  if(document.hidden){
    if(marketAutoTimer){
      clearInterval(marketAutoTimer);
      marketAutoTimer = null;
    }
  }else{
    startMarketAutoRefresh();
  }
});






/* ==========================================
   TOPUP BUTTON - SMOOTH TRANSITION
========================================== */

const topupBtn = document.getElementById("btnTopupCoin");

if (topupBtn) {

  topupBtn.onclick = () => {

    if (window.LSPTransition?.go) {

LSPTransition.go("/topup.html", {
  label: lspMarketT("market.v10j.openingTopUp", "Opening Diamond Top-Up...")
});

    } else {

      window.location.href = "/topup.html";

    }

  };

}



/* ==========================================
   FORCE LOGOUT - ENGLISH INTERFACE
========================================== */

function showForceLogoutModal(message) {

  let modal = document.getElementById("forceLogoutModal");

  if (!modal) {

    modal = document.createElement("div");

    modal.id = "forceLogoutModal";

    modal.innerHTML = `

      <div class="fl-backdrop"></div>

      <div class="fl-box">

        <div class="fl-icon">🚫</div>

        <div class="fl-title">
          ${escapeMarketHtml(lspMarketT("market.v10j.sessionEnded", "Session Ended"))}
        </div>

        <div class="fl-msg"></div>

        <div class="fl-sub">
          ${escapeMarketHtml(lspMarketT("market.v10j.redirectLogin", "You will be redirected to the login page..."))}
        </div>

      </div>
    `;

    document.body.appendChild(modal);
  }


  const messageEl =
    modal.querySelector(".fl-msg");

  const hasServerMessage =
    typeof message === "string" &&
    message.length > 0;

  messageEl.dataset.marketDefaultMessage =
    hasServerMessage ? "" : "loginEnded";

  messageEl.textContent = hasServerMessage
    ? message
    : lspMarketT("market.v10j.loginEnded", "Your login session has ended.");


  modal.classList.add("show");

}




/* ==========================================
   MARKET SOCKET - BFCache SAFE
========================================== */

const me = JSON.parse(
  localStorage.getItem("user_profile") || "{}"
);

if (typeof io === "function") {

  socket = io({
    autoConnect: false,
    reconnection: true,
    reconnectionDelay: 1000
  });

  // Khi kết nối hoặc kết nối lại thành công
  socket.on("connect", () => {

    console.log("Market Socket connected");

    // Đăng ký lại UID nếu người dùng đã đăng nhập
    if (me?.uid) {
      socket.emit("auth", {
        uid: me.uid,
        deviceId:
          localStorage.getItem("device_id") || null
      });
    }

    // Đồng bộ lại dữ liệu sau khi kết nối
    loadMarketFromServer();
  });

  // Cập nhật gian hàng realtime
  socket.on("market-update", () => {
    loadMarketFromServer();
  });

  // Theo dõi lỗi kết nối thực sự
  socket.on("connect_error", (error) => {
    console.warn(
      "Market Socket connection error:",
      error.message
    );
  });

  // Xử lý đăng xuất từ server
  if (me?.uid) {

    socket.on("force-logout", (data) => {

const msg =
  data?.message || "";

      if (!msg) {

        showForceLogoutModal("");

        const messageEl = document.querySelector(
          "#forceLogoutModal .fl-msg"
        );

        if (messageEl) {

          messageEl.dataset.marketDefaultMessage =
            "signedOut";

          messageEl.textContent =
            lspMarketT("market.v10j.signedOut", "You have been signed out.");

        }

      } else {

        showForceLogoutModal(msg);

      }

      localStorage.removeItem("user_profile");
      localStorage.removeItem("login_uid");
      localStorage.removeItem("isGuest");

      setTimeout(() => {
        location.href = "/login.html";
      }, 3000);

    });

  }

  // Kết nối lần đầu
  socket.connect();
}

/* ==========================================
   BROWSER PAGE LIFECYCLE
========================================== */

// Chủ động đóng Socket trước khi rời trang
window.addEventListener("pagehide", () => {

  if (socket) {
    socket.disconnect();
  }

  if (marketAutoTimer) {
    clearInterval(marketAutoTimer);
    marketAutoTimer = null;
  }

});

// Khôi phục kết nối khi quay lại từ BFCache
window.addEventListener("pageshow", (event) => {

  if (!event.persisted) return;

  if (socket && !socket.connected) {
    socket.connect();
  }

  // Kiểm tra lại quyền admin và đồng bộ gian hàng
  checkMarketAdminSession();
  loadMarketFromServer();

  // Khôi phục cập nhật định kỳ
  startMarketAutoRefresh();

});




/* ==========================================
   MARKET LANGUAGE REFRESH
========================================== */

function lspMarketRefreshLanguage() {

  document.querySelectorAll(
    "[data-market-i18n]"
  ).forEach(el => {

    // These elements also contain runtime state.
    if (
      el.id === "marketStats" &&
      booths.length > 0
    ) {
      return;
    }

    if (
      el.id === "lpModalTitle" &&
      lspMarketModalRefresh
    ) {
      return;
    }

    const translationKey =
      el.getAttribute("data-market-i18n");

    const fallback =
      el.textContent.trim();

    const value = lspMarketT(
      translationKey,
      fallback
    );

    if (el.textContent !== value) {
      el.textContent = value;
    }

  });

  document.querySelectorAll(
    "[data-market-aria-label]"
  ).forEach(el => {

    const translationKey =
      el.getAttribute("data-market-aria-label");

    el.setAttribute(
      "aria-label",
      lspMarketT(
        translationKey,
        el.getAttribute("aria-label") || ""
      )
    );

  });

  if (booths.length > 0) {

    renderMarket();

  }

  const rentBackdrop =
    document.getElementById("rentBackdrop");

  if (
    rentBackdrop &&
    !rentBackdrop.classList.contains("hidden")
  ) {

    checkRentAffordable();

  }

  const modal =
    document.getElementById("lpModal");

  if (
    modal &&
    !modal.classList.contains("hidden") &&
    typeof lspMarketModalRefresh === "function"
  ) {

    lspMarketModalRefresh();

  }

  const logout = document.getElementById(
    "forceLogoutModal"
  );

  if (logout) {

    const title = logout.querySelector(".fl-title");
    const sub = logout.querySelector(".fl-sub");
    const msg = logout.querySelector(".fl-msg");

    if (title) {

      title.textContent = lspMarketT(
        "market.v10j.sessionEnded",
        "Session Ended"
      );

    }

    if (sub) {

      sub.textContent = lspMarketT(
        "market.v10j.redirectLogin",
        "You will be redirected to the login page..."
      );

    }

    if (
      msg?.dataset.marketDefaultMessage ===
      "loginEnded"
    ) {

      msg.textContent = lspMarketT(
        "market.v10j.loginEnded",
        "Your login session has ended."
      );

    } else if (
      msg?.dataset.marketDefaultMessage ===
      "signedOut"
    ) {

      msg.textContent = lspMarketT(
        "market.v10j.signedOut",
        "You have been signed out."
      );

    }

  }

}

window.addEventListener(
  "lsp:language-changed",
  lspMarketRefreshLanguage
);

window.addEventListener(
  "lsp:account-context-changed",
  lspMarketRefreshLanguage
);

window.addEventListener(
  "pageshow",
  lspMarketRefreshLanguage
);

Promise.resolve()
  .then(() => window.LSPi18n?.init())
  .then(lspMarketRefreshLanguage)
  .catch(() => {});

