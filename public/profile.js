



const params = new URLSearchParams(location.search);
const viewUid = params.get("uid"); // uid đang xem (có thể null)



// 🔐 AUTH ACCOUNT – bắt buộc
window.__profileAuth = JSON.parse(localStorage.getItem("user_profile") || "{}");


const KEY = "user_profile";



/* ==========================================
   PROFILE - SMOOTH PAGE NAVIGATION
========================================== */

function navigateProfilePage(url, label = "Opening page...") {

  label = profileEnglishText(label);

  if (
    window.LSPTransition &&
    typeof window.LSPTransition.go === "function"
  ) {

    return window.LSPTransition.go(url, {
      label
    });

  }

  // Dự phòng nếu file hiệu ứng chưa tải
  window.location.href = url;

}



// 👥 / 💬 PROFILE ACTION VISIBILITY (FIX DỨT ĐIỂM)
const btnProfileFriends = document.querySelector(".btn-profile-friends");
const profileFriendActions = document.getElementById("profileFriendActions");

const btnMsgFriend      = document.getElementById("btnMsgFriend");
const btnAddFriend      = document.getElementById("btnAddFriend");
const btnFriendPending  = document.getElementById("btnFriendPending");
const btnUnfriend       = document.getElementById("btnUnfriend");
const btnBlock          = document.getElementById("btnBlock");


// 🔧 FIX LEGACY AVATAR (/avatars -> R2)
const R2_PUBLIC_URL = "https://pub-a6a541cf3a9c4d0aa06613e3d1dc1c60.r2.dev";

function fixMedia(url) {

  if (!url) return "";

  // Chuyển avatar mặc định cũ sang ảnh nội bộ
  if (
    url === "https://i.ibb.co/GvJWn19q/icon-192.png"
  ) {
    return "/icons/icon-192.png";
  }

  // Giữ nguyên ảnh nội bộ
  if (
    url.startsWith("/assets/") ||
    url.startsWith("/icons/")
  ) {
    return url;
  }

  // Giữ nguyên hệ thống lưu trữ Cloudflare R2
  if (
    url.startsWith("/avatars/") ||
    url.startsWith("/covers/")
  ) {
    return R2_PUBLIC_URL + url;
  }

  return url;
}


/* ==========================================
   PROFILE - DEFAULT COVER V2.0
========================================== */

const DEFAULT_PROFILE_COVER =
  "/assets/default-cover-v2.jpg";

function resolveProfileCover(url) {

  if (typeof url !== "string" || !url.trim()) {
    return DEFAULT_PROFILE_COVER;
  }

  url = url.trim();

  const legacyCover =
    /^(?:https:\/\/(?:www\.)?livestreampro\.tv)?\/assets\/default-cover\.(?:jpg|png)(?:[?#].*)?$/i;

  if (legacyCover.test(url)) {
    return DEFAULT_PROFILE_COVER;
  }

  return fixMedia(url) || DEFAULT_PROFILE_COVER;
}


/* ==========================================
   RENDER PROFILE COVER
========================================== */

function renderProfileCover(url) {

  const img =
    document.getElementById("coverPreview");

  if (!img) return;

  img.onerror = function () {

    // Ngăn vòng lặp khi ảnh mặc định cũng lỗi
    this.onerror = null;

    this.src = DEFAULT_PROFILE_COVER;

  };

  img.src = resolveProfileCover(url);

}

function isAdminUser(u) {
  return (
    u?.role === "admin" ||
    (Array.isArray(u?.roles) && u.roles.includes("admin"))
  );
}



// RESET CỨNG
if (profileFriendActions) profileFriendActions.style.display = "none";
if (btnProfileFriends) btnProfileFriends.style.display = "";


// 🔒 Mặc định KHÔNG cho nhắn tin
if (btnMsgFriend) {
  btnMsgFriend.style.display = "none";
  btnMsgFriend.disabled = true;
}


// CHỈ KHI XEM PROFILE NGƯỜI KHÁC
if (viewUid && viewUid !== __profileAuth.uid) {

  if (btnProfileFriends) btnProfileFriends.style.display = "none";
  if (profileFriendActions) profileFriendActions.style.display = "flex";

  // reset từng nút
  if (btnAddFriend) btnAddFriend.style.display = "none";
  if (btnFriendPending) btnFriendPending.style.display = "none";
  if (btnUnfriend) btnUnfriend.style.display = "none";


  // 🚫 CHECK BLOCK TRƯỚC KHI HIỆN ACTION
fetch("/api/me/" + viewUid, {
  headers: {
    "x-uid": __profileAuth.uid
  }
})

.then(r => {
  if (r.status === 403) {
    // 👉 BỊ BLOCK → KHÔNG CHO KẾT BẠN
    btnAddFriend && (btnAddFriend.style.display = "none");
    btnFriendPending && (btnFriendPending.style.display = "none");
    btnUnfriend && (btnUnfriend.style.display = "none");
    btnMsgFriend && (btnMsgFriend.style.display = "none");
    btnBlock && (btnBlock.style.display = "none");

    showMsg("🚫 Bạn không thể tương tác với người này");
    throw new Error("blocked");
  }
  return r.json();
})
.catch(() => {});


/* ==========================================
   PROFILE - RESTORE FRIEND & FOLLOW STATUS
========================================== */

fetch(
  "/api/friends/" + encodeURIComponent(__profileAuth.uid),
  {
    cache: "no-store",
    credentials: "same-origin"
  }
)

.then(r => {

  if (!r.ok) {
    throw new Error("Failed to load friend status");
  }

  return r.json();

})

.then(data => {

  const friends = Array.isArray(data.friends)
    ? data.friends
    : [];

  const requests = Array.isArray(data.requests)
    ? data.requests
    : [];

  // Lấy danh sách lời mời đã gửi từ server
  const sent = Array.isArray(data.sentRequests)
    ? data.sentRequests.map(String)
    : [];

  const targetUid = String(viewUid);

  // Kiểm tra trạng thái bạn bè
  const isFriend = friends.some(
    u => String(u.uid) === targetUid
  );

  // Kiểm tra trạng thái Follow
  const isPendingSent = sent.includes(targetUid);

// 🔥 ADMIN CHECK
const meIsAdmin =
  __profileAuth.role === "admin" ||
  (__profileAuth.roles || []).includes("admin");

const targetIsAdmin =
  window.allUsers?.[viewUid] &&
  (
    window.allUsers[viewUid].role === "admin" ||
    (window.allUsers[viewUid].roles || []).includes("admin")
  );

// ===============================
// 👥 / 💬 LOGIC HIỂN THỊ ACTION
// ===============================

// ✅ CHO NHẮN TIN NẾU:
// - đã là bạn
// - HOẶC mình là admin
// - HOẶC người kia là admin
if (isFriend || meIsAdmin || targetIsAdmin) {

  // 👥 nếu là bạn thì cho huỷ bạn
  if (isFriend && btnUnfriend) {
    btnUnfriend.style.display = "block";
  }

  // 💬 CHO PHÉP NHẮN TIN
  if (btnMsgFriend) {
    btnMsgFriend.style.display = "block";
    btnMsgFriend.disabled = false;
  }

}
else if (isPendingSent) {

  if (btnFriendPending) btnFriendPending.style.display = "block";

  if (btnMsgFriend) {
    btnMsgFriend.style.display = "none";
    btnMsgFriend.disabled = true;
  }

}
else {

  if (btnAddFriend) btnAddFriend.style.display = "block";

  if (btnMsgFriend) {
    btnMsgFriend.style.display = "none";
    btnMsgFriend.disabled = true;
  }

}

    });

  // ➕ KẾT BẠN
  if (btnAddFriend) {

btnAddFriend.onclick = () => {

  // 🚫 SAFETY: nếu đang bị block → không gửi
  fetch("/api/me/" + viewUid, {
    headers: { "x-uid": __profileAuth.uid }
  })
  .then(r => {
    if (r.status === 403) {
      showMsg("🚫 Bạn không thể gửi lời mời cho người này");
      throw new Error("blocked");
    }
    socket.emit("friend-request", { to: viewUid });

    btnAddFriend.style.display = "none";
    btnFriendPending && (btnFriendPending.style.display = "block");
    showMsg("📨 Đã gửi lời mời kết bạn");
  })
  .catch(()=>{});
};



  }

    // ❌ HUỶ LỜI MỜI ĐÃ GỬI
if (btnFriendPending) {
  btnFriendPending.onclick = () => {
    showMsg("Huỷ lời mời kết bạn?", "Xác nhận");

    document.getElementById("msgOk").onclick = () => {
      socket.emit("friend-cancel", { uid: viewUid });
      closeMsg();

      // UI quay lại trạng thái chưa là bạn
      btnFriendPending.style.display = "none";
      if (btnAddFriend) btnAddFriend.style.display = "block";

      showMsg("❌ Đã huỷ lời mời");
    };
  };
}


  // 🚫 HUỶ BẠN
  if (btnUnfriend) {
    btnUnfriend.onclick = () => {
      showMsg("Huỷ kết bạn?", "Xác nhận");
      document.getElementById("msgOk").onclick = () => {
        socket.emit("friend-remove", { uid: viewUid });
        closeMsg();

        btnUnfriend.style.display = "none";
        if (btnAddFriend) btnAddFriend.style.display = "block";

        showMsg("🚫 Đã huỷ kết bạn");
      };
    };
  }

  // ⛔ BLOCK
  if (btnBlock) {
    btnBlock.onclick = () => {
      showMsg("Chặn người này?", "Xác nhận");
      document.getElementById("msgOk").onclick = () => {
        socket.emit("user-block", { uid: viewUid });
        closeMsg();
        showMsg("⛔ Đã chặn");
      };
    };
  }



/* ==========================================
   PRIVATE MESSAGE TRANSITION
========================================== */

if (btnMsgFriend) {

  btnMsgFriend.onclick = () => {

    if (btnMsgFriend.disabled) {

      showMsg(
        "🔒 Chỉ có thể nhắn tin khi đã là bạn"
      );

      return;
    }

    const url =
      "/messages.html?to=" +
      encodeURIComponent(viewUid);

    navigateProfilePage(
      url,
      "Đang mở cuộc trò chuyện..."
    );

  };

}



  
}




// 🔥 Nếu có UID thật → chắc chắn không phải Guest
if (__profileAuth.uid) {
  localStorage.removeItem("isGuest");
}




// 🔔 REALTIME: BẬT CHAT KHI ACCEPT KẾT BẠN
socket.on("friend-accepted", ({ a, b }) => {
  if (!viewUid || !btnMsgFriend) return;

  const myUid = __profileAuth.uid;
  if (!myUid) return;

  // nếu mình và người đang xem vừa trở thành bạn
  const justBecameFriends =
    (viewUid === a && myUid === b) ||
    (viewUid === b && myUid === a);

  if (!justBecameFriends) return;

  // 👉 BẬT CHAT
  btnMsgFriend.style.display = "block";
  btnMsgFriend.disabled = false;

  // 👉 ẨN NÚT KẾT BẠN / CHỜ
  btnAddFriend && (btnAddFriend.style.display = "none");
  btnFriendPending && (btnFriendPending.style.display = "none");

  // 👉 HIỆN HUỶ BẠN
  btnUnfriend && (btnUnfriend.style.display = "block");

  showMsg("👥 Hai bạn đã là bạn bè, có thể nhắn tin!");
});


// 🔔 REALTIME: TẮT CHAT KHI HUỶ KẾT BẠN
socket.on("friend-removed", ({ uid }) => {
  if (!viewUid || !btnMsgFriend) return;

  const myUid = __profileAuth.uid;
  if (!myUid) return;

  // nếu mình và người đang xem vừa bị huỷ bạn
  const justUnfriended = (viewUid === uid);

  if (!justUnfriended) return;

  // ❌ TẮT CHAT
  btnMsgFriend.style.display = "none";
  btnMsgFriend.disabled = true;

  // ❌ ẨN HUỶ BẠN
  btnUnfriend && (btnUnfriend.style.display = "none");

  // ➕ HIỆN KẾT BẠN
  btnAddFriend && (btnAddFriend.style.display = "block");

  showMsg("🚫 Hai bạn không còn là bạn bè");
});

// 🚫 REALTIME: BỊ BLOCK → ẨN PROFILE + TẮT CHAT
socket.on("user-blocked", ({ by }) => {
  if (!viewUid) return;

  const myUid = __profileAuth.uid;
  if (!myUid) return;

// nếu profile đang xem là người vừa block mình
  if (viewUid !== by) return;

  // ❌ ẨN TOÀN BỘ ACTION
  btnMsgFriend && (btnMsgFriend.style.display = "none");
  btnAddFriend && (btnAddFriend.style.display = "none");
  btnFriendPending && (btnFriendPending.style.display = "none");
  btnUnfriend && (btnUnfriend.style.display = "none");
  btnBlock && (btnBlock.style.display = "none");

  // ❌ ẨN PROFILE CONTENT
  document.querySelector(".profile-main")?.classList.add("hidden");

  showMsg("🚫 Bạn không thể xem hồ sơ của người này");

  // 👉 Đẩy về trang an toàn sau 1s
  setTimeout(() => {
    history.back();
  }, 1200);
});



// 🔓 REALTIME: UNBLOCK → HIỆN LẠI PROFILE
socket.on("user-unblocked-by", ({ by }) => {
  if (!viewUid) return;

  const myUid = __profileAuth.uid;
  if (!myUid) return;

  // nếu người đang xem vừa gỡ block mình
  if (viewUid !== by) return;

  // 👉 HIỆN LẠI PROFILE
  document.querySelector(".profile-main")?.classList.remove("hidden");

  // 👉 LOAD LẠI PROFILE ĐỂ ĐỒNG BỘ
fetch("/api/me/" + viewUid, {
  headers: {
    "x-uid": __profileAuth.uid
  }
})
  .then(r => {
    // 🚫 BỊ BLOCK → KHÔNG CHO XEM PROFILE
    if (r.status === 403) {
      showMsg("🚫 Bạn không thể xem hồ sơ của người này");
      setTimeout(() => history.back(), 1200);
      throw new Error("blocked");
    }
    return r.json();
  })
  .then(data => {
    if (!data || !data.profile) return;
    renderProfileViewOnly(data.profile);
  })
  .catch(err => {
    if (err.message !== "blocked") {
      console.warn("Load profile failed", err);
    }
  });


  showMsg("🔓 Bạn đã được gỡ chặn");
});




// 🔥 LOAD PROFILE (CỦA MÌNH / NGƯỜI KHÁC)
if (viewUid && viewUid !== __profileAuth.uid) {
  // 👀 ĐANG XEM PROFILE NGƯỜI KHÁC (READ-ONLY)

fetch("/api/me/" + viewUid, {
  headers: {
    "x-uid": __profileAuth.uid
  }
})
  .then(r => {
    // 🚫 BỊ BLOCK → KHÔNG CHO XEM PROFILE
    if (r.status === 403) {
      showMsg("🚫 Bạn không thể xem hồ sơ của người này");
      setTimeout(() => history.back(), 1200);
      throw new Error("blocked");
    }
    return r.json();
  })
  .then(data => {
    if (!data || !data.profile) return;
    renderProfileViewOnly(data.profile);
  })
  .catch(err => {
    if (err.message !== "blocked") {
      console.warn("Load profile failed", err);
    }
  });


} else if (__profileAuth.uid) {
  // 👤 PROFILE CỦA MÌNH
  fetch("/api/me/" + __profileAuth.uid)
    .then(r => r.json())
    .then(data => {
      if (!data || !data.profile) return;

      // ✅ LUÔN TIN SERVER (coin thật nằm ở đây)
   const old = JSON.parse(localStorage.getItem(KEY)) || {};

const p = {
  ...defaultProfile,
  ...data.profile,
  role: __profileAuth.role,      // 🔥 LẤY TỪ LOGIN
  roles: __profileAuth.roles || []
};



      localStorage.setItem(KEY, JSON.stringify(p));
      loadProfile();
    })
    .catch(() => {});
}









const nameInput = document.getElementById("nameInput");
const avatarPreview = document.getElementById("avatarPreview");
const coinVal = document.getElementById("coinVal");
const coinDepositVal =
  document.getElementById("coinDepositVal");
const levelVal = document.getElementById("levelVal");
const coinSentVal = document.getElementById("coinSentVal");
const coinReceivedVal = document.getElementById("coinReceivedVal");
/* ==========================================
   PROFILE ASSET NUMBER FORMAT V1.0
========================================== */

function setProfileAssetValue(el, value) {

  if (!el) return;

  const n = Number(
    String(value ?? 0).replace(/,/g, "")
  );

  const raw = Number.isFinite(n) ? n : 0;

  // Lưu giá trị số gốc, không có dấu phẩy
  el.dataset.profileAssetRaw = String(raw);

  // Định dạng riêng phần hiển thị
  el.textContent = raw.toLocaleString("en-US", {
    maximumFractionDigits: 20
  });

}


function readProfileAssetValue(el) {

  const raw = el?.dataset.profileAssetRaw ??
    String(el?.textContent ?? "0").replace(/,/g, "");

  const n = Number(raw);

  return Number.isFinite(n) ? n : 0;

}


const expText = document.getElementById("expText");
const expFill = document.getElementById("expFill");
const vipBadgeBox = document.getElementById("vipBadgeBox");
// ===== COVER ELEMENTS (PHẢI Ở TRƯỚC loadProfile) =====
const coverPreview = document.getElementById("coverPreview");
const coverInput   = document.getElementById("coverInput");
const btnChangeCover = document.getElementById("btnChangeCover");
const btnWithdraw = document.getElementById("btnWithdraw");
const btnWithdrawFromSheet =
  document.getElementById("btnWithdrawFromSheet");


/* ==========================================
   PROFILE SHEET - OPEN DIAMOND WALLET
   ALLOW ZERO BALANCE
========================================== */

if (btnWithdrawFromSheet) {

  btnWithdrawFromSheet.onclick = () => {

    closeProfileSheet();

    // Only allow access to your own wallet
    if (
      viewUid &&
      viewUid !== __profileAuth.uid
    ) {
      showMsg("You cannot access this wallet.");
      return;
    }

    const received = Math.max(
      0,
      readProfileAssetValue(coinReceivedVal)
    );

    navigateProfilePage(
      `/withdraw.html?received=${received}`,
      "Opening Diamond Wallet..."
    );

  };

}





/* ==========================================
   PROFILE - OPEN WALLET / WITHDRAW
   ALLOW ZERO BALANCE
========================================== */

if (btnWithdraw) {

  btnWithdraw.onclick = () => {

    // Only allow access to your own wallet
    if (
      viewUid &&
      viewUid !== __profileAuth.uid
    ) {
      showMsg("You cannot access this wallet.");
      return;
    }

    const received = Math.max(
      0,
      readProfileAssetValue(coinReceivedVal)
    );

    navigateProfilePage(
      `/withdraw.html?received=${received}`,
      "Opening Diamond Wallet..."
    );

  };

}



const btnInvest = document.getElementById("btnInvest");

if (btnInvest) {
  btnInvest.onclick = () => {
    // 🚫 không cho đầu tư khi xem profile người khác
    if (viewUid && viewUid !== __profileAuth.uid) {
      showMsg("🚫 Bạn không thể đầu tư bằng tài khoản này");
      return;
    }

    navigateProfilePage(
  "/invest.html",
  "Đang mở Thị trường đầu tư..."
);
  };
}



const btnTopupCoin = document.getElementById("btnTopupCoin");

if (btnTopupCoin) {
  btnTopupCoin.onclick = () => {

    // 🚫 đang xem profile người khác → không cho nạp
    if (viewUid && viewUid !== __profileAuth.uid) {
      showMsg("🚫 Bạn không thể nạp coin cho tài khoản này");
      return;
    }

navigateProfilePage(
  "/topup.html",
  "Đang mở trang Nạp kim cương..."
);
  };
}






let __coverUploading = false;



// 🔥 REALTIME COIN UPDATE (PROFILE)
socket.on("coin-update", data => {




  // 🚫 ĐANG XEM PROFILE NGƯỜI KHÁC → KHÔNG UPDATE COIN
  if (viewUid && viewUid !== __profileAuth.uid) return;

  if (!data) return;

// ===== REALTIME ASSET DISPLAY =====

setProfileAssetValue(
  coinVal,
  data.coins ?? 0
);

setProfileAssetValue(
  coinSentVal,
  data.coinSent ?? 0
);

setProfileAssetValue(
  coinReceivedVal,
  data.coinReceived ?? 0
);

setProfileAssetValue(
  coinDepositVal,
  data.coinDeposit ?? 0
);


  // ⭐ LEVEL
  if (levelVal) {
    levelVal.textContent = data.level ?? 1;
  }

  // ⚡ EXP BAR
  const level = data.level || 1;
  const exp   = data.exp || 0;
  const need  = level * 100;

  if (expText) {
    expText.textContent = `${exp} / ${need}`;
  }

  if (expFill) {
    expFill.style.width =
      Math.min(100, (exp / need) * 100) + "%";
  }

  // 💾 SYNC LOCALSTORAGE (reload vẫn đúng)
  try {
    const p = JSON.parse(localStorage.getItem(KEY)) || {};
    p.coins = data.coins ?? p.coins ?? 0;
    p.coinSent = data.coinSent ?? p.coinSent ?? 0;
    p.coinReceived = data.coinReceived ?? p.coinReceived ?? 0;
    p.level = data.level ?? p.level ?? 1;
    p.exp = data.exp ?? p.exp ?? 0;
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch (e) {}
});


// 🧯 WATCHDOG – PROFILE UI RECOVERY
setInterval(() => {

  if (__coverUploading) {
    console.warn("⚠️ watchdog reset coverUploading");
    __coverUploading = false;
  }

  document.body.style.pointerEvents = "auto";

}, 3000);




const defaultProfile = {
  name: "User",
  avatar: "/icons/icon-192.png",
  cover: DEFAULT_PROFILE_COVER,
  coins: 0,
  level: 1,
  exp: 0,
  coinSent: 0,
  coinReceived: 0,
  coinDeposit: 0,
  bio: "",
};


/* ==========================================
   PROFILE - PAGE RESTORE
========================================== */

window.addEventListener("pageshow", () => {

  if (typeof __coverUploading !== "undefined") {
    __coverUploading = false;
  }

});


const displayName = document.getElementById("displayName");

// 🔁 NHẬN DANH SÁCH USER → FIX MẤT TÍCH XANH KHI RELOAD
window.allUsers = window.allUsers || {};

socket.on("all-users", list => {
  list.forEach(u => {
    window.allUsers[u.uid] = u;
  });

  // 👉 render lại badge cho profile đang xem
  const uid = viewUid || __profileAuth.uid;
  if (uid) {
    renderProfileVerified(uid);
  }
});



// ✅ VERIFIED BADGE FOR PROFILE (ADMIN)
function renderProfileVerified(uid){
  if (!uid) return;

  const box = document.getElementById("displayName");
  const nameText = document.getElementById("profileNameText");
  if (!box || !nameText) return;

  // xoá badge cũ
  box.querySelector(".lp-verified")?.remove();

  const u = window.allUsers?.[uid];
  if (!u) return;

  const isAdmin =
    u.role === "admin" ||
    (Array.isArray(u.roles) && u.roles.includes("admin"));

  if (isAdmin) {
    box.insertAdjacentHTML(
      "beforeend",
      `<span class="lp-verified" title="Admin Livestream Pro">✔︎</span>`
    );
  }
}





displayName.onclick = ()=>{

  // 🚫 ĐANG XEM PROFILE NGƯỜI KHÁC → KHÔNG CHO SỬA TÊN
  if (viewUid && viewUid !== __profileAuth.uid) return;


  displayName.classList.add("hidden");
  nameInput.classList.remove("hidden");
  nameInput.focus();
};

nameInput.onblur = ()=>{

    // 🚫 ĐANG XEM PROFILE NGƯỜI KHÁC → KHÔNG GHI
  if (viewUid && viewUid !== __profileAuth.uid) {
    nameInput.classList.add("hidden");
    displayName.classList.remove("hidden");
    return;
  }


  const val = nameInput.value.trim() || "User";

  // update UI
 document.getElementById("profileNameText").textContent = val;
  displayName.classList.remove("hidden");
  nameInput.classList.add("hidden");

  // 🔥 tự lưu vào profile
  const p = JSON.parse(localStorage.getItem(KEY)) || defaultProfile;
  p.name = val;
  localStorage.setItem(KEY, JSON.stringify(p));

  // 🔄 sync realtime nếu đang login
  if (__profileAuth.uid){

  const current = JSON.parse(localStorage.getItem(KEY)) || {};

  socket.emit("profile-update", {
  name: current.name,
  avatar: current.avatar   // 🔥 gửi avatar hiện tại
});

  }

  showMsg("✅ Đã cập nhật tên hiển thị");
};



function getVipBadge(level){
  level = Number(level) || 1;

  if (level >= 250) {
    return { key:"immortal", text:"SVIP 8", color:"#ff3b3b" };
  }
  if (level >= 200) {
    return { key:"emperor", text:"SVIP 7", color:"#ffd36e" };
  }
  if (level >= 150) {
    return { key:"king", text:"SVIP 6", color:"#c77dff" };
  }
  if (level >= 100) {
    return { key:"legend", text:"SVIP 5", color:"#ff6a00" };
  }
  if (level >= 70) {
    return { key:"diamond", text:"SVIP 4", color:"#5fd1ff" };
  }
  if (level >= 40) {
    return { key:"gold", text:"SVIP 3", color:"#ffd36e" };
  }
  if (level >= 20) {
    return { key:"silver", text:"SVIP 2", color:"#cfd8dc" };
  }
  if (level >= 10) {
    return { key:"vip", text:"SVIP 1", color:"#8bc34a" };
  }
  return null;
}


function loadProfile(){
  const p = JSON.parse(localStorage.getItem(KEY)) || defaultProfile;

  nameInput.value = p.name;

 profileNameText.textContent = p.name;
renderProfileVerified(__profileAuth.uid);

  

avatarPreview.src =
  fixMedia(p.avatar) || defaultProfile.avatar;



  const bioInput = document.getElementById("bioInput");
if(bioInput) bioInput.value = p.bio || "";


  avatarPreview.onerror = () => {
  avatarPreview.src = defaultProfile.avatar;
};
  setProfileAssetValue(coinVal, p.coins ?? 0);
  levelVal.textContent = p.level || 1;

  // ===== AVATAR VIP RING =====
  const lv = Number(p.level || 1);
  const ava = avatarPreview;

  // 🌟 Halo for high VIP
const wrap = document.querySelector(".avatar-wrap");
if(wrap){
  if(lv >= 1) wrap.classList.add("halo-on");   // LEGEND+
  else wrap.classList.remove("halo-on");
}


  ava.classList.remove("avatar-lv1","avatar-lv10","avatar-lv50","avatar-lv100");

  if(lv >= 1) ava.classList.add("avatar-lv100");
 




  setProfileAssetValue(coinSentVal, p.coinSent ?? 0);
  setProfileAssetValue(
  coinReceivedVal,
  p.coinReceived ?? 0
);
setProfileAssetValue(
  coinDepositVal,
  p.coinDeposit ?? 0
);
  
  // ⭐ EXP BAR
  const level = p.level || 1;
  const exp = p.exp || 0;
  const need = level * 100;

  if (expText) expText.textContent = `${exp} / ${need}`;
  if (expFill) {
    const percent = Math.min(100, (exp / need) * 100);
    expFill.style.width = percent + "%";
  }

  // 🎖 VIP BADGE
if (vipBadgeBox){
  vipBadgeBox.innerHTML = "";
  const badge = getVipBadge(p.level || 1);
  if (badge){
    vipBadgeBox.innerHTML = `
      <span class="vip-badge vip-${badge.key}">
        ${badge.text}
      </span>
    `;
  }
}

/* ===== OWN PROFILE COVER ===== */

if (!viewUid || viewUid === __profileAuth.uid) {

  renderProfileCover(p.cover);

}


// Chỉ cập nhật huy hiệu xác minh trên Profile
setTimeout(() => {
  renderProfileVerified(__profileAuth.uid);
}, 100);




}


const btnMessages =
  document.getElementById("btnMessages");

if (btnMessages) {

  btnMessages.onclick = () => {

    navigateProfilePage(
      "/messages.html",
      "Đang mở Tin nhắn..."
    );

  };

}



function resizeImageTo512(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();

    reader.onload = e => {
      img.src = e.target.result;
    };

    img.onload = () => {
      const canvas = document.createElement("canvas");
      const size = 512;
      canvas.width = size;
      canvas.height = size;

      const ctx = canvas.getContext("2d");

      // Crop center square
      const s = Math.min(img.width, img.height);
      const sx = (img.width - s) / 2;
      const sy = (img.height - s) / 2;

      ctx.drawImage(img, sx, sy, s, s, 0, 0, size, size);

      canvas.toBlob(
        blob => {
          if (!blob) return reject("resize failed");
          resolve(blob);
        },
        "image/jpeg",
        0.92 // quality 92%
      );
    };

    img.onerror = reject;
    reader.readAsDataURL(file);
  });
}


document.getElementById("btnSave").onclick = () => {

 // 🚫 ĐANG XEM PROFILE NGƯỜI KHÁC → KHÔNG LƯU
  if (viewUid && viewUid !== __profileAuth.uid) return;

  const current = JSON.parse(localStorage.getItem(KEY)) || defaultProfile;
  const uid = __profileAuth.uid || current.uid;

 const profile = {
    uid,
    name: nameInput.value.trim() || "Guest",
    avatar: fixAvatar(current.avatar) || defaultProfile.avatar,

    cover: resolveProfileCover(current.cover),

   coins: readProfileAssetValue(coinVal),
    level: Number(levelVal.textContent) || 1,
    exp: current.exp || 0,
    coinSent: current.coinSent || 0,
    coinReceived: current.coinReceived || 0,
    bio: current.bio || ""
  };

  localStorage.setItem(KEY, JSON.stringify(profile));

if(uid){
  socket.emit("profile-update", {
    name: profile.name,
    avatar: profile.avatar,
    bio: profile.bio
  });
}


  showMsg("✅ Đã lưu hồ sơ!");
};


loadProfile();
loadFriendCount();
loadFriendRequestCount();


const avatarInput = document.getElementById("avatarInput");
const btnChangeAvatar = document.getElementById("btnChangeAvatar");

/* ==========================================
   PROFILE - CHANGE AVATAR BUTTON
========================================== */

const profileAvatarCamera =
  document.querySelector(".avatar-camera");

if (profileAvatarCamera) {

  profileAvatarCamera.onclick = (e) => {

    e.preventDefault();
    e.stopPropagation();

    if (viewUid && viewUid !== __profileAuth.uid) return;

    avatarInput.click();
  };
}

avatarInput.onchange = async () => {

   // 🚫 ĐANG XEM PROFILE NGƯỜI KHÁC → KHÔNG ĐỔI AVATAR
  if (viewUid && viewUid !== __profileAuth.uid) return;

  const file = avatarInput.files[0];
  if (!file) return;

  const fd = new FormData();
  fd.append("avatar", file);

  const res = await fetch("/api/upload-avatar", {
  method: "POST",
  headers: { "x-uid": __profileAuth.uid || "" },
  body: fd
});


  const data = await res.json();
  if (!data.url) {
    showMsg("❌ Upload thất bại");
    return;
  }

  const avatarUrl = data.url;

  // update UI
  avatarPreview.src = avatarUrl;

  // lưu vào profile
  const p = JSON.parse(localStorage.getItem(KEY)) || defaultProfile;
  p.avatar = avatarUrl;
  localStorage.setItem(KEY, JSON.stringify(p));

  // sync realtime
  if (__profileAuth.uid) {
    socket.emit("profile-update", { avatar: avatarUrl });
    
  }
};


function addExp(amount){
  const p = JSON.parse(localStorage.getItem(KEY)) || defaultProfile;
  p.exp = (p.exp || 0) + amount;

  let need = p.level * 100;

  while (p.exp >= need) {
    p.exp -= need;
    p.level++;
    need = p.level * 100;
  }

  localStorage.setItem(KEY, JSON.stringify(p));
  loadProfile();
}



/* ==========================================
   PROFILE PASSWORD FORM COMPATIBILITY V1.1
   Account identity and native submit guard
========================================== */

(function initProfilePasswordForms() {

  "use strict";

  const protectedForms = [
    "changePasswordForm",
    "changeSecurityCodeForm",
    "transferSecurityForm"
  ];

  const identityFields = [
    "changePasswordUsername",
    "deleteAccountUsername"
  ];

  function syncPasswordFormIdentity() {

    let identity = "";

    try {

      const profile = JSON.parse(
        localStorage.getItem("user_profile") || "{}"
      );

      const profileUid = String(
        profile?.uid || ""
      ).trim();

      const loginUid = String(
        localStorage.getItem("login_uid") || ""
      ).trim();

      const authUid = String(
        window.__profileAuth?.uid || ""
      ).trim();

      if (
        profileUid &&
        profileUid === loginUid &&
        profileUid === authUid
      ) {

        identity = profileUid;

      }

    } catch (_) {

      identity = "";

    }

    identityFields.forEach(fieldId => {

      const field = document.getElementById(fieldId);

      if (!field) return;

      field.value = identity;

    });

  }

  protectedForms.forEach(formId => {

    const form = document.getElementById(formId);

    if (!form) return;

    form.addEventListener("submit", event => {

      event.preventDefault();

    });

  });

  identityFields.forEach(fieldId => {

    const field = document.getElementById(fieldId);

    if (!field?.form) return;

    field.form.addEventListener(
      "focusin",
      syncPasswordFormIdentity
    );

  });

  window.addEventListener("storage", event => {

    if (
      event.key === null ||
      event.key === "user_profile" ||
      event.key === "login_uid"
    ) {

      syncPasswordFormIdentity();

    }

  });

  window.addEventListener(
    "pageshow",
    syncPasswordFormIdentity
  );

  window.addEventListener(
    "lsp:account-context-changed",
    syncPasswordFormIdentity
  );

  syncPasswordFormIdentity();

})();



// ===== CHANGE PASSWORD =====
const passModal = document.getElementById("passModal");
const btnChangePass = document.getElementById("btnChangePass");

if(btnChangePass){
  btnChangePass.onclick = ()=>{
    passModal.classList.remove("hidden");
    hideTabbar();
  };
}

function closePass(){
  passModal.classList.add("hidden");
  showTabbar();
}

// Ẩn tab bar khi mở đổi mật khẩu (mobile)
function hideTabbar(){
  document.querySelector(".mobile-tabbar")?.classList.add("hide-force");
}

function showTabbar(){
  document.querySelector(".mobile-tabbar")?.classList.remove("hide-force");
}



// 👉 Tap nền đen để đóng passModal (mobile-friendly)
passModal
  ?.querySelector(".modal-backdrop")
  ?.addEventListener("click", closePass);



async function submitChangePass(){
  const oldEl  = document.getElementById("oldPass");
  const newEl  = document.getElementById("newPass");
  const new2El = document.getElementById("newPass2");

  const securityCode = (oldEl?.value || "").trim();
  const newPassword  = (newEl?.value || "").trim();
  const newPassword2 = (new2El?.value || "").trim();

  if(!securityCode || !newPassword || !newPassword2){
    showMsg("Nhập đầy đủ thông tin");
    return;
  }

  if(newPassword.length < 6){
    showMsg("Mật khẩu mới phải >= 6 ký tự");
    return;
  }

  if(newPassword !== newPassword2){
    showMsg("Mật khẩu nhập lại không khớp");
    return;
  }

  const username = __profileAuth?.uid;
  if(!username){
    showMsg("Chưa đăng nhập");
    return;
  }

  const res = await fetch("/api/change-password",{
    method:"POST",
    headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({
      username,
      securityCode,
      newPassword
    })
  });

  const data = await res.json();

  if(data.ok){
    showMsg("Đổi mật khẩu thành công");
    closePass();

    // xoá input cho sạch
    if(oldEl)  oldEl.value  = "";
    if(newEl)  newEl.value  = "";
    if(new2El) new2El.value = "";
    return;
  }

  // map lỗi theo backend
  if(data.error === "missing"){
    showMsg("Thiếu dữ liệu");
    return;
  }
  if(data.error === "notfound"){
    showMsg("Tài khoản không tồn tại");
    return;
  }
  if(data.error === "invalid"){
    showMsg("Mã bảo mật không đúng");
    return;
  }

  showMsg("Đổi mật khẩu thất bại");
}




/* ==========================================
   GLOBAL MESSAGE - RESET CLICK HANDLER
========================================== */

function showMsg(text, title = "Thông báo") {

  const modal = document.getElementById("msgModal");
  const titleEl = document.getElementById("msgTitle");
  const textEl = document.getElementById("msgText");
  const okBtn = document.getElementById("msgOk");

  if (!modal || !titleEl || !textEl || !okBtn) return;


  /* ===== I18N GLOBAL MESSAGE LOCALIZATION ===== */

  const messageKeys = new Map([
    ["🚫 Bạn không thể tương tác với người này", "friends.interactionDenied"],
    ["🚫 Bạn không thể gửi lời mời cho người này", "friends.requestDenied"],
    ["📨 Đã gửi lời mời kết bạn", "friends.requestSentNotice"],
    ["Huỷ lời mời kết bạn?", "friends.cancelRequestConfirm"],
    ["❌ Đã huỷ lời mời", "friends.requestCanceled"],
    ["Huỷ kết bạn?", "friends.unfriendConfirm"],
    ["🚫 Đã huỷ kết bạn", "friends.friendRemoved"],
    ["Chặn người này?", "friends.blockConfirm"],
    ["⛔ Đã chặn", "friends.userBlocked"],
    ["🔒 Chỉ có thể nhắn tin khi đã là bạn", "friends.messageRestricted"],
    ["👥 Hai bạn đã là bạn bè, có thể nhắn tin!", "friends.friendshipAccepted"],
    ["🚫 Hai bạn không còn là bạn bè", "friends.friendshipEnded"],
    ["🚫 Bạn không thể xem hồ sơ của người này", "friends.profileAccessDenied"],
    ["🔓 Bạn đã được gỡ chặn", "friends.unblockedByUser"],
    ["✅ Đã cập nhật tên hiển thị", "profile.displayNameUpdated"],
    ["✅ Đã lưu hồ sơ!", "profile.saved"],
    ["❌ Upload thất bại", "profile.uploadFailed"],
    ["Đã lưu giới thiệu", "profile.bioSaved"],
    ["Upload ảnh bìa thất bại", "profile.coverUploadFailed"],
    ["Đã cập nhật ảnh bìa", "profile.coverUpdated"],
    ["Lỗi xử lý ảnh bìa", "profile.coverProcessingFailed"],
    ["You cannot access this wallet.", "wallet.accessDenied"],
    ["🚫 Bạn không thể đầu tư bằng tài khoản này", "wallet.investAccessDenied"],
    ["🚫 Bạn không thể nạp coin cho tài khoản này", "wallet.topupAccessDenied"],
    ["🚫 Bạn không thể chuyển kim cương từ tài khoản này", "transfer.accessDenied"],
    ["❌ Không tìm thấy người chơi", "transfer.recipientNotFound"],
    ["🚫 Không thể xem lịch sử nạp của người khác", "deposit.privateHistory"],
    ["Mật khẩu mới phải >= 6 ký tự", "validation.passwordMinLength"],
    ["Mật khẩu nhập lại không khớp", "validation.passwordMismatch"],
    ["Chưa đăng nhập", "errors.signInRequired"],
    ["Đổi mật khẩu thành công", "security.passwordUpdated"],
    ["Thiếu dữ liệu", "validation.missingData"],
    ["Tài khoản không tồn tại", "errors.accountNotFound"],
    ["Mã bảo mật không đúng", "security.invalidCode"],
    ["Đổi mật khẩu thất bại", "security.passwordUpdateFailed"],
    ["Please sign in first.", "errors.signInRequired"],
    ["New security code must contain 6 to 72 digits only.", "validation.securityCodeByteLength"],
    ["Confirm security code must contain 6 to 72 digits only.", "validation.securityCodeByteLength"],
    ["Security code must contain 6 to 72 digits only.", "validation.securityCodeByteLength"],
    ["Security codes do not match.", "validation.securityCodeMismatch"],
    ["Please choose a different security code.", "validation.differentSecurityCode"],
    ["Unable to update security code.", "security.codeUpdateFailed"],
    ["Security code updated successfully.", "security.codeUpdated"],
    ["Security Updated", "security.updated"],
    ["Connection failed. Please try again.", "errors.connectionRetry"],
    ["Connection lost. Please try again.", "posts.connectionLost"],
    ["Deletion could not be confirmed. Please check your posts.", "posts.deleteCheckList"],
    ["Unable to confirm deletion. Please try again.", "posts.deleteUnconfirmed"],
    ["Like could not be confirmed. Please check again.", "social.likeUnconfirmed"],
    ["Delete post", "posts.delete"],
    ["Like post", "social.likePost"],
    ["Xác nhận", "common.confirm"],
    ["Confirm", "common.confirm"],


    ["Logout Failed",
      "account.logoutFailedTitle"],

    ["Unable to sign out. Please try again.",
      "account.logoutFailedMessage"],



    ["Notification", "common.notification"],
    ["Thông báo", "common.notification"],

    ["Please fill in all required fields.",
      "validation.requiredFields"],

    ["Nhập đầy đủ thông tin",
      "validation.requiredFields"],

    ["Please complete all fields.",
      "validation.requiredFields"],

    ["Please enter a character name or UID.",
      "transfer.targetRequired"],

    ["Confirm Logout",
      "account.logoutConfirmTitle"],

    ["Xác nhận đăng xuất",
      "account.logoutConfirmTitle"],

    ["Are you sure you want to sign out of all devices?",
      "account.logoutConfirmMessage"]

  ]);

  function localizeMessage(element, value) {

    const original = String(value ?? "");

    const key = messageKeys.get(original.trim());

    element.removeAttribute("data-i18n");

    if (key) {

      element.setAttribute("data-i18n", key);

      element.textContent =
        profileModalT(key, original);

    } else {

      element.textContent = original;

    }

  }

  localizeMessage(titleEl, title);
  localizeMessage(textEl, text);

  /* ===== END I18N GLOBAL MESSAGE LOCALIZATION ===== */

  // Xóa sự kiện xác nhận cũ, kể cả đăng xuất.
  okBtn.onclick = null;

  // Thông báo thông thường: xác nhận chỉ đóng popup.
  okBtn.onclick = () => {
    closeMsg();
  };

  modal.classList.remove("hidden");
}

function closeMsg() {

  const modal = document.getElementById("msgModal");
  const okBtn = document.getElementById("msgOk");

  if (!modal) return;

  modal.classList.add("hidden");

  // Không giữ lại hành động từ popup trước.
  if (okBtn) {
    okBtn.onclick = null;
  }
}




/* ==========================================
   PROFILE MOBILE TAB BAR
   SMOOTH PAGE TRANSITION
========================================== */

document.querySelectorAll(".tab-item").forEach(tab => {

  tab.onclick = () => {

    const type = tab.dataset.tab;

    // Đang ở trang Profile
    if (type === "profile") return;

    // Nút Settings sử dụng xử lý riêng
    if (!type) return;

    const routes = {

      lobby: {
        url: "/lobby.html",
        label: "Đang mở Sảnh LIVE..."
      },

      chat: {
        url: "/messages.html",
        label: "Đang mở Tin nhắn..."
      },

      hot: {
        url: "/social.html",
        label: "Đang mở Bảng tin..."
      }

    };

    const route = routes[type];

    if (!route) return;

    navigateProfilePage(
      route.url,
      route.label
    );

  };

});



const bioInput = document.getElementById("bioInput");

if (bioInput) {

  bioInput.onblur = () => {

    // 🚫 ĐANG XEM PROFILE NGƯỜI KHÁC → KHÔNG GHI
    if (viewUid && viewUid !== __profileAuth.uid) return;

    const p = JSON.parse(localStorage.getItem(KEY)) || defaultProfile;
    p.bio = bioInput.value.slice(0, 300);
    localStorage.setItem(KEY, JSON.stringify(p));

    if (__profileAuth.uid) {
      socket.emit("profile-update", { bio: p.bio });
    }

    showMsg("Đã lưu giới thiệu");
  };
}



/* ==========================================
   PROFILE BOTTOM BAR V6.0
   ALWAYS VISIBLE
========================================== */

const tabbar =
  document.querySelector(".mobile-tabbar");

function restoreProfileBottomBar() {

  if (!tabbar) return;

  tabbar.classList.remove("hide");
}

restoreProfileBottomBar();

window.addEventListener(
  "pageshow",
  restoreProfileBottomBar
);



// nếu có bottom-sheet mobile
document.getElementById("sheetLogout")?.addEventListener("click", ()=>{
  closeProfileSheet?.();
  confirmLogoutProfile();
});



/* ==========================================
   LSP SECURE LOGOUT - V1.1
========================================== */

function confirmLogoutProfile() {

  showMsg(
    profileModalT(
      "account.logoutConfirmMessage",
      "Are you sure you want to sign out of all devices?"
    ),
    profileModalT(
      "account.logoutConfirmTitle",
      "Confirm Logout"
    )
  );

  const okBtn =
    document.getElementById("msgOk");

  if (!okBtn) return;

  okBtn.onclick = async () => {

    if (okBtn.disabled) return;

    okBtn.disabled = true;

    const originalText =
      okBtn.textContent;

    okBtn.textContent = profileModalT(
      "account.signingOut",
      "Signing out..."
    );

    try {

      const response = await fetch(
        "/api/auth/logout-all",
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store"
        }
      );

      const result = await response
        .json()
        .catch(() => null);

if (!response.ok || !result?.ok) {

  throw new Error("LOGOUT_FAILED");

}

/* ==========================================
   CLEANUP PUSH NOTIFICATION
========================================== */

try {

  if (window.LSPPush?.cleanup) {

    await window.LSPPush.cleanup();

  }

} catch (error) {

  console.warn(
    "[PUSH] Logout cleanup failed:",
    error
  );

}

// Disconnect current socket
      if (
        typeof socket !== "undefined" &&
        socket.connected
      ) {

        socket.disconnect();

      }

      // Remove local authentication data
      localStorage.removeItem("user_profile");
      localStorage.removeItem("login_uid");
      localStorage.removeItem("isGuest");

      window.location.replace("/login.html");

    } catch (error) {

      console.warn(
        "[SECURE LOGOUT]",
        error.message
      );

      showMsg(
        "Unable to sign out. Please try again.",
        "Logout Failed"
      );

      const retryBtn =
        document.getElementById("msgOk");

      if (retryBtn) {
        retryBtn.onclick = closeMsg;
      }

    } finally {

      okBtn.disabled = false;

      okBtn.textContent = originalText;

    }

  };

}




// ===== MOBILE TAB SETTINGS =====

const profileSheet = document.getElementById("profileSheet");
const tabSettings = document.getElementById("tabSettings");

if (tabSettings && profileSheet) {
  tabSettings.onclick = () => {
    profileSheet.classList.remove("hidden");
  };
}




function closeProfileSheet(){
  profileSheet.classList.add("hidden");
}

/* mở modal đổi mật khẩu từ sheet */
function openChangePass(){
  closeProfileSheet();
  hideTabbar();
  document.getElementById("passModal")?.classList.remove("hidden");
}



// 📱 Mobile: focus input → đẩy bottom-sheet lên
document.querySelectorAll("#passModal input").forEach(inp=>{
  inp.addEventListener("focus", ()=>{
    document.body.classList.add("keyboard-open");
  });
  inp.addEventListener("blur", ()=>{
    document.body.classList.remove("keyboard-open");
  });
});



if (btnChangeCover && coverInput) {
  btnChangeCover.onclick = () => coverInput.click();
}

if (coverInput) {
  coverInput.onchange = async () => {

   // 🚫 ĐANG XEM PROFILE NGƯỜI KHÁC → KHÔNG ĐỔI COVER
    if (viewUid && viewUid !== __profileAuth.uid) return;

    if (__coverUploading) return;
    __coverUploading = true;

    try {
      const file = coverInput.files[0];
      if (!file) return;

      const fd = new FormData();

      const resized = await resizeCoverImage(file);
      fd.append("cover", resized, "cover.jpg");

const res = await fetch("/api/upload-cover", {
  method: "POST",
  headers: { "x-uid": __profileAuth.uid || "" },
  body: fd
});


      const data = await res.json();
      if (!data.url) {
        showMsg("Upload ảnh bìa thất bại");
        return;
      }

      const coverUrl = data.url;

      // ✅ update UI
      coverPreview.src = coverUrl;

      // ✅ lưu local
      const p = JSON.parse(localStorage.getItem(KEY)) || defaultProfile;
      p.cover = coverUrl;
      localStorage.setItem(KEY, JSON.stringify(p));

      // ✅ sync realtime (DELAY cho mobile)
      if (__profileAuth.uid) {
        setTimeout(() => {
          socket.emit("profile-update", { cover: coverUrl });
        }, 300);
      }

      showMsg("Đã cập nhật ảnh bìa");
    } catch (e) {
      console.error("Cover upload failed", e);
      showMsg("Lỗi xử lý ảnh bìa");
    } finally {
      __coverUploading = false;
       // 🔥 reset input để mobile nhận change lần sau
  coverInput.value = "";
    }
  };
}




async function resizeCoverImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();

    reader.onload = e => img.src = e.target.result;

    img.onload = () => {
      const maxW = 1280;
      const scale = Math.min(1, maxW / img.width);

      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        blob => blob ? resolve(blob) : reject(),
        "image/jpeg",
        0.85
      );
    };

    reader.readAsDataURL(file);
  });
}



async function loadFriendCount(){
  const uid = __profileAuth.uid;
  if(!uid) return;

  try{
    const res = await fetch("/api/friends/" + uid);
    const data = await res.json();

    const count = (data.friends || []).length;
    const badge = document.getElementById("friendCount");

    if(!badge) return;

badge.textContent = count;
badge.hidden = false;


  }catch(e){
    console.warn("loadFriendCount failed", e);
  }
}

/* ==========================================
   PROFILE - FRIEND NOTIFICATION REALTIME
========================================== */

function refreshProfileFriendBadges() {

  if (!__profileAuth.uid) return;

  loadFriendCount();
  loadFriendRequestCount();

}

// Đồng bộ khi có thay đổi danh sách bạn bè
socket.on(
  "friend-updated",
  refreshProfileFriendBadges
);

// Nhận lời mời mới
socket.on(
  "friend-request",
  refreshProfileFriendBadges
);

// Chấp nhận kết bạn
socket.on(
  "friend-accepted",
  refreshProfileFriendBadges
);

// Phản hồi lời mời
socket.on(
  "friend-respond",
  refreshProfileFriendBadges
);

// Hủy kết bạn
socket.on(
  "friend-removed",
  refreshProfileFriendBadges
);

// Đồng bộ khi kết nối lại server
socket.on(
  "connect",
  refreshProfileFriendBadges
);

// Đồng bộ khi quay lại ứng dụng
document.addEventListener("visibilitychange", () => {

  if (document.visibilityState === "visible") {

    refreshProfileFriendBadges();

  }

});



/* ==========================================
   PROFILE - INCOMING REQUEST COUNTER
========================================== */

async function loadFriendRequestCount() {

  const uid = __profileAuth.uid;

  if (!uid) return;

  try {

    const res = await fetch(
      "/api/friends/" + encodeURIComponent(uid),
      {
        cache: "no-store",
        credentials: "same-origin"
      }
    );

    if (!res.ok) return;

    const data = await res.json();

    const pending = Array.isArray(data.requests)
      ? data.requests.length
      : 0;

    const badge =
      document.getElementById("friendReqCount");

    if (!badge) return;

badge.textContent = pending;
badge.hidden = false;

badge.classList.toggle(
  "has-requests",
  pending > 0
);

  } catch (error) {

    console.warn(
      "[FRIEND REQUEST COUNT]",
      error
    );

  }

}
function renderProfileViewOnly(p){

  // avatar + name
  avatarPreview.src = fixMedia(p.avatar) || defaultProfile.avatar;
  profileNameText.textContent = p.name || "User";
  renderProfileVerified(p.uid);

  // bio (chỉ xem)
  const bioInput = document.getElementById("bioInput");
  if (bioInput){
    bioInput.value = p.bio || "";
    bioInput.disabled = true;
  }

/* ===== PUBLIC PROFILE COVER ===== */

renderProfileCover(p.cover);

  // ===== BASIC STATS =====
  const level = Number(p.level || 1);
  const exp   = Number(p.exp || 0);
  const need  = level * 100;

  levelVal.textContent = level;

  setProfileAssetValue(coinVal, p.coins ?? 0);
  setProfileAssetValue(coinSentVal, p.coinSent ?? 0);
  setProfileAssetValue(
  coinReceivedVal,
  p.coinReceived ?? 0
);

  if (coinDepositVal){
    setProfileAssetValue(
  coinDepositVal,
  p.coinDeposit ?? 0
);
  }

  // ===== EXP BAR =====
  if (expText){
    expText.textContent = `${exp} / ${need}`;
  }

  if (expFill){
    expFill.style.width =
      Math.min(100, (exp / need) * 100) + "%";
  }

  // ===== VIP BADGE =====
  if (vipBadgeBox){
    vipBadgeBox.innerHTML = "";
    const badge = getVipBadge(level);
    if (badge){
      vipBadgeBox.innerHTML = `
        <span class="vip-badge vip-${badge.key}">
          ${badge.text}
        </span>
      `;
    }
  }

  // ===== AVATAR EFFECT =====
  const wrap = document.querySelector(".avatar-wrap");
  if (wrap){
    if (level >= 1) wrap.classList.add("halo-on");
    else wrap.classList.remove("halo-on");
  }

  avatarPreview.classList.remove(
    "avatar-lv1",
    "avatar-lv10",
    "avatar-lv50",
    "avatar-lv100"
  );

  if (level >= 1){
    avatarPreview.classList.add("avatar-lv100");
  }

  const crown = document.getElementById("avatarCrown");

  // ===== ẨN CHỨC NĂNG CHỦ TÀI KHOẢN =====
  document.querySelectorAll(
    "#btnSave, #btnChangeAvatar, #btnChangeCover, #btnChangePass, .btn-logout"
  ).forEach(el => el && (el.style.display = "none"));
}


// Only hide camera when viewing another profile
document.querySelectorAll(".avatar-camera").forEach(el => {

  el.style.display =
    viewUid && viewUid !== __profileAuth.uid
      ? "none"
      : "";

});


async function confirmClearChat(){
  if(!currentTargetUID) return;

  const ok = await showModal(
    "Bạn có chắc muốn xóa toàn bộ lịch sử tin nhắn?\nHành động này không thể hoàn tác.",
    "Xóa",
    "Huỷ"
  );

  if(!ok) return;

  clearChatHistory(currentTargetUID);
}


function clearChatHistory(peer){
  if(!auth?.uid || !peer) return;

  const key =
    auth.uid < peer
      ? "chat_" + auth.uid + "_" + peer
      : "chat_" + peer + "_" + auth.uid;

  // ❌ XÓA TOÀN BỘ LOCAL CHAT
  localStorage.removeItem(key);

  // ❌ reset UI
  renderedMsgIds.clear();
  chatBox.innerHTML = `
    <div class="msg-cleared">
      🗑️ Lịch sử tin nhắn đã được xóa
    </div>
  `;

  // ❌ reset badge
  renderUserList();

  // (tuỳ chọn) báo server
  socket.emit("chat-cleared", { peer });
}



socket.on("system-notify", data => {
  if (!data) return;

  // 💰 NẠP COIN
  if (data.type === "topup") {
    showToast(data.text || "Bạn vừa được nạp coin", "success");
    return;
  }

   // ➖ TRỪ COIN
  if (data.type === "withdraw") {
     notifyWithdraw(data);
  }

  // 🚫 KHOÁ TÀI KHOẢN
  if (data.type === "lock") {
    showToast(
      data.reason || "🚫 Tài khoản của bạn đã bị khoá",
      "error"
    );

    localStorage.removeItem("user_profile");
    localStorage.removeItem("login_uid");
    localStorage.removeItem("isGuest");

    setTimeout(() => {
      location.href = "/login.html";
    }, 2000);
  }
});


function showToast(text, type = "info", timeout = 3500){

  const box = document.getElementById("toast-container");
  if (!box) return;

  const icons = {
    info: "ℹ️",
    success: "✅",
    error: "❌",
    warn: "⚠️"
  };

  const safeType = Object.hasOwn(icons, type)
    ? type
    : "info";

  const toastKeys = new Map([
    [
      "Bạn vừa được nạp coin",
      "wallet.coinsAdded"
    ],
    [
      "Coins have been added to your account.",
      "wallet.coinsAdded"
    ],
    [
      "Tài khoản của bạn vừa bị trừ coin",
      "wallet.coinsDeducted"
    ],
    [
      "Coins have been deducted from your account.",
      "wallet.coinsDeducted"
    ],
    [
      "🚫 Tài khoản của bạn đã bị khoá",
      "account.locked"
    ],
    [
      "Your account has been locked.",
      "account.locked"
    ]
  ]);

  const original = String(text ?? "");
  const key = toastKeys.get(original.trim());

  const div = document.createElement("div");
  div.className = `toast ${safeType}`;

  const icon = document.createElement("span");
  icon.className = "icon";
  icon.textContent = icons[safeType];

  const message = document.createElement("span");
  message.className = "msg";

  if (key) {

    message.setAttribute("data-i18n", key);
    message.textContent = profileModalT(key, original);

  } else {

    message.setAttribute("data-i18n-ignore", "");
    message.textContent = original;

  }

  div.append(icon, message);
  box.appendChild(div);

  setTimeout(() => div.remove(), timeout);

}




function showWithdrawNotify(data){
  const text =
    data.text ||
    "Tài khoản của bạn vừa bị trừ coin";

  openSysModal(text);
}

function notifyWithdraw(data){
  const text =
    data?.text ||
    "➖ Tài khoản của bạn vừa bị trừ coin";

  // ưu tiên modal nếu tồn tại
  if (typeof openSysModal === "function") {
    openSysModal(text);
    return;
  }

  // fallback toast
  if (typeof showToast === "function") {
    showToast(text, "error", 5000);
    return;
  }

  // fallback cuối cùng
  alert(text);
}



function showForceLogoutModal(message){

  let modal = document.getElementById("forceLogoutModal");

  if (!modal) {

    modal = document.createElement("div");
    modal.id = "forceLogoutModal";

    modal.innerHTML = `
      <div class="fl-backdrop"></div>
      <div class="fl-box">
        <div class="fl-icon">🚫</div>
        <div class="fl-title" data-i18n="account.sessionEnded"></div>
        <div class="fl-msg"></div>
        <div class="fl-sub" data-i18n="account.redirectingLogin"></div>
      </div>
    `;

    document.body.appendChild(modal);

  }

  profileModalSetLabel(
    modal.querySelector(".fl-title"),
    "account.sessionEnded",
    "Session Ended"
  );

  profileModalSetLabel(
    modal.querySelector(".fl-sub"),
    "account.redirectingLogin",
    "You will be redirected to the login page."
  );

  const messageEl = modal.querySelector(".fl-msg");
  const original = String(message ?? "");

  messageEl.removeAttribute("data-i18n");
  messageEl.removeAttribute("data-i18n-ignore");

  const normalized = original.trim();

  const defaultMessages = new Set([
    "",
    "Tài khoản của bạn đã bị đăng xuất",
    "Tài khoản của bạn đã bị đăng xuất.",
    "You have been signed out",
    "You have been signed out."
  ]);

  if (defaultMessages.has(normalized)) {

    profileModalSetLabel(
      messageEl,
      "account.forceLogout",
      "You have been signed out."
    );

  } else {

    messageEl.setAttribute("data-i18n-ignore", "");
    messageEl.textContent = original;

  }

  modal.classList.add("show");

}


/*
socket.on("force-logout", (data) => {
  const msg = data?.message || "Tài khoản của bạn đã bị đăng xuất";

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
*/


const btnTransferCoin = document.getElementById("btnTransferCoin");
const transferModal = document.getElementById("transferModal");

if(btnTransferCoin){

  btnTransferCoin.onclick = ()=>{

    // chỉ cho chuyển coin của chính mình
    if(viewUid && viewUid !== __profileAuth.uid){
      showMsg("🚫 Bạn không thể chuyển kim cương từ tài khoản này");
      return;
    }

    if (
  !lspTransferSessionCurrent() ||
  transferSubmitting
) return;

lspInvalidateTransferPreview();

transferModal.classList.remove("hidden");
  };

}

function closeTransfer() {
  if (transferSubmitting) return;

  lspInvalidateTransferPreview();
  pendingTransfer = null;

  closeTransferConfirm();

  transferModal.classList.add("hidden");
}

function profileModalT(key, fallback) {

  const engine = window.LSPi18n;

  if (
    engine &&
    typeof engine.t === "function"
  ) {
    return engine.t(key, {}, fallback);
  }

  return fallback;

}

function profileModalSetLabel(element, key, fallback) {

  if (!element) return;

  element.setAttribute("data-i18n", key);

  element.textContent =
    profileModalT(key, fallback);

}

let pendingTransfer = null;


/* LSP TRANSFER PERSISTENT CLIENT V1 */
const lspTransferPageUID = window.__profileAuth?.uid;
const lspTransferPageEpoch =
  localStorage.getItem("lsp_session_epoch");

let lspTransferSessionInvalidated = false;

function lspTransferSessionCurrent() {
  try {
    const profile = JSON.parse(
      localStorage.getItem("user_profile") || "{}"
    );

    return (
      !lspTransferSessionInvalidated &&
      !!lspTransferPageUID &&
      profile.uid === lspTransferPageUID &&
      localStorage.getItem("lsp_session_epoch") ===
        lspTransferPageEpoch
    );
  } catch {
    return false;
  }
}

window.addEventListener("storage", event => {
  if (
    event.key === null ||
    event.key === "lsp_session_epoch" ||
    event.key === "user_profile"
  ) {
    if (!lspTransferSessionCurrent()) {
      lspTransferSessionInvalidated = true;
    }
  }
});

const lspTransferStorageKey =
  "lsp_transfer_pending_v1:" +
  encodeURIComponent(lspTransferPageUID || "");

function lspReadTransferRequest() {
  const raw = localStorage.getItem(
    lspTransferStorageKey
  );

  if (raw === null) return null;

  const value = JSON.parse(raw);

  if (
    !value ||
    value.uid !== lspTransferPageUID ||
    typeof value.target !== "string" ||
    !value.target ||
    value.target.length > 128 ||
    !Number.isSafeInteger(value.amount) ||
    value.amount <= 0 ||
    value.amount > 1000000000 ||
    typeof value.requestId !== "string" ||
    !/^(\d{13})\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      value.requestId
    )
  ) {
    throw new Error("INVALID_PENDING_TRANSFER");
  }

  return value;
}

function lspTransferRequestExpired(requestId) {
  const ts = Number(requestId.split(".")[0]);
  const now = Date.now();

  return (
    ts > now + 300000 ||
    now - ts >= 7 * 86400000
  );
}


/* LSP TRANSFER PREVIEW STATE V1 */
let lspTransferPreviewId = null;
let lspTransferRecipient = null;

function lspInvalidateTransferPreview() {
  lspTransferPreviewId = null;
  lspTransferRecipient = null;

  document.getElementById("transferPreview")
    ?.classList.add("hidden");
}


function submitTransfer(){


  if (
  transferSubmitting ||
  !lspTransferSessionCurrent()
) return;


  const target = document
    .getElementById("transferTarget")
    .value
    .trim();

  const amount = Number(
    document.getElementById("transferAmount").value
  );

if (
  !target ||
  !Number.isSafeInteger(amount) ||
  amount <= 0 ||
  amount > 1000000000
) {
  showMsg("Invalid recipient or diamond amount.");
  return;
}

if (
  !socket.connected ||
  !lspTransferRecipient ||
  lspTransferRecipient.target !== target
) {
  showMsg(
    profileModalT(
      "transfer.invalidRecipient",
      "Please select a valid recipient."
    )
  );
  return;
}
const name =
  document.getElementById("previewName")
    .textContent.trim();

  const level =
    document.getElementById("previewLevel").textContent;

  const avatar =
    document.getElementById("previewAvatar").src;

  if(!name){
    showMsg(profileModalT("transfer.invalidRecipient", "Please select a valid recipient."));
    return;
  }

  // lưu tạm
/* LSP TRANSFER RECIPIENT PINNING V1 */
pendingTransfer = Object.freeze({
  target: lspTransferRecipient.uid,
  amount
});

  // render confirm modal
  document.getElementById("confirmAvatar").src = avatar;
  document.getElementById("confirmName").textContent = name;
  document.getElementById("confirmLevel").textContent = level;
  document.getElementById("confirmAmount").textContent =
  amount.toLocaleString("en-US");

  document
    .getElementById("transferConfirmModal")
    .classList.remove("hidden");
}




function closeTransferConfirm() {

  if (transferSubmitting) return;
pendingTransfer = null;

  const input = document.getElementById(
    "transferSecurityCode"
  );

  const error = document.getElementById(
    "transferSecurityError"
  );

  if (input) {
    input.value = "";
    input.type = "password";
  }

  const toggle = document.querySelector(
    ".transfer-security-toggle"
  );

  if (toggle) {
    profileModalSetLabel(
      toggle,
      "common.show",
      "SHOW"
    );

    toggle.setAttribute(
      "data-i18n-aria-label",
      "transfer.showSecurityCode"
    );
    toggle.setAttribute(
      "aria-label",
      profileModalT("transfer.showSecurityCode", "Show security code")
    );
  }

  if (error) {
    error.textContent = "";
    error.classList.add("hidden");
  }

  document.getElementById(
    "transferConfirmModal"
  ).classList.add("hidden");
}



/* ==========================================
   SUBMIT DIAMOND TRANSFER REQUEST
========================================== */

let transferSubmitting = false;


/* ==========================================
   SECURE DIAMOND TRANSFER
========================================== */

function toggleTransferSecurityCode() {

  const input = document.getElementById(
    "transferSecurityCode"
  );

  const button = document.querySelector(
    ".transfer-security-toggle"
  );

  if (!input || !button) return;

  const visible = input.type === "password";

  input.type = visible ? "text" : "password";
  profileModalSetLabel(
    button,
    visible ? "common.hide" : "common.show",
    visible ? "HIDE" : "SHOW"
  );

  button.setAttribute(
    "data-i18n-aria-label",
    visible
      ? "transfer.hideSecurityCode"
      : "transfer.showSecurityCode"
  );

  button.setAttribute(
    "aria-label",
    visible ? profileModalT("transfer.hideSecurityCode", "Hide security code") : profileModalT("transfer.showSecurityCode", "Show security code")
  );
}


function showTransferSecurityError(message) {

  const box = document.getElementById(
    "transferSecurityError"
  );

  if (!box) return;

  box.textContent = message;
  box.classList.remove("hidden");
}


/* LSP TRANSFER CROSS TAB LOCK V1 */
async function confirmTransfer() {
  if (
    transferSubmitting ||
    !pendingTransfer ||
    !lspTransferSessionCurrent()
  ) return;

  if (
    !navigator.locks ||
    typeof navigator.locks.request !== "function"
  ) {
    showTransferSecurityError(
      "Secure transfer is unavailable on this device."
    );
    return;
  }

  const selectedTransfer = pendingTransfer;

  try {
    await navigator.locks.request(
      lspTransferStorageKey,
      {
        mode: "exclusive",
        ifAvailable: true
      },
lock => {
  /* LSP TRANSFER LOCK SESSION GUARD V1 */
  if (
    pendingTransfer !== selectedTransfer ||
    !lspTransferSessionCurrent()
  ) return;

  if (!lock) {
    showTransferSecurityError(
      "Another transfer is in progress."
    );
    return;
  }

  return lspConfirmTransferLocked();
}
    );
} catch {
  /* LSP TRANSFER EXCEPTION RECOVERY V1 */
  if (
    !lspTransferSessionCurrent() ||
    pendingTransfer !== selectedTransfer
  ) return;

  transferSubmitting = false;

  const input = document.getElementById(
    "transferSecurityCode"
  );

  if (input) input.value = "";

  const btn = document.querySelector(
    "#transferConfirmModal .btn-confirm"
  );

  if (btn) {
    btn.disabled = false;

    profileModalSetLabel(
      btn,
      "transfer.submitRequest",
      "Submit Transfer Request"
    );
  }

  showTransferSecurityError(
    "Transfer result unconfirmed. Retry the same recipient and amount safely."
  );
}
}

function lspConfirmTransferLocked() {

 if (
  !pendingTransfer ||
  transferSubmitting ||
  !socket.connected ||
  !lspTransferSessionCurrent()
) return;

  const securityInput = document.getElementById(
    "transferSecurityCode"
  );

  const securityCode = securityInput?.value || "";

  const errorBox = document.getElementById(
    "transferSecurityError"
  );

  if (errorBox) {
    errorBox.textContent = "";
    errorBox.classList.add("hidden");
  }

  if (!securityCode.trim()) {

    showTransferSecurityError(
      profileModalT("transfer.securityCodeRequired", "Please enter your account security code.")
    );

    securityInput?.focus();
    return;
  }

/* LSP TRANSFER SAFE RETRY V1 */
let request;

try {
  const previous = lspReadTransferRequest();

  if (previous) {
    if (lspTransferRequestExpired(previous.requestId)) {
      showTransferSecurityError(
        "Previous transfer expired. Contact support to verify its result before sending again."
      );
      return;
    }

    if (
      previous.target !== pendingTransfer.target ||
      previous.amount !== pendingTransfer.amount
    ) {
      showTransferSecurityError(
        "An unresolved transfer exists. Retry the original recipient and amount first."
      );
      return;
    }

    request = Object.freeze(previous);

  } else {
    request = Object.freeze({
      uid: lspTransferPageUID,
      target: pendingTransfer.target,
      amount: pendingTransfer.amount,
      requestId:
        Date.now() + "." + crypto.randomUUID()
    });

    localStorage.setItem(
      lspTransferStorageKey,
      JSON.stringify(request)
    );
  }

} catch {
  showTransferSecurityError(
    "Secure transfer storage unavailable."
  );
  return;
}

  const avatar = document.getElementById(
    "confirmAvatar"
  ).src;

  const name = document.getElementById(
    "confirmName"
  ).textContent;

  const level = document.getElementById(
    "confirmLevel"
  ).textContent;

  const amount = request.amount;

  const btn = document.querySelector(
    "#transferConfirmModal .btn-confirm"
  );

  transferSubmitting = true;


  if (securityInput) {
  securityInput.value = "";
}


  if (btn) {
    btn.disabled = true;
    profileModalSetLabel(
      btn,
      "transfer.submitting",
      "Submitting transfer request..."
    );
  }

return new Promise((resolve, reject) => {
socket.timeout(10000).emit(
    "coin-transfer",
{
  target: request.target,
  recipientUid: request.target,
  requestId: request.requestId,
  amount,
  securityCode
},
(err, result) => {
  try {

    if (!lspTransferSessionCurrent()) return;

  transferSubmitting = false;

      // Never retain the entered code after submission
      if (securityInput) securityInput.value = "";

      if (btn) {
        btn.disabled = false;
        profileModalSetLabel(
          btn,
          "transfer.submitRequest",
          "Submit Transfer Request"
        );
      }

      if (err) {
        showTransferSecurityError(
          "Transfer result unconfirmed. Retry the same recipient and amount safely."
        );
        return;
      }



      /* LSP TRANSFER SECURITY CODE RECOVERY V1 */
if (
  result?.ok === false &&
  result.error === "INVALID_SECURITY_CODE"
) {
  showTransferSecurityError(
    "Incorrect security code. Please try again."
  );

  securityInput?.focus();
  return;
}

if (
  result?.ok === false &&
  result.error === "SECURITY_CODE_LOCKED"
) {
  showTransferSecurityError(
    "Too many failed attempts. Please try again later."
  );

  return;
}

      /* LSP TRANSFER DEFINITIVE REJECTION V1 */
if (
  result?.ok === false &&
  result.committed === false &&
  result.definitive === true &&
  result.requestId === request.requestId &&
  [
    "INVALID_RECIPIENT",
    "INSUFFICIENT_BALANCE"
  ].includes(result.error)
) {
  try {
    const stored = lspReadTransferRequest();

    if (
      !stored ||
      stored.requestId !== request.requestId
    ) {
      throw new Error("REQUEST_CONTEXT_MISMATCH");
    }

    localStorage.removeItem(
      lspTransferStorageKey
    );

  } catch {
    showTransferSecurityError(
      "Transfer recovery storage unavailable."
    );
    return;
  }

  showTransferSecurityError(
    result.message || "Transfer rejected."
  );

  return;
}


      if (
  result?.ok !== true ||
  result.committed !== true ||
  result.requestId !== request.requestId ||
  typeof result.id !== "string" ||
  !result.id
) {

        showTransferSecurityError(
          result?.message ||
          "Transfer verification failed."
        );

        securityInput?.focus();
        return;
      }

/* LSP TRANSFER COMMITTED ACK V1 */
try {
  const stored = lspReadTransferRequest();

  if (
    !stored ||
    stored.requestId !== request.requestId
  ) {
    showTransferSecurityError(
      "Transfer state changed. Verify transfer history."
    );
    return;
  }

  localStorage.removeItem(lspTransferStorageKey);

} catch {
  showTransferSecurityError(
    "Transfer committed. Verify transfer history before retrying."
  );
  return;
}


      document.getElementById(
        "successAvatar"
      ).src = avatar;

      document.getElementById(
        "successName"
      ).textContent = name;

      document.getElementById(
        "successLevel"
      ).textContent = level;

      document.getElementById(
        "successAmount"
      ).textContent = amount.toLocaleString("en-US");

      pendingTransfer = null;

      closeTransferConfirm();
      closeTransfer();

      document.getElementById(
        "transferSuccessModal"
).classList.remove("hidden");

    } catch (error) {
      reject(error);
    } finally {
      resolve();
    }
    }
  );
});
}


function closeTransferSuccess(){
  document
    .getElementById("transferSuccessModal")
    .classList.add("hidden");
}


/* LSP TRANSFER PREVIEW RACE GUARD V1 */
const targetInput =
  document.getElementById("transferTarget");

targetInput.addEventListener("input", () => {
  lspInvalidateTransferPreview();
});

targetInput.addEventListener("blur", () => {
  if (
    !lspTransferSessionCurrent() ||
    transferModal.classList.contains("hidden")
  ) return;

  const target = targetInput.value.trim();

  if (
    socket.connected &&
    lspTransferRecipient?.target === target
  ) return;

  lspInvalidateTransferPreview();

  if (
    !target ||
    target.length > 128 ||
    !socket.connected
  ) return;

  lspTransferPreviewId = crypto.randomUUID();

  socket.emit("transfer-preview", {
    target,
    previewId: lspTransferPreviewId
  });
});

socket.on("disconnect", () => {
  lspInvalidateTransferPreview();
});

socket.on("transfer-preview-result", data => {
  if (
    !lspTransferSessionCurrent() ||
    transferModal.classList.contains("hidden") ||
    !data ||
    !lspTransferPreviewId ||
    data.previewId !== lspTransferPreviewId ||
    data.target !== targetInput.value.trim() ||
    !socket.connected
  ) return;

  lspTransferPreviewId = null;

  const box =
    document.getElementById("transferPreview");

  if (
    data.ok !== true ||
    typeof data.uid !== "string" ||
    !data.uid ||
    data.uid.length > 128
  ) {
    lspInvalidateTransferPreview();

    showMsg(
      profileModalT(
        "transfer.invalidRecipient",
        "Please select a valid recipient."
      )
    );

    return;
  }

  lspTransferRecipient = Object.freeze({
    target: data.target,
    uid: data.uid
  });

  document.getElementById("previewAvatar").src =
    data.avatar || "";

  document.getElementById("previewName").textContent =
    data.name || "Người dùng";

  document.getElementById("previewLevel").textContent =
    "Cấp độ " + (Number(data.level) || 1);

  /* LSP TRANSFER PREVIEW PRIVACY V1 */
  const previewCoins =
    document.getElementById("previewCoins");

  if (previewCoins) {
    previewCoins.textContent = "";
    previewCoins.hidden = true;
    previewCoins.style.display = "none";
  }

  box.classList.remove("hidden");
});


const btnTransferHistory =
document.getElementById("btnTransferHistory")

if(btnTransferHistory){

  btnTransferHistory.onclick = ()=>{

    document
      .getElementById("transferHistoryModal")
      .classList.remove("hidden")

      const list = document.getElementById("transferHistoryList");

if (list) {
  list.innerHTML = `
    <div class="history-empty" data-i18n="transaction.loading">
      ${profileModalT("transaction.loading", "Loading transaction history...")}
    </div>
  `;
}


    socket.emit("coin-transfer-history")

  }

}

function closeTransferHistory(){

  document
    .getElementById("transferHistoryModal")
    .classList.add("hidden");

}





let transferHistory = []
let historyTab = "send"

const tabSend = document.getElementById("tabSend")
const tabReceive = document.getElementById("tabReceive")

if(tabSend){
  tabSend.onclick = ()=>{
    historyTab = "send"
    tabSend.classList.add("active")
    tabReceive.classList.remove("active")
    renderTransferHistory()
  }
}

if(tabReceive){
  tabReceive.onclick = ()=>{
    historyTab = "receive"
    tabReceive.classList.add("active")
    tabSend.classList.remove("active")
    renderTransferHistory()
  }
}


/* ==========================================
   DIAMOND HISTORY - APPROVAL TRACKING
========================================== */

socket.on("coin-transfer-history-result", data => {

  if (data?.ok === false) {
    transferHistory = [];
    const box = document.getElementById(
      "transferHistoryList"
    );

    if (box) {
      box.textContent =
        data.error || "Unable to load transfer history.";
    }
    return;
  }

  transferHistory = Array.isArray(data?.history)
    ? data.history
    : [];

  renderTransferHistory();
});


// Xử lý ký tự HTML an toàn
function historyEscape(value) {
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



/* ==========================================
   DIAMOND TRANSFER STATUS - ENGLISH
========================================== */

function getTransferStatus(status) {

  switch (status) {

    case "pending":
      return {
        text: profileModalT("transaction.pending", "PENDING APPROVAL"),
        className: "pending",
        description:
          profileModalT("transaction.pendingDescription", "Your transfer request is awaiting administrator approval.")
      };

    case "rejected":
      return {
        text: profileModalT("transaction.rejected", "TRANSFER REJECTED"),
        className: "rejected",
        description:
          profileModalT("transaction.rejectedDescription", "Your request was rejected. The diamonds have been refunded to your wallet.")
      };

    case "approved":
      return {
        text: profileModalT("transaction.approved", "TRANSFER COMPLETED"),
        className: "approved",
        description:
          profileModalT("transaction.approvedDescription", "Your diamond transfer has been successfully completed.")
      };

    default:
      return {
        text: profileModalT("transaction.completed", "COMPLETED"),
        className: "approved",
        description:
          profileModalT("transaction.legacyDescription", "This transaction was completed before the approval system was introduced.")
      };
  }
}


// Render lịch sử chuyển / nhận
function renderTransferHistory() {

  const box = document.getElementById(
    "transferHistoryList"
  );

  if (!box) return;

  box.replaceChildren();

  const filtered = transferHistory
    .filter(t => t.type === historyTab)
    .sort((a, b) =>
      Number(b.time || 0) - Number(a.time || 0)
    );

  if (!filtered.length) {
    box.innerHTML = `
      <div class="history-empty" data-i18n="transaction.empty">
        ${profileModalT("transaction.empty", "No transactions found.")}
      </div>
    `;
    return;
  }

  filtered.forEach(t => {

    const status = getTransferStatus(t.status);

    const isSend = t.type === "send";

    const amount = Number(t.amount || 0);

    const validAmount =
      Number.isFinite(amount) && amount >= 0
        ? amount
        : 0;

    const time = Number(t.time || 0);

    const dateText =
      time > 0 && Number.isFinite(time)
        ? new Date(time).toLocaleString("en-US")
        : profileModalT("transaction.dateUnavailable", "Date unavailable");

    const processed = Number(t.processedAt || 0);

    const processedText =
      processed > 0 && Number.isFinite(processed)
        ? new Date(processed).toLocaleString("en-US")
        : "";

    const avatar = String(t.avatar || "");

    const safeAvatar =
      avatar.startsWith("/") ||
      avatar.startsWith("https://")
        ? avatar
        : "/assets/default-avatar.png";

    const div = document.createElement("div");

    div.className =
      `transfer-item transfer-history-card ` +
      `transfer-status-${status.className}`;

    div.innerHTML = `
      <div class="transfer-history-main">

        <div class="transfer-left">

          <img
            class="transfer-avatar"
            src="${historyEscape(fixMedia(safeAvatar))}"
            alt="Player"
          >

          <div class="transfer-person-info">

            <div class="transfer-name" data-i18n-ignore>
              ${historyEscape(t.name || "Player")}
            </div>

            <div class="transfer-time">
              ${historyEscape(dateText)}
            </div>

            <div class="transfer-uid">
              UID: <span data-i18n-ignore>${historyEscape(t.uid || "—")}</span>
            </div>

          </div>

        </div>

        <div class="transfer-amount ${
          isSend ? "transfer-send" : "transfer-receive"
        }">
          <span data-i18n-ignore>${isSend ? "-" : "+"}${validAmount.toLocaleString("en-US")}</span>

          <span class="history-unit">
            DIAMONDS
          </span>
        </div>

      </div>

      <div class="transfer-history-status-row">

        <span class="transfer-status-badge ${status.className}">
          <span class="transfer-status-dot"></span>
          ${status.text}
        </span>

        <span class="transfer-history-direction">
          ${isSend ? "SENT" : "RECEIVED"}
        </span>

      </div>

      <div class="transfer-history-description">
        ${historyEscape(status.description)}
      </div>

      ${processedText ? `
        <div class="transfer-history-processed">
          Processed on: ${historyEscape(processedText)}
        </div>
      ` : ""}

      ${t.id ? `
        <div class="transfer-history-reference">
          TRANSACTION ID · <span data-i18n-ignore>${historyEscape(t.id)}</span>
        </div>
      ` : ""}
    `;

    box.appendChild(div);
  });
}


// Cập nhật khi admin xử lý giao dịch
socket.on("diamond-transfer-update", () => {

  const modal = document.getElementById(
    "transferHistoryModal"
  );

  if (!modal || modal.classList.contains("hidden")) {
    return;
  }

  socket.emit("coin-transfer-history");
});



const btnDepositHistory =
  document.getElementById("btnDepositHistory")

const depositHistoryScreen =
  document.getElementById("depositHistoryScreen")

const depositHistoryList =
  document.getElementById("depositHistoryList")


if(btnDepositHistory){

  btnDepositHistory.onclick = ()=>{

    // 🚫 không cho xem lịch sử người khác
    if(viewUid && viewUid !== __profileAuth.uid){
      showMsg("🚫 Không thể xem lịch sử nạp của người khác")
      return
    }

    fetch("/api/deposit-history",{
      headers:{
        "x-uid":__profileAuth.uid
      }
    })
    .then(r=>r.json())
    .then(data=>{

      depositHistoryList.innerHTML = ""

      const list = data.history || data || []

      // ❗ không có dữ liệu
      if(list.length === 0){

depositHistoryList.innerHTML = `
  <div class="history-empty" data-i18n="deposit.empty">
    ${profileModalT("deposit.empty", "No diamond deposits found.")}
  </div>
`;

        depositHistoryScreen.classList.remove("hidden")
        return
      }

      // render lịch sử
      list.slice().reverse().forEach(item=>{

        const div = document.createElement("div")
        div.className = "transfer-item"

        div.innerHTML = `
        <div class="transfer-left">

          <img class="transfer-avatar"
          src="/icons/icon-192.png">

          <div>
            <div class="transfer-name" data-i18n="deposit.topup">
            ${profileModalT("deposit.topup", "Diamond Top-up")}
            </div>

            <div class="transfer-time" data-i18n-ignore>
            ${new Date(item.time).toLocaleString("en-US")}
            </div>
          </div>

        </div>


<div class="transfer-amount transfer-receive">
  <span data-i18n-ignore>+${Number(item.amount || 0).toLocaleString("en-US")}</span>
  <span class="history-unit" data-i18n="wallet.diamonds">${profileModalT("wallet.diamonds", "Diamonds")}</span>
</div>

        `

        depositHistoryList.appendChild(div)

      })

      depositHistoryScreen.classList.remove("hidden")

    })

  }

}


function closeDepositHistory(){
  depositHistoryScreen.classList.add("hidden")
}





/* ==========================================
   AUTO FIT COIN VALUES - SINGLE LINE V2.0
========================================== */

(function () {

  const VALUE_IDS = [
    "coinVal",
    "coinReceivedVal",
    "coinSentVal",
    "coinDepositVal"
  ];

  function fitCoinValue(el) {

    if (!el || !el.isConnected || el.clientWidth <= 0) {
      return;
    }

    // Khôi phục cỡ chữ gốc của giao diện
    el.style.removeProperty("font-size");

    const maxFont =
      parseFloat(getComputedStyle(el).fontSize) || 22;

    const width = el.clientWidth;

    // Nếu số đã vừa thì giữ nguyên cỡ chữ
    if (el.scrollWidth <= width) return;

    // Tìm cỡ chữ lớn nhất vừa đủ trên một dòng
    let low = 4;
    let high = Math.floor(maxFont * 4);
    let best = 4;

    while (low <= high) {

      const mid = Math.floor((low + high) / 2);

      el.style.setProperty(
        "font-size",
        (mid / 4) + "px",
        "important"
      );

      if (el.scrollWidth <= width) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }

    }

    el.style.setProperty(
      "font-size",
      (best / 4) + "px",
      "important"
    );

  }

  function initAutoFitCoinValues() {

    const elements = VALUE_IDS
      .map(id => document.getElementById(id))
      .filter(Boolean);

    if (!elements.length) return;

    let frame = 0;

    function scheduleFit() {

      if (frame) return;

      frame = requestAnimationFrame(() => {
        frame = 0;
        elements.forEach(fitCoinValue);
      });

    }

    // Cập nhật khi số dư thay đổi realtime
    const observer = new MutationObserver(scheduleFit);

    elements.forEach(el => {

      observer.observe(el, {
        childList: true,
        characterData: true,
        subtree: true
      });

    });

    // Cập nhật khi chiều rộng giao diện thay đổi
    if (typeof ResizeObserver !== "undefined") {

      const widths = new WeakMap();

      const resizeObserver = new ResizeObserver(entries => {

        entries.forEach(({ target }) => {

          const width = target.clientWidth;

          if (widths.get(target) !== width) {

            widths.set(target, width);
            scheduleFit();

          }

        });

      });

      elements.forEach(el => resizeObserver.observe(el));

    }

    window.addEventListener("resize", scheduleFit);

    // Căn chỉnh lại sau khi font được tải
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(scheduleFit);
    }

    elements.forEach(fitCoinValue);

  }

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      initAutoFitCoinValues,
      { once: true }
    );

  } else {

    initAutoFitCoinValues();

  }

})();


/* ================================================
   LIVESTREAM PRO
   PROFILE - ENGLISH UI TRANSLATION
   Keep all existing features and Socket.IO events
================================================ */

const PROFILE_ENGLISH = new Map(Object.entries({

  // ===== PROFILE =====
  "Nhập tên của bạn": "Enter your name",
  "Viết vài dòng về bạn...": "Write something about yourself...",
  "Bạn bè": "Friends",
  "💬 Nhắn tin": "💬 Message",
  "➕ Kết bạn": "➕ Add Friend",
  "⏳ Đã gửi lời mời": "⏳ Request Sent",
  "🚫 Huỷ bạn": "🚫 Unfriend",

  "TIẾN ĐỘ KINH NGHIỆM": "LEVEL PROGRESS",
  "✦ TÀI KHOẢN CỦA BẠN": "✦ YOUR ACCOUNT",
  "QUẢN LÝ TÀI SẢN": "ASSET MANAGEMENT",

  // ===== ACCOUNT STATISTICS =====
  "NẠP": "TOP UP",
  "Kim cương": "Diamonds",
  "ĐẦU TƯ": "INVEST",
  "Đã sử dụng": "Used",
  "RÚT": "WITHDRAW",
  "Ví tiền": "Wallet",
  "TỔNG NẠP": "TOTAL TOP-UP",
  "Đã nạp vào": "Total Deposited",
  "GỬI": "SEND",
  "Chuyển kim cương": "Transfer Diamonds",
  "LỊCH SỬ": "HISTORY",
  "Lịch sử giao dịch": "Transaction History",
 

  "💾 Lưu": "💾 Save",
  "🔐 Đổi mật khẩu": "🔐 Change Password",
  "📩 Tin nhắn": "📩 Messages",

  // ===== PASSWORD SECURITY =====
  "Đổi mật khẩu": "Change Password",
  "Cập nhật thông tin bảo mật tài khoản của bạn":
    "Update your account security settings",

  "MÃ BẢO MẬT": "SECURITY CODE",
  "Nhập mã bảo mật": "Enter security code",
  "MẬT KHẨU MỚI": "NEW PASSWORD",
  "Nhập mật khẩu mới": "Enter new password",
  "XÁC NHẬN MẬT KHẨU": "CONFIRM PASSWORD",
  "Nhập lại mật khẩu mới": "Re-enter new password",

  "Sử dụng mật khẩu riêng tư và không chia sẻ mã bảo mật với người khác.":
    "Use a strong password and never share your security code.",

  "Hủy": "Cancel",
  "Huỷ": "Cancel",
  "Xác nhận": "Confirm",
  "Xác nhận đổi": "Change Password",
  "Thông báo": "Notification",

  // ===== ACCOUNT SETTINGS =====
  "Cài đặt tài khoản": "Account Settings",
  "Quản lý tài khoản và quyền truy cập":
    "Manage your account and access permissions",

  "Đóng cài đặt": "Close Settings",
  "TÀI KHOẢN & BẢO MẬT": "ACCOUNT & SECURITY",
  "Rút tiền": "Withdraw",
  "Quản lý yêu cầu rút tiền":
    "Manage withdrawal requests",

  "Cập nhật bảo mật tài khoản":
    "Update account security",

  "PHIÊN ĐĂNG NHẬP": "LOGIN SESSION",
  "Đăng xuất": "Log Out",
  "Kết thúc phiên đăng nhập hiện tại":
    "End your current login session",

  // ===== TRANSFER DIAMONDS =====
  "Chuyển kim cương đến tài khoản khác":
    "Send diamonds to another account",

  "TÀI KHOẢN NHẬN": "RECIPIENT ACCOUNT",
  "Nhập tên nhân vật hoặc UID":
    "Enter username or UID",

  "Nhập thông tin chính xác để tìm người nhận.":
    "Enter accurate information to find the recipient.",

  "Ảnh đại diện người nhận": "Recipient avatar",
  "Người nhận": "Recipient",
  "NGƯỜI NHẬN": "RECIPIENT",

  "SỐ KIM CƯƠNG": "DIAMOND AMOUNT",
  "Nhập số lượng muốn chuyển":
    "Enter the amount to transfer",

  "Kiểm tra số lượng trước khi xác nhận.":
    "Check the amount before confirming.",

  "Hủy bỏ": "Cancel",
  "Tiếp tục": "Continue",

  // ===== TRANSFER CONFIRMATION =====
  "Xác nhận giao dịch": "Confirm Transaction",

  "Vui lòng kiểm tra thông tin người nhận và số kim cương trước khi chuyển.":
    "Please review the recipient and diamond amount before transferring.",

  "CHUYỂN ĐẾN": "TRANSFER TO",
  "SỐ KIM CƯƠNG CHUYỂN": "TRANSFER AMOUNT",
  "Số lượng chuyển": "Transfer Amount",
  "KIM CƯƠNG": "DIAMONDS",

  "Giao dịch không thể hoàn tác. Vui lòng xác nhận đúng người nhận.":
    "This transaction cannot be reversed. Please verify the recipient.",

  "⚠ Giao dịch không thể hoàn tác":
    "⚠ This transaction cannot be reversed",

  "Quay lại": "Back",
  "Xác nhận chuyển": "Confirm Transfer",
  "Xác nhận chuyển kim cương":
    "Confirm Diamond Transfer",

  // ===== TRANSFER RESULT =====
  "ĐÃ GỬI YÊU CẦU": "REQUEST SUBMITTED",

  "Yêu cầu chuyển đã được gửi":
    "Transfer Request Submitted",

  "Hệ thống đang xử lý giao dịch chuyển kim cương của bạn.":
    "Your diamond transfer is being processed.",

  "SỐ KIM CƯƠNG YÊU CẦU CHUYỂN":
    "REQUESTED DIAMONDS",

  "Hoàn tất": "Done",
  "Chuyển kim cương thành công":
    "Diamonds Transferred Successfully",

  "Đã chuyển": "Transferred",

  // ===== TRANSFER HISTORY =====
  "LỊCH SỬ CHUYỂN KIM CƯƠNG":
    "DIAMOND TRANSFER HISTORY",

  "Lịch sử chuyển": "Transfer History",
  "Thông tin giao dịch kim cương":
    "Diamond transaction details",

  "Đóng": "Close",
  "Đã gửi": "Sent",
  "Đã nhận": "Received",
  "CHI TIẾT GIAO DỊCH": "TRANSACTION DETAILS",

  "Chưa có giao dịch trong mục này.":
    "No transactions found in this category.",



  "CHỜ ADMIN DUYỆT": "PENDING APPROVAL",
  "ĐÃ TỪ CHỐI": "TRANSFER REJECTED",
  "CHUYỂN THÀNH CÔNG": "TRANSFER COMPLETED",
  "ĐÃ HOÀN TẤT": "COMPLETED",

  "Yêu cầu đang chờ quản trị viên phê duyệt.":
    "Your transfer request is awaiting administrator approval.",

  "Yêu cầu bị từ chối. Kim cương đã hoàn về ví.":
    "Your request was rejected. The diamonds have been refunded to your wallet.",

  "Giao dịch đã hoàn tất.":
    "Your diamond transfer has been successfully completed.",

  "Giao dịch trước khi áp dụng cơ chế duyệt.":
    "This transaction was completed before the approval system was introduced.",

  "Đang cập nhật trạng thái giao dịch...":
    "Loading transaction history...",

  "Không có thời gian": "Date unavailable",
  "Xử lý lúc:": "Processed on:",



  // ===== DEPOSIT HISTORY =====
  "LỊCH SỬ NẠP KIM CƯƠNG":
    "DIAMOND DEPOSIT HISTORY",

  "Lịch sử nạp": "Deposit History",

  "Thông tin các lần nạp kim cương":
    "Your diamond deposit records",

  "CHI TIẾT GIAO DỊCH NẠP":
    "DEPOSIT DETAILS",

  "Chưa có giao dịch nạp kim cương.":
    "No diamond deposits found.",

  "Nạp kim cương": "Diamond Top-up",

  // ===== FRIENDS & SOCIAL =====
  "🚫 Bạn không thể tương tác với người này":
    "🚫 You cannot interact with this user.",

  "🚫 Bạn không thể gửi lời mời cho người này":
    "🚫 You cannot send a friend request to this user.",

  "📨 Đã gửi lời mời kết bạn":
    "📨 Friend request sent.",

  "Huỷ lời mời kết bạn?":
    "Cancel this friend request?",

  "Huỷ kết bạn?":
    "Remove this friend?",

  "Xác nhận": "Confirm",

  "❌ Đã huỷ lời mời":
    "❌ Friend request canceled.",

  "🚫 Đã huỷ kết bạn":
    "🚫 Friend removed.",

  "Chặn người này?":
    "Block this user?",

  "⛔ Đã chặn":
    "⛔ User blocked.",

  "🔒 Chỉ có thể nhắn tin khi đã là bạn":
    "🔒 You can only message friends.",

  "👥 Hai bạn đã là bạn bè, có thể nhắn tin!":
    "👥 You are now friends and can send messages!",

  "🚫 Hai bạn không còn là bạn bè":
    "🚫 You are no longer friends.",

  "🚫 Bạn không thể xem hồ sơ của người này":
    "🚫 You cannot view this user's profile.",

  "🔓 Bạn đã được gỡ chặn":
    "🔓 This user has unblocked you.",

  // ===== PROFILE ACTIONS =====
  "🚫 Bạn không thể rút tiền từ tài khoản này":
    "🚫 You cannot withdraw from this account.",

  "💎 Bạn chưa có kim cương để rút":
    "💎 You have no diamonds available for withdrawal.",

  "🚫 Bạn không thể đầu tư bằng tài khoản này":
    "🚫 You cannot invest using this account.",

  "🚫 Bạn không thể nạp coin cho tài khoản này":
    "🚫 You cannot top up this account.",

  "✅ Đã cập nhật tên hiển thị":
    "✅ Display name updated successfully.",

  "✅ Đã lưu hồ sơ!":
    "✅ Profile saved successfully!",

  "Đã lưu giới thiệu":
    "About section saved successfully.",

  "❌ Upload thất bại":
    "❌ Upload failed.",

  "Upload ảnh bìa thất bại":
    "Cover photo upload failed.",

  "Đã cập nhật ảnh bìa":
    "Cover photo updated successfully.",

  "Lỗi xử lý ảnh bìa":
    "Failed to process the cover photo.",

  // ===== PASSWORD NOTIFICATIONS =====
  "Nhập đầy đủ thông tin":
    "Please fill in all required fields.",

  "Mật khẩu mới phải >= 6 ký tự":
    "The new password must contain at least 6 characters.",

  "Mật khẩu nhập lại không khớp":
    "Passwords do not match.",

  "Chưa đăng nhập":
    "You are not logged in.",

  "Đổi mật khẩu thành công":
    "Password changed successfully.",

  "Thiếu dữ liệu":
    "Missing required information.",

  "Tài khoản không tồn tại":
    "Account not found.",

  "Mã bảo mật không đúng":
    "Incorrect security code.",

  "Đổi mật khẩu thất bại":
    "Failed to change password.",

  // ===== LOGOUT & ACCOUNT =====
  "Bạn có chắc chắn muốn đăng xuất không?":
    "Are you sure you want to log out?",

  "Xác nhận đăng xuất":
    "Confirm Logout",

  "Phiên đăng nhập kết thúc":
    "Session Ended",

  "Bạn sẽ được chuyển về trang đăng nhập…":
    "You will be redirected to the login page...",

  "Tài khoản của bạn đã bị đăng xuất":
    "You have been signed out.",

  "🚫 Tài khoản của bạn đã bị khoá":
    "🚫 Your account has been locked.",

  "Bạn vừa được nạp coin":
    "Coins have been added to your account.",

  "Tài khoản của bạn vừa bị trừ coin":
    "Coins have been deducted from your account.",

  "➖ Tài khoản của bạn vừa bị trừ coin":
    "➖ Coins have been deducted from your account.",

  // ===== TRANSFER ERRORS =====
  "🚫 Bạn không thể chuyển kim cương từ tài khoản này":
    "🚫 You cannot transfer diamonds from this account.",

  "⚠️ Nhập tên nhân vật hoặc UID":
    "⚠️ Please enter a username or UID.",

  "⚠️ Chưa xác định người nhận":
    "⚠️ Recipient has not been identified.",

  "❌ Không tìm thấy người chơi":
    "❌ Player not found.",

  "Người dùng": "User",

  "🚫 Không thể xem lịch sử nạp của người khác":
    "🚫 You cannot view another user's deposit history.",

  // ===== MESSAGE HISTORY =====
  "Bạn có chắc muốn xóa toàn bộ lịch sử tin nhắn? Hành động này không thể hoàn tác.":
    "Are you sure you want to delete all message history? This action cannot be undone.",

  "Xóa": "Delete",
  "🗑️ Lịch sử tin nhắn đã được xóa":
    "🗑️ Message history has been deleted.",

  // ===== PAGE TRANSITIONS =====
  "Đang mở trang mới...": "Opening page...",
  "Đang mở cuộc trò chuyện...": "Opening conversation...",
  "Đang mở trang Rút kim cương...":
    "Opening Diamond Withdrawal...",
  "Đang mở Thị trường đầu tư...":
    "Opening Investment Market...",
  "Đang mở trang Nạp kim cương...":
    "Opening Diamond Top-up...",
  "Đang mở Tin nhắn...": "Opening Messages...",
  "Đang mở Bảng tin...": "Opening News Feed...",
  "Đang mở Sảnh LIVE...": "Opening LIVE Lobby...",

  // ===== ACCESSIBILITY =====
  "Đóng cài đặt": "Close Settings",
  "Ảnh đại diện người nhận": "Recipient avatar"

}));


/* ================================================
   TRANSLATE TEXT
================================================ */

function profileEnglishText(value) {

  if (typeof value !== "string") return value;

  const original = value;
  const clean = original.replace(/\s+/g, " ").trim();

  if (!clean) return original;

  let translated = PROFILE_ENGLISH.get(clean);

  // Dynamic level
  if (!translated) {

    const levelMatch = clean.match(/^Cấp độ\s+(\d+)$/i);

    if (levelMatch) {
      translated = "Level " + levelMatch[1];
    }

  }

  // Dynamic balance
  if (!translated) {

    const balanceMatch = clean.match(/^Số dư:\s*(.+)$/i);

    if (balanceMatch) {
      translated = "Balance: " + balanceMatch[1];
    }

  }

  if (!translated) return original;

  const leading = original.match(/^\s*/)?.[0] || "";
  const trailing = original.match(/\s*$/)?.[0] || "";

  return leading + translated + trailing;

}


/* ================================================
   TRANSLATE STATIC & DYNAMIC DOM
================================================ */


/* ================================================
   LSP PROFILE LANGUAGE BRIDGE V1.0B.1
   LEGACY TRANSLATION OWNERSHIP
================================================ */

function profileUsesGlobalLanguage(el) {

  if (!(el instanceof Element)) {
    return false;
  }

  /* ===== I18N V1.0C.4.6A USER CONTENT PROTECTION ===== */

  // Protect explicitly excluded content even without I18N Core
  if (el.closest(

    "[data-i18n-ignore], " +
    '[translate="no"]'

  )) {

    return true;

  }

  // Global translation ownership requires I18N Core
  if (!window.LSPi18n) {
    return false;
  }

  return !!el.closest(

    "[data-i18n], " +
    "[data-i18n-placeholder], " +
    "[data-i18n-title], " +
    "[data-i18n-aria-label]"

  );

}




function profileTranslateElement(el) {

  if (!(el instanceof Element)) return;

  if (el.matches("script, style, noscript")) return;

  // Global Language Engine owns this region
  if (profileUsesGlobalLanguage(el)) return;

  const attributes = [
    "placeholder",
    "title",
    "aria-label",
    "alt",
    "data-lsp-label"
  ];

  for (const attr of attributes) {

    if (!el.hasAttribute(attr)) continue;

    const oldText = el.getAttribute(attr);
    const newText = profileEnglishText(oldText);

    if (oldText !== newText) {
      el.setAttribute(attr, newText);
    }

  }

}


function profileTranslateTextNode(node) {

  if (!node || node.nodeType !== Node.TEXT_NODE) {
    return;
  }

const parent = node.parentElement;

if (!parent) return;

// Never overwrite Global Language Engine
if (profileUsesGlobalLanguage(parent)) return;

  // Never change scripts, styles or user-written content
  if (parent.closest(
    "script, style, noscript, " +
    "#profileNameText, #previewName, " +
    "#confirmName, #successName, " +
    "#bioInput, [contenteditable]"
  )) {
    return;
  }

  const oldText = node.nodeValue;
  const newText = profileEnglishText(oldText);

  if (newText !== oldText) {
    node.nodeValue = newText;
  }

}


function profileTranslateTree(root) {

  if (!root) return;

  if (root.nodeType === Node.TEXT_NODE) {
    profileTranslateTextNode(root);
    return;
  }

  if (root.nodeType !== Node.ELEMENT_NODE) {
    return;
  }

  profileTranslateElement(root);

  root.querySelectorAll("*").forEach(el => {
    profileTranslateElement(el);
  });

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT
  );

  let textNode;

  while ((textNode = walker.nextNode())) {
    profileTranslateTextNode(textNode);
  }

}


/* ================================================
   LSP I18N V1.0C.4.5
   PROFILE DOCUMENT TITLE LOCALIZATION
================================================ */

function syncProfileDocumentTitle() {

  const fallback = "Profile";

  const label =
    typeof window.LSPi18n?.t === "function"
      ? window.LSPi18n.t(
          "profile.title",
          {},
          fallback
        )
      : fallback;

  const title = label + " | Livestream Pro";

  if (document.title !== title) {

    document.title = title;

  }

}

window.addEventListener(
  "lsp:language-changed",
  syncProfileDocumentTitle
);

window.addEventListener(
  "lsp:account-context-changed",
  syncProfileDocumentTitle
);


/* ================================================
   INITIALIZE ENGLISH UI
================================================ */

function initializeProfileEnglish() {

  if (!window.LSPi18n) {

    document.documentElement.lang = "en";

  }

  syncProfileDocumentTitle();

  // Translate existing interface
  profileTranslateTree(document.body);

  // Translate dynamically generated notifications,
  // modals, transaction history and Socket.IO updates
  const observer = new MutationObserver(records => {

    for (const record of records) {

      if (record.type === "characterData") {
        profileTranslateTextNode(record.target);
        continue;
      }

      if (record.type === "attributes") {
        profileTranslateElement(record.target);
        continue;
      }

      if (record.type === "childList") {

        record.addedNodes.forEach(node => {
          profileTranslateTree(node);
        });

      }

    }

  });

  observer.observe(document.body, {

    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,

    attributeFilter: [
      "placeholder",
      "title",
      "aria-label",
      "alt",
      "data-lsp-label"
    ]

  });

}


// Start after DOM is available
if (document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    initializeProfileEnglish,
    { once: true }
  );

} else {

  initializeProfileEnglish();

}


/* ==========================================
   PROFILE - FULLSCREEN IMAGE VIEWER V1.0
========================================== */

(function initProfileImageViewer() {

  const viewer =
    document.getElementById("profileImageViewer");

  const viewerImg =
    document.getElementById("profileImageViewerImg");

  const closeBtn =
    document.getElementById("profileImageViewerClose");

  const avatar =
    document.getElementById("avatarPreview");

  const cover =
    document.getElementById("coverPreview");

  if (!viewer || !viewerImg || !closeBtn) return;

  let previousFocus = null;
  let activeImageSource = null;

  /* ===== I18N V1.0C.4.4B ACCESSIBILITY ===== */

  function translateImageLabel(key, fallback) {

    if (typeof window.LSPi18n?.t === "function") {

      return window.LSPi18n.t(key, {}, fallback);

    }

    return fallback;
  }

  function syncViewerImageAlt() {

    if (!activeImageSource) return;

    const key = activeImageSource.getAttribute(
      "data-i18n-aria-label"
    );

    const fallback =
      activeImageSource.alt || "Profile image";

    const label = key
      ? translateImageLabel(key, fallback)
      : fallback;

    if (viewerImg.alt !== label) {

      viewerImg.alt = label;

    }
  }

  // OPEN IMAGE
  function openImage(source) {

    if (!source) return;

    const url = source.currentSrc || source.src;

    if (!url) return;

    previousFocus = document.activeElement;

    viewerImg.src = url;

    activeImageSource = source;

    syncViewerImageAlt();

    viewer.hidden = false;
    viewer.setAttribute("aria-hidden", "false");

    closeBtn.focus({ preventScroll: true });
  }

  // CLOSE IMAGE
  function closeImage() {

    if (viewer.hidden) return;

    viewer.hidden = true;
    viewer.setAttribute("aria-hidden", "true");

    viewerImg.removeAttribute("src");

    activeImageSource = null;

    if (previousFocus) {
      previousFocus.focus({ preventScroll: true });
    }
  }

  // BIND IMAGE EVENTS
  function bindImage(image, key, label) {

    if (!image) return;

    image.tabIndex = 0;
    image.setAttribute("role", "button");

    image.setAttribute(
      "data-i18n-aria-label",
      key
    );

    image.setAttribute(
      "aria-label",
      translateImageLabel(key, label)
    );

    image.addEventListener("click", (e) => {

      e.preventDefault();
      e.stopPropagation();

      openImage(image);
    });

    image.addEventListener("keydown", (e) => {

      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openImage(image);
      }
    });
  }

  // AVATAR
  bindImage(
    avatar,
    "profile.viewAvatar",
    "View profile avatar"
  );

  // COVER
  bindImage(
    cover,
    "profile.viewCover",
    "View profile cover"
  );

  /* ===== IMAGE VIEWER ACCESSIBILITY ===== */

  viewer.setAttribute(
    "data-i18n-aria-label",
    "profile.imageViewer"
  );

  viewer.setAttribute(
    "aria-label",
    translateImageLabel(
      "profile.imageViewer",
      "Image viewer"
    )
  );

  closeBtn.setAttribute(
    "data-i18n-aria-label",
    "profile.closeImage"
  );

  closeBtn.setAttribute(
    "aria-label",
    translateImageLabel(
      "profile.closeImage",
      "Close image"
    )
  );

  window.addEventListener(
    "lsp:language-changed",
    syncViewerImageAlt
  );

  window.addEventListener(
    "lsp:account-context-changed",
    syncViewerImageAlt
  );

  // CLOSE BUTTON
  closeBtn.addEventListener("click", closeImage);

  // TAP OUTSIDE TO CLOSE
  viewer.addEventListener("click", (e) => {

    if (e.target === viewer) {
      closeImage();
    }
  });

  // ESC KEY
  document.addEventListener("keydown", (e) => {

    if (e.key === "Escape" && !viewer.hidden) {
      closeImage();
    }
  });

})();


/* ==========================================
   LIVESTREAM PRO
   CHANGE SECURITY CODE V1.0
========================================== */

const securityCodeModal =
  document.getElementById("securityCodeModal");

const btnSubmitSecurityCode =
  document.getElementById("btnSubmitSecurityCode");

let securityCodeUpdating = false;


/* ==========================================
   RESET INPUTS
========================================== */

function resetSecurityCodeInputs() {

  [
    "currentSecurityCode",
    "newSecurityCode",
    "confirmSecurityCode"
  ].forEach(id => {

    const input = document.getElementById(id);

    if (input) {
      input.value = "";
    }

  });

}


/* ==========================================
   OPEN MODAL
========================================== */

function openChangeSecurityCode() {

  if (!__profileAuth?.uid) {
    showMsg("Please sign in first.");
    return;
  }

  if (
    viewUid &&
    viewUid !== __profileAuth.uid
  ) {
    return;
  }

  if (securityCodeUpdating) return;

  closeProfileSheet();

  resetSecurityCodeInputs();

  hideTabbar();

  securityCodeModal?.classList.remove("hidden");

}


/* ==========================================
   CLOSE MODAL
========================================== */

function closeChangeSecurityCode() {

  if (securityCodeUpdating) return;

  securityCodeModal?.classList.add("hidden");

  document.body.classList.remove("keyboard-open");

  resetSecurityCodeInputs();

  showTabbar();

}


/* ==========================================
   SUBMIT SECURITY CODE
========================================== */

async function submitChangeSecurityCode() {

  if (securityCodeUpdating) return;

  if (
    !__profileAuth?.uid ||
    (viewUid && viewUid !== __profileAuth.uid)
  ) {
    return;
  }

  const currentCode =
    document.getElementById(
      "currentSecurityCode"
    ).value;

  const newCode =
    document.getElementById(
      "newSecurityCode"
    ).value;

  const confirmCode =
    document.getElementById(
      "confirmSecurityCode"
    ).value;


  if (!currentCode || !newCode || !confirmCode) {

    showMsg("Please complete all fields.");
    return;

  }


/* ==========================================
   SECURITY CODE NUMERIC VALIDATION V1.0
========================================== */

if (
  newCode.length < 6 ||
  newCode.length > 72 ||
  /[^0-9]/.test(newCode)
) {

  showMsg(
    "New security code must contain 6 to 72 digits only."
  );

  return;

}

if (
  confirmCode.length < 6 ||
  confirmCode.length > 72 ||
  /[^0-9]/.test(confirmCode)
) {

  showMsg(
    "Confirm security code must contain 6 to 72 digits only."
  );

  return;

}

  if (newCode !== confirmCode) {

    showMsg("Security codes do not match.");
    return;

  }


  if (currentCode === newCode) {

    showMsg("Please choose a different security code.");
    return;

  }


  securityCodeUpdating = true;

  btnSubmitSecurityCode.disabled = true;

  profileModalSetLabel(
    btnSubmitSecurityCode,
    "security.updating",
    "Updating..."
  );


  let success = false;

  try {

    const response = await fetch(
      "/api/change-security-code",
      {
        method: "POST",

        credentials: "same-origin",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          currentCode,
          newCode,
          confirmCode
        })

      }
    );

    const data = await response.json();


    if (response.ok && data.ok) {

      success = true;

    } else {

      showMsg(
        data.message ||
        "Unable to update security code."
      );

    }

  } catch {

    showMsg(
      "Connection failed. Please try again."
    );

  } finally {

    securityCodeUpdating = false;

    btnSubmitSecurityCode.disabled = false;

    profileModalSetLabel(
      btnSubmitSecurityCode,
      "security.updateCode",
      "Update Code"
    );

  }


  if (success) {

    closeChangeSecurityCode();

    showMsg(
      "Security code updated successfully.",
      "Security Updated"
    );

  }

}


/* ==========================================
   MOBILE KEYBOARD SUPPORT
========================================== */

document
  .querySelectorAll("#securityCodeModal input")
  .forEach(input => {

    input.addEventListener("focus", () => {

      document.body.classList.add(
        "keyboard-open"
      );

    });

    input.addEventListener("blur", () => {

      document.body.classList.remove(
        "keyboard-open"
      );

    });

  });


/* ==========================================
   OWNER ONLY
========================================== */

if (
  !__profileAuth?.uid ||
  (viewUid && viewUid !== __profileAuth.uid)
) {

  const button = document.getElementById(
    "btnChangeSecurityCode"
  );

  if (button) {

    button.style.display = "none";

  }

}


/* ==========================================
   LIVESTREAM PRO
   ACCOUNT DELETION REQUEST V1.0
========================================== */

(() => {

  const modal =
    document.getElementById("deleteAccountModal");

  const group =
    document.getElementById("deleteAccountGroup");

  const form =
    document.getElementById("deleteAccountForm");

  const status =
    document.getElementById("deleteAccountStatus");

  const submit =
    document.getElementById("btnSubmitDeleteAccount");

  const password =
    document.getElementById("deleteAccountPassword");

  const code =
    document.getElementById("deleteAccountCode");

  const confirm =
    document.getElementById("deleteAccountConfirm");


  // Chỉ cho phép trên profile của chính mình

  const ownAccount =

    !!__profileAuth?.uid &&

    (
      !viewUid ||
      viewUid === __profileAuth.uid
    );


  if (
    !modal ||
    !group ||
    !form ||
    !status ||
    !submit ||
    !password ||
    !code ||
    !confirm ||
    !ownAccount
  ) {
    return;
  }


  group.hidden = false;

  let busy = false;
  let openVersion = 0;


  /* ==========================================
     PENDING REQUEST
  ========================================== */

  function pending(data) {

    form.reset();

    form.hidden = true;

    status.removeAttribute("data-i18n");
    status.textContent =

      "Deletion request received. " +

      "Status: Pending review. " +

      "Reference: " +

      data.requestId;

  }


  /* ==========================================
     OPEN DELETE ACCOUNT
  ========================================== */

  window.openDeleteAccount = async () => {

    if (busy) return;

    const version = ++openVersion;

    closeProfileSheet();

    hideTabbar();

    form.reset();

    form.hidden = true;

    profileModalSetLabel(
      status,
      "account.deleteCheckingRequest",
      "Checking request status..."
    );

    modal.classList.remove("hidden");


    try {

      const response = await fetch(
        "/api/account/delete-request",
        {
          credentials: "same-origin",
          cache: "no-store"
        }
      );

      const data = await response.json();

      if (version !== openVersion) return;

      if (!response.ok || !data.ok) {

        throw new Error(
          data.message ||
          "Unable to check request status."
        );

      }

      if (data.status === "pending") {

        pending(data);

      } else {

        status.removeAttribute("data-i18n");
    status.textContent = "";

        form.hidden = false;

      }

    } catch (error) {

      if (version === openVersion) {

        profileModalSetLabel(
          status,
          "account.deleteStatusRetry",
          "Unable to check request status. Close and try again."
        );

      }

    }

  };


  /* ==========================================
     CLOSE DELETE ACCOUNT
  ========================================== */

  window.closeDeleteAccount = () => {

    if (busy) return;

    ++openVersion;

    form.reset();

    modal.classList.add("hidden");

    document.body.classList.remove(
      "keyboard-open"
    );

    showTabbar();

  };


  /* ==========================================
     SUBMIT DELETE REQUEST
  ========================================== */

  form.addEventListener("submit", async event => {

    event.preventDefault();

    if (busy || form.hidden) return;


    if (confirm.value.trim() !== "DELETE") {

      profileModalSetLabel(
        status,
        "account.typeDelete",
        "Type DELETE to confirm."
      );

      return;

    }


    busy = true;

    submit.disabled = true;

    submit.textContent = "Submitting...";

    status.removeAttribute("data-i18n");
    status.textContent = "";


    try {

      const response = await fetch(
        "/api/account/delete-request",
        {

          method: "POST",

          credentials: "same-origin",

          cache: "no-store",

          headers: {
            "Content-Type": "application/json"
          },

          body: JSON.stringify({

            password: password.value,

            securityCode: code.value,

            confirmation: confirm.value.trim()

          })

        }
      );


      const data = await response.json();


      if (
        !response.ok ||
        !data.ok ||
        data.status !== "pending"
      ) {

        throw new Error(

          data.message ||

          "Unable to submit deletion request."

        );

      }


      pending(data);


    } catch (error) {

      status.removeAttribute("data-i18n");
    status.textContent =

        error.message ||

        "Unable to submit request. Try again.";


    } finally {

      password.value = "";

      code.value = "";

      busy = false;

      submit.disabled = false;

      submit.textContent = "Request Deletion";

    }

  });


  /* ==========================================
     MOBILE KEYBOARD
  ========================================== */

  form.querySelectorAll("input").forEach(input => {

    input.addEventListener("focus", () => {

      document.body.classList.add(
        "keyboard-open"
      );

    });

    input.addEventListener("blur", () => {

      document.body.classList.remove(
        "keyboard-open"
      );

    });

  });

})();


/* ==========================================
   LIVESTREAM PRO
   ACCOUNT DELETION CLIENT V2.0
========================================== */

const deleteAccountGroup =
  document.getElementById("deleteAccountGroup");

const deleteAccountModal =
  document.getElementById("deleteAccountModal");

const deleteAccountForm =
  document.getElementById("deleteAccountForm");

const deleteAccountStatus =
  document.getElementById("deleteAccountStatus");

const btnSubmitDeleteAccount =
  document.getElementById("btnSubmitDeleteAccount");

let accountDeletionBusy = false;


/* ==========================================
   CHECK ACCOUNT OWNER
========================================== */

function isDeleteAccountOwner() {

  return Boolean(
    __profileAuth?.uid &&
    (
      !viewUid ||
      String(viewUid) === String(__profileAuth.uid)
    )
  );

}


/* ==========================================
   SHOW DELETE ACCOUNT BUTTON
========================================== */

function updateDeleteAccountVisibility() {

  if (!deleteAccountGroup) return;

  deleteAccountGroup.hidden =
    !isDeleteAccountOwner();

}

updateDeleteAccountVisibility();

window.addEventListener(
  "pageshow",
  updateDeleteAccountVisibility
);


/* ==========================================
   RESET FORM
========================================== */

function resetDeleteAccountForm() {

  deleteAccountForm?.reset();

  if (deleteAccountStatus) {
    deleteAccountStatus.textContent = "";
  }

}


/* ==========================================
   RENDER REQUEST STATUS
========================================== */

function renderDeleteAccountStatus(data) {

  const status = data?.status;

  deleteAccountForm.hidden =
    status !== "none";

  switch (status) {

    case "none":

      deleteAccountStatus.textContent = "";
      break;

    case "pending":

      deleteAccountStatus.textContent =
        "Your deletion request is pending review.";

      break;

    case "completed":

      deleteAccountStatus.textContent =
        "Your account deletion has been completed.";

      break;

    default:

      deleteAccountStatus.textContent =
        "Unable to determine deletion status.";

  }

}


/* ==========================================
   LOAD REQUEST STATUS
========================================== */

async function loadDeleteAccountStatus() {

  deleteAccountForm.hidden = true;

  deleteAccountStatus.textContent =
    "Checking account status...";

  try {

    const response = await fetch(
      "/api/account/delete-request",
      {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok || !data.ok) {

      throw new Error(
        data.message || "Unable to check status."
      );

    }

    renderDeleteAccountStatus(data);

  } catch (error) {

    deleteAccountStatus.textContent =
      error.message || "Connection failed.";

  }

}


/* ==========================================
   OPEN DELETE ACCOUNT MODAL
========================================== */

async function openDeleteAccount() {

  if (!isDeleteAccountOwner()) return;

  if (accountDeletionBusy) return;

  closeProfileSheet();

  resetDeleteAccountForm();

  hideTabbar();

  deleteAccountModal?.classList.remove("hidden");

  accountDeletionBusy = true;

  try {

    await loadDeleteAccountStatus();

  } finally {

    accountDeletionBusy = false;

  }

}


/* ==========================================
   CLOSE DELETE ACCOUNT MODAL
========================================== */

function closeDeleteAccount() {

  if (accountDeletionBusy) return;

  deleteAccountModal?.classList.add("hidden");

  document.body.classList.remove(
    "keyboard-open"
  );

  resetDeleteAccountForm();

  showTabbar();

}


/* ==========================================
   SUBMIT ACCOUNT DELETION REQUEST
========================================== */

deleteAccountForm?.addEventListener(
  "submit",
  async function (event) {

    event.preventDefault();

    if (accountDeletionBusy) return;

    if (!isDeleteAccountOwner()) return;

    const password =
      document.getElementById(
        "deleteAccountPassword"
      ).value;

    const securityCode =
      document.getElementById(
        "deleteAccountCode"
      ).value;

    const confirmation =
      document.getElementById(
        "deleteAccountConfirm"
      ).value.trim();


    if (
      !password ||
      !securityCode ||
      confirmation !== "DELETE"
    ) {

      deleteAccountStatus.textContent =
        "Enter your password, security code and DELETE.";

      return;

    }


    accountDeletionBusy = true;

    btnSubmitDeleteAccount.disabled = true;

    btnSubmitDeleteAccount.textContent =
      "Submitting...";

    deleteAccountStatus.textContent = "";


    try {

      const response = await fetch(
        "/api/account/delete-request",
        {
          method: "POST",

          credentials: "same-origin",

          headers: {
            "Content-Type": "application/json"
          },

          body: JSON.stringify({
            password,
            securityCode,
            confirmation
          })
        }
      );

      const data = await response.json();


      if (!response.ok || !data.ok) {

        throw new Error(
          data.message ||
          "Unable to submit deletion request."
        );

      }


      resetDeleteAccountForm();

      renderDeleteAccountStatus(data);


    } catch (error) {

      deleteAccountStatus.textContent =
        error.message || "Connection failed.";

    } finally {

      accountDeletionBusy = false;

      btnSubmitDeleteAccount.disabled = false;

      btnSubmitDeleteAccount.textContent =
        "Request Deletion";

    }

  }
);


/* ==========================================
   MOBILE KEYBOARD SUPPORT
========================================== */

document
  .querySelectorAll("#deleteAccountModal input")
  .forEach(input => {

    input.addEventListener("focus", () => {

      document.body.classList.add(
        "keyboard-open"
      );

    });

    input.addEventListener("blur", () => {

      document.body.classList.remove(
        "keyboard-open"
      );

    });

  });


  /* ==========================================
   PROFILE - MY SOCIAL POSTS V1.0
========================================== */

(function initProfileMyPosts() {

  const myUid = String(
    window.__profileAuth?.uid || ""
  );

  const section =
    document.getElementById("pfMyPosts");

  const list =
    document.getElementById("pfMyPostsList");

  const count =
    document.getElementById("pfMyPostCount");

  const more =
    document.getElementById("pfLoadMorePosts");



  if (!section || !list || !count || !more) {
    return;
  }

  // Chỉ hiển thị trên profile của bản thân
  if (
    !myUid ||
    (viewUid && String(viewUid) !== myUid)
  ) {

    section.hidden = true;

    return;

  }

  section.hidden = false;

  const PAGE_SIZE = 5;

  let posts = [];
  let visibleCount = PAGE_SIZE;

  let refreshTimer = null;
  let responseTimer = null;

  let hasLoaded = false;

  /* ==========================================
     I18N V1.0C - MY POSTS DYNAMIC LOCALIZATION
  ========================================== */

  function translateMyPostsLabel(key, fallback, params = {}) {

    if (typeof window.LSPi18n?.t === "function") {

      return window.LSPi18n.t(
        key,
        params,
        fallback
      );

    }

    return fallback.replace(
      /\{(\w+)\}/g,
      (match, name) =>
        Object.hasOwn(params, name)
          ? String(params[name])
          : match
    );

  }

  function syncMyPostsCount() {

    const amount =
      posts.length.toLocaleString("en-US");

    const fallback = posts.length === 1
      ? "{count} post"
      : "{count} posts";

    const text = translateMyPostsLabel(
      "posts.count",
      fallback,
      { count: amount }
    );

    if (count.textContent !== text) {

      count.textContent = text;

    }

  }

  function createMyPostsStatus(key, fallback) {

    const element = createElement(
      "div",
      "pf-posts-empty",
      translateMyPostsLabel(key, fallback)
    );

    element.setAttribute("data-i18n", key);

    return element;

  }

  function syncMyPostsLanguage() {

    syncMyPostsCount();

    const status = list.firstElementChild;

    if (
      status &&
      status.classList.contains("pf-posts-empty")
    ) {

      const key = status.getAttribute("data-i18n");

      const fallbacks = {
        "posts.loading": "Loading posts...",
        "posts.empty": "No posts yet",
        "posts.loadFailed":
          "Unable to load posts. Tap to retry."
      };

      if (Object.hasOwn(fallbacks, key)) {

        const text = translateMyPostsLabel(
          key,
          fallbacks[key]
        );

        if (status.textContent !== text) {

          status.textContent = text;

        }

      }

    }

    const moreText = translateMyPostsLabel(
      "posts.loadMore",
      "View more"
    );

    if (more.textContent !== moreText) {

      more.textContent = moreText;

    }

  }

  window.addEventListener(
    "lsp:language-changed",
    syncMyPostsLanguage
  );

  window.addEventListener(
    "lsp:account-context-changed",
    syncMyPostsLanguage
  );

  syncMyPostsLanguage();

  /* ===== END MY POSTS LOCALIZATION ===== */


  /* ===== MY POSTS DELETE STATE V1.1 ===== */

const pendingDeletes = new Map();



/* ==========================================
   MY POSTS - FULL MEDIA EDIT ENGINE V1.4
========================================== */

const POST_TEXT_MAX = 5000;

const EDIT_MAX_IMAGES = 5;

const EDIT_MAX_FILE_SIZE = 30 * 1024 * 1024;

const EDIT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif"
]);

const EDIT_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime"
]);

const editDialog =
  document.getElementById("pfEditDialog");

const editText =
  document.getElementById("pfEditText");

const editCount =
  document.getElementById("pfEditCount");

const editStatus =
  document.getElementById("pfEditStatus");

const editCancel =
  document.getElementById("pfEditCancel");

const editSave =
  document.getElementById("pfEditSave");

const editPreview =
  document.getElementById("pfEditMediaPreview");

const editMediaCount =
  document.getElementById("pfEditMediaCount");

const editImageInput =
  document.getElementById("pfEditImageInput");

const editVideoInput =
  document.getElementById("pfEditVideoInput");

const editAddImages =
  document.getElementById("pfEditAddImages");

const editAddVideo =
  document.getElementById("pfEditAddVideo");

const editVideoLabel =
  document.getElementById("pfEditVideoLabel");


let editingPostId = null;

let editingOriginalText = "";

let editingOriginalImages = [];

let editingOriginalVideo = "";

let editingImages = [];

let editingVideo = null;

let editSaving = false;

let editGeneration = 0;


/* ===== READ POST MEDIA ===== */

function readEditPostImages(post) {

  return (

    Array.isArray(post.images)

      ? post.images

      : post.image

        ? [post.image]

        : []

  ).filter(url =>

    typeof url === "string" &&
    Boolean(url.trim())

  );

}


/* ===== MEDIA OBJECT ===== */

function makeEditMedia(url) {

  return {

    url: url,

    preview: safeMediaUrl(url),

    file: null,

    uploadedUrl: ""

  };

}


/* ===== LOCAL FILE PREVIEW ===== */

function makeEditFile(file) {

  return {

    url: "",

    preview: URL.createObjectURL(file),

    file: file,

    uploadedUrl: ""

  };

}


/* ===== RELEASE MEMORY ===== */

function releaseEditMedia(item) {

  if (

    item?.preview &&

    item.preview.startsWith("blob:")

  ) {

    URL.revokeObjectURL(item.preview);

  }

}

function clearEditMedia() {

  editingImages.forEach(releaseEditMedia);

  releaseEditMedia(editingVideo);

  editingImages = [];

  editingVideo = null;

  if (editPreview) {

    editPreview.replaceChildren();

  }

}


/* ===== DETECT CHANGES ===== */

function hasEditPostChanges() {

  const imagesChanged =

    editingImages.length !==
      editingOriginalImages.length ||

    editingImages.some((item, index) =>

      Boolean(item.file) ||

      item.url !== editingOriginalImages[index]

    );

  const videoChanged =

    Boolean(editingVideo?.file) ||

    (editingVideo?.url || "") !==
      editingOriginalVideo;

  const textChanged =

    editText.value.trim() !==
      editingOriginalText;

  return (

    textChanged ||

    imagesChanged ||

    videoChanged

  );

}


/* ===== UPDATE BUTTONS ===== */

/* ===== MY POSTS I18N V1.0C.1 ===== */

function editPostT(key, params = {}, fallback = "") {

  const engine = window.LSPi18n;

  if (engine && typeof engine.t === "function") {

    return engine.t(key, params, fallback);

  }

  return fallback;

}

function editPostLabel(element, key, fallback) {

  if (!element) return;

  element.removeAttribute("data-i18n-ignore");

  element.setAttribute("data-i18n", key);

  element.textContent = editPostT(key, {}, fallback);

}

function editPostDynamic(element, key, params, fallback) {

  if (!element) return;

  element.removeAttribute("data-i18n");

  element.setAttribute("data-i18n-ignore", "");

  element.textContent = editPostT(key, params, fallback);

}

function editPostClearStatus() {

  if (!editStatus) return;

  editStatus.removeAttribute("data-i18n");

  editStatus.setAttribute("data-i18n-ignore", "");

  editStatus.textContent = "";

}

/* ===== END MY POSTS I18N HELPERS ===== */

function updateEditPostCount() {

  if (!editText || !editCount) return;

  editPostDynamic(
    editCount,
    "posts.characterCount",
    {
      count: editText.value.length,
      max: POST_TEXT_MAX
    },
    editText.value.length + "/" + POST_TEXT_MAX
  );

  if (editSave) {

    editSave.disabled =

      editSaving ||

      !hasEditPostChanges();

  }

  if (editMediaCount) {

    editPostDynamic(
      editMediaCount,
      "media.photoCount",
      {
        count: editingImages.length,
        max: EDIT_MAX_IMAGES
      },
      editingImages.length + "/" + EDIT_MAX_IMAGES + " photos"
    );

  }

  if (editAddImages) {

    editAddImages.disabled =

      editSaving ||

      editingImages.length >= EDIT_MAX_IMAGES;

  }

  if (editAddVideo) {

    editAddVideo.disabled = editSaving;

  }

  if (editVideoLabel) {

    editPostLabel(
      editVideoLabel,
      editingVideo ? "media.replaceVideo" : "media.addVideo",
      editingVideo ? "Replace video" : "Add video"
    );

  }

}


/* ===== RENDER MEDIA PREVIEW ===== */

function renderEditMedia() {

  if (!editPreview) return;

  editPreview.replaceChildren();

  function addMedia(item, isVideo, index) {

    const wrap = createElement(

      "div",

      isVideo

        ? "pf-media-item pf-media-video"

        : "pf-media-item"

    );

    const media = document.createElement(

      isVideo ? "video" : "img"

    );

    if (item.preview) {

      media.src = item.preview;

    }

    if (isVideo) {

      media.controls = true;

      media.playsInline = true;

      media.preload = "metadata";

    } else {

      media.alt = editPostT(
        "media.postPhoto",
        {},
        "Post photo"
      );

      media.loading = "lazy";

    }

    const remove = createElement(

      "button",

      "pf-media-remove",

      "×"

    );

    remove.type = "button";

    remove.disabled = editSaving;

    remove.setAttribute(
      "data-i18n-aria-label",
      isVideo ? "media.removeVideo" : "media.removePhoto"
    );

    remove.setAttribute(
      "aria-label",
      editPostT(
        isVideo ? "media.removeVideo" : "media.removePhoto",
        {},
        isVideo ? "Remove video" : "Remove photo"
      )
    );

    remove.addEventListener("click", () => {

      if (editSaving) return;

      if (isVideo) {

        releaseEditMedia(editingVideo);

        editingVideo = null;

      } else {

        releaseEditMedia(editingImages[index]);

        editingImages.splice(index, 1);

      }

      editPostClearStatus();

      renderEditMedia();

    });

    wrap.appendChild(media);

    wrap.appendChild(remove);

    editPreview.appendChild(wrap);

  }

  editingImages.forEach((item, index) => {

    addMedia(item, false, index);

  });

  if (editingVideo) {

    addMedia(editingVideo, true, 0);

  }

  updateEditPostCount();

}


/* ===== SAVING STATE ===== */

function setEditPostSaving(saving) {

  editSaving = Boolean(saving);

  editText.readOnly = editSaving;

  editCancel.disabled = editSaving;

  editImageInput.disabled = editSaving;

  editVideoInput.disabled = editSaving;

  editPostLabel(
    editSave,
    editSaving ? "posts.saving" : "posts.saveChanges",
    editSaving ? "Saving..." : "Save changes"
  );

  editPreview.querySelectorAll(

    ".pf-media-remove"

  ).forEach(button => {

    button.disabled = editSaving;

  });

  updateEditPostCount();

}


/* ===== OPEN EDIT MODAL ===== */

function openEditMyPost(post) {

  if (!post || !post.id) return;

  if (String(post.uid) !== myUid) return;

  if (pendingDeletes.has(String(post.id))) return;

  if (!editDialog || editDialog.open || editSaving) return;

  const currentPost = posts.find(

    item => String(item.id) === String(post.id)

  );

  if (!currentPost) return;

  editGeneration++;

  clearEditMedia();

  editingPostId = String(currentPost.id);

  editingOriginalText = String(

    currentPost.text || ""

  ).trim();

  editingOriginalImages = readEditPostImages(

    currentPost

  );

  editingOriginalVideo = String(

    currentPost.video || ""

  );

  editingImages = editingOriginalImages.map(

    makeEditMedia

  );

  editingVideo = editingOriginalVideo

    ? makeEditMedia(editingOriginalVideo)

    : null;

  editText.value = editingOriginalText;

  editPostClearStatus();

  editImageInput.value = "";

  editVideoInput.value = "";

  setEditPostSaving(false);

  renderEditMedia();

  try {

    editDialog.showModal();

  } catch (error) {

    clearEditMedia();

    editingPostId = null;

    return;

  }

  editCancel.focus({

    preventScroll: true

  });

}


/* ===== CLOSE EDIT MODAL ===== */

function closeEditMyPost() {

  if (editSaving) return;

  if (editDialog?.open) {

    editDialog.close();

  }

}


/* ===== SELECT IMAGES ===== */

editAddImages?.addEventListener("click", () => {

  if (editSaving) return;

  if (editingImages.length >= EDIT_MAX_IMAGES) return;

  editImageInput.click();

});

editImageInput?.addEventListener("change", () => {

  if (editSaving) return;

  const files = Array.from(

    editImageInput.files || []

  );

  editImageInput.value = "";

  editPostClearStatus();

  const errors = [];

  for (const file of files) {

    if (editingImages.length >= EDIT_MAX_IMAGES) {

      errors.push(
        editPostT(
          "media.maxPhotos",
          { max: EDIT_MAX_IMAGES },
          "Maximum 5 photos."
        )
      );

      break;

    }

    if (!EDIT_IMAGE_TYPES.has(file.type)) {

      errors.push(
        editPostT(
          "media.unsupportedImage",
          {},
          "Unsupported image format."
        )
      );

      continue;

    }

    if (

      file.size <= 0 ||

      file.size > EDIT_MAX_FILE_SIZE

    ) {

      errors.push(
        editPostT(
          "media.photoSizeLimit",
          { max: 30 },
          "Each photo must be under 30 MB."
        )
      );

      continue;

    }

    editingImages.push(

      makeEditFile(file)

    );

  }

  editPostClearStatus();

  editStatus.textContent = [
    ...new Set(errors)
  ].join(" ");

  renderEditMedia();

});


/* ===== SELECT OR REPLACE VIDEO ===== */

editAddVideo?.addEventListener("click", () => {

  if (editSaving) return;

  editVideoInput.click();

});

editVideoInput?.addEventListener("change", () => {

  if (editSaving) return;

  const file = editVideoInput.files?.[0];

  editVideoInput.value = "";

  if (!file) return;

  if (!EDIT_VIDEO_TYPES.has(file.type)) {

    editPostLabel(
      editStatus,
      "media.unsupportedVideo",
      "Unsupported video format."
    );

    return;

  }

  if (

    file.size <= 0 ||

    file.size > EDIT_MAX_FILE_SIZE

  ) {

    editPostDynamic(
      editStatus,
      "media.videoSizeLimit",
      { max: 30 },
      "Video must be under 30 MB."
    );

    return;

  }

  releaseEditMedia(editingVideo);

  editingVideo = makeEditFile(file);

  editPostClearStatus();

  renderEditMedia();

});


/* ===== AUTHENTICATED R2 UPLOAD ===== */

async function uploadEditedMedia(item, isVideo) {

  if (!item) return "";

  // Existing media does not need another upload.

  if (!item.file) {

    return item.url;

  }

  // Reuse a successful upload when retrying.

  if (item.uploadedUrl) {

    return item.uploadedUrl;

  }

  const field = isVideo ? "video" : "image";

  const endpoint = isVideo

    ? "/api/upload-post-video"

    : "/api/upload-post-image";

  const fd = new FormData();

  fd.append(field, item.file);

  const controller = new AbortController();

  const timeout = setTimeout(() => {

    controller.abort();

  }, 120000);

  try {

    const response = await fetch(endpoint, {

      method: "POST",

      credentials: "same-origin",

      headers: {

        "x-uid": myUid

      },

      body: fd,

      signal: controller.signal

    });

    if (!response.ok) {

      throw new Error("MEDIA_UPLOAD_FAILED");

    }

    const data = await response.json();

    if (

      typeof data.url !== "string" ||

      !data.url.trim() ||

      !safeMediaUrl(data.url)

    ) {

      throw new Error("INVALID_MEDIA_RESPONSE");

    }

    item.uploadedUrl = data.url;

    return item.uploadedUrl;

  } finally {

    clearTimeout(timeout);

  }

}


/* ===== SAVE FULL POST ===== */

async function saveEditedMyPost() {

  if (editSaving || !editingPostId) return;

  if (!hasEditPostChanges()) return;

  const postId = editingPostId;

  const generation = editGeneration;

  const post = posts.find(

    item => String(item.id) === postId

  );

  if (

    !post ||

    String(post.uid) !== myUid ||

    pendingDeletes.has(postId)

  ) {

    editPostLabel(
      editStatus,
      "posts.changed",
      "This post has changed. Reopen the editor."
    );

    return;

  }

  if (!socket.connected) {

    editPostLabel(
      editStatus,
      "posts.connectionLost",
      "Connection lost. Please try again."
    );

    return;

  }

  const text = editText.value.trim();

  if (text.length > POST_TEXT_MAX) {

    editPostDynamic(
      editStatus,
      "posts.textTooLong",
      { max: POST_TEXT_MAX },
      "Maximum 5,000 characters."
    );

    return;

  }

  if (

    !text &&

    !editingImages.length &&

    !editingVideo

  ) {

    editPostLabel(
      editStatus,
      "posts.emptyContent",
      "Your post cannot be empty."
    );

    return;

  }


  /* ===== CHECK CONCURRENT CHANGES ===== */

  function checkCurrentPost() {

    const current = posts.find(

      item => String(item.id) === postId

    );

    return (

      current &&

      String(current.text || "").trim() ===
        editingOriginalText &&

      JSON.stringify(readEditPostImages(current)) ===
        JSON.stringify(editingOriginalImages) &&

      String(current.video || "") ===
        editingOriginalVideo

    );

  }

  if (!checkCurrentPost()) {

    editPostLabel(
      editStatus,
      "posts.changed",
      "This post has changed. Reopen the editor."
    );

    return;

  }

  const isCurrentEdit = () =>

    editGeneration === generation &&

    editingPostId === postId &&

    editDialog.open;

  setEditPostSaving(true);

  editPostClearStatus();

  try {

    const images = [];

    const total = editingImages.length;

    /* ===== UPLOAD SEQUENTIALLY ===== */

    for (let i = 0; i < total; i++) {

      if (!isCurrentEdit()) return;

      if (editingImages[i].file) {

        editPostDynamic(
          editSave,
          "media.uploadingPhotos",
          {
            current: i + 1,
            total: total
          },
          "Uploading " + (i + 1) + "/" + total + "..."
        );

      }

      const url = await uploadEditedMedia(

        editingImages[i],

        false

      );

      if (!isCurrentEdit()) return;

      images.push(url);

    }

    let video = "";

    if (editingVideo) {

      if (editingVideo.file) {

        editPostLabel(
          editSave,
          "media.uploadingVideo",
          "Uploading video..."
        );

      }

      video = await uploadEditedMedia(

        editingVideo,

        true

      );

    }

    if (!isCurrentEdit()) return;

    if (!socket.connected) {

      throw new Error("CONNECTION_LOST");

    }

    if (!checkCurrentPost()) {

      throw new Error("POST_CHANGED");

    }

    editPostLabel(
      editSave,
      "posts.saving",
      "Saving..."
    );


    /* ===== WAIT FOR SERVER CONFIRMATION ===== */

    const result = await new Promise(

      (resolve, reject) => {

        socket.timeout(15000).emit(

          "lp-edit-post",

          {

            postId: post.id,

            uid: myUid,

            text: text,

            images: images,

            video: video

          },

          (error, response) => {

            if (error) {

              reject(

                new Error("SAVE_UNCONFIRMED")

              );

              return;

            }

            if (!response?.ok) {

              reject(

                new Error(

                  response?.error || "SAVE_FAILED"

                )

              );

              return;

            }

            resolve(response);

          }

        );

      }

    );

    if (!isCurrentEdit()) return;

    if (

      String(result.postId) !== postId

    ) {

      throw new Error("SAVE_UNCONFIRMED");

    }

    setEditPostSaving(false);

    editDialog.close();

    requestPosts();

  } catch (error) {

    if (!isCurrentEdit()) return;

    const messages = new Map([
      ["CONNECTION_LOST", "posts.connectionLost"],
      ["POST_CHANGED", "posts.changed"],
      ["SAVE_UNCONFIRMED", "posts.saveUnconfirmed"],
      ["EMPTY_POST", "posts.emptyContent"],
      ["MEDIA_UPLOAD_FAILED", "media.uploadFailed"],
      ["INVALID_MEDIA_RESPONSE", "media.uploadFailed"]
    ]);

    const messageKey =
      messages.get(error?.message) || "posts.saveFailed";

    editPostLabel(
      editStatus,
      messageKey,
      "Unable to save changes. Please try again."
    );

    requestPosts();

  } finally {

    if (isCurrentEdit()) {

      setEditPostSaving(false);

    }

  }

}


/* ===== MODAL EVENTS ===== */

editText?.addEventListener("input", () => {

  editPostClearStatus();

  updateEditPostCount();

});

editCancel?.addEventListener(

  "click",

  closeEditMyPost

);

editSave?.addEventListener(

  "click",

  saveEditedMyPost

);

editDialog?.addEventListener("cancel", event => {

  if (editSaving) {

    event.preventDefault();

  }

});

editDialog?.addEventListener("close", () => {

  editGeneration++;

  editingPostId = null;

  editingOriginalText = "";

  editingOriginalImages = [];

  editingOriginalVideo = "";

  clearEditMedia();

  editImageInput.value = "";

  editVideoInput.value = "";

  editPostClearStatus();

  setEditPostSaving(false);

});


function clearPendingDelete(postId) {

  const id = String(postId);

  const timer = pendingDeletes.get(id);

  if (timer !== undefined) {

    clearTimeout(timer);

    pendingDeletes.delete(id);

  }

}


/* ==========================================
   MY POSTS - PREMIUM DELETE CONFIRM V1.2
========================================== */

function confirmMyPostDelete() {

  return new Promise(resolve => {

    const dialog =
      document.getElementById("pfDeleteDialog");

    if (
      !dialog ||
      typeof dialog.showModal !== "function" ||
      dialog.open
    ) {

      resolve(false);

      return;

    }

    // Reset kết quả từ lần mở trước
    dialog.returnValue = "cancel";

    function handleClose() {

      resolve(
        dialog.returnValue === "delete"
      );

    }

    dialog.addEventListener(
      "close",
      handleClose,
      { once: true }
    );

    try {

      dialog.showModal();

    } catch (error) {

      dialog.removeEventListener(
        "close",
        handleClose
      );

      resolve(false);

    }

  });

}



async function deleteMyPost(post) {

  if (!post || !post.id) return;

  if (String(post.uid) !== myUid) return;

  const postId = String(post.id);

  // Chặn gửi yêu cầu xóa nhiều lần
  if (pendingDeletes.has(postId)) return;

  // Không gửi yêu cầu khi mất kết nối
  if (!socket.connected) {

    showMsg(
      "Connection lost. Please try again.",
      "Delete post"
    );

    return;

  }

// Xác nhận bằng Premium Delete Modal
const confirmed =
  await confirmMyPostDelete();

if (!confirmed) return;

// Kiểm tra lại kết nối sau khi xác nhận
if (!socket.connected) {

  showMsg(
    "Connection lost. Please try again.",
    "Delete post"
  );

  return;

}

// Chặn yêu cầu xóa trùng lặp
if (pendingDeletes.has(postId)) return;

// Kiểm tra bài đăng vẫn còn tồn tại
if (!posts.some(
  item => String(item.id) === postId
)) return;

  // Chờ server xác nhận
  const timer = setTimeout(() => {

    clearPendingDelete(postId);

    renderPosts();

    requestPosts();

    showMsg(
      "Deletion could not be confirmed. Please check your posts.",
      "Delete post"
    );

  }, 10000);

  pendingDeletes.set(postId, timer);

  renderPosts();

  // Sử dụng chức năng xóa bài đăng hiện có
  socket.emit("lp-delete", {

    postId: post.id,

    uid: myUid

  });

}


  /* ===== SAFE MEDIA URL ===== */

function safeMediaUrl(value) {

  // Không xử lý URL rỗng
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return "";
  }

  const media = fixMedia(value.trim());

  if (
    typeof media !== "string" ||
    !media.trim()
  ) {
    return "";
  }

  try {

    const url = new URL(
      media,
      location.origin
    );

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return "";
    }

    return url.href;

  } catch {

    return "";

  }

}

  /* ===== CREATE DOM ===== */

  function createElement(tag, className, text) {

    const el = document.createElement(tag);

    if (className) {
      el.className = className;
    }

    if (text !== undefined) {
      el.textContent = String(text);
    }

    return el;

  }


  /* ===== FORMAT TIME ===== */

  function formatPostTime(value) {

    const date = new Date(Number(value));

    if (!Number.isFinite(date.getTime())) {
      return "";
    }

    return date.toLocaleString("en-US", {

      month: "short",
      day: "numeric",
      year: "numeric",

      hour: "2-digit",
      minute: "2-digit",

      hour12: false

    });

  }



  /* ===== POST STAT ===== */

  function createStat(type, value) {

    const el = createElement(
      "span",
      "pf-post-stat"
    );

    const svg = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg"
    );

    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("stroke-linejoin", "round");

    const path = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "path"
    );

    path.setAttribute(

      "d",

      type === "like"

        ? "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"

        : "M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.5-4.5A8.5 8.5 0 1 1 21 11.5z"

    );

    svg.appendChild(path);

    el.appendChild(svg);

    el.appendChild(

      createElement(
        "span",
        "",
        Math.max(
          0,
          Number(value) || 0
        ).toLocaleString("en-US")
      )

    );

    return el;

  }



/* ==========================================
   MY POSTS - SOCIAL INTERACTION ENGINE V1.5
========================================== */

const openedPostComments = new Set();

const postCommentDrafts = new Map();

const pendingPostLikes = new Set();

const pendingPostComments = new Set();

const postInteractionErrors = new Map();


/* ===== ICONS ===== */

const PF_SOCIAL_ICONS = {

  heart: `
    <svg viewBox="0 0 24 24"
         fill="none"
         stroke="currentColor"
         stroke-width="1.7"
         stroke-linejoin="round">

      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>

    </svg>
  `,

  comment: `
    <svg viewBox="0 0 24 24"
         fill="none"
         stroke="currentColor"
         stroke-width="1.7"
         stroke-linejoin="round">

      <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.5-4.5A8.5 8.5 0 1 1 21 11.5z"/>

    </svg>
  `,

  gift: `
    <svg viewBox="0 0 24 24"
         fill="none"
         stroke="currentColor"
         stroke-width="1.7"
         stroke-linejoin="round">

      <rect x="3" y="8" width="18" height="4" rx="1"/>

      <path d="M5 12v9h14v-9M12 8v13"/>

      <path d="M12 8H8a3 3 0 1 1 3-3z"/>

      <path d="M12 8h4a3 3 0 1 0-3-3z"/>

    </svg>
  `,

  diamond: `
    <svg class="pf-gift-diamond"
         viewBox="0 0 24 24"
         fill="none"
         stroke="currentColor"
         stroke-width="1.8"
         stroke-linejoin="round">

      <path d="M3 8l4-5h10l4 5-9 13z"/>

      <path d="M3 8h18M9 8l3 13 3-13"/>

    </svg>
  `,

  send: `
    <svg viewBox="0 0 24 24"
         fill="none"
         stroke="currentColor"
         stroke-width="1.8"
         stroke-linejoin="round"
         stroke-linecap="round">

      <path d="M22 2L7 13"/>

      <path d="M22 2l-7 20-4-9-9-4z"/>

    </svg>
  `

};


/* ===== NUMBER FORMAT ===== */

function formatPostInteraction(value) {

  const number = Number(value);

  return (
    Number.isFinite(number)
      ? Math.max(0, number)
      : 0
  ).toLocaleString("en-US");

}


/* ===== GET CURRENT POST ===== */

function findInteractionPost(postId) {

  return posts.find(
    item => String(item.id) === String(postId)
  );

}


/* ===== FIND CURRENT CARD ===== */

function findInteractionCard(postId) {

  return Array.from(

    list.querySelectorAll(".pf-my-post-card")

  ).find(card =>

    card.dataset.postId === String(postId)

  );

}


/* ===== UPDATE INTERACTION STATUS ===== */

function setPostInteractionError(postId, message) {

  const id = String(postId);

  if (message) {

    postInteractionErrors.set(id, message);

  } else {

    postInteractionErrors.delete(id);

  }

  const status = findInteractionCard(id)
    ?.querySelector(".pf-comment-status");

  if (status) {

    status.textContent = message || "";

  }

}


/* ===== REFRESH LIKE BUTTON ===== */

function refreshPostLikeButton(postId) {

  const id = String(postId);

  const post = findInteractionPost(id);

  const card = findInteractionCard(id);

  const button = card?.querySelector(
    ".pf-like-button"
  );

  if (!post || !button) return;

  button.classList.toggle(
    "is-liked",
    Boolean(post.likedByMe)
  );

  button.setAttribute(
    "aria-pressed",
    String(Boolean(post.likedByMe))
  );

  button.disabled = pendingPostLikes.has(id);

  const number = button.querySelector("span");

  if (number) {

    number.textContent =
      formatPostInteraction(post.likeCount);

  }

}


/* ===== LIKE / UNLIKE ===== */

async function toggleMyPostLike(postId) {

  const id = String(postId);

  const post = findInteractionPost(id);

  if (
    !post ||
    pendingPostLikes.has(id) ||
    pendingDeletes.has(id)
  ) return;

  if (!socket.connected) {

    showMsg(
      "Connection lost. Please try again.",
      "Like post"
    );

    return;

  }

  pendingPostLikes.add(id);

  refreshPostLikeButton(id);

  try {

    const result = await new Promise(
      (resolve, reject) => {

        socket.timeout(10000).emit(

          "lp-like",

          {
            postId: post.id,
            uid: myUid
          },

          (error, response) => {

            if (error || !response?.ok) {

              reject(
                new Error("LIKE_UNCONFIRMED")
              );

              return;

            }

            resolve(response);

          }

        );

      }
    );

    if (String(result.postId) !== id) {

      throw new Error("LIKE_UNCONFIRMED");

    }

    const current = findInteractionPost(id);

    if (current) {

      current.likedByMe = Boolean(result.liked);

      current.likeCount = Number(result.likes) || 0;

    }

  } catch {

    showMsg(
      "Like could not be confirmed. Please check again.",
      "Like post"
    );

  } finally {

    pendingPostLikes.delete(id);

    refreshPostLikeButton(id);

    scheduleRefresh();

  }

}


/* ===== RENDER COMMENTS ===== */


/* ==========================================
   MY POSTS - COMMENT INTERACTION ENGINE V1.7
========================================== */

const pfReplyTargets = new Map();

const pfPendingCommentActions = new Set();


function findMyPostComment(postId, commentId) {

  const post = findInteractionPost(postId);

  if (!post || !Array.isArray(post.comments)) {

    return null;

  }

  const index = post.comments.findIndex(

    c => c.id != null &&
      String(c.id) === String(commentId)

  );

  if (index < 0) return null;

  return {

    post,

    index,

    comment: post.comments[index]

  };

}


/* ===== SERVER COMMIT ACK ===== */

function emitMyCommentAction(event, payload) {

  return new Promise((resolve, reject) => {

    if (!socket.connected) {

      reject(new Error("CONNECTION_LOST"));

      return;

    }

    socket.timeout(10000).emit(

      event,

      payload,

      (error, response) => {

        if (error || !response?.ok) {

          reject(
            new Error(
              response?.error ||
              "ACTION_UNCONFIRMED"
            )
          );

          return;

        }

        resolve(response);

      }

    );

  });

}


/* ===== LIKE / UNLIKE ===== */

async function toggleMyCommentLike(
  postId,
  commentId
) {

  const key = JSON.stringify([
    postId, commentId, "like"
  ]);

  if (pfPendingCommentActions.has(key)) return;

  const found = findMyPostComment(
    postId,
    commentId
  );

  if (!found) return;

  pfPendingCommentActions.add(key);

  setPostInteractionError(postId, "");

  try {

    const result = await emitMyCommentAction(

      "lp-like-comment",

      {

        postId: found.post.id,

        index: found.index,

        commentId: String(commentId),

        uid: myUid

      }

    );

    const current = findMyPostComment(
      postId,
      commentId
    );

    if (current) {

      current.comment.likedByMe =
        result.liked === true;

      current.comment.likeCount =
        Number(result.likeCount) || 0;

    }

    renderPosts();

  } catch {

    setPostInteractionError(

      postId,

      "Like could not be confirmed. Please check again."

    );

  } finally {

    pfPendingCommentActions.delete(key);

    scheduleRefresh();

  }

}


/* ===== REPLY TARGET ===== */

function startMyCommentReply(
  postId,
  commentId
) {

  const found = findMyPostComment(
    postId,
    commentId
  );

  if (!found) return;

  const id = String(postId);

  if (pendingPostComments.has(id)) return;

  pfReplyTargets.set(id, {

    commentId: String(commentId),

    name: String(
      found.comment.name || "User"
    )

  });

  refreshMyReplyContext(id);

  findInteractionCard(id)
    ?.querySelector(".pf-comment-input")
    ?.focus();

}

/* ==========================================
   I18N V1.0C.4.6C.2 REPLY CONTEXT PROTECTION
========================================== */

function renderProtectedReplyLabel(label, target) {

  if (!label) return;

  label.setAttribute("data-i18n-ignore", "");

  let text = "";

  if (target) {

    const name = String(target.name ?? "User");

    const fallback = `Replying to ${name}`;

    text = typeof window.LSPi18n?.t === "function"

      ? window.LSPi18n.t(
          "replies.replyingTo",
          { name },
          "Replying to {name}"
        )

      : fallback;

  }

  if (label.textContent !== text) {

    label.textContent = text;

  }

}

function syncProtectedReplyLabels() {

  for (const [postId, target] of pfReplyTargets) {

    const label = findInteractionCard(postId)
      ?.querySelector(".pf-reply-label");

    renderProtectedReplyLabel(label, target);

  }

}

window.addEventListener(
  "lsp:language-changed",
  syncProtectedReplyLabels
);

window.addEventListener(
  "lsp:account-context-changed",
  syncProtectedReplyLabels
);


function refreshMyReplyContext(postId) {

  const id = String(postId);

  const target = pfReplyTargets.get(id);

  const card = findInteractionCard(id);

  const context = card?.querySelector(
    ".pf-reply-context"
  );

  const label = card?.querySelector(
    ".pf-reply-label"
  );

  const input = card?.querySelector(
    ".pf-comment-input"
  );

  if (context) {

    context.hidden = !target;

  }

  renderProtectedReplyLabel(label, target);

  if (input) {

    input.placeholder = target

      ? "Write a reply..."

      : "Write a comment...";

  }

}


/* ===== SEND REPLY ===== */

async function sendMyCommentReply(postId) {

  const id = String(postId);

  const target = pfReplyTargets.get(id);

  if (
    !target ||
    pendingPostComments.has(id)
  ) return;

  const found = findMyPostComment(

    id,

    target.commentId

  );

  if (!found) {

    pfReplyTargets.delete(id);

    refreshMyReplyContext(id);

    setPostInteractionError(

      id,

      "This comment is no longer available."

    );

    scheduleRefresh();

    return;

  }

  const text = String(

    postCommentDrafts.get(id) || ""

  ).trim();

  if (!text || text.length > 200) return;

  pendingPostComments.add(id);

  setPostInteractionError(id, "");

  renderPosts();

  try {

    const result = await emitMyCommentAction(

      "lp-reply",

      {

        postId: found.post.id,

        commentIndex: found.index,

        commentId: target.commentId,

        uid: myUid,

        text

      }

    );

    const current = findMyPostComment(

      id,

      target.commentId

    );

    if (current && result.reply) {

      if (!Array.isArray(current.comment.replies)) {

        current.comment.replies = [];

      }

      const exists =
        current.comment.replies.some(

          r => String(r.id) ===
            String(result.reply.id)

        );

      if (!exists) {

        current.comment.replies.push(
          result.reply
        );

      }

    }

    postCommentDrafts.delete(id);

    pfReplyTargets.delete(id);

  } catch {

    setPostInteractionError(

      id,

      "Reply could not be confirmed. Check before sending again."

    );

  } finally {

    pendingPostComments.delete(id);

    renderPosts();

    scheduleRefresh();

  }

}


/* ===== DELETE CONFIRMATION ===== */

function confirmMyCommentDelete(type = "comment") {

  return new Promise(resolve => {

    const dialog = document.getElementById(
      "pfDeleteCommentDialog"
    );

    if (
      !dialog ||
      dialog.open ||
      typeof dialog.showModal !== "function"
    ) {

      resolve(false);

      return;

    }


    /* ===== DYNAMIC DELETE CONTENT V1.8 ===== */

const title = dialog.querySelector(
  ".pf-delete-title"
);

const description = dialog.querySelector(
  ".pf-delete-desc"
);

if (title) {

  title.textContent = type === "reply"

    ? "Delete reply?"

    : "Delete comment?";

}

if (description) {

  description.textContent = type === "reply"

    ? "This reply and any replies beneath it will be permanently removed."

    : "This comment and its replies will be permanently removed.";

}


    dialog.returnValue = "cancel";

    const handleClose = () => {

      resolve(dialog.returnValue === "delete");

    };

    dialog.addEventListener(

      "close",

      handleClose,

      { once: true }

    );

    try {

      dialog.showModal();

    } catch {

      dialog.removeEventListener(
        "close",
        handleClose
      );

      resolve(false);

    }

  });

}


/* ===== DELETE COMMENT ===== */

async function deleteMyPostComment(
  postId,
  commentId
) {

  const key = JSON.stringify([
    postId, commentId, "delete"
  ]);

  if (pfPendingCommentActions.has(key)) return;

  const confirmed =
    await confirmMyCommentDelete();

  if (!confirmed) return;

  if (pfPendingCommentActions.has(key)) return;

  const found = findMyPostComment(
    postId,
    commentId
  );

  if (!found) return;

  if (
    String(found.post.uid) !== myUid &&
    String(found.comment.uid) !== myUid
  ) return;

  pfPendingCommentActions.add(key);

  try {

    const result = await emitMyCommentAction(

      "lp-delete-comment",

      {

        postId: found.post.id,

        index: found.index,

        commentId: String(commentId),

        uid: myUid

      }

    );

    const current = findInteractionPost(postId);

    if (current) {

      current.comments =

        (current.comments || []).filter(

          c => String(c.id) !==
            String(commentId)

        );

      current.commentCount =
        Number(result.count) || 0;

    }

    const target = pfReplyTargets.get(
      String(postId)
    );

    if (
      target?.commentId === String(commentId)
    ) {

      pfReplyTargets.delete(String(postId));

    }

    renderPosts();

  } catch {

    setPostInteractionError(

      postId,

      "Unable to confirm deletion."

    );

  } finally {

    pfPendingCommentActions.delete(key);

    scheduleRefresh();

  }

}


/* ==========================================
   MY POSTS - PREMIUM COMMENT RENDER V1.7
========================================== */


/* ==========================================
   MY POSTS - ADVANCED REPLY CLIENT V1.8
========================================== */

function findMyPostReply(
  postId,
  commentId,
  replyId,
  childId = null
) {

  const found = findMyPostComment(
    postId,
    commentId
  );

  if (!found) return null;

  const parent = found.comment.replies?.find(

    r => String(r.id) === String(replyId)

  );

  if (!parent) return null;

  const target = childId === null

    ? parent

    : parent.replies?.find(

        r => String(r.id) === String(childId)

      );

  if (!target) return null;

  return {

    ...found,

    parent,

    target

  };

}


/* ===== REPLY ACTION ===== */

async function performMyReplyAction(
  action,
  postId,
  commentId,
  replyId,
  childId = null
) {

  const key = JSON.stringify([

    String(postId),

    String(commentId),

    String(replyId),

    childId,

    action

  ]);

  if (pfPendingCommentActions.has(key)) return;

  let found = findMyPostReply(

    postId,

    commentId,

    replyId,

    childId

  );

  if (!found) return;

  if (action === "delete") {

    if (
      String(found.post.uid) !== myUid &&
      String(found.target.uid) !== myUid
    ) return;

    const confirmed =
      await confirmMyCommentDelete("reply");

    if (!confirmed) return;

  }

  if (pfPendingCommentActions.has(key)) return;

  found = findMyPostReply(

    postId,

    commentId,

    replyId,

    childId

  );

  if (!found) return;

  const event = childId === null

    ? `lp-${action}-reply`

    : `lp-${action}-reply-child`;

  const payload = {

    postId: found.post.id,

    commentIndex: found.index,

    commentId: String(commentId),

    replyId: found.parent.id,

    uid: myUid

  };

  if (childId !== null) {

    payload.childId = found.target.id;

  }

  pfPendingCommentActions.add(key);

  setPostInteractionError(postId, "");

  try {

    const result = await emitMyCommentAction(
      event,
      payload
    );

    applyMyReplyRealtime(
      event,
      result
    );

  } catch {

    setPostInteractionError(

      postId,

      "Action could not be confirmed. Please check again."

    );

  } finally {

    pfPendingCommentActions.delete(key);

    scheduleRefresh();

  }

}


/* ===== START REPLY LEVEL 2 ===== */

function startMyReplyChild(
  postId,
  commentId,
  replyId
) {

  const id = String(postId);

  if (pendingPostComments.has(id)) return;

  const found = findMyPostReply(

    id,

    commentId,

    replyId

  );

  if (!found) return;

  pfReplyTargets.set(id, {

    commentId: String(commentId),

    replyId: String(replyId),

    name: String(
      found.parent.name || "User"
    )

  });

  refreshMyReplyContext(id);

  findInteractionCard(id)
    ?.querySelector(".pf-comment-input")
    ?.focus();

}


/* ===== SEND REPLY LEVEL 2 ===== */

async function sendMyReplyChild(postId) {

  const id = String(postId);

  const target = pfReplyTargets.get(id);

  if (
    !target?.replyId ||
    pendingPostComments.has(id)
  ) return;

  const found = findMyPostReply(

    id,

    target.commentId,

    target.replyId

  );

  if (!found) {

    pfReplyTargets.delete(id);

    refreshMyReplyContext(id);

    setPostInteractionError(

      id,

      "This reply is no longer available."

    );

    scheduleRefresh();

    return;

  }

  const text = String(

    postCommentDrafts.get(id) || ""

  ).trim();

  if (!text || text.length > 200) return;

  pendingPostComments.add(id);

  setPostInteractionError(id, "");

  renderPosts();

  try {

    const result = await emitMyCommentAction(

      "lp-reply-child",

      {

        postId: found.post.id,

        commentIndex: found.index,

        commentId: target.commentId,

        replyId: found.parent.id,

        uid: myUid,

        text

      }

    );

    postCommentDrafts.delete(id);

    pfReplyTargets.delete(id);

    applyMyReplyRealtime(

      "lp-reply-child",

      result

    );

  } catch {

    setPostInteractionError(

      id,

      "Reply could not be confirmed. Check before sending again."

    );

  } finally {

    pendingPostComments.delete(id);

    renderPosts();

    scheduleRefresh();

  }

}


/* ===== REALTIME DATA ENGINE ===== */

function applyMyReplyRealtime(event, data) {

  if (data?.postId == null) return;

  const post = findInteractionPost(
    data.postId
  );

  if (!post) return;

  const comment = data.commentId != null

    ? post.comments?.find(

        c => String(c.id) ===
          String(data.commentId)

      )

    : post.comments?.[data.commentIndex];

  if (!comment) return;

  const parent = comment.replies?.find(

    r => String(r.id) ===
      String(data.replyId)

  );


  /* ===== NEW CHILD REPLY ===== */

  if (
    event === "lp-reply-child" &&
    parent &&
    data.child
  ) {

    if (!Array.isArray(parent.replies)) {

      parent.replies = [];

    }

    const exists = parent.replies.some(

      r => String(r.id) ===
        String(data.child.id)

    );

    if (!exists) {

      parent.replies.push(data.child);

    }

  }


  /* ===== DELETE LEVEL 1 ===== */

  else if (event === "lp-delete-reply") {

    comment.replies =

      (comment.replies || []).filter(

        r => String(r.id) !==
          String(data.replyId)

      );

    const target = pfReplyTargets.get(
      String(data.postId)
    );

    if (
      target?.commentId === String(comment.id) &&
      target?.replyId === String(data.replyId)
    ) {

      pfReplyTargets.delete(
        String(data.postId)
      );

    }

  }


  /* ===== DELETE LEVEL 2 ===== */

  else if (
    event === "lp-delete-reply-child" &&
    parent
  ) {

    parent.replies =

      (parent.replies || []).filter(

        r => String(r.id) !==
          String(data.childId)

      );

  }


  /* ===== LIKE LEVEL 1 / LEVEL 2 ===== */

  else if (

    event === "lp-like-reply" ||

    event === "lp-like-reply-child"

  ) {

    const target =

      event === "lp-like-reply"

        ? parent

        : parent?.replies?.find(

            r => String(r.id) ===
              String(data.childId)

          );

    if (target) {

      if (Number.isFinite(data.likes)) {

        target.likeCount = data.likes;

      }

      if (String(data.actorUid) === myUid) {

        target.likedByMe =
          data.liked === true;

        delete target.likes;

      }

    }

  }

  renderPosts();

}


function renderMyPostComments(container, post) {

  container.replaceChildren();

  const comments = Array.isArray(post.comments)
    ? post.comments
    : [];

  if (!comments.length) {

    container.appendChild(

      createElement(
        "div",
        "pf-comment-empty",
        "No comments yet"
      )

    );

    return;

  }


  /* ===== BUILD COMMENT BUBBLE ===== */

  function buildCommentItem(comment) {

    const item = createElement(
      "div",
      "pf-comment-item"
    );

    const avatar = createElement(
      "img",
      "pf-comment-avatar"
    );

    avatar.src =

      safeMediaUrl(comment.avatar) ||

      "/icons/icon-192.png";

    avatar.alt = "";

    avatar.loading = "lazy";

    avatar.onerror = function () {

      this.onerror = null;

      this.src = "/icons/icon-192.png";

    };

    const content = createElement(
      "div",
      "pf-comment-content"
    );

    const bubble = createElement(
      "div",
      "pf-comment-bubble"
    );

    /* ===== I18N V1.0C.4.6C.1 COMMENT CONTENT PROTECTION ===== */

    const commentName = createElement(
      "div",
      "pf-comment-name",
      String(comment.name || "User")
    );

    commentName.setAttribute("data-i18n-ignore", "");

    bubble.appendChild(commentName);

    const commentText = createElement(
      "div",
      "pf-comment-text",
      String(comment.text || "")
    );

    commentText.setAttribute("data-i18n-ignore", "");

    bubble.appendChild(commentText);

    content.appendChild(bubble);

    item.appendChild(avatar);

    item.appendChild(content);

    return { item, content };

  }


  /* ===== COMMENT TIME ===== */

  function makeTime(comment) {

    const time = new Date(
      Number(comment.time)
    );

    return createElement(

      "span",

      "pf-comment-time",

      Number.isFinite(time.getTime())

        ? time.toLocaleString("en-GB", {

            day: "2-digit",

            month: "short",

            hour: "2-digit",

            minute: "2-digit"

          })

        : ""

    );

  }


  /* ===== ACTION BUTTON ===== */

  function makeAction(label, callback) {

    const button = createElement(

      "button",

      "pf-comment-action",

      label

    );

    button.type = "button";

    button.addEventListener(
      "click",
      callback
    );

    return button;

  }


  const fragment =
    document.createDocumentFragment();

  comments.forEach(comment => {

    if (!comment) return;

    const { item, content } =
      buildCommentItem(comment);

    const actions = createElement(

      "div",

      "pf-comment-actions"

    );

    actions.appendChild(makeTime(comment));


    /* ===== LIKE ===== */

    const liked =

      comment.likedByMe === true ||

      (
        Array.isArray(comment.likes) &&

        comment.likes.some(
          uid => String(uid) === myUid
        )
      );

    const like = makeAction(

      liked ? "Liked" : "Like",

      () => toggleMyCommentLike(

        post.id,

        comment.id

      )

    );

    like.classList.toggle(
      "is-liked",
      liked
    );

    like.setAttribute(
      "aria-pressed",
      String(liked)
    );


    /* ===== REPLY ===== */

    const reply = makeAction(

      "Reply",

      () => startMyCommentReply(

        post.id,

        comment.id

      )

    );


    if (comment.id != null) {

      actions.appendChild(like);

      actions.appendChild(reply);

    }


    /* ===== DELETE ===== */

    if (

      comment.id != null &&

      (
        String(post.uid) === myUid ||

        String(comment.uid) === myUid
      )

    ) {

      const remove = makeAction(

        "",

        () => deleteMyPostComment(

          post.id,

          comment.id

        )

      );

      remove.classList.add("is-delete");

      remove.title = "Delete comment";

      remove.setAttribute(

        "aria-label",

        "Delete comment"

      );

      remove.innerHTML = `

        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >

          <path d="M3 6h18"/>

          <path d="M8 6V4h8v2"/>

          <path d="M19 6l-1 14H6L5 6"/>

          <path d="M10 10v6"/>

          <path d="M14 10v6"/>

        </svg>

      `;

      actions.appendChild(remove);

    }


    /* ===== LIKE COUNT ===== */

    const likes = Number(

      comment.likeCount ??

      (
        Array.isArray(comment.likes)

          ? comment.likes.length

          : 0
      )

    ) || 0;

    if (likes > 0) {

      actions.appendChild(

        createElement(

          "span",

          "pf-comment-like-count",

          "♥ " + likes.toLocaleString("en-US")

        )

      );

    }

    content.appendChild(actions);

/* ==========================================
   ADVANCED REPLY RENDER V1.8
========================================== */

function buildAdvancedReply(
  reply,
  parentId,
  level
) {

  const result = buildCommentItem(reply);

  const actions = createElement(

    "div",

    "pf-comment-actions pf-reply-actions"

  );

  actions.appendChild(
    makeTime(reply)
  );

  const childId = level === 2

    ? reply.id

    : null;


  /* ===== LIKE BUTTON ===== */

  const liked =

    reply.likedByMe === true ||

    (
      Array.isArray(reply.likes) &&

      reply.likes.some(
        uid => String(uid) === myUid
      )
    );

  const like = makeAction(

    liked ? "Liked" : "Like",

    () => performMyReplyAction(

      "like",

      post.id,

      comment.id,

      parentId,

      childId

    )

  );

  like.classList.toggle(
    "is-liked",
    liked
  );

  like.setAttribute(
    "aria-pressed",
    String(liked)
  );

  if (
    comment.id != null &&
    reply.id != null
  ) {

    actions.appendChild(like);

  }


  /* ===== REPLY LEVEL 1 ===== */

  if (
    level === 1 &&
    comment.id != null &&
    reply.id != null
  ) {

    actions.appendChild(

      makeAction(

        "Reply",

        () => startMyReplyChild(

          post.id,

          comment.id,

          reply.id

        )

      )

    );

  }


  /* ===== DELETE BUTTON ===== */

  if (

    comment.id != null &&

    reply.id != null &&

    (
      String(post.uid) === myUid ||

      String(reply.uid) === myUid
    )

  ) {

    const remove = makeAction(

      "",

      () => performMyReplyAction(

        "delete",

        post.id,

        comment.id,

        parentId,

        childId

      )

    );

    remove.classList.add("is-delete");

    remove.title = "Delete reply";

    remove.setAttribute(
      "aria-label",
      "Delete reply"
    );

    remove.innerHTML = `

      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M3 6h18"/>
        <path d="M8 6V4h8v2"/>
        <path d="M19 6l-1 14H6L5 6"/>
        <path d="M10 10v6"/>
        <path d="M14 10v6"/>
      </svg>

    `;

    actions.appendChild(remove);

  }


  /* ===== LIKE COUNT ===== */

  const likes = Number(

    reply.likeCount ??

    (
      Array.isArray(reply.likes)

        ? reply.likes.length

        : 0
    )

  ) || 0;

  if (likes > 0) {

    actions.appendChild(

      createElement(

        "span",

        "pf-comment-like-count",

        "♥ " + likes.toLocaleString("en-US")

      )

    );

  }

  result.content.appendChild(actions);


  /* ===== RENDER LEVEL 2 ===== */

  if (

    level === 1 &&

    Array.isArray(reply.replies) &&

    reply.replies.length

  ) {

    const children = createElement(

      "div",

      "pf-comment-replies pf-reply-level-2"

    );

    reply.replies.forEach(child => {

      if (!child) return;

      children.appendChild(

        buildAdvancedReply(

          child,

          reply.id,

          2

        )

      );

    });

    result.content.appendChild(children);

  }

  return result.item;

}


/* ===== RENDER LEVEL 1 ===== */

if (

  Array.isArray(comment.replies) &&

  comment.replies.length

) {

  const replies = createElement(

    "div",

    "pf-comment-replies pf-reply-level-1"

  );

  comment.replies.forEach(reply => {

    if (!reply) return;

    replies.appendChild(

      buildAdvancedReply(

        reply,

        reply.id,

        1

      )

    );

  });

  content.appendChild(replies);

}

    fragment.appendChild(item);

  });

  container.appendChild(fragment);

}
/* ===== SEND COMMENT ===== */

async function sendMyPostComment(postId) {

  const id = String(postId);

  const post = findInteractionPost(id);

  if (
    !post ||
    pendingPostComments.has(id) ||
    pendingDeletes.has(id)
  ) return;

  const text = String(
    postCommentDrafts.get(id) || ""
  ).trim();

  if (!text) return;

  if (text.length > 200) {

    setPostInteractionError(
      id,
      "Maximum 200 characters."
    );

    return;

  }

  if (!socket.connected) {

    setPostInteractionError(
      id,
      "Connection lost. Please try again."
    );

    return;

  }

  pendingPostComments.add(id);

  setPostInteractionError(id, "");

  const card = findInteractionCard(id);

  const input = card?.querySelector(
    ".pf-comment-input"
  );

  const button = card?.querySelector(
    ".pf-comment-send"
  );

  if (input) input.readOnly = true;

  if (button) button.disabled = true;

  try {

    const result = await new Promise(
      (resolve, reject) => {

        socket.timeout(10000).emit(

          "lp-comment",

          {

            postId: post.id,

            uid: myUid,

            text

          },

          (error, response) => {

            if (error || !response?.ok) {

              reject(
                new Error("COMMENT_UNCONFIRMED")
              );

              return;

            }

            resolve(response);

          }

        );

      }
    );

    if (String(result.postId) !== id) {

      throw new Error("COMMENT_UNCONFIRMED");

    }

    postCommentDrafts.delete(id);

    const current = findInteractionPost(id);

    if (current && result.comment) {

      if (!Array.isArray(current.comments)) {

        current.comments = [];

      }

      const exists = current.comments.some(

        item => String(item.id) ===
          String(result.comment.id)

      );

      if (!exists) {

        current.comments.push(result.comment);

      }

      current.commentCount =
        Number(result.count) || 0;

    }

    renderPosts();

  } catch {

    setPostInteractionError(

      id,

      "Comment could not be confirmed. Check the list before sending again."

    );

  } finally {

    pendingPostComments.delete(id);

    const latestCard = findInteractionCard(id);

    const latestInput = latestCard?.querySelector(
      ".pf-comment-input"
    );

    const latestButton = latestCard?.querySelector(
      ".pf-comment-send"
    );

    if (latestInput) {

      latestInput.readOnly = false;

    }

    if (latestButton) {

      latestButton.disabled = false;

    }

    scheduleRefresh();

  }

}


/* ===== BUILD INTERACTION BAR ===== */

function createPostInteractions(post) {

  const id = String(post.id);

  const bar = createElement(
    "div",
    "pf-post-interactions"
  );


  /* LIKE */

  const like = createElement(

    "button",

    "pf-interaction-btn pf-like-button"

  );

  like.type = "button";

  like.setAttribute("aria-label", "Like post");

  like.setAttribute(

    "aria-pressed",

    String(Boolean(post.likedByMe))

  );

  like.innerHTML = PF_SOCIAL_ICONS.heart;

  like.appendChild(

    createElement(
      "span",
      "",
      formatPostInteraction(post.likeCount)
    )

  );

  like.classList.toggle(

    "is-liked",

    Boolean(post.likedByMe)

  );

  like.disabled = pendingPostLikes.has(id);

  like.addEventListener("click", () => {

    toggleMyPostLike(id);

  });

  bar.appendChild(like);


  /* COMMENT */

  const comment = createElement(

    "button",

    "pf-interaction-btn pf-comment-button"

  );

  comment.type = "button";

  comment.setAttribute(
    "aria-label",
    "Show comments"
  );

  comment.setAttribute(

    "aria-expanded",

    String(openedPostComments.has(id))

  );

  comment.innerHTML = PF_SOCIAL_ICONS.comment;

  comment.appendChild(

    createElement(
      "span",
      "",
      formatPostInteraction(post.commentCount)
    )

  );

  comment.classList.toggle(

    "is-open",

    openedPostComments.has(id)

  );

  comment.addEventListener("click", () => {

    if (openedPostComments.has(id)) {

      openedPostComments.delete(id);

    } else {

      openedPostComments.add(id);

    }

    const panel = findInteractionCard(id)
      ?.querySelector(".pf-post-comments");

    const opened = openedPostComments.has(id);

    if (panel) panel.hidden = !opened;

    comment.classList.toggle("is-open", opened);

    comment.setAttribute(
      "aria-expanded",
      String(opened)
    );

  });

  bar.appendChild(comment);


  /* GIFTS */

  const gifts = createElement(
    "div",
    "pf-post-gifts"
  );

  gifts.title = "Total gift value received";

  gifts.innerHTML = PF_SOCIAL_ICONS.gift;

  gifts.appendChild(

    createElement(

      "span",

      "pf-gift-value",

      formatPostInteraction(post.giftTotal)

    )

  );

  const diamond = createElement("span", "");

  diamond.innerHTML = PF_SOCIAL_ICONS.diamond;

  gifts.appendChild(diamond);

  bar.appendChild(gifts);

  return bar;

}


/* ===== BUILD COMMENT PANEL ===== */

function createPostCommentPanel(post) {

  const id = String(post.id);

  const panel = createElement(
    "section",
    "pf-post-comments"
  );

  panel.hidden = !openedPostComments.has(id);

  panel.appendChild(

    createElement(
      "div",
      "pf-comment-heading",
      "Comments"
    )

  );

  const commentList = createElement(
    "div",
    "pf-comment-list"
  );

  renderMyPostComments(commentList, post);

  panel.appendChild(commentList);


    /* ===== REPLY CONTEXT V1.7 ===== */

  const replyTarget = pfReplyTargets.get(id);

  const replyContext = createElement(

    "div",

    "pf-reply-context"

  );

  replyContext.hidden = !replyTarget;

  const replyLabel = createElement(

    "span",

    "pf-reply-label"

  );

  renderProtectedReplyLabel(
    replyLabel,
    replyTarget
  );

  const cancelReply = createElement(

    "button",

    "",

    "×"

  );

  cancelReply.type = "button";

  cancelReply.disabled =
    pendingPostComments.has(id);

  cancelReply.setAttribute(

    "aria-label",

    "Cancel reply"

  );

  cancelReply.addEventListener("click", () => {

    if (pendingPostComments.has(id)) return;

    pfReplyTargets.delete(id);

    refreshMyReplyContext(id);

  });

  replyContext.appendChild(replyLabel);

  replyContext.appendChild(cancelReply);

  panel.appendChild(replyContext);


  const form = createElement(
    "form",
    "pf-comment-form"
  );

  const input = createElement(
    "input",
    "pf-comment-input"
  );

  input.type = "text";

  input.maxLength = 200;

   input.placeholder = pfReplyTargets.has(id)

    ? "Write a reply..."

    : "Write a comment...";

  input.autocomplete = "off";

  input.setAttribute(
    "aria-label",
    "Write a comment"
  );

  input.value =
    postCommentDrafts.get(id) || "";

  input.readOnly =
    pendingPostComments.has(id);

  input.addEventListener("input", () => {

    postCommentDrafts.set(id, input.value);

    setPostInteractionError(id, "");

  });

  const send = createElement(
    "button",
    "pf-comment-send"
  );

  send.type = "submit";

  send.setAttribute(
    "aria-label",
    "Send comment"
  );

  send.innerHTML = PF_SOCIAL_ICONS.send;

  send.disabled = pendingPostComments.has(id);

/* ===== COMMENT / REPLY DISPATCH V1.8 ===== */

form.addEventListener("submit", event => {

  event.preventDefault();

  const target = pfReplyTargets.get(id);

  if (target?.replyId) {

    sendMyReplyChild(id);

  }

  else if (target?.commentId) {

    sendMyCommentReply(id);

  }

  else {

    sendMyPostComment(id);

  }

});
  form.appendChild(input);

  form.appendChild(send);

  panel.appendChild(form);

  panel.appendChild(

    createElement(

      "div",

      "pf-comment-status",

      postInteractionErrors.get(id) || ""

    )

  );

  return panel;

}

  /* ===== RENDER SINGLE POST ===== */


  /* ==========================================
   MY POSTS - PHOTO VIEWER ENGINE V1.6
========================================== */

const pfPhotoViewer =
  document.getElementById("pfPhotoViewer");

const pfPhotoStage =
  document.getElementById("pfPhotoStage");

const pfPhotoImage =
  document.getElementById("pfPhotoImage");

const pfPhotoCount =
  document.getElementById("pfPhotoCount");

const pfPhotoClose =
  document.getElementById("pfPhotoClose");

const pfPhotoPrev =
  document.getElementById("pfPhotoPrev");

const pfPhotoNext =
  document.getElementById("pfPhotoNext");

const pfPhotoDots =
  document.getElementById("pfPhotoDots");

const pfPhotoError =
  document.getElementById("pfPhotoError");


let pfViewerImages = [];

let pfViewerIndex = 0;

let pfViewerTrigger = null;

let pfViewerPostId = null;

let pfTouchStartX = null;

let pfTouchStartY = null;


/* ===== RENDER CURRENT PHOTO ===== */

function renderMyPostPhoto() {

  if (!pfViewerImages.length) return;

  const total = pfViewerImages.length;

  pfViewerIndex = Math.max(

    0,

    Math.min(pfViewerIndex, total - 1)

  );

  pfPhotoError.hidden = true;

  pfPhotoImage.style.visibility = "visible";

  pfPhotoImage.src =
    pfViewerImages[pfViewerIndex];

  pfPhotoImage.alt =

    `Post photo ${pfViewerIndex + 1} of ${total}`;

  pfPhotoCount.textContent =

    `${pfViewerIndex + 1} / ${total}`;


  /* ===== NAVIGATION ===== */

  pfPhotoPrev.hidden =
    pfViewerIndex === 0;

  pfPhotoNext.hidden =
    pfViewerIndex >= total - 1;


  /* ===== PHOTO INDICATORS ===== */

  pfPhotoDots.replaceChildren();

  if (total > 1) {

    for (let i = 0; i < total; i++) {

      const dot = document.createElement("span");

      dot.classList.toggle(

        "is-active",

        i === pfViewerIndex

      );

      pfPhotoDots.appendChild(dot);

    }

  }

}


/* ===== OPEN PHOTO VIEWER ===== */

function openMyPostPhoto(
  images,
  index = 0,
  trigger = null,
  postId = null
) {

  if (
    !pfPhotoViewer ||
    !pfPhotoImage ||
    typeof pfPhotoViewer.showModal !== "function"
  ) return;

  if (pfPhotoViewer.open) return;

  const validImages = Array.isArray(images)

    ? images.map(safeMediaUrl).filter(Boolean)

    : [];

  if (!validImages.length) return;

  pfViewerImages = validImages;

  pfViewerIndex = Math.max(

    0,

    Math.min(

      Number(index) || 0,

      validImages.length - 1

    )

  );

  pfViewerTrigger = trigger;

  pfViewerPostId = postId == null
    ? null
    : String(postId);

  renderMyPostPhoto();

  try {

    pfPhotoViewer.showModal();

  } catch (error) {

    pfViewerImages = [];

    pfViewerIndex = 0;

    pfViewerTrigger = null;

    pfViewerPostId = null;

    pfPhotoImage.removeAttribute("src");

  }

}


/* ===== CLOSE PHOTO VIEWER ===== */

function closeMyPostPhoto() {

  if (pfPhotoViewer?.open) {

    pfPhotoViewer.close();

  }

}


/* ===== CHANGE PHOTO ===== */

function changeMyPostPhoto(direction) {

  if (!pfPhotoViewer?.open) return;

  const next = pfViewerIndex + direction;

  if (
    next < 0 ||
    next >= pfViewerImages.length
  ) return;

  pfViewerIndex = next;

  renderMyPostPhoto();

}


/* ===== VIEWER BUTTON EVENTS ===== */

pfPhotoClose?.addEventListener(

  "click",

  closeMyPostPhoto

);

pfPhotoPrev?.addEventListener("click", () => {

  changeMyPostPhoto(-1);

});

pfPhotoNext?.addEventListener("click", () => {

  changeMyPostPhoto(1);

});


/* ===== IMAGE LOAD ERROR ===== */

pfPhotoImage?.addEventListener("error", () => {

  if (!pfPhotoViewer?.open) return;

  pfPhotoImage.style.visibility = "hidden";

  pfPhotoError.hidden = false;

});


/* ===== MOBILE SWIPE ===== */

pfPhotoStage?.addEventListener(

  "touchstart",

  event => {

    pfTouchStartX = null;

    pfTouchStartY = null;

    if (event.touches.length !== 1) return;

    if (event.target.closest("button")) return;

    pfTouchStartX =
      event.touches[0].clientX;

    pfTouchStartY =
      event.touches[0].clientY;

  },

  { passive: true }

);

pfPhotoStage?.addEventListener(

  "touchend",

  event => {

    if (
      pfTouchStartX === null ||
      pfTouchStartY === null
    ) return;

    const touch = event.changedTouches[0];

    if (!touch) return;

    const dx =
      touch.clientX - pfTouchStartX;

    const dy =
      touch.clientY - pfTouchStartY;

    pfTouchStartX = null;

    pfTouchStartY = null;

    if (Math.abs(dx) < 45) return;

    if (
      Math.abs(dx) <= Math.abs(dy) * 1.3
    ) return;

    if (dx < 0) {

      changeMyPostPhoto(1);

    } else {

      changeMyPostPhoto(-1);

    }

  },

  { passive: true }

);

pfPhotoStage?.addEventListener(

  "touchcancel",

  () => {

    pfTouchStartX = null;

    pfTouchStartY = null;

  }

);


/* ===== PC KEYBOARD NAVIGATION ===== */

pfPhotoViewer?.addEventListener(

  "keydown",

  event => {

    if (event.key === "ArrowLeft") {

      event.preventDefault();

      changeMyPostPhoto(-1);

    }

    if (event.key === "ArrowRight") {

      event.preventDefault();

      changeMyPostPhoto(1);

    }

  }

);


/* ===== CLEANUP AFTER CLOSE ===== */

pfPhotoViewer?.addEventListener(

  "close",

  () => {

    const trigger = pfViewerTrigger;

    pfViewerImages = [];

    pfViewerIndex = 0;

    pfViewerTrigger = null;

    pfViewerPostId = null;

    pfTouchStartX = null;

    pfTouchStartY = null;

    pfPhotoImage.removeAttribute("src");

    pfPhotoDots.replaceChildren();

    pfPhotoError.hidden = true;

    if (trigger?.isConnected) {

      trigger.focus({

        preventScroll: true

      });

    }

  }

);


/* ===== CLOSE IF POST IS DELETED ===== */

socket.on("lp-delete", data => {

  if (data?.postId == null) return;

  if (
    pfViewerPostId !== null &&
    String(data.postId) === pfViewerPostId
  ) {

    closeMyPostPhoto();

  }

});


  function renderPost(post) {

    const card = createElement(
      "article",
      "pf-my-post-card"
    );

    card.dataset.postId = String(post.id);


    // AUTHOR

    const author = createElement(
      "div",
      "pf-post-author"
    );

    const avatar = createElement(
      "img",
      "pf-post-avatar"
    );

    avatar.src =
      safeMediaUrl(post.avatar) ||
      "/icons/icon-192.png";

    avatar.alt = "";
    avatar.loading = "lazy";

    avatar.onerror = function () {

      this.onerror = null;
      this.src = "/icons/icon-192.png";

    };

    const info = createElement(
      "div",
      "pf-post-author-info"
    );

    /* ===== I18N V1.0C.4.6C.1 POST AUTHOR PROTECTION ===== */

    const authorName = createElement(
      "div",
      "pf-post-name",
      post.name || "User"
    );

    authorName.setAttribute("data-i18n-ignore", "");

    info.appendChild(authorName);

    info.appendChild(

      createElement(
        "div",
        "pf-post-time",
        formatPostTime(post.time)
      )

    );

    author.append(avatar, info);

    card.appendChild(author);


    // TEXT

    /* ===== I18N V1.0C.4.6C.1 POST TEXT PROTECTION ===== */

    if (post.text) {

      const postText = createElement(
        "div",
        "pf-post-text",
        post.text
      );

      postText.setAttribute("data-i18n-ignore", "");

      card.appendChild(postText);

    }


    // IMAGES

    const images = Array.isArray(post.images)

      ? post.images
          .map(safeMediaUrl)
          .filter(Boolean)

      : [];

    if (images.length) {

      const media = createElement(

        "div",

        "pf-post-media" +

        (images.length === 1
          ? " is-single"
          : "")

      );

      /* ===== CLICKABLE PHOTO GALLERY V1.6 ===== */

      images.forEach((url, index) => {

        const img = document.createElement("img");

        img.src = url;

        img.alt = `Post photo ${index + 1}`;

        img.loading = "lazy";

        img.decoding = "async";

        img.draggable = false;

        img.tabIndex = 0;

        img.setAttribute("role", "button");

        img.setAttribute(

          "aria-label",

          `View photo ${index + 1} of ${images.length}`

        );


        /* ===== OPEN PHOTO ===== */

        function openPhoto() {

          openMyPostPhoto(

            images,

            index,

            img,

            post.id

          );

        }

        img.addEventListener("click", openPhoto);


        /* ===== KEYBOARD SUPPORT ===== */

        img.addEventListener("keydown", event => {

          if (
            event.key === "Enter" ||
            event.key === " "
          ) {

            event.preventDefault();

            openPhoto();

          }

        });


        /* ===== LOAD ERROR ===== */

        img.addEventListener("error", () => {

          img.remove();

        });

        media.appendChild(img);

      });

      card.appendChild(media);

    }


    // VIDEO

const videoUrl = safeMediaUrl(post.video);

if (
  videoUrl &&
  /\.(mp4|webm|mov|m4v)$/i.test(
    new URL(videoUrl).pathname
  )
) {

      const video = createElement(
        "video",
        "pf-post-video"
      );

      video.src = videoUrl;

      video.controls = true;
      video.playsInline = true;

      video.preload = "none";

      card.appendChild(video);

    }


    /* ===== SOCIAL INTERACTION BAR V1.5 ===== */

    card.appendChild(

      createPostInteractions(post)

    );


    /* ===== MANAGEMENT FOOTER ===== */

    const footer = createElement(

      "div",

      "pf-post-footer"

    );



/* ===== EDIT POST BUTTON ===== */

const editButton = createElement(

  "button",

  "pf-post-edit"

);

editButton.type = "button";
editButton.title = "Edit post";

editButton.setAttribute(

  "aria-label",

  "Edit post"

);

editButton.disabled =

  pendingDeletes.has(String(post.id));

editButton.innerHTML = `

  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
  >

    <path d="M12 20h9"/>

    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z"/>

  </svg>


`;

editButton.addEventListener("click", () => {

  openEditMyPost(post);

});

footer.appendChild(editButton);


/* ===== DELETE POST BUTTON ===== */

const button = createElement(
  "button",
  "pf-post-delete"
);

button.type = "button";

button.setAttribute(
  "aria-label",
  "Delete post"
);

const isDeleting =
  pendingDeletes.has(String(post.id));

button.disabled = isDeleting;
button.title = isDeleting
  ? "Deleting..."
  : "Delete post";

button.innerHTML = `
  <svg viewBox="0 0 24 24"
       fill="none"
       stroke="currentColor"
       stroke-width="1.7"
       stroke-linecap="round"
       stroke-linejoin="round">

    <path d="M3 6h18"/>
    <path d="M8 6V4h8v2"/>
    <path d="M19 6l-1 14H6L5 6"/>
    <path d="M10 10v6"/>
    <path d="M14 10v6"/>

  </svg>


`;

button.addEventListener("click", () => {

  deleteMyPost(post);

});

footer.appendChild(button);

      author.appendChild(footer);


    /* ===== COMMENTS PANEL ===== */

    card.appendChild(

      createPostCommentPanel(post)

    );

    return card;

  }


  /* ===== RENDER POSTS ===== */

  function renderPosts() {

        /* ===== PRESERVE COMMENT INPUT STATE ===== */

    const activeInput = document.activeElement;

    const activeCommentInput =

      activeInput?.classList.contains(
        "pf-comment-input"
      ) &&

      list.contains(activeInput);

    const focusedPostId = activeCommentInput

      ? activeInput.closest(
          ".pf-my-post-card"
        )?.dataset.postId

      : null;

    const selectionStart = activeCommentInput
      ? activeInput.selectionStart
      : null;

    const selectionEnd = activeCommentInput
      ? activeInput.selectionEnd
      : null;

    const commentScrollPositions = new Map();

    list.querySelectorAll(
      ".pf-my-post-card"
    ).forEach(card => {

      const commentList = card.querySelector(
        ".pf-comment-list"
      );

      if (commentList) {

        commentScrollPositions.set(

          card.dataset.postId,

          commentList.scrollTop

        );

      }

    });



    syncMyPostsCount();

    list.replaceChildren();

    if (!posts.length) {

      list.appendChild(

        createMyPostsStatus(
          "posts.empty",
          "No posts yet"
        )

      );

      more.hidden = true;

      return;

    }

    const fragment =
      document.createDocumentFragment();

    posts
      .slice(0, visibleCount)
      .forEach(post => {

        fragment.appendChild(
          renderPost(post)
        );

      });

    list.appendChild(fragment);


    /* ===== RESTORE COMMENT SCROLL ===== */

    commentScrollPositions.forEach(

      (scrollTop, postId) => {

        const commentList =

          findInteractionCard(postId)
            ?.querySelector(".pf-comment-list");

        if (commentList) {

          commentList.scrollTop = scrollTop;

        }

      }

    );


    /* ===== RESTORE INPUT FOCUS ===== */

    if (focusedPostId) {

      const input =

        findInteractionCard(focusedPostId)
          ?.querySelector(".pf-comment-input");

      if (input && !input.readOnly) {

        input.focus({

          preventScroll: true

        });

        if (
          selectionStart !== null &&
          selectionEnd !== null
        ) {

          input.setSelectionRange(

            selectionStart,

            selectionEnd

          );

        }

      }

    }

    more.hidden =
      visibleCount >= posts.length;

  }


  /* ===== LOAD MORE ===== */

  more.addEventListener("click", () => {

    const nextPosts = posts.slice(

      visibleCount,
      visibleCount + PAGE_SIZE

    );

    nextPosts.forEach(post => {

      list.appendChild(
        renderPost(post)
      );

    });

    visibleCount += PAGE_SIZE;

    more.hidden =
      visibleCount >= posts.length;

  });



  /* ==========================================
   MY POSTS - REALTIME DELETE SYNC V1.1
========================================== */

socket.on("lp-delete", data => {

  if (!data || data.postId == null) return;

  const postId = String(data.postId);

  const exists = posts.some(
    post => String(post.id) === postId
  );

  clearPendingDelete(postId);

  if (!exists) return;

  // Server đã xác nhận xóa thành công
  posts = posts.filter(
    post => String(post.id) !== postId
  );

  // Cập nhật giao diện và số lượng bài đăng
  renderPosts();

  // Đồng bộ lại dữ liệu chính thức từ server
  scheduleRefresh();

});


/* ===== DELETE ERROR HANDLING ===== */

socket.on("lp-action-error", data => {

  if (data?.event !== "lp-delete") return;

  if (!pendingDeletes.size) return;

  for (const postId of pendingDeletes.keys()) {

    clearPendingDelete(postId);

  }

  renderPosts();

  scheduleRefresh();

  showMsg(
    "Unable to confirm deletion. Please try again.",
    "Delete post"
  );

});


/* ===== DELETE CONNECTION RECOVERY ===== */

socket.on("disconnect", () => {

  if (!pendingDeletes.size) return;

  for (const postId of pendingDeletes.keys()) {

    clearPendingDelete(postId);

  }

  renderPosts();

});




/* ==========================================
   MY POSTS - FULL MEDIA REALTIME SYNC V1.4
========================================== */

socket.on("lp-edit-post", data => {

  if (!data || data.postId == null) return;

  const postId = String(data.postId);

  const post = posts.find(

    item => String(item.id) === postId

  );

  if (!post) return;


  /* ===== UPDATE TEXT ===== */

  if (typeof data.text === "string") {

    post.text = data.text;

  }


  /* ===== UPDATE IMAGES ===== */

  if (Array.isArray(data.images)) {

    post.images = [...data.images];

    delete post.image;

  }


  /* ===== UPDATE VIDEO ===== */

  if (typeof data.video === "string") {

    post.video = data.video;

  }


  /* ===== UPDATE EDIT TIMESTAMP ===== */

  if (Number.isFinite(data.edited)) {

    post.edited = data.edited;

  }


  renderPosts();

  scheduleRefresh();

});


/* ===== POST DELETED WHILE EDITING ===== */

socket.on("lp-delete", data => {

  if (data?.postId == null) return;

  if (String(data.postId) !== editingPostId) return;

  editGeneration++;

  setEditPostSaving(false);

  if (editDialog?.open) {

    editDialog.close();

  }

});

  /* ===== RECEIVE POSTS ===== */

  socket.on("lp-my-posts", data => {

    clearTimeout(responseTimer);

    if (!Array.isArray(data)) return;

    posts = data

      .filter(post =>

        post &&
        String(post.uid) === myUid

      )

      .sort((a, b) =>

        Number(b.time || 0) -
        Number(a.time || 0)

      );

    hasLoaded = true;

    renderPosts();

  });


  /* ===== REQUEST POSTS ===== */

  function requestPosts() {

    if (!socket.connected) return;

    clearTimeout(responseTimer);

    socket.emit("lp-request-my-posts");

    responseTimer = setTimeout(() => {

      if (hasLoaded) return;

      list.replaceChildren(

        createMyPostsStatus(
          "posts.loadFailed",
          "Unable to load posts. Tap to retry."
        )

      );

      list.firstElementChild.onclick =
        requestPosts;

    }, 8000);

  }


  /* ===== REFRESH ===== */

  function scheduleRefresh() {

    clearTimeout(refreshTimer);

    refreshTimer = setTimeout(
      requestPosts,
      1200
    );

  }


  // Reconnect

  socket.on("connect", scheduleRefresh);


/* ==========================================
   MY POSTS - SOCIAL REALTIME SYNC V1.5
========================================== */


/* ===== LIKE UPDATE ===== */

socket.on("lp-like", data => {

  if (data?.postId == null) return;

  const post = findInteractionPost(data.postId);

  if (!post) return;

  if (Number.isFinite(data.likes)) {

    post.likeCount = data.likes;

  }

  refreshPostLikeButton(data.postId);

  scheduleRefresh();

});


/* ===== COMMENT UPDATE ===== */

socket.on("lp-comment", data => {

  if (data?.postId == null) return;

  const post = findInteractionPost(data.postId);

  if (!post) return;

  if (!Array.isArray(post.comments)) {

    post.comments = [];

  }

  if (data.comment) {

    const exists = post.comments.some(

      item => String(item.id) ===
        String(data.comment.id)

    );

    if (!exists) {

      post.comments.push(data.comment);

    }

  }

  if (Number.isFinite(data.count)) {

    post.commentCount = data.count;

  }

  const card = findInteractionCard(data.postId);

  const number = card?.querySelector(
    ".pf-comment-button span"
  );

  if (number) {

    number.textContent =
      formatPostInteraction(post.commentCount);

  }

  const commentList = card?.querySelector(
    ".pf-comment-list"
  );

  if (commentList) {

    const oldScroll = commentList.scrollTop;

    renderMyPostComments(commentList, post);

    commentList.scrollTop = oldScroll;

  }

  scheduleRefresh();

});



/* ==========================================
   MY POSTS - COMMENT REALTIME SYNC V1.7
========================================== */


/* ===== LIKE COMMENT ===== */

socket.on("lp-like-comment", data => {

  if (data?.postId == null) return;

  const post = findInteractionPost(
    data.postId
  );

  if (!post) return;

  const comment = data.commentId != null

    ? post.comments?.find(

        c => String(c.id) ===
          String(data.commentId)

      )

    : post.comments?.[data.index];

  if (comment) {

    if (Number.isFinite(data.likes)) {

      comment.likeCount = data.likes;

    }

    if (
      String(data.actorUid) === myUid
    ) {

      comment.likedByMe =
        data.liked === true;

      delete comment.likes;

    }

    renderPosts();

  }

  scheduleRefresh();

});


/* ===== REPLY COMMENT ===== */

socket.on("lp-reply", data => {

  if (data?.postId == null) return;

  const post = findInteractionPost(
    data.postId
  );

  if (!post) return;

  const comment = data.commentId != null

    ? post.comments?.find(

        c => String(c.id) ===
          String(data.commentId)

      )

    : post.comments?.[data.commentIndex];

  if (comment && data.reply) {

    if (!Array.isArray(comment.replies)) {

      comment.replies = [];

    }

    const exists = comment.replies.some(

      r => String(r.id) ===
        String(data.reply.id)

    );

    if (!exists) {

      comment.replies.push(data.reply);

    }

    renderPosts();

  }

  scheduleRefresh();

});


/* ===== DELETE COMMENT ===== */

socket.on("lp-delete-comment", data => {

  if (data?.postId == null) return;

  const post = findInteractionPost(
    data.postId
  );

  if (!post) return;

  if (
    data.commentId != null &&
    Array.isArray(post.comments)
  ) {

    post.comments = post.comments.filter(

      c => String(c.id) !==
        String(data.commentId)

    );

    const target = pfReplyTargets.get(
      String(data.postId)
    );

    if (
      target?.commentId ===
        String(data.commentId)
    ) {

      pfReplyTargets.delete(
        String(data.postId)
      );

    }

  }

  if (Number.isFinite(data.count)) {

    post.commentCount = data.count;

  }

  renderPosts();

  scheduleRefresh();

});


/* ==========================================
   ADVANCED REPLY REALTIME SYNC V1.8
========================================== */

[

  "lp-like-reply",

  "lp-delete-reply",

  "lp-reply-child",

  "lp-like-reply-child",

  "lp-delete-reply-child"

].forEach(event => {

  socket.on(event, data => {

    applyMyReplyRealtime(

      event,

      data

    );

    scheduleRefresh();

  });

});


/* ===== CLEAR REPLY TARGET ===== */

socket.on("lp-delete", data => {

  if (data?.postId == null) return;

  pfReplyTargets.delete(
    String(data.postId)
  );

});


/* ===== GIFT UPDATE ===== */

socket.on("lp-gift-post", data => {

  if (data?.postId == null) return;

  const post = findInteractionPost(data.postId);

  if (!post) return;

  if (

    Number.isSafeInteger(data.total) &&

    data.total >= 0

  ) {

    post.giftTotal = data.total;

  }

  const giftValue =

    findInteractionCard(data.postId)
      ?.querySelector(".pf-gift-value");

  if (giftValue) {

    giftValue.textContent =

      formatPostInteraction(post.giftTotal);

  }

  scheduleRefresh();

});


/* ===== CLEAR REMOVED POST STATE ===== */

socket.on("lp-delete", data => {

  if (data?.postId == null) return;

  const id = String(data.postId);

  openedPostComments.delete(id);

  postCommentDrafts.delete(id);

  postInteractionErrors.delete(id);

  pendingPostLikes.delete(id);

  pendingPostComments.delete(id);

});


/* ===== OTHER SOCIAL CHANGES ===== */

[

  "lp-post"

].forEach(event => {

  socket.on(event, scheduleRefresh);

});

  // Return from background

  document.addEventListener(
    "visibilitychange",
    () => {

      if (!document.hidden) {

        scheduleRefresh();

      }

    }
  );


  // Restore from browser cache

  window.addEventListener(
    "pageshow",
    event => {

      if (event.persisted) {

        scheduleRefresh();

      }

    }
  );


  // Initial load

  scheduleRefresh();

})();





/* ================================================
   LSP PROFILE LANGUAGE BRIDGE V1.0B.1
   GLOBAL ENGINE INITIALIZATION
================================================ */

(function initializeProfileLanguageBridge() {

  "use strict";

  const VERSION = "1.0B.1";

  let initialized = false;

  let initializationPromise = null;

  let lastError = null;

  async function start() {

    if (initializationPromise) {

      return initializationPromise;

    }

    const engine = window.LSPi18n;

    if (!engine) {

      lastError = "LANGUAGE_ENGINE_MISSING";

      console.warn(
        "[LSP PROFILE LANGUAGE]",
        lastError
      );

      return {
        ok: false,
        error: lastError
      };

    }

    initializationPromise = (async () => {

      try {

        const result = await engine.init();

        if (!result.ok) {

          initialized = false;

          lastError =
            result.error ||
            "LANGUAGE_INIT_FAILED";

          return result;

        }

        initialized = true;

        lastError = null;

        console.info(
          "[LSP PROFILE LANGUAGE]",
          VERSION,
          engine.getLanguage()
        );

        return result;

      } catch (error) {

        initialized = false;

        lastError = String(
          error?.message ||
          "LANGUAGE_INIT_FAILED"
        );

        console.warn(
          "[LSP PROFILE LANGUAGE]",
          lastError
        );

        return {
          ok: false,
          error: lastError
        };

      }

    })();

    try {

      return await initializationPromise;

    } finally {

      initializationPromise = null;

    }

  }

  function report() {

    let accountUid = "";

    let storageUid = "";

    try {

      accountUid = String(
        window.__profileAuth?.uid ?? ""
      );

      const profile = JSON.parse(
        localStorage.getItem(
          "user_profile"
        ) || "{}"
      );

      storageUid = String(
        profile?.uid ?? ""
      );

    } catch (_) {}

    return {

      version: VERSION,

      initialized,

      engineAvailable:
        !!window.LSPi18n,

      accountUidPresent:
        !!accountUid,

      storageUidPresent:
        !!storageUid,

      accountUidMatchesStorage:
        !!accountUid &&
        accountUid === storageUid,

      language:
        window.LSPi18n?.getLanguage() ||
        "en",

      documentLanguage:
        document.documentElement.lang,

      lastError,

      engine:
        window.LSPi18n?.report() ||
        null

    };

  }

  window.lspProfileLanguageReport =
    report;

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      start,
      { once: true }
    );

  } else {

    start();

  }

})();
