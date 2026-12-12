/* ==========================================
   GAME CENTER - IMAGE ERROR HANDLER
========================================== */

function handleGameImageError(img) {

  console.error(
    "[GAME CENTER] Image load failed:",
    img.src
  );

  img.onerror = null;

  img.src = "/icons/icon-192.png";

}



const me = JSON.parse(localStorage.getItem("user_profile") || "{}");

// 🔒 tạo deviceId cố định cho thiết bị
let deviceId = localStorage.getItem("device_id");
if (!deviceId) {
  deviceId = "dev_" + Math.random().toString(36).slice(2);
  localStorage.setItem("device_id", deviceId);
}


/* ==========================================
   INVEST - SHARED SOCKET.IO CONNECTION
========================================== */

window.socket = window.socket || io({
  auth: {
    deviceId
  },
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 20000
});

const socket = window.socket;

socket.on("connect", () => {
  console.log("[INVEST] Connected:", socket.id);
});

socket.on("disconnect", reason => {
  console.log("[INVEST] Disconnected:", reason);
});






function showForceLogoutModal(message){
  let modal = document.getElementById("forceLogoutModal");
  if(!modal){
    modal = document.createElement("div");
    modal.id = "forceLogoutModal";
    modal.innerHTML = `
      <div class="fl-backdrop"></div>
      <div class="fl-box">
        <div class="fl-icon">🚫</div>
        <div class="fl-title" data-invest-text="invest.v10k.sessionEnded">Session Ended</div>
        <div class="fl-msg"></div>
        <div class="fl-sub" data-invest-text="invest.v10k.redirectLogin">You will be redirected to the login page...</div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  const messageEl = modal.querySelector(".fl-msg");

  if (typeof message === "string" && message.length > 0) {

    messageEl.removeAttribute("data-invest-text");
    messageEl.setAttribute("data-i18n-ignore", "");
    messageEl.textContent = message;

  } else {

    messageEl.setAttribute(
      "data-invest-text",
      "invest.v10k.signedOut"
    );

    messageEl.textContent = lspInvestT(
      "invest.v10k.signedOut",
      "Your account has been signed out."
    );

  }

  lspInvestRefreshLanguage();
  modal.classList.add("show");
}


socket.on("force-logout", (data) => {
  const msg = data?.message || "";

  showForceLogoutModal(msg);

  // clear auth
  localStorage.removeItem("user_profile");
  localStorage.removeItem("login_uid");
  localStorage.removeItem("isGuest");

  // redirect sau 2s
  setTimeout(()=>{
    location.href = "/login.html";
  }, 3000);
});






// ==========================================
// GAME CENTER V2 - PAGE CONTROLLER
// ==========================================

let currentGameHubPage = 1;

function getGameHubPages() {
  const sheet = document.getElementById("gameHubSheet");
  if (!sheet) return [];

  return Array.from(
    sheet.querySelectorAll(".game-showroom-page")
  );
}


// ==========================================
// SET ACTIVE PAGE
// ==========================================

function setGameHubPage(pageNumber) {
  const pages = getGameHubPages();
  const totalPages = pages.length;

  if (!totalPages) return;

  const nextPage = Math.max(
    1,
    Math.min(totalPages, pageNumber)
  );

  currentGameHubPage = nextPage;

  pages.forEach((page, index) => {
    const active = index + 1 === nextPage;

    page.hidden = !active;
    page.classList.toggle("is-active", active);

    page.querySelectorAll("button").forEach(button => {
      button.tabIndex = active ? 0 : -1;
    });
  });

  // UPDATE COUNTER
  const counter = document.getElementById("gamePageCounter");

  if (counter) {
    counter.textContent =
      String(nextPage).padStart(2, "0") +
      " / " +
      String(totalPages).padStart(2, "0");
  }

  // UPDATE NAV BUTTONS
  const prev = document.getElementById("gamePagePrev");
  const next = document.getElementById("gamePageNext");

  if (prev) prev.disabled = nextPage === 1;
  if (next) next.disabled = nextPage === totalPages;

  // UPDATE PAGE DOTS
  const dots = document.getElementById("gamePageDots");

  if (dots) {
    dots.replaceChildren();

    for (let i = 1; i <= totalPages; i++) {
      const dot = document.createElement("span");

      dot.className =
        "game-page-dot" +
        (i === nextPage ? " is-active" : "");

      dots.appendChild(dot);
    }
  }
}


// ==========================================
// PREVIOUS / NEXT
// ==========================================

function changeGameHubPage(direction) {
  if (direction !== 1 && direction !== -1) return;

  setGameHubPage(currentGameHubPage + direction);
}


// ==========================================
// OPEN GAME CENTER
// ==========================================

function openGameHub() {
  const sheet = document.getElementById("gameHubSheet");
  if (!sheet) return;

  // Always open page 1
  setGameHubPage(1);

  sheet.classList.remove("hidden");
  document.body.classList.add("sheet-open");

  const box = sheet.querySelector(".game-showroom-box");

  if (box) box.scrollTop = 0;
}


// ==========================================
// CLOSE GAME CENTER
// ==========================================

function closeGameHub() {
  const sheet = document.getElementById("gameHubSheet");
  if (!sheet) return;

  sheet.classList.add("hidden");

  const portfolio =
    document.getElementById("portfolioSheet");

  if (!portfolio ||
      portfolio.classList.contains("hidden")) {
    document.body.classList.remove("sheet-open");
  }
}








// ==========================================
// TRADE SHOWROOM 02 - FUTURE GAME SLOTS
// ==========================================

const TRADE_PAGE_2_GAMES = {
  1: null,
  2: null,
  3: null,
  4: null,
  5: null,
  6: null
};

function openTradeSlot(slot) {
  const url = TRADE_PAGE_2_GAMES[slot];

  // Chưa gắn game: giữ nguyên showroom
  if (!url) {
    console.info(
      `[TRADE CENTER] Slot ${slot} chưa có game.`
    );
    return;
  }

  // Chỉ cho phép mở trang nội bộ
  if (
    typeof url !== "string" ||
    !/^\/(?!\/)[a-zA-Z0-9/_-]+\.html$/.test(url)
  ) {
    console.warn("Invalid Trade Center game URL");
    return;
  }

  window.location.href = url;
}



/* ==========================================
   TRADE CENTER - SINGLE SHOWROOM
========================================== */

function openPortfolio() {

  const sheet =
    document.getElementById("portfolioSheet");

  if (!sheet) return;

  // Open the single Trade Center showroom
  sheet.classList.remove("hidden");

  document.body.classList.add("sheet-open");

  const box =
    sheet.querySelector(".trade-showroom-box");

  if (box) {
    box.scrollTop = 0;
  }

}



// Close Trade Center
function closePortfolio() {
  const sheet =
    document.getElementById("portfolioSheet");

  if (!sheet) return;

  sheet.classList.add("hidden");

  const gameHub =
    document.getElementById("gameHubSheet");

  if (!gameHub ||
      gameHub.classList.contains("hidden")) {
    document.body.classList.remove("sheet-open");
  }
}



function openKingSlaveGame(){
  location.href = "/game-king-slave.html";
}


function openTimeRaceGame(){
  location.href = "/game-time-race.html";
}



function openDragonTigerGame(){
  location.href = "/game-dragon-tiger-phoenix.html";
}



function openWheel8Game(){
  location.href = "/game-military.html";
}

function openSpiritBeastGame() {
  window.location.href = "/game-spirit-beast.html";
}

/* ==========================================
   LSP INVEST I18N V1.0K
========================================== */

const lspInvestFallbacks = new WeakMap();

function lspInvestT(key, fallback) {

  try {

    const value = window.LSPi18n?.t(
      key,
      {},
      fallback
    );

    if (
      typeof value === "string" &&
      value &&
      value !== key
    ) {
      return value;
    }

  } catch (_) {}

  return fallback;

}

function lspInvestRefreshLanguage() {

  const markers = [
    ["data-invest-text", "textContent"],
    ["data-invest-aria-label", "aria-label"],
    ["data-invest-alt", "alt"]
  ];

  for (const [marker, target] of markers) {

    document.querySelectorAll(
      "[" + marker + "]"
    ).forEach(el => {

      let saved = lspInvestFallbacks.get(el);

      if (!saved) {

        saved = {};
        lspInvestFallbacks.set(el, saved);

      }

      if (!Object.hasOwn(saved, marker)) {

        saved[marker] =
          target === "textContent"
            ? el.textContent
            : el.getAttribute(target) || "";

      }

      const value = lspInvestT(
        el.getAttribute(marker),
        saved[marker]
      );

      if (target === "textContent") {

        if (el.textContent !== value) {
          el.textContent = value;
        }

      } else if (
        el.getAttribute(target) !== value
      ) {

        el.setAttribute(target, value);

      }

    });

  }

}

window.addEventListener(
  "lsp:language-changed",
  lspInvestRefreshLanguage
);

window.addEventListener(
  "lsp:account-context-changed",
  lspInvestRefreshLanguage
);

window.addEventListener(
  "pageshow",
  lspInvestRefreshLanguage
);

Promise.resolve()
  .then(() => window.LSPi18n?.init())
  .then(lspInvestRefreshLanguage)
  .catch(() => {});
