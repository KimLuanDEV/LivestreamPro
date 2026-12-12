
/* ==========================================
   LSP BOOTH I18N V1.0L
========================================== */

function lspBoothT(key, fallback, params = {}) {
  let value = fallback;

  try {
    const translated = globalThis.LSPi18n?.t(key);

    if (
      typeof translated === "string" &&
      translated.trim() &&
      translated !== key
    ) {
      value = translated;
    }
  } catch {}

  return String(value).replace(
    /\{([a-zA-Z0-9_]+)\}/g,
    (all, name) =>
      Object.hasOwn(params, name)
        ? String(params[name])
        : all
  );
}


/* ==========================================
   V1.0L DYNAMIC LANGUAGE STATE
========================================== */

const lspBoothEnglish = {
  "booth.v10l.title": "Booth | Livestream Pro",
  "booth.v10l.booth": "Booth",
  "booth.v10l.back": "Back to Marketplace",
  "booth.v10l.logo": "Booth Logo",
  "booth.v10l.extend": "Extend",
  "booth.v10l.collection": "EXCLUSIVE COLLECTION",
  "booth.v10l.productCollection": "Product Collection",
  "booth.v10l.collectionDescription": "Discover the products available in this booth.",
  "booth.v10l.products": "Products",
  "booth.v10l.orders": "Orders",
  "booth.v10l.myOrders": "My Orders",
  "booth.v10l.noOrders": "No orders yet.",
  "booth.v10l.noProducts": "No products yet.",
  "booth.v10l.addProductAction": "Add product",
  "booth.v10l.addProduct": "Add Product",
  "booth.v10l.name": "Name",
  "booth.v10l.price": "Price (💎)",
  "booth.v10l.description": "Description",
  "booth.v10l.stock": "Stock",
  "booth.v10l.publishProduct": "Publish Product",
  "booth.v10l.editProduct": "Edit Product",
  "booth.v10l.editProductAction": "Edit product",
  "booth.v10l.deleteProductAction": "Delete product",
  "booth.v10l.deleteProduct": "Delete Product",
  "booth.v10l.saveChanges": "Save Changes",
  "booth.v10l.remove": "Remove",
  "booth.v10l.notification": "Notification",
  "booth.v10l.cancel": "Cancel",
  "booth.v10l.ok": "OK",
  "booth.v10l.securePurchase": "SECURE PURCHASE",
  "booth.v10l.checkout": "Checkout",
  "booth.v10l.checkoutDescription": "Please provide your details so the seller can contact you and confirm your order.",
  "booth.v10l.fullName": "FULL NAME",
  "booth.v10l.enterName": "Enter your full name",
  "booth.v10l.phoneNumber": "PHONE NUMBER",
  "booth.v10l.enterPhone": "Enter your phone number",
  "booth.v10l.deliveryAddress": "DELIVERY ADDRESS",
  "booth.v10l.enterAddress": "Enter your delivery address",
  "booth.v10l.quantity": "QUANTITY",
  "booth.v10l.orderNotes": "ORDER NOTES",
  "booth.v10l.enterNotes": "Additional instructions for the seller",
  "booth.v10l.confirmOrder": "Confirm Order",
  "booth.v10l.photos": "Photos",
  "booth.v10l.uploadProgress": "Uploading image {current}/{total}... {percent}%",
  "booth.v10l.product": "Product",
  "booth.v10l.diamondsUpper": "Diamonds",
  "booth.v10l.diamonds": "diamonds",
  "booth.v10l.outOfStock": "Out of Stock",
  "booth.v10l.inStock": "{count} in stock",
  "booth.v10l.soldOut": "Sold Out",
  "booth.v10l.buy": "Buy",
  "booth.v10l.inactive": "Purchases are unavailable. Existing orders can still be managed.",
  "booth.v10l.underReview": "Booth under review. Existing orders only.",
  "booth.v10l.expired": "Booth expired. Renew or complete existing orders.",
  "booth.v10l.expiresToday": "Your booth expires today.",
  "booth.v10l.expiringSoon": "Your booth is expiring soon.",
  "booth.v10l.expirationDate": "Expiration Date:",
  "booth.v10l.daysRemaining": "{days} days remaining",
  "booth.v10l.extensionIntro": "Choose a rental extension plan that best suits your needs.",
  "booth.v10l.days7": "7 Days",
  "booth.v10l.days30": "30 Days",
  "booth.v10l.days90": "90 Days",
  "booth.v10l.signInRequired": "Sign In Required",
  "booth.v10l.signInContinue": "Please sign in to continue.",
  "booth.v10l.accessDenied": "Access Denied",
  "booth.v10l.notOwner": "You are not the owner of this booth.",
  "booth.v10l.insufficientDiamonds": "Insufficient Diamonds",
  "booth.v10l.insufficientBalance": "Your diamond balance is insufficient.",
  "booth.v10l.extensionFailed": "Extension Failed",
  "booth.v10l.extensionFailedDescription": "Unable to extend the booth rental. Please try again.",
  "booth.v10l.extensionSuccessful": "Extension Successful",
  "booth.v10l.extensionSuccessfulDescription": "Your booth rental has been extended successfully.",
  "booth.v10l.connectionError": "Connection Error",
  "booth.v10l.connectFailedRetry": "Unable to connect to the server. Please try again.",
  "booth.v10l.connectFailed": "Unable to connect to the server.",
  "booth.v10l.imagesRequired": "Images Required",
  "booth.v10l.selectImages": "Please select at least one product image.",
  "booth.v10l.uploadFailed": "Upload Failed",
  "booth.v10l.uploadFailedDescription": "Unable to upload images. Please try again.",
  "booth.v10l.operationFailed": "Operation Failed",
  "booth.v10l.publishFailed": "Unable to publish the product.",
  "booth.v10l.updateFailed": "Unable to update the product.",
  "booth.v10l.deleteFailed": "Unable to delete the product.",
  "booth.v10l.confirmDelete": "Are you sure you want to delete this product?",
  "booth.v10l.lockedScreen": "This Booth Is Locked",
  "booth.v10l.contactAdmin": "Please contact an administrator.",
  "booth.v10l.locked": "Booth Locked",
  "booth.v10l.lockedByAdmin": "This booth has been locked by an administrator.",
  "booth.v10l.lockedEditing": "This booth is locked. Product editing is unavailable.",
  "booth.v10l.purchaseUnavailable": "Purchases are currently unavailable.",
  "booth.v10l.productOutOfStock": "This product is currently out of stock.",
  "booth.v10l.signInPurchase": "Please sign in to purchase this product.",
  "booth.v10l.missingInformation": "Missing Information",
  "booth.v10l.requiredPurchaseDetails": "Please complete all required purchase details.",
  "booth.v10l.requestPending": "Request Pending",
  "booth.v10l.checkOrdersRetry": "Please check your orders and retry the same details.",
  "booth.v10l.orderFailed": "Unable to place your order.",
  "booth.v10l.orderSuccessful": "Order Placed Successfully",
  "booth.v10l.sellerContact": "The seller will contact you as soon as possible.",
  "booth.v10l.pending": "Pending",
  "booth.v10l.contacted": "Contacted",
  "booth.v10l.buyerReceived": "Buyer Received",
  "booth.v10l.underDispute": "Under Dispute",
  "booth.v10l.completed": "Completed",
  "booth.v10l.refunded": "Refunded",
  "booth.v10l.cancelled": "Cancelled",
  "booth.v10l.processing": "Processing",
  "booth.v10l.processingDots": "Processing...",
  "booth.v10l.buyer": "Buyer:",
  "booth.v10l.phone": "Phone:",
  "booth.v10l.address": "Address:",
  "booth.v10l.notes": "Notes:",
  "booth.v10l.adminCompleted": "This order has been completed by an administrator.",
  "booth.v10l.refundProcessed": "A refund has been processed for this order.",
  "booth.v10l.markContacted": "Mark Contacted",
  "booth.v10l.completeOrder": "Complete Order",
  "booth.v10l.awaitingBuyer": "Awaiting Buyer Confirmation",
  "booth.v10l.removeHistory": "Remove History",
  "booth.v10l.adminReviewRequired": "History removal requires Admin review",
  "booth.v10l.cancelOrder": "Cancel Order",
  "booth.v10l.confirmReceipt": "Confirm Receipt",
  "booth.v10l.disputeRefund": "Dispute / Refund",
  "booth.v10l.signInOrders": "Please sign in to view your orders.",
  "booth.v10l.orderStatus": "Order Status",
  "booth.v10l.statusComingSoon": "Order status updates will be available soon.",
  "booth.v10l.newOrder": "New Order",
  "booth.v10l.confirmCancel": "Are you sure you want to cancel this order?",
  "booth.v10l.refundNotice": "Your payment will be refunded.",
  "booth.v10l.cancellationFailed": "Cancellation Failed",
  "booth.v10l.cancelFailed": "Unable to cancel this order.",
  "booth.v10l.orderCancelled": "Order Cancelled",
  "booth.v10l.cancelledRefunded": "Your order has been cancelled and refunded.",
  "booth.v10l.error": "Error",
  "booth.v10l.retryError": "Something went wrong. Please try again.",
  "booth.v10l.confirmContact": "Confirm Customer Contact",
  "booth.v10l.contactQuestion": "Have you contacted the customer about this order?",
  "booth.v10l.confirmationFailed": "Confirmation Failed",
  "booth.v10l.actionFailed": "Unable to complete this action.",
  "booth.v10l.success": "Success",
  "booth.v10l.contactUpdated": "Order status updated to Contacted.",
  "booth.v10l.completeQuestion": "Confirm that this order has been completed?",
  "booth.v10l.completeFailed": "Unable to Complete Order",
  "booth.v10l.markedCompleted": "This order has been marked as completed.",
  "booth.v10l.historyUnavailable": "History Removal Unavailable",
  "booth.v10l.historyPolicy": "Order history can only be removed after the order is completed or cancelled.",
  "booth.v10l.removeOrderHistory": "Remove Order History",
  "booth.v10l.removeHistoryQuestion": "Are you sure you want to remove this order from your history?",
  "booth.v10l.removeHistoryFailed": "Unable to Remove History",
  "booth.v10l.removeHistoryFailedDescription": "Unable to remove this order from your history.",
  "booth.v10l.historyRemoved": "History Removed",
  "booth.v10l.historyRemovedDescription": "The order has been removed from your history.",
  "booth.v10l.confirmDelivery": "Confirm Delivery",
  "booth.v10l.receivedQuestion": "Have you received your order?",
  "booth.v10l.receiptFailed": "Unable to confirm receipt.",
  "booth.v10l.orderDispute": "Order Dispute",
  "booth.v10l.describeIssue": "Describe the issue...",
  "booth.v10l.reasonRequired": "Reason Required",
  "booth.v10l.describeBeforeSubmit": "Please describe the issue before submitting.",
  "booth.v10l.invalidDispute": "Invalid Dispute",
  "booth.v10l.disputeLimits": "Sign in, enter up to 1000 characters and attach at most 5 files.",
  "booth.v10l.unableSubmit": "Unable to Submit",
  "booth.v10l.checkOrderStatus": "Please check your order status before trying again.",
  "booth.v10l.disputeSubmitted": "Dispute Submitted",
  "booth.v10l.disputeReview": "Your dispute has been submitted and is awaiting administrator review.",
  "booth.v10l.sessionEnded": "Session Ended",
  "booth.v10l.redirectLogin": "You will be redirected to the login page...",
  "booth.v10l.signedOut": "You have been signed out."
};

let lspBoothModalTitleFactory = null;
let lspBoothModalMessageFactory = null;

let lspBoothUploadState = null;

function lspBoothLabel(key) {

  return lspBoothT(
    key,
    lspBoothEnglish[key] || key
  );

}

function lspBoothSetUploadState(
  element,
  current,
  total,
  percent
) {

  lspBoothUploadState = {
    current,
    total,
    percent
  };

  if(element) {

    element.textContent = lspBoothT(
      "booth.v10l.uploadProgress",
      lspBoothEnglish["booth.v10l.uploadProgress"],
      lspBoothUploadState
    );

  }

}

function lspBoothSetLabel(element, key) {

  if(!element) return;

  element.setAttribute(
    "data-booth-live-key",
    key
  );

  element.textContent = lspBoothLabel(key);

}

function lspBoothRefreshDynamicLabels() {

  document.querySelectorAll(
    "[data-booth-live-key]"
  ).forEach(element => {

    element.textContent = lspBoothLabel(
      element.getAttribute("data-booth-live-key")
    );

  });

  document.querySelectorAll(
    "[data-booth-live-placeholder]"
  ).forEach(element => {

    element.placeholder = lspBoothLabel(
      element.getAttribute(
        "data-booth-live-placeholder"
      )
    );

  });

  const modal = document.getElementById("globalModal");

  if(modal && !modal.classList.contains("hidden")) {

    const title =
      document.getElementById("globalModalTitle");

    const content =
      document.getElementById("globalModalContent");

    if(title && lspBoothModalTitleFactory) {

      title.textContent = cleanBoothModalTitle(
        lspBoothModalTitleFactory()
      );

    }

    if(
      content &&
      lspBoothModalMessageFactory &&
      !content.querySelector("input, textarea, select")
    ) {

      content.innerHTML =
        lspBoothModalMessageFactory();

    }

  }

  if(lspBoothUploadState) {

    const text = document.getElementById(
      "uploadProgressText"
    );

    const state = lspBoothUploadState;

    lspBoothSetUploadState(
      text,
      state.current,
      state.total,
      state.percent
    );

  }

}


function lspBoothRefreshLanguage() {

  const engine = globalThis.LSPi18n;

  if (!engine) return;

  const language = engine.getLanguage();

  document.documentElement.lang = language;

  for (const attr of [
    "placeholder",
    "aria-label",
    "alt"
  ]) {
    document.querySelectorAll(
      "[data-booth-" + attr + "]"
    ).forEach(el => {
      const key = el.getAttribute(
        "data-booth-" + attr
      );

      el.setAttribute(
        attr,
        lspBoothT(key, el.getAttribute(attr) || "")
      );
    });
  }

  const labels = [
    ["productModalTitle", editingProductId
      ? "editProduct" : "addProduct"],
    ["btnSubmitProduct", isSubmittingProduct
      ? "processingDots"
      : editingProductId
        ? "saveChanges" : "publishProduct"]
  ];

  for (const [id, suffix] of labels) {
    const el = document.getElementById(id);

    if (el) {
      el.textContent = lspBoothT(
        "booth.v10l." + suffix,
        el.textContent
      );
    }
  }

  const booth = window.__lastBooth;

  if (booth) {

    const inactive =
      booth.marketState === "expired" ||
      booth.marketState === "invalid";

    if (typeof renderProducts === "function") {
      renderProducts(inactive ? [] : (booth.products || []));
    }

    const profile = JSON.parse(
      localStorage.getItem("user_profile") || "{}"
    );

    if(profile.uid && profile.uid === booth.ownerUid) {

      renderOrders(booth.orders || []);

      lspBoothRenderExpiry(booth, inactive);

    } else if(profile.uid) {

      renderMyOrders(booth.orders || []);

    }

    const empty = document.getElementById("emptyText");

    if(empty) {

      empty.textContent = inactive
        ? lspBoothLabel("booth.v10l.inactive")
        : lspBoothLabel("booth.v10l.noProducts");

    }
  }

  lspBoothRefreshDynamicLabels();
}

async function lspBoothInitLanguage() {

  const engine = globalThis.LSPi18n;

  if (!engine) return;

  try {

    await engine.init();

    lspBoothRefreshLanguage();

    globalThis.addEventListener(
      "lsp:language-changed",
      lspBoothRefreshLanguage
    );

  } catch (error) {
    console.warn("BOOTH_I18N_INIT", error);
  }
}


const socket = typeof io !== "undefined" ? io() : null;


// 🔐 bind socket với user (bắt buộc)
const __me = JSON.parse(localStorage.getItem("user_profile"));
if (socket && __me?.uid) {
  socket.emit("socket-login", { uid: __me.uid });
}



/* ===== GET BOOTH ID ===== */
const params = new URLSearchParams(location.search);
const boothId = params.get("booth");

/* ===== ELEMENTS ===== */
const boothNameEl = document.getElementById("boothName");
const boothLogoEl = document.getElementById("boothLogo");
const btnBack = document.getElementById("btnBack");
const btnAddProduct = document.getElementById("btnAddProduct");
const btnExtend = document.getElementById("btnExtendBooth");
const expireBox = document.getElementById("boothExpireBox");
let currentBoothOwnerUid = null;

const pName  = document.getElementById("pName");
const pPrice = document.getElementById("pPrice");
const pDesc  = document.getElementById("pDesc");
const pStock = document.getElementById("pStock");

const pImageFile = document.getElementById("pImageFile");
const pImagePreview = document.getElementById("pImagePreview");
const pGalleryPreview = document.getElementById("pGalleryPreview");

const buyName = document.getElementById("buyName");
const buyPhone = document.getElementById("buyPhone");
const buyAddress = document.getElementById("buyAddress");
const buyQty = document.getElementById("buyQty");
const buyNote = document.getElementById("buyNote");

let editingImages = [];
let isSubmittingProduct = false;
let editingProductId = null;
let buyingProductId = null;
let currentProductPage = 1;
const PRODUCTS_PER_PAGE = 4;


if (pImageFile) {

pImageFile.onchange = () => {
  const files = Array.from(pImageFile.files);
  if (!files.length) return;

  // 👉 ADD MODE
  if (!editingProductId) {
    pGalleryPreview.innerHTML = "";
    pImagePreview.style.display = "none";

    files.forEach(file=>{
      const reader = new FileReader();
      reader.onload = e=>{
        const img = document.createElement("img");
        img.src = e.target.result;
        img.style.width = "100%";
        img.style.aspectRatio = "1/1";
        img.style.objectFit = "cover";
        img.style.borderRadius = "6px";
        pGalleryPreview.appendChild(img);
      };
      reader.readAsDataURL(file);
    });

    return;
  }

  // 👉 EDIT MODE: CHỈ PREVIEW ẢNH MỚI, KHÔNG XOÁ ẢNH CŨ
  files.forEach(file=>{
    const reader = new FileReader();
    reader.onload = e=>{
      const img = document.createElement("img");
      img.src = e.target.result;
      img.style.width = "100%";
      img.style.aspectRatio = "1/1";
      img.style.objectFit = "cover";
      img.style.borderRadius = "6px";
      img.style.opacity = ".6"; // phân biệt ảnh mới
      pGalleryPreview.appendChild(img);
    };
    reader.readAsDataURL(file);
  });
};


}




/* ===== HELPERS ===== */
function formatDate(ts) {
  const d = new Date(ts);

  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

function diffDays(ts){
  return Math.ceil((ts - Date.now()) / (24*60*60*1000));
}


function escapeBoothHtml(value) {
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
   LUXURY PRODUCT CARD RENDER
========================================== */

function renderProducts(products) {

  const list = document.getElementById("productList");
  const empty = document.getElementById("emptyText");
  const pager = document.getElementById("productPagination");

  if (!list || !empty || !pager) return;

  const me = JSON.parse(
    localStorage.getItem("user_profile") || "{}"
  );

  const isOwner = me.uid === currentBoothOwnerUid;

  // Không có sản phẩm
  if (!Array.isArray(products) || products.length === 0) {
    empty.classList.remove("hidden");
    list.innerHTML = "";
    pager.innerHTML = "";
    pager.classList.add("hidden");
    return;
  }

  empty.classList.add("hidden");

  // Giữ 4 sản phẩm mỗi trang
  const totalPages = Math.ceil(
    products.length / PRODUCTS_PER_PAGE
  );

  if (currentProductPage > totalPages) {
    currentProductPage = 1;
  }

  const start = (currentProductPage - 1) * PRODUCTS_PER_PAGE;
  const pageItems = products.slice(
    start,
    start + PRODUCTS_PER_PAGE
  );

  list.innerHTML = "";

  pageItems.forEach(p => {

    const images = (
      Array.isArray(p.images) && p.images.length
        ? p.images
        : [p.image]
    ).filter(Boolean);

    const stock = Number(p.stock) || 0;
    const price = Number(p.price) || 0;
    const out = stock <= 0;

    const div = document.createElement("article");
    div.className = "product-card";

    div.innerHTML = `
      <!-- IMAGE -->
      <div class="product-photo-frame">

        ${images.length ? `
          <img
            class="product-photo"
            alt="${escapeBoothHtml(p.name || lspBoothT("booth.v10l.product", "Product"))}"
            loading="lazy"
          >
        ` : `
          <span class="product-photo-placeholder">
            LIVESTREAM PRO
          </span>
        `}

      </div>

      <!-- INFORMATION -->
      <div class="product-content">

        <div class="product-name">
          ${escapeBoothHtml(p.name || lspBoothT("booth.v10l.product", "Product"))}
        </div>

        <div class="product-price">
          ${price.toLocaleString("en-US")}
          <small title="${lspBoothT("booth.v10l.diamondsUpper", "Diamonds")}">💎</small>
        </div>

${p.desc?.trim() ? `
  <p class="product-description">
    ${escapeBoothHtml(p.desc)}
  </p>
` : ""}

<div class="product-stock ${out ? "out" : "in"}">
  ${out
    ? lspBoothT("booth.v10l.outOfStock", "Out of Stock")
    : lspBoothT("booth.v10l.inStock", "{count} in stock", {count:stock.toLocaleString("en-US")})
  }
</div>

        ${isOwner ? `
          <div class="product-controls">

<button type="button"
        class="product-edit"
        title="${lspBoothT("booth.v10l.editProductAction", "Edit product")}"
        aria-label="${lspBoothT("booth.v10l.editProductAction", "Edit product")}">

  <svg viewBox="0 0 24 24">

    <path d="M12 20h9"/>

    <path d="M16.5 3.5a2.1 2.1 0 013 3L9 17l-4 1 1-4z"/>

  </svg>

</button>

<button type="button"
        class="product-delete"
        title="${lspBoothT("booth.v10l.deleteProductAction", "Delete product")}"
        aria-label="${lspBoothT("booth.v10l.deleteProductAction", "Delete product")}">

  <svg viewBox="0 0 24 24">

    <path d="M3 6h18M8 6V3h8v3"/>

    <path d="M5 6l1 15h12l1-15"/>

    <path d="M10 10v7M14 10v7"/>

  </svg>

</button>

          </div>
        ` : `
          <button type="button"
                  class="product-buy"
                  ${out ? "disabled" : ""}>
            ${out ? lspBoothT("booth.v10l.soldOut", "Sold Out") : lspBoothT("booth.v10l.buy", "Buy")}
          </button>
        `}

      </div>
    `;

    // Thư viện ảnh
    const photo = div.querySelector(".product-photo");

    if (photo && images.length) {
      photo.src = images[0];
      photo.addEventListener("click", () => {
        openGallery(images, 0);
      });
    }

    // Chức năng chủ gian hàng
    if (isOwner) {
      div.querySelector(".product-edit")
        ?.addEventListener("click", () => {
          openEditProduct(p.id);
        });

      div.querySelector(".product-delete")
        ?.addEventListener("click", () => {
          deleteProduct(p.id);
        });
    }

    // Chức năng mua hàng
    else {
      div.querySelector(".product-buy")
        ?.addEventListener("click", () => {
          if (!out) buyProduct(p.id);
        });
    }

    list.appendChild(div);
  });

  // PHÂN TRANG
  pager.innerHTML = "";

  if (totalPages <= 1) {
    pager.classList.add("hidden");
    return;
  }

  pager.classList.remove("hidden");

  for (let i = 1; i <= totalPages; i++) {

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = i;

    if (i === currentProductPage) {
      btn.classList.add("active");
    }

    btn.onclick = () => {
      currentProductPage = i;
      renderProducts(products);

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    };

    pager.appendChild(btn);
  }

}




function lspBoothRenderExpiry(booth, inactive) {

  if(!expireBox || !booth) return;

  if (inactive) {

  expireBox.className = "booth-expire danger";

  expireBox.textContent =
    booth.marketState === "invalid"

      ? lspBoothT("booth.v10l.underReview", "Booth under review. Existing orders only.")

      : lspBoothT("booth.v10l.expired", "Booth expired. Renew or complete existing orders.");

} else if(booth.expireAt){

  const daysLeft = diffDays(booth.expireAt);
        expireBox.classList.remove("hidden");


if (daysLeft <= 1) {

  expireBox.className = "booth-expire danger";

expireBox.innerHTML = `
  ${lspBoothT("booth.v10l.expiresToday", "Your booth expires today.")}
  <div>
    ${lspBoothT("booth.v10l.expirationDate", "Expiration Date:")} ${formatDate(booth.expireAt)}
  </div>
`;

} else if (daysLeft <= 3) {

  expireBox.className = "booth-expire warn";

expireBox.innerHTML = `
  ${lspBoothT("booth.v10l.expiringSoon", "Your booth is expiring soon.")}
  <div>
    ${lspBoothT("booth.v10l.expirationDate", "Expiration Date:")} ${formatDate(booth.expireAt)}
    — ${lspBoothT("booth.v10l.daysRemaining", "{days} days remaining", {days:daysLeft})}
  </div>
`;

} else {

  expireBox.className = "booth-expire";

expireBox.innerHTML = `
  ${lspBoothT("booth.v10l.expirationDate", "Expiration Date:")} ${formatDate(booth.expireAt)}
  — ${lspBoothT("booth.v10l.daysRemaining", "{days} days remaining", {days:daysLeft})}
`;

}

      }

}


async function loadBooth(){
  try{
    const me = JSON.parse(localStorage.getItem("user_profile"));
    const headers = me?.uid ? { "x-uid": me.uid } : {};

    // ✅ LOAD ĐÚNG API + CHỐNG CACHE
    const res = await fetch(
      `/api/market/booth/${boothId}?t=${Date.now()}`,
      { headers }
    );
    const data = await res.json();
    if(!data.ok) return;

    const booth = data.booth;
    if(!booth) return;

    // =========================
    // CACHE MỚI
    // =========================
    window.__lastBooth = booth;
    currentBoothOwnerUid = booth.ownerUid;

    // =========================
    // INFO
    // =========================
    boothNameEl.removeAttribute("data-booth-text");
    boothNameEl.setAttribute("data-i18n-ignore", "");
    boothNameEl.textContent = booth.name;
    boothLogoEl.src = booth.logo;

    // =========================
    // PRODUCTS
    // =========================
    const inactive =
  booth.marketState === "expired" ||
  booth.marketState === "invalid";

const empty = document.getElementById("emptyText");

if (empty) {

  empty.textContent = inactive
    ? lspBoothT("booth.v10l.inactive", "Purchases are unavailable. Existing orders can still be managed.")
    : lspBoothT("booth.v10l.noProducts", "No products yet.");
}

renderProducts(
  inactive ? [] : (booth.products || [])
);

    const isOwner = me && me.uid === booth.ownerUid;

    // 🔐 Chưa đăng nhập → ẩn tab "Đơn của tôi"
    if(!me?.uid){
      document.getElementById("tabMyOrders")?.classList.add("hidden");
    }

    /* =========================
       CHỦ GIAN
    ========================= */
    if(isOwner){
   btnExtend?.classList.toggle(
  "hidden",
  booth.marketState === "invalid" ||
    Boolean(booth.locked)
);

btnAddProduct?.classList.toggle(
  "hidden",
  inactive || Boolean(booth.locked)
);

      // 👉 TAB ĐƠN HÀNG (CHỦ SHOP)
      document.getElementById("tabOrders")?.classList.remove("hidden");

      // 👉 RENDER ĐƠN HÀNG
      renderOrders(booth.orders || []);

      lspBoothRenderExpiry(booth, inactive);

    }

    /* =========================
       NGƯỜI MUA
    ========================= */

else {

  // Không hiển thị tab quản lý của chủ gian
  document.getElementById("tabOrders")
    ?.classList.add("hidden");

  const myOrdersTab =
    document.getElementById("tabMyOrders");

  if (me?.uid) {

    myOrdersTab?.classList.remove("hidden");

    renderMyOrders(booth.orders || []);

  } else {

    // Khách chưa đăng nhập không thấy tab đơn hàng
    myOrdersTab?.classList.add("hidden");

  }

}


    // Preserve the current visible tab after refresh.
    const activeTab = document.querySelector(
      ".booth-tabs .tab.active:not(.hidden)"
    );

    if (activeTab) {

      activeTab.click();

    } else {

      document.querySelector(
        '[data-tab="products"]'
      )?.click();

    }

  }catch(e){
    console.error("loadBooth error", e);
  }
}


loadBooth();
syncMyCoin();


/* ===== ACTIONS ===== */
btnBack.onclick = ()=> history.back();

btnAddProduct.onclick = ()=>{
  const me = JSON.parse(localStorage.getItem("user_profile"));
  if(!me?.uid){
    showModal({
      title: () => lspBoothT("booth.v10l.signInRequired", "Sign In Required"),
      message: () => lspBoothT("booth.v10l.signInContinue", "Please sign in to continue.")
    });
    return;
  }
  if(me.uid !== currentBoothOwnerUid){
    showModal({
      title: 	() => lspBoothT("booth.v10l.accessDenied", "Access Denied"),
      message: () => lspBoothT("booth.v10l.notOwner", "You are not the owner of this booth.")
    });
    return;
  }

  // ✅ RESET MODE
  editingProductId = null;
  editingImages = [];
  pGalleryPreview.innerHTML = "";

  productModalTitle.textContent = lspBoothT("booth.v10l.addProduct", "Add Product");
  btnSubmitProduct.textContent = 	lspBoothT("booth.v10l.publishProduct", "Publish Product");

  // reset form
  pName.value = "";
  pPrice.value = "";
  pDesc.value = "";
  pStock.value = "";
  pImageFile.value = "";
  pImagePreview.style.display = "none";

  document.getElementById("addProductModal").classList.remove("hidden");
};





/* ===== GIA HẠN ===== */
btnExtend?.addEventListener("click", ()=>{
  openExtendModalInBooth();
});


/* ==========================================
   BOOTH RENTAL EXTENSION
   ENGLISH INTERFACE
========================================== */

function openExtendModalInBooth() {

  showModal({

    title: () => lspBoothT("booth.v10l.extend", "Extend"),

    message: () => `

      <div class="bt-extend-intro">
        ${lspBoothT("booth.v10l.extensionIntro", "Choose a rental extension plan that best suits your needs.")}
      </div>

      <div class="bt-extend-options">

        <!-- 7 DAYS -->
        <button
          type="button"
          class="bt-extend-plan"
          onclick="confirmExtendBooth(7,1000)"
        >
          <span>${lspBoothT("booth.v10l.days7", "7 Days")}</span>
          <strong>1,000</strong>
          <small>${lspBoothT("booth.v10l.diamonds", "diamonds")}</small>
        </button>

        <!-- 30 DAYS -->
        <button
          type="button"
          class="bt-extend-plan"
          onclick="confirmExtendBooth(30,3500)"
        >
          <span>${lspBoothT("booth.v10l.days30", "30 Days")}</span>
          <strong>3,500</strong>
          <small>${lspBoothT("booth.v10l.diamonds", "diamonds")}</small>
        </button>

        <!-- 90 DAYS -->
        <button
          type="button"
          class="bt-extend-plan"
          onclick="confirmExtendBooth(90,9000)"
        >
          <span>${lspBoothT("booth.v10l.days90", "90 Days")}</span>
          <strong>9,000</strong>
          <small>${lspBoothT("booth.v10l.diamonds", "diamonds")}</small>
        </button>

      </div>
    `

  });

}

async function confirmExtendBooth(days, price){
  const me = JSON.parse(localStorage.getItem("user_profile"));
  if(!me || !me.uid){
    showModal({
  title: () => lspBoothT("booth.v10l.signInRequired", "Sign In Required"),
  message: () => lspBoothT("booth.v10l.signInContinue", "Please sign in to continue.")
});

    return;
  }

  try{

const data = await lspMarketPost(
  "/api/market/extend",
  me.uid,
  {
    boothId,
    days,
    price
  }
);

if (!data.ok) {

  if (data.error === "not_enough_coin") {
    showModal({
      title: () => lspBoothT("booth.v10l.insufficientDiamonds", "Insufficient Diamonds"),
      message: () => lspBoothT("booth.v10l.insufficientBalance", "Your diamond balance is insufficient.")
    });
    return;
  }

  showModal({
    title: () => lspBoothT("booth.v10l.extensionFailed", "Extension Failed"),
    message: () => lspBoothT("booth.v10l.extensionFailedDescription", "Unable to extend the booth rental. Please try again.")
  });

  return;
}

// Chỉ báo thành công khi server trả về ok
showModal({
  title: () => lspBoothT("booth.v10l.extensionSuccessful", "Extension Successful"),
  message: () => lspBoothT("booth.v10l.extensionSuccessfulDescription", "Your booth rental has been extended successfully.")
});


    syncMyCoin();
    loadBooth();

  }catch(e){
    showModal({
  title:() => lspBoothT("booth.v10l.connectionError", "Connection Error"),
  message:() => lspBoothT("booth.v10l.connectFailedRetry", "Unable to connect to the server. Please try again.")
});

  }
}


async function submitProduct(){
  if(isSubmittingProduct) return;
  setProductSubmitting(true);

  const me = JSON.parse(localStorage.getItem("user_profile"));

  if(!me?.uid){
    showModal({
      title:() => lspBoothT("booth.v10l.signInRequired", "Sign In Required"),
      message:() => lspBoothT("booth.v10l.signInContinue", "Please sign in to continue.")
    });
    setProductSubmitting(false);
    return;
  }

  const files = Array.from(pImageFile.files);
  if(files.length === 0){
    showModal({
      title:() => lspBoothT("booth.v10l.imagesRequired", "Images Required"),
      message:() => lspBoothT("booth.v10l.selectImages", "Please select at least one product image.")
    });
    setProductSubmitting(false);
    return;
  }

  const wrap = document.getElementById("uploadProgressWrap");
  const bar  = document.getElementById("uploadProgressBar");
  const text = document.getElementById("uploadProgressText");

  if(wrap){
    wrap.classList.remove("hidden");
    if(bar) bar.style.width = "0%";
    if(text) lspBoothSetUploadState(text, 1, files.length, 0);
  }

  const imageUrls = [];

  try{
    for(let i = 0; i < files.length; i++){
      const form = new FormData();
      form.append("image", files[i]);

      if(text) lspBoothSetUploadState(text, i+1, files.length, 0);
      if(bar) bar.style.width = "0%";

      const upData = await new Promise((resolve, reject)=>{
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/upload-product-image");
        xhr.setRequestHeader("x-uid", me.uid);

        xhr.upload.onprogress = e=>{
          if(e.lengthComputable){
            const percent = Math.round((e.loaded / e.total) * 100);
            if(bar) bar.style.width = percent + "%";
            if(text) lspBoothSetUploadState(text, i+1, files.length, percent);
          }
        };

        xhr.onload = ()=>{
          try{
            resolve(JSON.parse(xhr.responseText));
          }catch(e){
            reject(e);
          }
        };

        xhr.onerror = reject;
        xhr.send(form);
      });

      if(!upData?.url) throw new Error("upload_failed");
      imageUrls.push(upData.url);
    }
  }catch(err){
    showModal({
      title:() => lspBoothT("booth.v10l.uploadFailed", "Upload Failed"),
      message:() => lspBoothT("booth.v10l.uploadFailedDescription", "Unable to upload images. Please try again.")
    });
    setProductSubmitting(false);
    resetUploadProgress();
    return;
  }

  const product = {
    name: pName.value.trim(),
    price: +pPrice.value,
    images: imageUrls,
    image: imageUrls[0],
    desc: pDesc.value.trim(),
    stock: +pStock.value
  };

  const res = await fetch("/api/market/product/add",{
    method:"POST",
    headers:{
      "Content-Type":"application/json",
      "x-uid": me.uid
    },
    body: JSON.stringify({ boothId, product })
  });

  if(!res.ok){
    showModal({
      title:() => lspBoothT("booth.v10l.operationFailed", "Operation Failed"),
      message:() => lspBoothT("booth.v10l.publishFailed", "Unable to publish the product.")
    });
    setProductSubmitting(false);
    resetUploadProgress();
    return;
  }

  editingProductId = null;
  setProductSubmitting(false);
  resetUploadProgress();
  closeAddProduct();
  loadBooth();
}






function closeAddProduct(){
  setProductSubmitting(false); // 🔥 reset an toàn
  resetUploadProgress();
  document.getElementById("addProductModal").classList.add("hidden");

  // ✅ RESET STATE
  editingProductId = null;
  productModalTitle.textContent = lspBoothT("booth.v10l.addProduct", "Add Product");
  btnSubmitProduct.textContent = 	lspBoothT("booth.v10l.publishProduct", "Publish Product");

  // reset form
  pName.value = "";
  pPrice.value = "";
  pDesc.value = "";
  pStock.value = "";
  pImageFile.value = "";
  pImagePreview.style.display = "none";
}




async function guardBoothAccess() {
  const params = new URLSearchParams(location.search);
  const boothId = params.get("booth");
  if (!boothId) return;

  const me = JSON.parse(localStorage.getItem("user_profile"));
  const uid = me?.uid;

  const res = await fetch(`/api/market/booth/${boothId}`, {
    headers: uid ? { "x-uid": uid } : {}
  });

  const data = await res.json();

  if (!data.ok) {
    document.body.innerHTML = `
      <div style="
        height:100vh;
        display:flex;
        flex-direction:column;
        align-items:center;
        justify-content:center;
        background:#000;
        color:#fff;
        text-align:center;
      ">
        <h2>${lspBoothT("booth.v10l.lockedScreen", "This Booth Is Locked")}</h2>
        <p>${escapeBoothHtml(data.message || lspBoothT("booth.v10l.contactAdmin", "Please contact an administrator."))}</p>
        <button onclick="location.href='/market.html'"
          style="
            margin-top:16px;
            padding:10px 18px;
            border-radius:999px;
            border:none;
            background:#d7b57a;
            color:#21180e;
            font-weight:900;
            cursor:pointer;
          ">
          ${lspBoothT("booth.v10l.back", "Back to Marketplace")}
        </button>
      </div>
    `;
    return;
  }

  // ✅ OK → tiếp tục load booth bình thường
}

guardBoothAccess();


if (socket) {
  socket.on("booth-force-locked", ({ boothId }) => {
    const cur = new URLSearchParams(location.search).get("booth");
    if (String(cur) === String(boothId)) {
      showModal({
  title: () => lspBoothT("booth.v10l.locked", "Booth Locked"),
  message: () => lspBoothT("booth.v10l.lockedByAdmin", "This booth has been locked by an administrator."),
  onOk: () => location.href = "/market.html"
});

    }
  });
}



// 🔁 realtime update khi market thay đổi (debounce tránh reload dồn)
let reloadTimer;
if (socket) {
  socket.on("market-update", ({ boothId: bId }) => {
    if (String(bId) === String(boothId)) {
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(loadBooth, 300);
    }
  });
}



// =========================
// 🔄 REALTIME ORDER (KHÔNG RELOAD)
// =========================
if (socket) {
  socket.on("order-updated", ({ boothId: bId, order }) => {
    if (String(bId) !== String(boothId)) return;

    const booth = window.__lastBooth;
    if (!booth) return;

    if (!Array.isArray(booth.orders)) booth.orders = [];

    const idx = booth.orders.findIndex(o => o.id === order.id);

    if (idx !== -1) {
      // 🔁 update order tại chỗ
      booth.orders[idx] = order;
    } else {
      // ➕ order mới
      booth.orders.unshift(order);
    }

    // 🔥 render lại UI – KHÔNG loadBooth
    renderOrders(booth.orders);
    renderMyOrders(booth.orders);
  });
}



function openEditProduct(productId){
  const booth = window.__lastBooth;

  if (!booth || booth.locked) {
    showModal({
      title:() => lspBoothT("booth.v10l.locked", "Booth Locked"),
      message:() => lspBoothT("booth.v10l.lockedEditing", "This booth is locked. Product editing is unavailable.")
    });
    return;
  }

  const p = booth.products.find(x => x.id === productId);
  if(!p) return;

  editingProductId = productId;

  productModalTitle.textContent = lspBoothT("booth.v10l.editProduct", "Edit Product");
  btnSubmitProduct.textContent = lspBoothT("booth.v10l.saveChanges", "Save Changes");

  pName.value  = p.name;
  pPrice.value = p.price;
  pDesc.value  = p.desc;
  pStock.value = p.stock;

  // 🔥 SET ẢNH EDIT
  editingImages = [...(p.images || [p.image])];

  // reset input file
  pImageFile.value = "";
  pImagePreview.style.display = "none";
  pGalleryPreview.innerHTML = "";

  renderEditGallery();

  document.getElementById("addProductModal").classList.remove("hidden");
}


function renderEditGallery(){
  pGalleryPreview.innerHTML = "";

  editingImages.forEach((url, index)=>{
    const wrap = document.createElement("div");
    wrap.style.position = "relative";

    const img = document.createElement("img");
    img.src = url;
    img.style.width = "100%";
    img.style.aspectRatio = "1/1";
    img.style.objectFit = "cover";
    img.style.borderRadius = "6px";


const del = document.createElement("button");

del.type = "button";
del.textContent = lspBoothT("booth.v10l.remove", "Remove");

del.style.position = "absolute";
del.style.top = "6px";
del.style.right = "6px";

del.style.width = "auto";
del.style.minWidth = "40px";
del.style.height = "28px";
del.style.padding = "0 8px";

del.style.borderRadius = "8px";
del.style.border = "1px solid rgba(220,185,123,.45)";
del.style.background = "rgba(28,25,22,.95)";

del.style.color = "#f1d6a6";
del.style.fontSize = "11px";
del.style.fontWeight = "700";
del.style.cursor = "pointer";


    del.onclick = ()=>{
      editingImages.splice(index, 1);
      renderEditGallery();
    };

    wrap.appendChild(img);
    wrap.appendChild(del);
    pGalleryPreview.appendChild(wrap);
  });
}



const btnSubmitProduct = document.getElementById("btnSubmitProduct");
const productModalTitle = document.getElementById("productModalTitle");

if (btnSubmitProduct) {

btnSubmitProduct.onclick = () => {
  if(isSubmittingProduct) return; // 🚫 chặn double click

  if (editingProductId) submitEditProduct();
  else submitProduct();
};


}



async function submitEditProduct(){
  if(isSubmittingProduct) return;
  setProductSubmitting(true);

  const me = JSON.parse(localStorage.getItem("user_profile"));
  const booth = window.__lastBooth;
  const oldProduct = booth.products.find(p => p.id === editingProductId);

  let images = [...editingImages]; // 🔥 lấy từ state đã xoá


  // 👉 upload ảnh mới nếu có
  const files = Array.from(pImageFile.files || []);
  for(const file of files){
    const form = new FormData();
    form.append("image", file);

    const upData = await new Promise((resolve, reject)=>{
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/upload-product-image");
      xhr.setRequestHeader("x-uid", me.uid);
      xhr.onload = ()=> resolve(JSON.parse(xhr.responseText));
      xhr.onerror = reject;
      xhr.send(form);
    });

    if(upData?.url) images.push(upData.url);
  }

  const product = {
    name: pName.value.trim(),
    price: +pPrice.value,
    desc: pDesc.value.trim(),
    stock: +pStock.value,
    images,          // 🔥 gửi full gallery
    image: images[0]
  };

  const res = await fetch("/api/market/product/update",{
    method:"POST",
    headers:{
      "Content-Type":"application/json",
      "x-uid": me.uid
    },
    body: JSON.stringify({
      boothId,
      productId: editingProductId,
      product
    })
  });

  const data = await res.json();
  if(!data.ok){
    showModal({
      title:() => lspBoothT("booth.v10l.operationFailed", "Operation Failed"),
      message:() => lspBoothT("booth.v10l.updateFailed", "Unable to update the product.")
    });
    setProductSubmitting(false);
    return;
  }

  editingProductId = null;
  setProductSubmitting(false);
  closeAddProduct();
  loadBooth();
}




async function deleteProductConfirmed(productId) {
  const me = JSON.parse(localStorage.getItem("user_profile"));
  const res = await fetch("/api/market/product/delete",{
    method:"POST",
    headers:{
      "Content-Type":"application/json",
      "x-uid": me.uid
    },
    body: JSON.stringify({ boothId, productId })
  });

  const data = await res.json();
  if(!data.ok){
    showModal({
      title:() => lspBoothT("booth.v10l.operationFailed", "Operation Failed"),
      message:() => lspBoothT("booth.v10l.deleteFailed", "Unable to delete the product.")
    });
    return;
  }
  loadBooth();
}


async function deleteProduct(productId){
  showModal({
  title: () => lspBoothT("booth.v10l.deleteProduct", "Delete Product"),
  message: 	() => lspBoothT("booth.v10l.confirmDelete", "Are you sure you want to delete this product?"),
  confirm: true,
  onOk: () => deleteProductConfirmed(productId)
});
return;
}



function buyProduct(productId){

  if(!window.__lastBooth) return;

    if (window.__lastBooth?.locked) {
  showModal({
    title:() => lspBoothT("booth.v10l.locked", "Booth Locked"),
    message:() => lspBoothT("booth.v10l.purchaseUnavailable", "Purchases are currently unavailable.")
  });
  return;
}

  const booth = window.__lastBooth;
  const p = booth?.products?.find(x => x.id === productId);

  if (!p || p.stock <= 0) {
    showModal({
      title:() => lspBoothT("booth.v10l.outOfStock", "Out of Stock"),
      message:() => lspBoothT("booth.v10l.productOutOfStock", "This product is currently out of stock.")
    });
    return;
  }

  const me = JSON.parse(localStorage.getItem("user_profile"));
  if(!me?.uid){
    showModal({
      title:() => lspBoothT("booth.v10l.signInRequired", "Sign In Required"),
      message:() => lspBoothT("booth.v10l.signInPurchase", "Please sign in to purchase this product.")
    });
    return;
  }

  buyingProductId = productId;
  document.getElementById("buyFormModal").classList.remove("hidden");

  if (me?.name) buyName.value = me.name;
if (me?.phone) buyPhone.value = me.phone;

}



async function syncMyCoin(){
  const me = JSON.parse(localStorage.getItem("user_profile"));
  if(!me?.uid) return;

  const res = await fetch("/api/me/coin", {
    headers: { "x-uid": me.uid }
  });
  const data = await res.json();
  if(!data.ok) return;

  me.coins = data.coins;
  localStorage.setItem("user_profile", JSON.stringify(me));
}



/* ==========================================
   MINIMAL UI - REMOVE DECORATIVE EMOJI
========================================== */

function cleanBoothModalTitle(value) {
  return String(value ?? "")
    .replace(
      /[\p{Extended_Pictographic}\uFE0E\uFE0F\u200D]/gu,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();
}




function showModal({
  title = lspBoothT("booth.v10l.notification", "Notification"),
  message = "",
  confirm = false,
  onOk = null,
  onCancel = null
}) {
  const modal = document.getElementById("globalModal");
  const titleEl = document.getElementById("globalModalTitle");
  const contentEl = document.getElementById("globalModalContent");
  const okBtn = document.getElementById("globalOkBtn");
  const cancelBtn = document.getElementById("globalCancelBtn");

  lspBoothModalTitleFactory =
    typeof title === "function" ? title : null;

  lspBoothModalMessageFactory =
    typeof message === "function" ? message : null;

  titleEl.textContent = cleanBoothModalTitle(
    lspBoothModalTitleFactory
      ? lspBoothModalTitleFactory()
      : title
  );

  contentEl.innerHTML =
    lspBoothModalMessageFactory
      ? lspBoothModalMessageFactory()
      : message;

  cancelBtn.style.display = confirm ? "block" : "none";

  okBtn.onclick = () => {
    closeGlobalModal();
    onOk && onOk();
  };

  cancelBtn.onclick = () => {
    closeGlobalModal();
    onCancel && onCancel();
  };

  modal.classList.remove("hidden");
}



function closeGlobalModal() {

  lspBoothModalTitleFactory = null;
  lspBoothModalMessageFactory = null;
  document.getElementById("globalModal").classList.add("hidden");
}



function closeBuyForm(){
  document.getElementById("buyFormModal").classList.add("hidden");
}

async function submitBuyForm(){
  const me = JSON.parse(localStorage.getItem("user_profile"));

  const info = {
    name: buyName.value.trim(),
    phone: buyPhone.value.trim(),
    address: buyAddress.value.trim(),
    qty: Math.max(1, Number(buyQty.value) || 1),

    note: buyNote.value.trim()
  };

  if(!info.name || !info.phone || !info.address || info.qty <= 0){
    showModal({
      title:() => lspBoothT("booth.v10l.missingInformation", "Missing Information"),
      message:() => lspBoothT("booth.v10l.requiredPurchaseDetails", "Please complete all required purchase details.")
    });
    return;
  }

let data;

try {

  data = await lspMarketPost(
    "/api/market/product/buy",
    me?.uid,
    {
      boothId,
      productId: buyingProductId,
      buyerInfo: info
    }
  );

} catch (error) {

  showModal({
    title: () => lspBoothT("booth.v10l.requestPending", "Request Pending"),
    message:
      () => lspBoothT("booth.v10l.checkOrdersRetry", "Please check your orders and retry the same details.")
  });

  return;
}


  if(!data.ok){
    showModal({
      title:() => lspBoothT("booth.v10l.operationFailed", "Operation Failed"),
      message:() => lspBoothT("booth.v10l.orderFailed", "Unable to place your order.")
    });
    return;
  }

  closeBuyForm();

buyName.value = "";
buyPhone.value = "";
buyAddress.value = "";
buyQty.value = 1;
buyNote.value = "";


  showModal({
    title:() => lspBoothT("booth.v10l.orderSuccessful", "Order Placed Successfully"),
    message:	() => lspBoothT("booth.v10l.sellerContact", "The seller will contact you as soon as possible.")
  });

  syncMyCoin();
  loadBooth();
}




document.querySelectorAll(".booth-tabs .tab")
  .forEach(btn => {

    btn.onclick = () => {

      document.querySelectorAll(".booth-tabs .tab")
        .forEach(b => b.classList.remove("active"));

      btn.classList.add("active");

      const tab = btn.dataset.tab;
      const isProducts = tab === "products";

      document.getElementById("productList").style.display =
        isProducts ? "grid" : "none";

      // Chỉ hiển thị phân trang ở tab sản phẩm
      document.getElementById("productPagination").style.display =
        isProducts ? "" : "none";

      document.getElementById("orderSection")
        .classList.toggle("hidden", tab !== "orders");

      document.getElementById("myOrderSection")
        .classList.toggle("hidden", tab !== "myOrders");

      const empty = document.getElementById("emptyText");
      empty.style.display = isProducts ? "" : "none";

    };

  });




/* ==========================================
   LUXURY ORDER HISTORY
========================================== */

function createLuxuryOrderCard(o, isSeller) {

 /* ==========================================
   ORDER STATUS - ENGLISH
========================================== */

const statusLabels = {

  pending: lspBoothT("booth.v10l.pending", "Pending"),

  contacted: lspBoothT("booth.v10l.contacted", "Contacted"),

  buyer_received: lspBoothT("booth.v10l.buyerReceived", "Buyer Received"),

  dispute: lspBoothT("booth.v10l.underDispute", "Under Dispute"),

  done: lspBoothT("booth.v10l.completed", "Completed"),

  refunded: lspBoothT("booth.v10l.refunded", "Refunded"),

  cancelled: lspBoothT("booth.v10l.cancelled", "Cancelled")

};

  const status = String(o.status || "");
  const statusClass = status.replace(/[^a-z_-]/g, "");
  const amount = Number(o.totalPrice) || 0;
  const quantity = Number(o.qty) || 0;
  const buyer = o.buyerInfo || {};

  const card = document.createElement("article");

  card.className = isSeller
    ? "order-card"
    : "my-order-card";

  card.innerHTML = `
    <div class="${isSeller ? "order-top" : "my-order-top"}">

      <div>
        ${escapeBoothHtml(o.productName || lspBoothT("booth.v10l.product", "Product"))}
        <span class="qty">
          × ${quantity}
        </span>
      </div>

      <div class="${isSeller ? "order-price" : "my-order-price"}">
        ${amount.toLocaleString("en-US")}
        <small>${lspBoothT("booth.v10l.diamonds", "diamonds")}</small>
      </div>

    </div>

    <div class="${isSeller ? "order-meta" : "my-order-meta"}">
      ${new Date(o.createdAt).toLocaleString("en-US")}
    </div>

    ${isSeller ? `
      <div class="order-buyer">

        <div>
          <b>${lspBoothT("booth.v10l.buyer", "Buyer:")}</b>
          ${escapeBoothHtml(buyer.name || "—")}
        </div>

        <div>
          <b>${lspBoothT("booth.v10l.phone", "Phone:")}</b>
          ${escapeBoothHtml(buyer.phone || "—")}
        </div>

        <div>
          <b>${lspBoothT("booth.v10l.address", "Address:")}</b>
          ${escapeBoothHtml(buyer.address || "—")}
        </div>

        ${buyer.note ? `
          <div>
            <b>${lspBoothT("booth.v10l.notes", "Notes:")}</b>
            ${escapeBoothHtml(buyer.note)}
          </div>
        ` : ""}

      </div>
    ` : ""}

    <div class="${isSeller ? "order-status" : "my-order-status"} ${statusClass}">
      ${statusLabels[status] || lspBoothT("booth.v10l.processing", "Processing")}
    </div>

    ${status === "done" && o.adminApproved ? `
      <div class="order-admin-note">
        ${lspBoothT("booth.v10l.adminCompleted", "This order has been completed by an administrator.")}
      </div>
    ` : ""}

    ${status === "refunded" ? `
      <div class="order-admin-note">
        ${lspBoothT("booth.v10l.refundProcessed", "A refund has been processed for this order.")}
      </div>
    ` : ""}

    <div class="order-actions"></div>
  `;

  const actions = card.querySelector(".order-actions");

  function addButton(label, callback) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", callback);
    actions.appendChild(button);
  }

  function addNote(message) {
    const note = document.createElement("span");
    note.className = "order-action-note";
    note.textContent = message;
    actions.appendChild(note);
  }

// SELLER ACTIONS
if (isSeller) {

  if (status === "pending") {

    addButton(
      lspBoothT("booth.v10l.markContacted", "Mark Contacted"),
      () => contactOrder(o.id)
    );

  }

  if (status === "buyer_received") {

    addButton(
      lspBoothT("booth.v10l.completeOrder", "Complete Order"),
      () => completeOrder(o.id)
    );

  }

  if (status === "contacted") {

    addNote(lspBoothT("booth.v10l.awaitingBuyer", "Awaiting Buyer Confirmation"));

  }

  if (
    status === "cancelled" ||
    status === "refunded" ||
    (status === "done" && o.adminApproved)
  ) {

    addButton(
      lspBoothT("booth.v10l.removeHistory", "Remove History"),
      () => hideOrder(o.id, "seller")
    );

  } else {

    addNote(lspBoothT("booth.v10l.adminReviewRequired", "History removal requires Admin review"));

  }

}

// BUYER ACTIONS
else {

  if (status === "pending") {

    addButton(
      lspBoothT("booth.v10l.cancelOrder", "Cancel Order"),
      () => cancelMyOrder(o.id)
    );

  }

  if (status === "contacted") {

    addButton(
      lspBoothT("booth.v10l.confirmReceipt", "Confirm Receipt"),
      () => markOrderReceived(o.id)
    );

  }

  if (["contacted", "buyer_received"].includes(status)) {

    addButton(
      lspBoothT("booth.v10l.disputeRefund", "Dispute / Refund"),
      () => openDispute(o.id)
    );

  }

  if (["done", "cancelled", "refunded"].includes(status)) {

    addButton(
      lspBoothT("booth.v10l.removeHistory", "Remove History"),
      () => hideOrder(o.id, "buyer")
    );

  }

}

  if (!actions.children.length) {
    actions.remove();
  }

  return card;
}


/* ==========================================
   ĐƠN HÀNG NGƯỜI MUA
========================================== */

function renderMyOrders(orders) {

  const list = document.getElementById("myOrderList");
  const empty = document.getElementById("myOrderEmpty");

  if (!list || !empty) return;

  const me = JSON.parse(
    localStorage.getItem("user_profile") || "{}"
  );

  if (!me.uid) {
    empty.classList.remove("hidden");
    empty.textContent = lspBoothT("booth.v10l.signInOrders", "Please sign in to view your orders.");
    list.innerHTML = "";
    return;
  }

  const myOrders = (orders || []).filter(o =>
    o.buyerUid === me.uid && !o.hiddenByBuyer
  );

  if (!myOrders.length) {
    empty.classList.remove("hidden");
    list.innerHTML = "";
    return;
  }

  empty.classList.add("hidden");
  list.className = "my-order-list";
  list.innerHTML = "";

  myOrders.forEach(o => {
    list.appendChild(createLuxuryOrderCard(o, false));
  });
}


/* ==========================================
   ĐƠN HÀNG NGƯỜI BÁN
========================================== */

function renderOrders(orders) {

  const list = document.getElementById("orderList");
  const empty = document.getElementById("orderEmpty");

  if (!list || !empty) return;

  const sellerOrders = (orders || []).filter(
    o => !o.hiddenBySeller
  );

  if (!sellerOrders.length) {
    empty.classList.remove("hidden");
    list.innerHTML = "";
    return;
  }

  empty.classList.add("hidden");
  list.innerHTML = "";

  sellerOrders.forEach(o => {
    list.appendChild(createLuxuryOrderCard(o, true));
  });
}




function markOrder(orderId, status){
  showModal({
title: () => lspBoothT("booth.v10l.orderStatus", "Order Status"),
message: () => lspBoothT("booth.v10l.statusComingSoon", "Order status updates will be available soon.")
  });
}



// 👉 click nền để đóng bottom-sheet thêm sản phẩm
const addModal = document.getElementById("addProductModal");
if(addModal){
  addModal.addEventListener("click", e=>{
    if(e.target === addModal){
      closeAddProduct();
    }
  });
}



function setProductSubmitting(loading){

  isSubmittingProduct = loading;

  if(!btnSubmitProduct) return;

  btnSubmitProduct.disabled = Boolean(loading);

  btnSubmitProduct.style.opacity =
    loading ? ".6" : "1";

  delete btnSubmitProduct.dataset._text;

  btnSubmitProduct.textContent = loading
    ? lspBoothT(
        "booth.v10l.processingDots",
        "Processing..."
      )
    : editingProductId
      ? lspBoothT(
          "booth.v10l.saveChanges",
          "Save Changes"
        )
      : lspBoothT(
          "booth.v10l.publishProduct",
          "Publish Product"
        );
}


let galleryImages = [];
let galleryPos = 0;

function openGallery(images, startIndex = 0){
  if(!images || images.length === 0) return;

  galleryImages = [...images];

  galleryPos = Math.max(0, Math.min(startIndex, images.length - 1));


  document.getElementById("galleryModal").classList.remove("hidden");
  renderGallery();
}

function closeGallery(){
  document.getElementById("galleryModal").classList.add("hidden");
}

function renderGallery(){
  const img = document.getElementById("galleryImage");
  const idx = document.getElementById("galleryIndex");
  const thumbs = document.getElementById("galleryThumbs");

  img.src = galleryImages[galleryPos];
  idx.textContent = `${galleryPos + 1} / ${galleryImages.length}`;

  // render thumbnails
  if(thumbs){
    thumbs.innerHTML = "";

    galleryImages.forEach((url, i)=>{
      const t = document.createElement("img");
      t.src = url;
      if(i === galleryPos) t.classList.add("active");

      t.onclick = ()=>{
        galleryPos = i;
        renderGallery();
      };

      thumbs.appendChild(t);
    });
  }
}


function nextGallery(){
  galleryPos = (galleryPos + 1) % galleryImages.length;
  renderGallery();
}

function prevGallery(){
  galleryPos =
    (galleryPos - 1 + galleryImages.length) % galleryImages.length;
  renderGallery();
}


const galleryImg = document.getElementById("galleryImage");
if(galleryImg){
  galleryImg.onclick = () => nextGallery();
}


let touchStartX = 0;
let touchEndX = 0;

function handleGallerySwipe(){
  const delta = touchEndX - touchStartX;

  // swipe tối thiểu 50px mới tính
  if(Math.abs(delta) < 50) return;

  if(delta < 0){
    // vuốt trái → ảnh tiếp
    nextGallery();
  }else{
    // vuốt phải → ảnh trước
    prevGallery();
  }
}

if(galleryImg){
  galleryImg.addEventListener("touchstart", e=>{
    touchStartX = e.changedTouches[0].screenX;
  }, { passive:true });

  galleryImg.addEventListener("touchend", e=>{
    touchEndX = e.changedTouches[0].screenX;
    handleGallerySwipe();
  });
}


function resetUploadProgress(){
  lspBoothUploadState = null;
  const wrap = document.getElementById("uploadProgressWrap");
  const bar  = document.getElementById("uploadProgressBar");
  const text = document.getElementById("uploadProgressText");

  if(wrap) wrap.classList.add("hidden");
  if(bar) bar.style.width = "0%";
  if(text) text.textContent = "";
}



if (socket) {
  socket.on("system-notify", data => {
    if (data.type === "market-order") {
      showModal({
        title: () => lspBoothT("booth.v10l.newOrder", "New Order"),
        message: escapeBoothHtml(data.text)
      });

      // 🔔 reload booth để thấy đơn hàng mới
      loadBooth();
    }
  });
}




async function cancelMyOrder(orderId){
  showModal({
    title: () => lspBoothT("booth.v10l.cancelOrder", "Cancel Order"),
    message: lspBoothT("booth.v10l.confirmCancel", "Are you sure you want to cancel this order?") + "<br><small style='opacity:.7'>" + lspBoothT("booth.v10l.refundNotice", "Your payment will be refunded.") + "</small>",
    confirm: true,
    onOk: async ()=>{
      const me = JSON.parse(localStorage.getItem("user_profile"));
      if(!me?.uid) return;

      try{
        const res = await fetch("/api/market/order/cancel",{
          method:"POST",
          headers:{
            "Content-Type":"application/json",
            "x-uid": me.uid
          },
          body: JSON.stringify({ orderId })
        });

        const data = await res.json();

        if(!data.ok){
          showModal({
            title:() => lspBoothT("booth.v10l.cancellationFailed", "Cancellation Failed"),
            message: escapeBoothHtml(data.message || lspBoothT("booth.v10l.cancelFailed", "Unable to cancel this order."))
          });
          return;
        }

        showModal({
          title:() => lspBoothT("booth.v10l.orderCancelled", "Order Cancelled"),
          message:() => lspBoothT("booth.v10l.cancelledRefunded", "Your order has been cancelled and refunded.")
        });

        // ❌ KHÔNG cần loadBooth
        // socket order-updated sẽ tự update UI

      }catch(err){
        showModal({
          title:() => lspBoothT("booth.v10l.error", "Error"),
          message:() => lspBoothT("booth.v10l.retryError", "Something went wrong. Please try again.")
        });
      }
    }
  });
}




async function contactOrder(orderId){
  showModal({
    title: () => lspBoothT("booth.v10l.confirmContact", "Confirm Customer Contact"),
    message: () => lspBoothT("booth.v10l.contactQuestion", "Have you contacted the customer about this order?"),
    confirm: true,          // ✅ BẮT BUỘC
    onOk: async ()=>{       // ✅ ĐÚNG TÊN CALLBACK
      const me = JSON.parse(localStorage.getItem("user_profile"));
      if(!me?.uid){
        showModal({
          title:() => lspBoothT("booth.v10l.signInRequired", "Sign In Required"),
          message:() => lspBoothT("booth.v10l.signInContinue", "Please sign in to continue.")
        });
        return;
      }

      try{
        const res = await fetch("/api/market/order/contact",{
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-uid": me.uid
          },
          body: JSON.stringify({ orderId })
        });

        const data = await res.json();

        if(!data.ok){
          showModal({
            title:() => lspBoothT("booth.v10l.confirmationFailed", "Confirmation Failed"),
            message: escapeBoothHtml(data.message || lspBoothT("booth.v10l.actionFailed", "Unable to complete this action."))
          });
          return;
        }

        showModal({
          title:() => lspBoothT("booth.v10l.success", "Success"),
          message:() => lspBoothT("booth.v10l.contactUpdated", "Order status updated to Contacted.")
        });


      }catch(err){
        showModal({
          title:() => lspBoothT("booth.v10l.connectionError", "Connection Error"),
          message:	() => lspBoothT("booth.v10l.connectFailed", "Unable to connect to the server.")
        });
      }
    }
  });
}




async function completeOrder(orderId){
  showModal({
    title: () => lspBoothT("booth.v10l.completeOrder", "Complete Order"),
    message: () => lspBoothT("booth.v10l.completeQuestion", "Confirm that this order has been completed?"),
    confirm: true,
    onOk: async ()=>{
      const me = JSON.parse(localStorage.getItem("user_profile"));
      if(!me?.uid){
        showModal({
          title:() => lspBoothT("booth.v10l.signInRequired", "Sign In Required"),
          message:() => lspBoothT("booth.v10l.signInContinue", "Please sign in to continue.")
        });
        return;
      }

      try{
        const res = await fetch("/api/market/order/done",{
          method: "POST",
          headers:{
            "Content-Type":"application/json",
            "x-uid": me.uid
          },
          body: JSON.stringify({ orderId })
        });

        const data = await res.json();
        if(!data.ok){
          showModal({
            title:	() => lspBoothT("booth.v10l.completeFailed", "Unable to Complete Order"),
            message: escapeBoothHtml(data.message || lspBoothT("booth.v10l.actionFailed", "Unable to complete this action."))
          });
          return;
        }

        showModal({
          title:() => lspBoothT("booth.v10l.success", "Success"),
          message:() => lspBoothT("booth.v10l.markedCompleted", "This order has been marked as completed.")
        });


      }catch(e){
        showModal({
          title:() => lspBoothT("booth.v10l.connectionError", "Connection Error"),
          message:	() => lspBoothT("booth.v10l.connectFailed", "Unable to connect to the server.")
        });
      }
    }
  });
}


async function hideOrder(orderId, role){

  // 🔒 CHẶN TỪ FRONTEND:
  // chỉ cho xoá khi done hoặc cancelled
  const booth = window.__lastBooth;
  const o = booth?.orders?.find(x => x.id === orderId);

  if (!o) return;

// 🔒 chỉ cho xoá khi đơn đã kết thúc
// done = hoàn tất (kể cả admin phê duyệt)
// cancelled / refunded = đã kết thúc
if (
  o.status === "done" ||
  o.status === "cancelled" ||
  o.status === "refunded"
) {
  // ✅ cho phép xoá
} else {
  showModal({
    title: 	() => lspBoothT("booth.v10l.historyUnavailable", "History Removal Unavailable"),
    message: () => lspBoothT("booth.v10l.historyPolicy", "Order history can only be removed after the order is completed or cancelled.")
  });
  return;
}



  showModal({
    title: () => lspBoothT("booth.v10l.removeOrderHistory", "Remove Order History"),
    message: () => lspBoothT("booth.v10l.removeHistoryQuestion", "Are you sure you want to remove this order from your history?"),
    confirm: true,
    onOk: async ()=>{

      const me = JSON.parse(localStorage.getItem("user_profile"));
      if(!me?.uid) return;

      const res = await fetch("/api/market/order/hide",{
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          "x-uid": me.uid
        },
        body: JSON.stringify({ orderId, role })
      });

      const data = await res.json();

      if(!data.ok){
        showModal({
          title:() => lspBoothT("booth.v10l.removeHistoryFailed", "Unable to Remove History"),
          message: escapeBoothHtml(data.message || lspBoothT("booth.v10l.removeHistoryFailedDescription", "Unable to remove this order from your history."))
        });
        return;
      }

      showModal({
        title:() => lspBoothT("booth.v10l.historyRemoved", "History Removed"),
        message:() => lspBoothT("booth.v10l.historyRemovedDescription", "The order has been removed from your history.")
      });

      // ❌ không cần loadBooth
      // realtime order-updated sẽ tự render
    }
  });
}



async function markOrderReceived(orderId){
  showModal({
    title:() => lspBoothT("booth.v10l.confirmDelivery", "Confirm Delivery"),
    message:() => lspBoothT("booth.v10l.receivedQuestion", "Have you received your order?"),
    confirm:true,
    onOk: async ()=>{
      const me = JSON.parse(localStorage.getItem("user_profile"));
      const res = await fetch("/api/market/order/received",{
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          "x-uid": me.uid
        },
        body: JSON.stringify({ orderId })
      });
      const data = await res.json();
      if(!data.ok){
        showModal({ title:() => lspBoothT("booth.v10l.error", "Error"), message: escapeBoothHtml(data.message || lspBoothT("booth.v10l.receiptFailed", "Unable to confirm receipt.")) });
      }
    }
  });
}



function openDispute(orderId){
  showModal({
    title:() => lspBoothT("booth.v10l.orderDispute", "Order Dispute"),

  message: `
  <textarea id="disputeReason"
    data-booth-live-placeholder="booth.v10l.describeIssue"
    placeholder="${lspBoothT("booth.v10l.describeIssue", "Describe the issue...")}"
    style="width:100%;height:80px;margin-bottom:8px"></textarea>

  <input type="file"
    id="disputeFiles"
    accept="image/*,video/*"
    multiple
  >

  <div id="disputePreview"
    style="
      display:grid;
      grid-template-columns:repeat(3,1fr);
      gap:6px;
      margin-top:8px
    ">
  </div>
`,


    confirm:true,
    onOk: async ()=>{
      const reason =
        document.getElementById("disputeReason").value.trim();

      if(!reason){
        showModal({
  title: () => lspBoothT("booth.v10l.reasonRequired", "Reason Required"),
  message: () => lspBoothT("booth.v10l.describeBeforeSubmit", "Please describe the issue before submitting.")
});
        return;
      }

      const me = JSON.parse(localStorage.getItem("user_profile"));


  const files = Array.from(

  document.getElementById(
    "disputeFiles"
  )?.files || []

);

if (

  !me?.uid ||

  files.length > 5 ||

  reason.length > 1000

) {

  showModal({

    title: () => lspBoothT("booth.v10l.invalidDispute", "Invalid Dispute"),

    message: () => lspBoothT("booth.v10l.disputeLimits", "Sign in, enter up to 1000 characters and attach at most 5 files.")

  });

  return;

}

const evidences = [];

try {

  for (const f of files) {

    if (f.size > 30 * 1024 * 1024) {

      throw new Error(
        "FILE_TOO_LARGE"
      );

    }

    const form = new FormData();

    form.append("orderId", orderId);

    form.append("file", f);

    const upRes = await fetch(

      "/api/upload-dispute-media",

      {

        method: "POST",

        credentials: "same-origin",

        headers: {
          "x-uid": me.uid
        },

        body: form

      }

    );

    const upData = await upRes.json();

    if (

      !upRes.ok ||

      !upData.ok ||

      !upData.evidence

    ) {

      throw new Error(
        "EVIDENCE_UPLOAD_FAILED"
      );

    }

    evidences.push(
      upData.evidence
    );

  }

  const res = await fetch(

    "/api/market/order/dispute",

    {

      method: "POST",

      credentials: "same-origin",

      headers: {

        "Content-Type": "application/json",

        "x-uid": me.uid

      },

      body: JSON.stringify({

        orderId,

        reason,

        evidences

      })

    }

  );

  const data = await res.json();

  if (!res.ok || !data.ok) {

    throw new Error(
      "DISPUTE_SUBMIT_FAILED"
    );

  }

} catch (error) {

  showModal({

    title: () => lspBoothT("booth.v10l.unableSubmit", "Unable to Submit"),

    message: () => lspBoothT("booth.v10l.checkOrderStatus", "Please check your order status before trying again.")

  });

  return;

}

showModal({
  title: () => lspBoothT("booth.v10l.disputeSubmitted", "Dispute Submitted"),
  message: () => lspBoothT("booth.v10l.disputeReview", "Your dispute has been submitted and is awaiting administrator review.")
});
    }
  });

setTimeout(()=>{
  const input = document.getElementById("disputeFiles");
  const preview = document.getElementById("disputePreview");
  if(!input || !preview) return;

  input.onchange = ()=>{
    preview.innerHTML = "";
    Array.from(input.files).forEach(f=>{
      const el = document.createElement(
        f.type.startsWith("video") ? "video" : "img"
      );
      el.src = URL.createObjectURL(f);
      el.style.width = "100%";
      el.style.borderRadius = "6px";
      if(f.type.startsWith("video")) el.controls = true;
      preview.appendChild(el);
    });
  };
}, 50);


}


function showForceLogoutModal(message){
  let modal = document.getElementById("forceLogoutModal");
  if(!modal){
    modal = document.createElement("div");
    modal.id = "forceLogoutModal";
    modal.innerHTML = `
      <div class="fl-backdrop"></div>
      <div class="fl-box">
        <div class="fl-kicker">LIVESTREAM PRO · SECURITY</div>
        <div class="fl-title">${lspBoothT("booth.v10l.sessionEnded", "Session Ended")}</div>
        <div class="fl-msg"></div>
        <div class="fl-sub">${lspBoothT("booth.v10l.redirectLogin", "You will be redirected to the login page...")}</div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  modal.querySelector(".fl-msg").textContent = message;
  modal.classList.add("show");
}


socket.on("force-logout", (data) => {
  const msg =
  data?.message || lspBoothT("booth.v10l.signedOut", "You have been signed out.");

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


lspBoothInitLanguage();
