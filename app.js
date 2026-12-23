(function () {
  "use strict";

  var STORAGE_KEY = "dukaan_helper_v1";

  function todayISO() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function formatINR(value) {
    var num = Math.round(Number(value) || 0);
    var sign = num < 0 ? "-" : "";
    var str = String(Math.abs(num));
    if (str.length <= 3) {
      return sign + "₹" + str;
    }
    var lastThree = str.slice(-3);
    var rest = str.slice(0, -3);
    return sign + "₹" + rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + lastThree;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizePhone(phone) {
    var digits = String(phone || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.length === 10) return "91" + digits;
    if (digits.length === 11 && digits.charAt(0) === "0") return "91" + digits.slice(1);
    return digits;
  }

  function buildWhatsAppUrl(phone, text) {
    var clean = sanitizePhone(phone);
    var encoded = encodeURIComponent(text || "");
    if (clean) {
      return "https://wa.me/" + clean + "?text=" + encoded;
    }
    return "https://wa.me/?text=" + encoded;
  }

  function formatTime(isoOrText, lang) {
    if (!isoOrText) return "";
    var d = new Date(isoOrText);
    if (isNaN(d.getTime())) return String(isoOrText);
    var locale = lang === "hi" ? "hi-IN" : "en-IN";
    try {
      return d.toLocaleString(locale, {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit"
      });
    } catch (e) {
      return d.toDateString();
    }
  }

  function makeId(prefix) {
    return prefix + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  }

  function isValidEmail(email) {
    var val = String(email || "").trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
  }

  function createDefaultData() {
    return { signedIn: false, shopName: "", email: "", lang: "en", theme: "auto",
      items: [], customers: [], ledger: [], messages: [], orderedDates: {} };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY + "_prefs");
      var parsed = raw ? JSON.parse(raw) : {};
      return { signedIn: false, shopName: "", email: "",
        lang: parsed.lang === "hi" ? "hi" : "en",
        theme: parsed.theme === "dark" || parsed.theme === "light" ? parsed.theme : "auto",
        items: [], customers: [], ledger: [], messages: [], orderedDates: {} };
    } catch (e) { return createDefaultData(); }
  }

  var state = loadState();

  // Ephemeral UI state
  var ui = {
    page: state.signedIn ? "home" : "signin",
    prevTab: "home",
    selectedCustomerId: null,
    stockSearch: "",
    stockFilter: "all", // 'all' | 'low'
    udhaarSearch: "",
    udhaarFilter: "all", // 'all' | 'dues'
    orderQuantities: {}, // itemId -> number
    ledgerError: ""
  };

  var cloudWriteTimer = null;
  var cloudReady = false;
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY + "_prefs", JSON.stringify({lang: state.lang, theme: state.theme})); } catch (e) {}
    var user = window.dukaanAuth && window.dukaanAuth.currentUser;
    if (!user || !cloudReady || !window.dukaanDb) return;
    clearTimeout(cloudWriteTimer);
    cloudWriteTimer = setTimeout(function () {
      var payload = {
        shopName: state.shopName || "", email: user.email || state.email || "",
        lang: state.lang, theme: state.theme, items: state.items || [],
        customers: state.customers || [], ledger: state.ledger || [],
        messages: state.messages || [], orderedDates: state.orderedDates || {},
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      window.dukaanDb.collection("users").doc(user.uid).collection("workspace").doc("main")
        .set(payload, {merge: true}).catch(function (err) {
          console.error("Firestore save failed", err);
          showToast("Cloud save failed. Check internet and Firestore rules.");
        });
    }, 250);
  }

  function t() {
    return window.TRANSLATIONS[state.lang] || window.TRANSLATIONS.en;
  }

  function applyThemeAndLang() {
    document.documentElement.lang = state.lang === "hi" ? "hi" : "en";
    if (state.theme === "dark" || state.theme === "light") {
      document.documentElement.setAttribute("data-theme", state.theme);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    document.title = t().appName;
  }

  function toggleTheme() {
    var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    var currentIsDark = state.theme === "dark" || (state.theme === "auto" && prefersDark);
    state.theme = currentIsDark ? "light" : "dark";
    saveState();
    applyThemeAndLang();
    render();
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add("hidden");
    }, 2200);
  }

  function isItemLow(item) {
    return Number(item.qty) < Number(item.reorderLevel);
  }

  function getItemName(item) {
    if (state.lang === "hi" && item.nameHi) return item.nameHi;
    return item.name;
  }

  function getUnitLabel(unit) {
    var units = t().units || {};
    return units[unit] || unit || "";
  }

  function getSortedStock(items) {
    return items.slice().sort(function (a, b) {
      var aLow = isItemLow(a) ? 0 : 1;
      var bLow = isItemLow(b) ? 0 : 1;
      if (aLow !== bLow) return aLow - bLow;
      if (aLow === 0) {
        var aGap = (Number(b.reorderLevel) - Number(b.qty)) - (Number(a.reorderLevel) - Number(a.qty));
        if (aGap !== 0) return aGap;
      }
      return getItemName(a).localeCompare(getItemName(b));
    });
  }

  function getSortedCustomers(customers) {
    return customers.slice().sort(function (a, b) {
      var diff = Number(b.balance) - Number(a.balance);
      if (diff !== 0) return diff;
      return String(a.name).localeCompare(String(b.name));
    });
  }

  function getTotalPending() {
    return state.customers.reduce(function (sum, c) {
      return sum + Math.max(0, Number(c.balance) || 0);
    }, 0);
  }

  function getLowItems() {
    return getSortedStock(state.items.filter(isItemLow));
  }

  function getCustomerRemindState(customer) {
    var tr = t();
    var hasPhone = Boolean(sanitizePhone(customer.phone));
    if (!hasPhone) {
      return { allowed: false, reason: tr.reasonNoPhone, shortReason: tr.disabledNoPhoneShort };
    }
    if (!customer.consent) {
      return { allowed: false, reason: tr.reasonNoConsent, shortReason: tr.disabledNoConsentShort };
    }
    if ((Number(customer.balance) || 0) <= 0) {
      return { allowed: false, reason: tr.reasonNoDue, shortReason: tr.settledLabel };
    }
    return { allowed: true, reason: "", shortReason: "" };
  }

  function recordMessage(recipient, phone, typeKey, extra) {
    var entry = {
      id: makeId("msg"),
      recipient: recipient,
      phone: phone || "",
      typeKey: typeKey,
      time: new Date().toISOString(),
      status: "sent",
      isSample: false
    };
    if (extra && extra.amount != null) entry.amount = extra.amount;
    if (extra && extra.customText) entry.customText = extra.customText;
    state.messages.unshift(entry);
    saveState();
  }

  function navigate(page, opts) {
    if (page === "home" || page === "stock" || page === "udhaar" || page === "orders") {
      ui.prevTab = page;
    }
    if (opts && opts.customerId) {
      ui.selectedCustomerId = opts.customerId;
      ui.ledgerError = "";
    }
    if (opts && opts.stockFilter) {
      ui.stockFilter = opts.stockFilter;
    }
    ui.page = page;
    render();
    window.scrollTo(0, 0);
  }

  // SVG Icons
  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9 20v-6h6v6"/></svg>',
    stock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3.3 8.2L12 13l8.7-4.8"/><path d="M12 13v8"/></svg>',
    udhaar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10"/><path d="M7 12h6"/><path d="M7 16h8"/></svg>',
    orders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/><path d="M3 5h2l2.4 10h10.6l2-7H6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    theme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M4.93 4.93l1.41 1.41"/><path d="M17.66 17.66l1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M6.34 17.66l-1.41 1.41"/><path d="M19.07 4.93l-1.41 1.41"/></svg>'
  };

  function renderHeader() {
    var tr = t();
    if (ui.page === "signin") return "";
    var isSubPage = ui.page === "customerDetail" || ui.page === "messages" || ui.page === "settings";
    var pageTitle = state.shopName || tr.appName;
    var subtitle = tr.appName;

    if (ui.page === "settings") {
      pageTitle = tr.settingsTitle;
    } else if (ui.page === "messages") {
      pageTitle = tr.messagesTitle;
    } else if (ui.page === "customerDetail") {
      var cust = state.customers.find(function (c) { return c.id === ui.selectedCustomerId; });
      pageTitle = cust ? cust.name : tr.navUdhaar;
    }

    return (
      '<header class="top-header">' +
        '<div class="header-left">' +
          (isSubPage
            ? '<button type="button" class="icon-btn" id="btn-back" aria-label="' + escapeHtml(tr.back) + '">' + ICONS.back + '</button>'
            : "") +
          '<div class="header-title-wrap">' +
            '<h1 class="header-title">' + escapeHtml(pageTitle) + '</h1>' +
            '<p class="header-subtitle">' + escapeHtml(subtitle) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="header-actions">' +
          '<button type="button" class="icon-btn" id="btn-theme" aria-label="' + escapeHtml(tr.toggleTheme) + '" title="' + escapeHtml(tr.toggleTheme) + '">' + ICONS.theme + '</button>' +
          (ui.page !== "settings"
            ? '<button type="button" class="icon-btn" id="btn-settings" aria-label="' + escapeHtml(tr.openSettings) + '" title="' + escapeHtml(tr.openSettings) + '">' + ICONS.gear + '</button>'
            : "") +
        '</div>' +
      '</header>'
    );
  }

  function renderBottomNav() {
    var tr = t();
    if (ui.page === "signin" || ui.page === "settings" || ui.page === "messages" || ui.page === "customerDetail") {
      return "";
    }
    var tabs = [
      { id: "home", label: tr.navHome, icon: ICONS.home },
      { id: "stock", label: tr.navStock, icon: ICONS.stock },
      { id: "udhaar", label: tr.navUdhaar, icon: ICONS.udhaar },
      { id: "orders", label: tr.navOrders, icon: ICONS.orders }
    ];
    return (
      '<nav class="bottom-nav" aria-label="Main navigation">' +
        tabs.map(function (tab) {
          var active = ui.page === tab.id ? " active" : "";
          return (
            '<button type="button" class="nav-tab' + active + '" data-nav="' + tab.id + '" aria-current="' + (ui.page === tab.id ? "page" : "false") + '">' +
              tab.icon +
              '<span>' + escapeHtml(tab.label) + '</span>' +
            '</button>'
          );
        }).join("") +
      '</nav>'
    );
  }

  function renderSignIn() {
    var tr = t();
    return (
      '<section class="signin-wrap">' +
        '<div class="header-actions" style="justify-content:space-between;align-items:center;">' +
          '<div class="brand-mark">DH</div>' +
          '<button type="button" class="icon-btn" id="btn-theme" aria-label="' + escapeHtml(tr.toggleTheme) + '">' + ICONS.theme + '</button>' +
        '</div>' +
        '<div>' +
          '<h1 style="margin:0 0 4px;font-size:1.55rem;">' + escapeHtml(tr.signInTitle) + '</h1>' +
          '<p class="muted" style="margin:0;">' + escapeHtml(tr.signInSubtitle) + '</p>' +
        '</div>' +
        '<form id="signin-form" class="card" novalidate>' +
          '<div class="field">' +
            '<label class="field-label" for="signin-shop-name">' + escapeHtml(tr.shopNameLabel) + '</label>' +
            '<input id="signin-shop-name" class="input" type="text" value="' + escapeHtml(state.shopName) + '" placeholder="' + escapeHtml(tr.shopNamePlaceholder) + '" required />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field-label" for="signin-email">' + escapeHtml(tr.emailLabel) + '</label>' +
            '<input id="signin-email" class="input" type="email" inputmode="email" value="' + escapeHtml(state.email) + '" placeholder="' + escapeHtml(tr.emailPlaceholder) + '" required />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field-label" for="signin-password">Account password</label>' +
            '<input id="signin-password" class="input" type="password" minlength="6" autocomplete="current-password" placeholder="At least 6 characters" required />' +
          '</div>' +
          '<div class="field">' +
            '<span class="field-label">' + escapeHtml(tr.languageLabel) + '</span>' +
            renderLanguageToggle("signin-lang") +
          '</div>' +
          '<div id="signin-error" class="inline-error hidden"></div>' +
          '<button type="submit" class="btn btn-primary btn-full" style="margin-top:8px;">' + escapeHtml(tr.continueBtn) + '</button>' +
        '</form>' +
        '<div class="demo-box">Use your email and password. First-time users create an account; returning users sign in. Shop data is saved in Firebase Cloud Firestore.</div>' +
      '</section>'
    );
  }

  function renderLanguageToggle(groupName) {
    var tr = t();
    return (
      '<div class="seg-toggle" role="group" aria-label="' + escapeHtml(tr.languageLabel) + '">' +
        '<button type="button" class="seg-btn' + (state.lang === "en" ? " active" : "") + '" data-lang="en" data-group="' + groupName + '">' + escapeHtml(tr.langEn) + '</button>' +
        '<button type="button" class="seg-btn' + (state.lang === "hi" ? " active" : "") + '" data-lang="hi" data-group="' + groupName + '">' + escapeHtml(tr.langHi) + '</button>' +
      '</div>'
    );
  }

  function renderHome() {
    var tr = t();
    var lowItems = getLowItems();
    var topLow = lowItems.slice(0, 3);
    var totalPending = getTotalPending();
    var topDues = getSortedCustomers(state.customers)
      .filter(function (c) { return Number(c.balance) > 0; })
      .slice(0, 3);
    var lastMessages = state.messages.slice(0, 3);

    return (
      '<div class="summary-grid">' +
        '<button type="button" class="summary-card' + (lowItems.length > 0 ? " alert" : "") + '" id="home-card-low">' +
          '<span class="summary-label">' + escapeHtml(tr.lowStockCardTitle) + '</span>' +
          '<span class="summary-value">' + lowItems.length + '</span>' +
        '</button>' +
        '<button type="button" class="summary-card" id="home-card-udhaar">' +
          '<span class="summary-label">' + escapeHtml(tr.pendingUdhaarCardTitle) + '</span>' +
          '<span class="summary-value">' + escapeHtml(formatINR(totalPending)) + '</span>' +
        '</button>' +
      '</div>' +

      '<section class="section-block">' +
        '<div class="section-header">' +
          '<h2 class="section-title">' + escapeHtml(tr.topLowStockTitle) + '</h2>' +
          '<button type="button" class="btn btn-primary btn-compact" id="home-orders-btn">' + escapeHtml(tr.goToOrdersBtn) + '</button>' +
        '</div>' +
        (topLow.length === 0
          ? '<div class="empty-state">' + escapeHtml(tr.emptyHomeLowStock) + '</div>'
          : '<div class="list-stack">' +
              topLow.map(function (item) {
                return (
                  '<div class="row-card">' +
                    '<div class="row-main">' +
                      '<p class="row-title">' + escapeHtml(getItemName(item)) + '</p>' +
                      '<p class="row-sub">' + escapeHtml(item.supplier || tr.noSupplier) + ' • ' + escapeHtml(tr.reorderAt) + ': ' + item.reorderLevel + ' ' + escapeHtml(getUnitLabel(item.unit)) + '</p>' +
                    '</div>' +
                    '<div class="row-right">' +
                      '<span class="badge badge-low">' + item.qty + ' ' + escapeHtml(getUnitLabel(item.unit)) + '</span>' +
                    '</div>' +
                  '</div>'
                );
              }).join("") +
            '</div>') +
      '</section>' +

      '<section class="section-block">' +
        '<div class="section-header">' +
          '<h2 class="section-title">' + escapeHtml(tr.topDuesTitle) + '</h2>' +
        '</div>' +
        (topDues.length === 0
          ? '<div class="empty-state">' + escapeHtml(tr.emptyHomeDues) + '</div>'
          : '<div class="list-stack">' +
              topDues.map(function (c) {
                var remindState = getCustomerRemindState(c);
                var msg = tr.draftReminderMsg(state.shopName || tr.appName, c.name, formatINR(c.balance));
                var waUrl = buildWhatsAppUrl(c.phone, msg);
                return (
                  '<div class="row-card">' +
                    '<button type="button" class="row-main" style="background:transparent;padding:0;text-align:left;min-height:44px;" data-open-customer="' + escapeHtml(c.id) + '">' +
                      '<p class="row-title">' + escapeHtml(c.name) + '</p>' +
                      '<p class="row-sub amount-due">' + escapeHtml(formatINR(c.balance)) +
                        (!remindState.allowed ? ' <span class="muted" style="font-weight:500;">(' + escapeHtml(remindState.shortReason) + ')</span>' : '') +
                      '</p>' +
                    '</button>' +
                    '<div class="row-right">' +
                      (remindState.allowed
                        ? '<a class="btn btn-whatsapp btn-compact" href="' + escapeHtml(waUrl) + '" target="_blank" rel="noopener noreferrer" data-home-remind="' + escapeHtml(c.id) + '">' + escapeHtml(tr.remindBtn) + '</a>'
                        : '<button type="button" class="btn btn-secondary btn-compact" disabled title="' + escapeHtml(remindState.reason) + '">' + escapeHtml(tr.remindBtn) + '</button>') +
                    '</div>' +
                  '</div>'
                );
              }).join("") +
            '</div>') +
      '</section>' +

      '<section class="section-block">' +
        '<div class="section-header">' +
          '<h2 class="section-title">' + escapeHtml(tr.recentMessagesTitle) + '</h2>' +
          '<button type="button" class="btn btn-secondary btn-compact" id="home-see-all-msgs">' + escapeHtml(tr.seeAllBtn) + '</button>' +
        '</div>' +
        (lastMessages.length === 0
          ? '<div class="empty-state">' + escapeHtml(tr.emptyHomeMessages) + '</div>'
          : '<div class="list-stack">' + lastMessages.map(renderMessageRow).join("") + '</div>') +
      '</section>'
    );
  }

  function renderStock() {
    var tr = t();
    return (
      '<div class="toolbar">' +
        '<input id="stock-search" class="input" type="search" value="' + escapeHtml(ui.stockSearch) + '" placeholder="' + escapeHtml(tr.stockSearchPlaceholder) + '" aria-label="' + escapeHtml(tr.stockSearchPlaceholder) + '" />' +
        '<div class="toolbar-row">' +
          '<div class="filter-pills">' +
            '<button type="button" class="pill-btn' + (ui.stockFilter === "all" ? " active" : "") + '" data-stock-filter="all">' + escapeHtml(tr.filterAll) + '</button>' +
            '<button type="button" class="pill-btn' + (ui.stockFilter === "low" ? " active" : "") + '" data-stock-filter="low">' + escapeHtml(tr.filterLow) + '</button>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" id="btn-add-item">+ ' + escapeHtml(tr.addBtn) + '</button>' +
        '</div>' +
      '</div>' +
      '<div id="stock-list">' + renderStockListHtml() + '</div>'
    );
  }

  function renderStockListHtml() {
    var tr = t();
    var q = ui.stockSearch.trim().toLowerCase();
    var sorted = getSortedStock(state.items);
    var filtered = sorted.filter(function (item) {
      if (ui.stockFilter === "low" && !isItemLow(item)) return false;
      if (!q) return true;
      var matchEn = (item.name || "").toLowerCase().indexOf(q) !== -1;
      var matchHi = (item.nameHi || "").toLowerCase().indexOf(q) !== -1;
      var matchSup = (item.supplier || "").toLowerCase().indexOf(q) !== -1;
      return matchEn || matchHi || matchSup;
    });

    if (filtered.length === 0) {
      return '<div class="empty-state">' + escapeHtml(tr.emptyStock) + '</div>';
    }

    return filtered.map(function (item) {
      var low = isItemLow(item);
      var unitLabel = getUnitLabel(item.unit);
      return (
        '<article class="card' + (low ? " is-low" : "") + '" data-item-card="' + escapeHtml(item.id) + '">' +
          '<div class="stock-card-top">' +
            '<div>' +
              '<h2 class="stock-name">' + escapeHtml(getItemName(item)) + '</h2>' +
              '<p class="stock-meta">' +
                escapeHtml(tr.reorderAt) + ': ' + item.reorderLevel + ' ' + escapeHtml(unitLabel) +
                ' • ' + escapeHtml(tr.supplierLabel) + ': ' + escapeHtml(item.supplier || tr.noSupplier) +
              '</p>' +
            '</div>' +
            '<span class="badge ' + (low ? "badge-low" : "badge-fine") + '" data-status-badge="' + escapeHtml(item.id) + '">' +
              escapeHtml(low ? tr.statusLow : tr.statusFine) +
            '</span>' +
          '</div>' +
          '<div class="stock-controls">' +
            '<div class="qty-stepper">' +
              '<button type="button" class="stepper-btn" data-qty-delta="-1" data-item-id="' + escapeHtml(item.id) + '" aria-label="' + escapeHtml(tr.decreaseQty) + '">−</button>' +
              '<input type="number" inputmode="numeric" min="0" class="qty-input" value="' + Number(item.qty) + '" data-qty-input="' + escapeHtml(item.id) + '" aria-label="' + escapeHtml(tr.qtyInputLabel) + '" />' +
              '<button type="button" class="stepper-btn" data-qty-delta="1" data-item-id="' + escapeHtml(item.id) + '" aria-label="' + escapeHtml(tr.increaseQty) + '">+</button>' +
              '<span class="unit-tag">' + escapeHtml(unitLabel) + '</span>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-compact" data-edit-item="' + escapeHtml(item.id) + '">' + escapeHtml(tr.editBtn) + '</button>' +
          '</div>' +
        '</article>'
      );
    }).join("");
  }

  function renderUdhaar() {
    var tr = t();
    var totalPending = getTotalPending();
    return (
      '<div class="total-banner">' +
        '<span style="font-weight:600;">' + escapeHtml(tr.totalPendingLabel) + '</span>' +
        '<span class="total-banner-value">' + escapeHtml(formatINR(totalPending)) + '</span>' +
      '</div>' +
      '<div class="toolbar">' +
        '<input id="udhaar-search" class="input" type="search" value="' + escapeHtml(ui.udhaarSearch) + '" placeholder="' + escapeHtml(tr.udhaarSearchPlaceholder) + '" aria-label="' + escapeHtml(tr.udhaarSearchPlaceholder) + '" />' +
        '<div class="toolbar-row">' +
          '<div class="filter-pills">' +
            '<button type="button" class="pill-btn' + (ui.udhaarFilter === "all" ? " active" : "") + '" data-udhaar-filter="all">' + escapeHtml(tr.filterAll) + '</button>' +
            '<button type="button" class="pill-btn' + (ui.udhaarFilter === "dues" ? " active" : "") + '" data-udhaar-filter="dues">' + escapeHtml(tr.filterHasDues) + '</button>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" id="btn-add-customer">+ ' + escapeHtml(tr.addCustomerBtn) + '</button>' +
        '</div>' +
      '</div>' +
      '<div id="udhaar-list">' + renderUdhaarListHtml() + '</div>'
    );
  }

  function renderUdhaarListHtml() {
    var tr = t();
    var q = ui.udhaarSearch.trim().toLowerCase();
    var sorted = getSortedCustomers(state.customers);
    var filtered = sorted.filter(function (c) {
      if (ui.udhaarFilter === "dues" && Number(c.balance) <= 0) return false;
      if (!q) return true;
      return (c.name || "").toLowerCase().indexOf(q) !== -1 || (c.phone || "").toLowerCase().indexOf(q) !== -1;
    });

    if (filtered.length === 0) {
      return '<div class="empty-state">' + escapeHtml(tr.emptyUdhaar) + '</div>';
    }

    return '<div class="list-stack">' + filtered.map(function (c) {
      var bal = Number(c.balance) || 0;
      var tags = [];
      if (!sanitizePhone(c.phone)) tags.push(tr.noPhoneShort);
      else if (!c.consent) tags.push(tr.noConsentShort);
      var subText = (c.phone ? c.phone : tr.notProvided) + (tags.length ? " • " + tags.join(", ") : "");
      return (
        '<button type="button" class="row-card row-card-btn" data-open-customer="' + escapeHtml(c.id) + '">' +
          '<div class="row-main">' +
            '<p class="row-title">' + escapeHtml(c.name) + '</p>' +
            '<p class="row-sub">' + escapeHtml(subText) + '</p>' +
          '</div>' +
          '<div class="row-right">' +
            '<span class="' + (bal > 0 ? "amount-due" : "amount-settled") + '">' + escapeHtml(formatINR(bal)) + '</span>' +
          '</div>' +
        '</button>'
      );
    }).join("") + '</div>';
  }

  function renderCustomerDetail() {
    var tr = t();
    var customer = state.customers.find(function (c) { return c.id === ui.selectedCustomerId; });
    if (!customer) {
      return '<div class="empty-state">' + escapeHtml(tr.emptyUdhaar) + '</div>';
    }

    var bal = Number(customer.balance) || 0;
    var remindState = getCustomerRemindState(customer);
    var reminderMsg = tr.draftReminderMsg(state.shopName || tr.appName, customer.name, formatINR(bal));
    var waUrl = buildWhatsAppUrl(customer.phone, reminderMsg);

    var entries = state.ledger
      .filter(function (l) { return l.customerId === customer.id; })
      .sort(function (a, b) { return new Date(b.timestamp) - new Date(a.timestamp); });

    return (
      '<div class="card balance-hero">' +
        '<div class="muted small-text">' + escapeHtml(tr.currentBalanceLabel) + '</div>' +
        '<div class="balance-hero-amount ' + (bal > 0 ? "amount-due" : "amount-settled") + '" id="customer-balance-display">' + escapeHtml(formatINR(bal)) + '</div>' +
        '<div class="muted small-text">' + escapeHtml(tr.phoneLabel) + ': ' + escapeHtml(customer.phone || tr.notProvided) + '</div>' +
      '</div>' +

      '<div class="card" style="margin-top:10px;">' +
        '<label class="checkbox-row">' +
          '<input type="checkbox" id="detail-consent-checkbox" ' + (customer.consent ? "checked" : "") + ' />' +
          '<span>' + escapeHtml(tr.consentCheckboxLabel) + '</span>' +
        '</label>' +

        '<div class="field" style="margin-top:14px;margin-bottom:0;">' +
          '<label class="field-label" for="detail-amount-input">' + escapeHtml(tr.amountFieldLabel) + '</label>' +
          '<input id="detail-amount-input" class="input" type="number" inputmode="numeric" min="1" placeholder="' + escapeHtml(tr.amountPlaceholder) + '" />' +
        '</div>' +
        (ui.ledgerError
          ? '<div class="inline-error" id="detail-ledger-error" role="alert">' + escapeHtml(ui.ledgerError) + '</div>'
          : '<div class="inline-error hidden" id="detail-ledger-error" role="alert"></div>') +
        '<div class="action-pair">' +
          '<button type="button" class="btn btn-danger" id="btn-gave-credit">' + escapeHtml(tr.gaveCreditBtn) + '</button>' +
          '<button type="button" class="btn btn-primary" id="btn-got-payment">' + escapeHtml(tr.gotPaymentBtn) + '</button>' +
        '</div>' +

        '<div style="margin-top:12px;">' +
          (remindState.allowed
            ? '<a id="btn-remind-whatsapp" class="btn btn-whatsapp btn-full" href="' + escapeHtml(waUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(tr.remindWhatsAppBtn) + '</a>'
            : '<button type="button" id="btn-remind-whatsapp" class="btn btn-secondary btn-full" disabled>' + escapeHtml(tr.remindWhatsAppBtn) + '</button>' +
              '<p class="reason-note" id="remind-disabled-reason">' + escapeHtml(remindState.reason) + '</p>') +
        '</div>' +
      '</div>' +

      '<section class="section-block">' +
        '<div class="section-header">' +
          '<h2 class="section-title">' + escapeHtml(tr.historyTitle) + '</h2>' +
        '</div>' +
        (entries.length === 0
          ? '<div class="empty-state">' + escapeHtml(tr.emptyHistory) + '</div>'
          : '<div class="list-stack">' +
              entries.map(function (entry) {
                var isCredit = entry.type === "credit" || entry.type === "opening";
                var typeLabel = entry.type === "opening"
                  ? tr.entryOpening
                  : (entry.type === "credit" ? tr.entryCredit : tr.entryPayment);
                return (
                  '<div class="row-card">' +
                    '<div class="row-main">' +
                      '<p class="row-title">' + escapeHtml(typeLabel) + '</p>' +
                      '<p class="row-sub">' + escapeHtml(formatTime(entry.timestamp, state.lang)) + '</p>' +
                    '</div>' +
                    '<div class="row-right">' +
                      '<span class="' + (isCredit ? "amount-due" : "amount-settled") + '">' +
                        (isCredit ? "+" : "−") + escapeHtml(formatINR(entry.amount)) +
                      '</span>' +
                    '</div>' +
                  '</div>'
                );
              }).join("") +
            '</div>') +
      '</section>'
    );
  }

  function getDefaultOrderQty(item) {
    var calc = (Number(item.reorderLevel) * 2) - Number(item.qty);
    return Math.max(1, calc);
  }

  function getOrderQty(item) {
    if (Object.prototype.hasOwnProperty.call(ui.orderQuantities, item.id)) {
      return Math.max(0, Number(ui.orderQuantities[item.id]) || 0);
    }
    return getDefaultOrderQty(item);
  }

  function buildOrderMessageForSupplier(supplierName, items) {
    var tr = t();
    var lines = [];
    items.forEach(function (item) {
      var oq = getOrderQty(item);
      if (oq > 0) {
        lines.push("• " + getItemName(item) + " — " + oq + " " + getUnitLabel(item.unit));
      }
    });
    if (lines.length === 0) {
      items.forEach(function (item) {
        lines.push("• " + getItemName(item) + " — " + getDefaultOrderQty(item) + " " + getUnitLabel(item.unit));
      });
    }
    return tr.draftOrderMsg(state.shopName || tr.appName, supplierName, lines);
  }

  function renderOrders() {
    var tr = t();
    var lowItems = getLowItems();
    if (lowItems.length === 0) {
      return '<div class="empty-state">' + escapeHtml(tr.emptyOrders) + '</div>';
    }

    // Group low-stock items by supplier
    var groups = {};
    var supplierOrder = [];
    lowItems.forEach(function (item) {
      var supName = (item.supplier || "").trim() || tr.noSupplier;
      if (!groups[supName]) {
        groups[supName] = {
          name: supName,
          phone: item.supplierPhone || "",
          items: []
        };
        supplierOrder.push(supName);
      } else if (!groups[supName].phone && item.supplierPhone) {
        groups[supName].phone = item.supplierPhone;
      }
      groups[supName].items.push(item);
    });

    var today = todayISO();

    return (
      '<p class="muted small-text" style="margin:0 0 12px;">' + escapeHtml(tr.ordersSubtitle) + '</p>' +
      supplierOrder.map(function (supName, idx) {
        var grp = groups[supName];
        var orderedToday = state.orderedDates[supName] === today;
        var previewText = buildOrderMessageForSupplier(supName, grp.items);
        var waUrl = buildWhatsAppUrl(grp.phone, previewText);
        var supKey = "sup_" + idx;

        return (
          '<section class="card" data-order-supplier="' + escapeHtml(supName) + '" data-sup-key="' + supKey + '">' +
            '<div class="stock-card-top" style="margin-bottom:8px;">' +
              '<div>' +
                '<h2 class="stock-name">' + escapeHtml(supName) + '</h2>' +
                '<p class="stock-meta">' + escapeHtml(grp.phone ? grp.phone : tr.notProvided) + '</p>' +
              '</div>' +
              (orderedToday
                ? '<span class="badge badge-fine" data-ordered-badge="' + supKey + '">' + escapeHtml(tr.orderedTodayBadge) + '</span>'
                : '<span class="badge badge-fine hidden" data-ordered-badge="' + supKey + '">' + escapeHtml(tr.orderedTodayBadge) + '</span>') +
            '</div>' +

            grp.items.map(function (item) {
              var orderQty = getOrderQty(item);
              var unitLabel = getUnitLabel(item.unit);
              return (
                '<div class="order-item-row">' +
                  '<div style="min-width:0;flex:1;">' +
                    '<div style="font-weight:700;">' + escapeHtml(getItemName(item)) + '</div>' +
                    '<div class="small-text muted">' + escapeHtml(tr.currentShort) + ': ' + item.qty + ' ' + escapeHtml(unitLabel) + ' • ' + escapeHtml(tr.reorderAt) + ': ' + item.reorderLevel + '</div>' +
                  '</div>' +
                  '<div class="qty-stepper">' +
                    '<button type="button" class="stepper-btn" data-order-delta="-1" data-order-item="' + escapeHtml(item.id) + '" data-sup-key="' + supKey + '" aria-label="' + escapeHtml(tr.decreaseQty) + '">−</button>' +
                    '<input type="number" inputmode="numeric" min="0" class="qty-input" value="' + orderQty + '" data-order-input="' + escapeHtml(item.id) + '" data-sup-key="' + supKey + '" aria-label="' + escapeHtml(tr.orderQtyLabel) + '" />' +
                    '<button type="button" class="stepper-btn" data-order-delta="1" data-order-item="' + escapeHtml(item.id) + '" data-sup-key="' + supKey + '" aria-label="' + escapeHtml(tr.increaseQty) + '">+</button>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +

            '<div style="margin-top:10px;">' +
              '<span class="small-text muted" style="font-weight:600;">' + escapeHtml(tr.previewLabel) + '</span>' +
              '<div class="msg-preview" data-order-preview="' + supKey + '">' + escapeHtml(previewText) + '</div>' +
              (!sanitizePhone(grp.phone) ? '<p class="small-text muted" style="margin:6px 0 0;">' + escapeHtml(tr.noSupplierPhoneNote) + '</p>' : '') +
            '</div>' +

            '<div class="action-pair" style="margin-top:12px;">' +
              '<button type="button" class="btn btn-secondary" data-copy-order="' + supKey + '">' + escapeHtml(tr.copyBtn) + '</button>' +
              '<a class="btn btn-whatsapp" href="' + escapeHtml(waUrl) + '" target="_blank" rel="noopener noreferrer" data-send-order="' + supKey + '" data-supplier-name="' + escapeHtml(supName) + '" data-supplier-phone="' + escapeHtml(grp.phone) + '">' + escapeHtml(tr.sendWhatsAppBtn) + '</a>' +
            '</div>' +
          '</section>'
        );
      }).join("")
    );
  }

  function renderMessageRow(m) {
    var tr = t();
    var typeLabel = m.typeKey === "order" ? tr.msgTypeOrder : tr.msgTypeReminder;
    var isFailed = m.status === "failed";
    var statusBadge = isFailed
      ? '<span class="badge badge-low">' + escapeHtml(tr.msgStatusFailed) + '</span>'
      : '<span class="badge badge-fine">' + escapeHtml(tr.msgStatusSent) + '</span>';

    var retryHtml = "";
    if (isFailed) {
      var amt = m.amount != null ? m.amount : 420;
      var retryText = m.typeKey === "order"
        ? tr.draftOrderMsg(state.shopName || tr.appName, m.recipient, [])
        : tr.draftReminderMsg(state.shopName || tr.appName, m.recipient, formatINR(amt));
      var waUrl = buildWhatsAppUrl(m.phone, retryText);
      retryHtml = '<a class="btn btn-whatsapp btn-compact" href="' + escapeHtml(waUrl) + '" target="_blank" rel="noopener noreferrer" data-retry-msg="' + escapeHtml(m.id) + '">' + escapeHtml(tr.retryBtn) + '</a>';
    }

    return (
      '<div class="row-card">' +
        '<div class="row-main">' +
          '<p class="row-title">' + escapeHtml(m.recipient) +
            (m.isSample ? ' <span class="badge badge-warn" style="margin-left:4px;">' + escapeHtml(tr.sampleDataBadge) + '</span>' : '') +
          '</p>' +
          '<p class="row-sub">' + escapeHtml(typeLabel) + ' • ' + escapeHtml(formatTime(m.time, state.lang)) + '</p>' +
        '</div>' +
        '<div class="row-right">' +
          statusBadge +
          retryHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderMessages() {
    var tr = t();
    return (
      '<p class="muted small-text" style="margin:0 0 12px;">' + escapeHtml(tr.messagesSubtitle) + '</p>' +
      (state.messages.length === 0
        ? '<div class="empty-state">' + escapeHtml(tr.emptyMessages) + '</div>'
        : '<div class="list-stack">' + state.messages.map(renderMessageRow).join("") + '</div>')
    );
  }

  function renderSettings() {
    var tr = t();
    return (
      '<form id="settings-form" class="card" novalidate>' +
        '<div class="field">' +
          '<label class="field-label" for="settings-shop-name">' + escapeHtml(tr.shopNameLabel) + '</label>' +
          '<input id="settings-shop-name" class="input" type="text" value="' + escapeHtml(state.shopName) + '" placeholder="' + escapeHtml(tr.shopNamePlaceholder) + '" required />' +
        '</div>' +
        '<div class="field">' +
          '<label class="field-label" for="settings-email">' + escapeHtml(tr.emailLabel) + '</label>' +
          '<input id="settings-email" class="input" type="email" inputmode="email" value="' + escapeHtml(state.email) + '" placeholder="' + escapeHtml(tr.emailPlaceholder) + '" required />' +
        '</div>' +
        '<div id="settings-error" class="inline-error hidden"></div>' +
        '<button type="submit" class="btn btn-primary btn-full">' + escapeHtml(tr.saveBtn) + '</button>' +
        '<p class="muted small-text" style="margin:10px 0 0;">' + escapeHtml(tr.settingsSavedHint) + '</p>' +
      '</form>' +

      '<div class="card" style="margin-top:12px;">' +
        '<div class="field" style="margin-bottom:0;">' +
          '<span class="field-label">' + escapeHtml(tr.languageLabel) + '</span>' +
          renderLanguageToggle("settings-lang") +
        '</div>' +
      '</div>' +

      '<div class="card" style="margin-top:12px;">' +
        '<button type="button" id="btn-sign-out" class="btn btn-danger btn-full">' + escapeHtml(tr.signOutBtn) + '</button>' +
        '<p class="muted small-text" style="margin:10px 0 0;">' + escapeHtml(tr.signOutNote) + '</p>' +
      '</div>'
    );
  }

  function render() {
    applyThemeAndLang();
    var app = document.getElementById("app");
    var bodyHtml = "";
    if (ui.page === "signin") bodyHtml = renderSignIn();
    else if (ui.page === "home") bodyHtml = renderHome();
    else if (ui.page === "stock") bodyHtml = renderStock();
    else if (ui.page === "udhaar") bodyHtml = renderUdhaar();
    else if (ui.page === "customerDetail") bodyHtml = renderCustomerDetail();
    else if (ui.page === "orders") bodyHtml = renderOrders();
    else if (ui.page === "messages") bodyHtml = renderMessages();
    else if (ui.page === "settings") bodyHtml = renderSettings();

    var hasNav = ui.page === "home" || ui.page === "stock" || ui.page === "udhaar" || ui.page === "orders";
    app.innerHTML =
      renderHeader() +
      '<main class="main-content' + (hasNav ? "" : " no-nav") + '">' + bodyHtml + '</main>' +
      renderBottomNav();
  }

  // Bottom Sheets & Modals
  function closeSheet() {
    document.getElementById("sheet-root").innerHTML = "";
  }

  function closeModal() {
    document.getElementById("modal-root").innerHTML = "";
  }

  function openItemSheet(itemId) {
    var tr = t();
    var item = itemId ? state.items.find(function (i) { return i.id === itemId; }) : null;
    var isEdit = Boolean(item);
    var unitVal = item ? item.unit : "kg";
    var unitOptions = ["kg", "L", "pkt", "pcs"];

    var displayName = item ? getItemName(item) : "";
    var qtyVal = item ? item.qty : 0;
    var reorderVal = item ? item.reorderLevel : 5;
    var supVal = item ? item.supplier : "";
    var supPhoneVal = item ? item.supplierPhone : "";

    var sheetRoot = document.getElementById("sheet-root");
    sheetRoot.innerHTML =
      '<div class="backdrop" id="sheet-backdrop">' +
        '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="item-sheet-title">' +
          '<div class="sheet-header">' +
            '<h2 class="sheet-title" id="item-sheet-title">' + escapeHtml(isEdit ? tr.editItemTitle : tr.addItemTitle) + '</h2>' +
            '<button type="button" class="btn btn-secondary btn-compact" id="sheet-close">' + escapeHtml(tr.cancelBtn) + '</button>' +
          '</div>' +
          '<form id="item-sheet-form" novalidate>' +
            '<div class="field">' +
              '<label class="field-label" for="sheet-item-name">' + escapeHtml(tr.itemNameLabel) + '</label>' +
              '<input id="sheet-item-name" class="input" type="text" value="' + escapeHtml(displayName) + '" placeholder="' + escapeHtml(tr.itemNamePlaceholder) + '" required />' +
            '</div>' +
            '<div class="field-row-2">' +
              '<div class="field">' +
                '<label class="field-label" for="sheet-item-qty">' + escapeHtml(tr.itemQtyLabel) + '</label>' +
                '<input id="sheet-item-qty" class="input" type="number" inputmode="numeric" min="0" value="' + Number(qtyVal) + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="field-label" for="sheet-item-reorder">' + escapeHtml(tr.itemReorderLabel) + '</label>' +
                '<input id="sheet-item-reorder" class="input" type="number" inputmode="numeric" min="0" value="' + Number(reorderVal) + '" />' +
              '</div>' +
            '</div>' +
            '<div class="field">' +
              '<label class="field-label" for="sheet-item-unit">' + escapeHtml(tr.itemUnitLabel) + '</label>' +
              '<select id="sheet-item-unit" class="select">' +
                unitOptions.map(function (u) {
                  return '<option value="' + u + '"' + (unitVal === u ? " selected" : "") + '>' + escapeHtml(getUnitLabel(u)) + '</option>';
                }).join("") +
              '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label class="field-label" for="sheet-item-supplier">' + escapeHtml(tr.itemSupplierLabel) + '</label>' +
              '<input id="sheet-item-supplier" class="input" type="text" value="' + escapeHtml(supVal) + '" placeholder="' + escapeHtml(tr.itemSupplierPlaceholder) + '" />' +
            '</div>' +
            '<div class="field">' +
              '<label class="field-label" for="sheet-item-sup-phone">' + escapeHtml(tr.itemSupplierPhoneLabel) + '</label>' +
              '<input id="sheet-item-sup-phone" class="input" type="tel" inputmode="tel" value="' + escapeHtml(supPhoneVal) + '" placeholder="' + escapeHtml(tr.phonePlaceholder) + '" />' +
            '</div>' +
            '<div id="item-sheet-error" class="inline-error hidden"></div>' +
            '<button type="submit" class="btn btn-primary btn-full" style="margin-top:8px;">' + escapeHtml(tr.saveBtn) + '</button>' +
            (isEdit
              ? '<button type="button" id="sheet-remove-item" class="btn btn-danger btn-full" style="margin-top:10px;">' + escapeHtml(tr.removeBtn) + '</button>'
              : "") +
          '</form>' +
        '</div>' +
      '</div>';

    document.getElementById("sheet-close").onclick = closeSheet;
    document.getElementById("sheet-backdrop").onclick = function (e) {
      if (e.target.id === "sheet-backdrop") closeSheet();
    };

    document.getElementById("item-sheet-form").onsubmit = function (e) {
      e.preventDefault();
      var nameVal = document.getElementById("sheet-item-name").value.trim();
      var errEl = document.getElementById("item-sheet-error");
      if (!nameVal) {
        errEl.textContent = tr.itemNameRequired;
        errEl.classList.remove("hidden");
        return;
      }
      var newQty = Math.max(0, Math.floor(Number(document.getElementById("sheet-item-qty").value) || 0));
      var newReorder = Math.max(0, Math.floor(Number(document.getElementById("sheet-item-reorder").value) || 0));
      var newUnit = document.getElementById("sheet-item-unit").value;
      var newSup = document.getElementById("sheet-item-supplier").value.trim();
      var newSupPhone = document.getElementById("sheet-item-sup-phone").value.trim();

      if (isEdit) {
        if (state.lang === "hi" && item.nameHi) {
          item.nameHi = nameVal;
        } else {
          item.name = nameVal;
          if (item.nameHi && state.lang === "en") {
            // Keep nameHi synced only if user changed English name
            delete item.nameHi;
          }
        }
        item.qty = newQty;
        item.reorderLevel = newReorder;
        item.unit = newUnit;
        item.supplier = newSup;
        item.supplierPhone = newSupPhone;
      } else {
        state.items.push({
          id: makeId("item"),
          name: nameVal,
          qty: newQty,
          reorderLevel: newReorder,
          unit: newUnit,
          supplier: newSup,
          supplierPhone: newSupPhone
        });
      }

      saveState();
      closeSheet();
      render();
      showToast(tr.toastSaved);
    };

    if (isEdit) {
      document.getElementById("sheet-remove-item").onclick = function () {
        openRemoveConfirm(item.id);
      };
    }
  }

  function openRemoveConfirm(itemId) {
    var tr = t();
    var modalRoot = document.getElementById("modal-root");
    modalRoot.innerHTML =
      '<div class="backdrop center" id="modal-backdrop">' +
        '<div class="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">' +
          '<h3 style="margin:0 0 8px;" id="confirm-title">' + escapeHtml(tr.confirmRemoveTitle) + '</h3>' +
          '<p class="muted" style="margin:0 0 16px;">' + escapeHtml(tr.confirmRemoveBody) + '</p>' +
          '<div class="action-pair">' +
            '<button type="button" class="btn btn-secondary" id="confirm-cancel">' + escapeHtml(tr.cancelBtn) + '</button>' +
            '<button type="button" class="btn btn-danger-solid" id="confirm-yes">' + escapeHtml(tr.confirmRemoveBtn) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById("confirm-cancel").onclick = closeModal;
    document.getElementById("modal-backdrop").onclick = function (e) {
      if (e.target.id === "modal-backdrop") closeModal();
    };
    document.getElementById("confirm-yes").onclick = function () {
      state.items = state.items.filter(function (i) { return i.id !== itemId; });
      saveState();
      closeModal();
      closeSheet();
      render();
      showToast(tr.toastRemoved);
    };
  }

  function openAddCustomerSheet() {
    var tr = t();
    var sheetRoot = document.getElementById("sheet-root");
    sheetRoot.innerHTML =
      '<div class="backdrop" id="sheet-backdrop">' +
        '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="cust-sheet-title">' +
          '<div class="sheet-header">' +
            '<h2 class="sheet-title" id="cust-sheet-title">' + escapeHtml(tr.addCustomerTitle) + '</h2>' +
            '<button type="button" class="btn btn-secondary btn-compact" id="sheet-close">' + escapeHtml(tr.cancelBtn) + '</button>' +
          '</div>' +
          '<form id="customer-sheet-form" novalidate>' +
            '<div class="field">' +
              '<label class="field-label" for="cust-name">' + escapeHtml(tr.customerNameLabel) + '</label>' +
              '<input id="cust-name" class="input" type="text" placeholder="' + escapeHtml(tr.customerNamePlaceholder) + '" required />' +
            '</div>' +
            '<div class="field">' +
              '<label class="field-label" for="cust-phone">' + escapeHtml(tr.customerPhoneLabel) + '</label>' +
              '<input id="cust-phone" class="input" type="tel" inputmode="tel" placeholder="' + escapeHtml(tr.phonePlaceholder) + '" />' +
            '</div>' +
            '<div class="field">' +
              '<label class="field-label" for="cust-opening">' + escapeHtml(tr.openingAmountLabel) + '</label>' +
              '<input id="cust-opening" class="input" type="number" inputmode="numeric" min="0" value="0" />' +
            '</div>' +
            '<div class="field">' +
              '<label class="checkbox-row">' +
                '<input id="cust-consent" type="checkbox" />' +
                '<span>' + escapeHtml(tr.consentCheckboxLabel) + '</span>' +
              '</label>' +
            '</div>' +
            '<div id="cust-sheet-error" class="inline-error hidden"></div>' +
            '<button type="submit" class="btn btn-primary btn-full" style="margin-top:8px;">' + escapeHtml(tr.saveBtn) + '</button>' +
          '</form>' +
        '</div>' +
      '</div>';

    document.getElementById("sheet-close").onclick = closeSheet;
    document.getElementById("sheet-backdrop").onclick = function (e) {
      if (e.target.id === "sheet-backdrop") closeSheet();
    };

    document.getElementById("customer-sheet-form").onsubmit = function (e) {
      e.preventDefault();
      var nameVal = document.getElementById("cust-name").value.trim();
      var phoneVal = document.getElementById("cust-phone").value.trim();
      var rawOpening = document.getElementById("cust-opening").value;
      var opening = Number(rawOpening === "" ? 0 : rawOpening);
      var consent = document.getElementById("cust-consent").checked;
      var errEl = document.getElementById("cust-sheet-error");

      if (!nameVal) {
        errEl.textContent = tr.customerNameRequired;
        errEl.classList.remove("hidden");
        return;
      }
      if (isNaN(opening) || opening < 0) {
        errEl.textContent = tr.invalidAmount;
        errEl.classList.remove("hidden");
        return;
      }

      opening = Math.round(opening);
      var newId = makeId("cust");
      state.customers.push({
        id: newId,
        name: nameVal,
        phone: phoneVal,
        balance: opening,
        consent: consent
      });
      if (opening > 0) {
        state.ledger.push({
          id: makeId("led"),
          customerId: newId,
          type: "opening",
          amount: opening,
          timestamp: new Date().toISOString()
        });
      }

      saveState();
      closeSheet();
      render();
      showToast(tr.toastSaved);
    };
  }

  // Event delegation on #app
  var appEl = document.getElementById("app");

  appEl.addEventListener("click", function (e) {
    var tr = t();
    var target = e.target;

    // Nav tabs
    var navBtn = target.closest("[data-nav]");
    if (navBtn) {
      navigate(navBtn.getAttribute("data-nav"));
      return;
    }

    // Back button
    if (target.closest("#btn-back")) {
      if (ui.page === "customerDetail") {
        navigate("udhaar");
      } else {
        navigate(ui.prevTab || "home");
      }
      return;
    }

    // Settings gear
    if (target.closest("#btn-settings")) {
      navigate("settings");
      return;
    }

    // Theme toggle
    if (target.closest("#btn-theme")) {
      toggleTheme();
      return;
    }

    // Language toggle
    var langBtn = target.closest("[data-lang]");
    if (langBtn) {
      var nextLang = langBtn.getAttribute("data-lang");
      if (nextLang === "en" || nextLang === "hi") {
        state.lang = nextLang;
        saveState();
        render();
        if (ui.page !== "signin") {
          showToast(t().toastSaved);
        }
      }
      return;
    }

    // Home cards & links
    if (target.closest("#home-card-low")) {
      navigate("stock", { stockFilter: "low" });
      return;
    }
    if (target.closest("#home-card-udhaar")) {
      navigate("udhaar");
      return;
    }
    if (target.closest("#home-orders-btn")) {
      navigate("orders");
      return;
    }
    if (target.closest("#home-see-all-msgs")) {
      navigate("messages");
      return;
    }

    // Open customer detail
    var openCust = target.closest("[data-open-customer]");
    if (openCust) {
      navigate("customerDetail", { customerId: openCust.getAttribute("data-open-customer") });
      return;
    }

    // Home Remind button (logs message)
    var homeRemind = target.closest("[data-home-remind]");
    if (homeRemind) {
      var cId = homeRemind.getAttribute("data-home-remind");
      var cust = state.customers.find(function (c) { return c.id === cId; });
      if (cust) {
        recordMessage(cust.name, cust.phone, "reminder", { amount: cust.balance });
        showToast(tr.toastWhatsAppOpened);
        setTimeout(render, 50);
      }
      return;
    }

    // Stock filters
    var stockFilterBtn = target.closest("[data-stock-filter]");
    if (stockFilterBtn) {
      ui.stockFilter = stockFilterBtn.getAttribute("data-stock-filter");
      render();
      return;
    }

    // Add item button
    if (target.closest("#btn-add-item")) {
      openItemSheet(null);
      return;
    }

    // Edit item button
    var editItemBtn = target.closest("[data-edit-item]");
    if (editItemBtn) {
      openItemSheet(editItemBtn.getAttribute("data-edit-item"));
      return;
    }

    // Stock +/- buttons
    var qtyDeltaBtn = target.closest("[data-qty-delta]");
    if (qtyDeltaBtn) {
      var itemId = qtyDeltaBtn.getAttribute("data-item-id");
      var delta = Number(qtyDeltaBtn.getAttribute("data-qty-delta"));
      var item = state.items.find(function (i) { return i.id === itemId; });
      if (item) {
        item.qty = Math.max(0, (Number(item.qty) || 0) + delta);
        saveState();
        document.getElementById("stock-list").innerHTML = renderStockListHtml();
      }
      return;
    }

    // Udhaar filters
    var udhaarFilterBtn = target.closest("[data-udhaar-filter]");
    if (udhaarFilterBtn) {
      ui.udhaarFilter = udhaarFilterBtn.getAttribute("data-udhaar-filter");
      render();
      return;
    }

    // Add customer button
    if (target.closest("#btn-add-customer")) {
      openAddCustomerSheet();
      return;
    }

    // Customer detail: Gave on credit / Got payment
    if (target.closest("#btn-gave-credit") || target.closest("#btn-got-payment")) {
      var isPayment = Boolean(target.closest("#btn-got-payment"));
      var custObj = state.customers.find(function (c) { return c.id === ui.selectedCustomerId; });
      var amtInput = document.getElementById("detail-amount-input");
      if (!custObj || !amtInput) return;

      var rawAmt = Number(amtInput.value);
      if (!amtInput.value || isNaN(rawAmt) || rawAmt <= 0) {
        ui.ledgerError = tr.errEnterPositiveAmount;
        render();
        return;
      }

      var amount = Math.round(rawAmt);
      var currentBal = Number(custObj.balance) || 0;
      if (isPayment && amount > currentBal) {
        ui.ledgerError = tr.errPaymentTooLarge.replace("{balance}", formatINR(currentBal));
        render();
        return;
      }

      ui.ledgerError = "";
      custObj.balance = isPayment ? Math.max(0, currentBal - amount) : currentBal + amount;
      state.ledger.push({
        id: makeId("led"),
        customerId: custObj.id,
        type: isPayment ? "payment" : "credit",
        amount: amount,
        timestamp: new Date().toISOString()
      });
      saveState();
      render();
      showToast(tr.toastSaved);
      return;
    }

    // Customer detail: Remind on WhatsApp
    var detailRemind = target.closest("#btn-remind-whatsapp");
    if (detailRemind && detailRemind.tagName === "A") {
      var custDetail = state.customers.find(function (c) { return c.id === ui.selectedCustomerId; });
      if (custDetail) {
        recordMessage(custDetail.name, custDetail.phone, "reminder", { amount: custDetail.balance });
        showToast(tr.toastWhatsAppOpened);
      }
      return;
    }

    // Orders: +/- buttons
    var orderDeltaBtn = target.closest("[data-order-delta]");
    if (orderDeltaBtn) {
      var oItemId = orderDeltaBtn.getAttribute("data-order-item");
      var oDelta = Number(orderDeltaBtn.getAttribute("data-order-delta"));
      var supKey = orderDeltaBtn.getAttribute("data-sup-key");
      var oItem = state.items.find(function (i) { return i.id === oItemId; });
      if (oItem) {
        var nextOrderQty = Math.max(0, getOrderQty(oItem) + oDelta);
        ui.orderQuantities[oItemId] = nextOrderQty;
        var inp = appEl.querySelector('[data-order-input="' + oItemId + '"]');
        if (inp) inp.value = nextOrderQty;
        updateSupplierOrderCard(supKey);
      }
      return;
    }

    // Orders: Copy button
    var copyBtn = target.closest("[data-copy-order]");
    if (copyBtn) {
      var sKey = copyBtn.getAttribute("data-copy-order");
      var previewEl = appEl.querySelector('[data-order-preview="' + sKey + '"]');
      var textToCopy = previewEl ? previewEl.textContent : "";
      copyText(textToCopy);
      return;
    }

    // Orders: Send on WhatsApp
    var sendOrderBtn = target.closest("[data-send-order]");
    if (sendOrderBtn) {
      var supName = sendOrderBtn.getAttribute("data-supplier-name");
      var supPhone = sendOrderBtn.getAttribute("data-supplier-phone");
      var sk = sendOrderBtn.getAttribute("data-send-order");
      state.orderedDates[supName] = todayISO();
      recordMessage(supName, supPhone, "order");
      var badge = appEl.querySelector('[data-ordered-badge="' + sk + '"]');
      if (badge) badge.classList.remove("hidden");
      showToast(tr.toastWhatsAppOpened);
      return;
    }

    // Messages: Retry sample failed row
    var retryBtn = target.closest("[data-retry-msg]");
    if (retryBtn) {
      var msgId = retryBtn.getAttribute("data-retry-msg");
      var msgObj = state.messages.find(function (m) { return m.id === msgId; });
      if (msgObj) {
        msgObj.status = "sent";
        msgObj.isSample = false;
        msgObj.time = new Date().toISOString();
        saveState();
        showToast(tr.toastWhatsAppOpened);
        setTimeout(render, 50);
      }
      return;
    }

    // Settings: Sign out
    if (target.closest("#btn-sign-out")) {
      cloudReady = false;
      window.dukaanAuth.signOut().catch(function (err) { console.error(err); });
      state.signedIn = false;
      navigate("signin");
      showToast(tr.toastSignedOut);
      return;
    }
  });

  appEl.addEventListener("input", function (e) {
    var tr = t();
    var target = e.target;

    // Stock search
    if (target.id === "stock-search") {
      ui.stockSearch = target.value;
      var stockListEl = document.getElementById("stock-list");
      if (stockListEl) stockListEl.innerHTML = renderStockListHtml();
      return;
    }

    // Udhaar search
    if (target.id === "udhaar-search") {
      ui.udhaarSearch = target.value;
      var udhaarListEl = document.getElementById("udhaar-list");
      if (udhaarListEl) udhaarListEl.innerHTML = renderUdhaarListHtml();
      return;
    }

    // Stock direct quantity typing (update in-place without destroying focused input)
    if (target.hasAttribute("data-qty-input")) {
      var itemId = target.getAttribute("data-qty-input");
      var item = state.items.find(function (i) { return i.id === itemId; });
      if (!item) return;
      var val = Math.max(0, Math.floor(Number(target.value) || 0));
      if (Number(target.value) < 0) {
        target.value = 0;
      }
      item.qty = val;
      saveState();
      var low = isItemLow(item);
      var card = appEl.querySelector('[data-item-card="' + itemId + '"]');
      var badge = appEl.querySelector('[data-status-badge="' + itemId + '"]');
      if (card) card.classList.toggle("is-low", low);
      if (badge) {
        badge.className = "badge " + (low ? "badge-low" : "badge-fine");
        badge.textContent = low ? tr.statusLow : tr.statusFine;
      }
      return;
    }

    // Orders direct quantity typing
    if (target.hasAttribute("data-order-input")) {
      var oItemId = target.getAttribute("data-order-input");
      var supKey = target.getAttribute("data-sup-key");
      var valOrder = Math.max(0, Math.floor(Number(target.value) || 0));
      if (Number(target.value) < 0) {
        target.value = 0;
      }
      ui.orderQuantities[oItemId] = valOrder;
      updateSupplierOrderCard(supKey);
      return;
    }
  });

  appEl.addEventListener("change", function (e) {
    var tr = t();
    var target = e.target;

    // Re-sort stock list cleanly when user finishes typing in qty input
    if (target.hasAttribute("data-qty-input")) {
      var itemId = target.getAttribute("data-qty-input");
      var item = state.items.find(function (i) { return i.id === itemId; });
      if (item) {
        item.qty = Math.max(0, Math.floor(Number(target.value) || 0));
        saveState();
        var listEl = document.getElementById("stock-list");
        if (listEl) listEl.innerHTML = renderStockListHtml();
      }
      return;
    }

    // Customer detail consent toggle
    if (target.id === "detail-consent-checkbox") {
      var cust = state.customers.find(function (c) { return c.id === ui.selectedCustomerId; });
      if (cust) {
        cust.consent = target.checked;
        saveState();
        render();
        showToast(tr.toastSaved);
      }
      return;
    }
  });

  appEl.addEventListener("submit", function (e) {
    var tr = t();
    var form = e.target;

    if (form.id === "signin-form") {
      e.preventDefault();
      var shopVal = document.getElementById("signin-shop-name").value.trim();
      var emailVal = document.getElementById("signin-email").value.trim();
      var passwordVal = document.getElementById("signin-password").value;
      var errEl = document.getElementById("signin-error");
      if (!shopVal) { errEl.textContent = tr.shopNameRequired; errEl.classList.remove("hidden"); return; }
      if (!isValidEmail(emailVal)) { errEl.textContent = tr.emailInvalid; errEl.classList.remove("hidden"); return; }
      if (!passwordVal || passwordVal.length < 6) { errEl.textContent = "Password must be at least 6 characters."; errEl.classList.remove("hidden"); return; }
      try { localStorage.setItem("dukaan_helper_pending_shop", shopVal); } catch (e) {}
      errEl.textContent = "Verifying your account...";
      errEl.classList.remove("hidden");
      window.dukaanAuth.createUserWithEmailAndPassword(emailVal, passwordVal)
        .catch(function (err) {
          if (err.code === "auth/email-already-in-use") return window.dukaanAuth.signInWithEmailAndPassword(emailVal, passwordVal);
          throw err;
        })
        .then(function () { state.shopName = shopVal; state.email = emailVal; })
        .catch(function (err) {
          errEl.textContent = err.code === "auth/weak-password" ? "Use a password with at least 6 characters."
            : ((err.code === "auth/invalid-credential" || err.code === "auth/wrong-password") ? "Incorrect email or password." : (err.message || "Could not sign in."));
          errEl.classList.remove("hidden");
        });
      return;
    }

    if (form.id === "settings-form") {
      e.preventDefault();
      var setShopInput = document.getElementById("settings-shop-name");
      var setEmailInput = document.getElementById("settings-email");
      var setErrEl = document.getElementById("settings-error");
      var setShopVal = setShopInput.value.trim();
      var setEmailVal = setEmailInput ? setEmailInput.value.trim() : "";
      if (!setShopVal) {
        setErrEl.textContent = tr.shopNameRequired;
        setErrEl.classList.remove("hidden");
        return;
      }
      if (!isValidEmail(setEmailVal)) {
        setErrEl.textContent = tr.emailInvalid;
        setErrEl.classList.remove("hidden");
        return;
      }
      state.shopName = setShopVal;
      state.email = setEmailVal;
      saveState();
      render();
      showToast(tr.toastSaved);
      return;
    }
  });

  function updateSupplierOrderCard(supKey) {
    var card = appEl.querySelector('[data-sup-key="' + supKey + '"]');
    if (!card) return;
    var supName = card.getAttribute("data-order-supplier");
    var tr = t();
    var lowItems = getLowItems().filter(function (item) {
      return ((item.supplier || "").trim() || tr.noSupplier) === supName;
    });
    var previewText = buildOrderMessageForSupplier(supName, lowItems);
    var previewEl = card.querySelector('[data-order-preview="' + supKey + '"]');
    if (previewEl) previewEl.textContent = previewText;
    var sendLink = card.querySelector('[data-send-order="' + supKey + '"]');
    if (sendLink) {
      var supPhone = sendLink.getAttribute("data-supplier-phone");
      sendLink.setAttribute("href", buildWhatsAppUrl(supPhone, previewText));
    }
  }

  function copyText(text) {
    var tr = t();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(tr.toastCopied);
      }).catch(function () {
        fallbackCopy(text);
      });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    var tr = t();
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(ok ? tr.toastCopied : tr.toastCopyFailed);
    } catch (e) {
      showToast(tr.toastCopyFailed);
    }
  }

  // Register Service Worker for PWA installability
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {
        // Ignore registration errors on unsupported origins
      });
    });
  }

  // Load the authenticated user's private Firestore workspace.
  render();
  window.dukaanAuth.onAuthStateChanged(function (user) {
    cloudReady = false;
    if (!user) {
      state = createDefaultData();
      ui.page = "signin";
      render();
      return;
    }
    window.dukaanDb.collection("users").doc(user.uid).collection("workspace").doc("main").get()
      .then(function (snap) {
        var prefs = state;
        var remote = snap.exists ? snap.data() : {};
        var pendingShop = "";
        try { pendingShop = localStorage.getItem("dukaan_helper_pending_shop") || ""; localStorage.removeItem("dukaan_helper_pending_shop"); } catch (e) {}
        state = {
          signedIn: true, shopName: remote.shopName || pendingShop || prefs.shopName || "My Shop",
          email: user.email || remote.email || "", lang: remote.lang === "hi" ? "hi" : prefs.lang,
          theme: remote.theme || prefs.theme || "auto",
          items: Array.isArray(remote.items) ? remote.items : [],
          customers: Array.isArray(remote.customers) ? remote.customers : [],
          ledger: Array.isArray(remote.ledger) ? remote.ledger : [],
          messages: Array.isArray(remote.messages) ? remote.messages : [],
          orderedDates: remote.orderedDates && typeof remote.orderedDates === "object" ? remote.orderedDates : {}
        };
        cloudReady = true;
        if (!snap.exists) saveState();
        ui.page = "home";
        applyThemeAndLang();
        render();
      })
      .catch(function (err) {
        console.error("Firestore load failed", err);
        state = createDefaultData(); ui.page = "signin"; render();
        showToast("Could not load cloud data. Check Firestore setup and rules.");
      });
  });
})();
