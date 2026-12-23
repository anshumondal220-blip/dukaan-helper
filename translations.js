// Single translation file for Dukaan Helper (English & Hindi)
window.TRANSLATIONS = {
  en: {
    appName: "Dukaan Helper",
    appTagline: "Stock, Udhaar & Orders for your shop",

    // Language & theme
    languageLabel: "Language",
    langEn: "English",
    langHi: "हिंदी",
    toggleTheme: "Switch light or dark mode",

    // Navigation
    navHome: "Home",
    navStock: "Stock",
    navUdhaar: "Udhaar",
    navOrders: "Orders",
    openSettings: "Open settings",
    back: "Back",

    // Sign-in (demo)
    signInTitle: "Welcome to Dukaan Helper",
    signInSubtitle: "Simple daily register for kirana & general stores",
    shopNameLabel: "Shop name",
    shopNamePlaceholder: "e.g. Sharma Kirana Store",
    shopNameRequired: "Please enter your shop name.",
    emailLabel: "Email address",
    emailPlaceholder: "e.g. sharma.kirana@example.com",
    emailInvalid: "Please enter a valid email address (for example, name@example.com).",
    continueBtn: "Continue",
    demoNote: "Demo mode: All data is saved only on this phone in your browser. No login or internet server is used.",

    // Home
    lowStockCardTitle: "Items running low",
    pendingUdhaarCardTitle: "Total pending udhaar",
    topLowStockTitle: "Top low-stock items",
    goToOrdersBtn: "Orders",
    topDuesTitle: "Top pending dues",
    remindBtn: "Remind",
    recentMessagesTitle: "Recent messages",
    seeAllBtn: "See all",
    emptyHomeLowStock: "All items are well stocked right now.",
    emptyHomeDues: "No customer dues are pending.",
    emptyHomeMessages: "No WhatsApp messages opened yet.",

    // Stock
    stockSearchPlaceholder: "Search item or supplier...",
    filterAll: "All",
    filterLow: "Low",
    addBtn: "Add",
    statusLow: "Running low",
    statusFine: "Fine",
    reorderAt: "Reorder at",
    supplierLabel: "Supplier",
    noSupplier: "No supplier",
    decreaseQty: "Decrease quantity",
    increaseQty: "Increase quantity",
    qtyInputLabel: "Quantity",
    editBtn: "Edit",
    emptyStock: "No matching items found in your stock.",

    // Stock Add/Edit sheet
    addItemTitle: "Add stock item",
    editItemTitle: "Edit stock item",
    itemNameLabel: "Item name *",
    itemNamePlaceholder: "e.g. Basmati Rice",
    itemQtyLabel: "Current quantity",
    itemReorderLabel: "Reorder level",
    itemUnitLabel: "Unit",
    itemSupplierLabel: "Supplier name",
    itemSupplierPlaceholder: "e.g. Mahavir Wholesale",
    itemSupplierPhoneLabel: "Supplier WhatsApp number",
    phonePlaceholder: "10-digit mobile e.g. 9876543210",
    saveBtn: "Save",
    cancelBtn: "Cancel",
    removeBtn: "Remove item",
    itemNameRequired: "Please enter the item name.",
    confirmRemoveTitle: "Remove this item?",
    confirmRemoveBody: "This item will be removed from your stock list.",
    confirmRemoveBtn: "Yes, remove",

    // Units
    units: {
      kg: "kg",
      L: "L",
      pkt: "pkt",
      pcs: "pcs"
    },

    // Udhaar
    totalPendingLabel: "Total pending from customers",
    udhaarSearchPlaceholder: "Search customer or phone...",
    filterHasDues: "Has dues",
    addCustomerBtn: "Add customer",
    noPhoneShort: "No phone",
    noConsentShort: "No consent",
    dueLabel: "Due",
    settledLabel: "Settled",
    emptyUdhaar: "No matching customers found.",

    // Add customer sheet
    addCustomerTitle: "Add customer",
    customerNameLabel: "Customer name *",
    customerNamePlaceholder: "e.g. Ramesh Verma",
    customerPhoneLabel: "WhatsApp number",
    openingAmountLabel: "Opening udhaar amount (₹)",
    consentCheckboxLabel: "Customer agreed to receive WhatsApp reminders",
    customerNameRequired: "Please enter the customer name.",
    invalidAmount: "Please enter an amount of ₹0 or more.",

    // Customer detail
    currentBalanceLabel: "Current balance",
    phoneLabel: "Phone",
    notProvided: "Not added",
    amountFieldLabel: "Enter amount (₹)",
    amountPlaceholder: "e.g. 250",
    gaveCreditBtn: "Gave on credit",
    gotPaymentBtn: "Got payment",
    remindWhatsAppBtn: "Remind on WhatsApp",
    reasonNoPhone: "Disabled: Add a phone number to send a WhatsApp reminder.",
    reasonNoConsent: "Disabled: Tick the WhatsApp consent box above first.",
    reasonNoDue: "Disabled: No pending dues to remind about.",
    disabledNoPhoneShort: "No phone",
    disabledNoConsentShort: "No consent",
    historyTitle: "Udhaar history",
    entryCredit: "Gave on credit",
    entryPayment: "Got payment",
    entryOpening: "Opening balance",
    emptyHistory: "No credit or payment entries recorded yet.",
    errEnterPositiveAmount: "Please enter an amount greater than ₹0.",
    errPaymentTooLarge: "Payment cannot be more than the pending balance ({balance}).",

    // Orders
    ordersSubtitle: "Low-stock items grouped by supplier",
    orderQtyLabel: "Order qty",
    currentShort: "In stock",
    previewLabel: "WhatsApp message preview",
    sendWhatsAppBtn: "Send on WhatsApp",
    copyBtn: "Copy",
    orderedTodayBadge: "Ordered today",
    noSupplierPhoneNote: "No supplier phone saved — WhatsApp will let you pick a contact.",
    emptyOrders: "No items are running low, so nothing needs to be ordered.",

    // Messages log
    messagesTitle: "Messages log",
    messagesSubtitle: "WhatsApp messages opened from this phone",
    msgTypeReminder: "Udhaar reminder",
    msgTypeOrder: "Supplier order",
    msgStatusSent: "Opened in WhatsApp",
    msgStatusFailed: "Failed",
    sampleDataBadge: "Sample data",
    retryBtn: "Retry",
    emptyMessages: "No WhatsApp messages recorded yet.",

    // Settings
    settingsTitle: "Settings",
    settingsSavedHint: "Changes are saved on this phone.",
    signOutBtn: "Sign out",
    signOutNote: "Signing out returns to the welcome screen. Your shop data stays saved on this phone.",

    // Toasts
    toastSaved: "Saved",
    toastRemoved: "Item removed",
    toastCopied: "Message copied",
    toastCopyFailed: "Could not copy automatically. Please select and copy the text.",
    toastWhatsAppOpened: "Opening WhatsApp...",
    toastSignedOut: "Signed out",

    // WhatsApp message drafts
    draftReminderMsg: function (shopName, customerName, amountFormatted) {
      return "Namaste " + customerName + " ji,\nThis is a friendly reminder from " + shopName + " regarding your pending udhaar balance of " + amountFormatted + ".\nThank you!";
    },
    draftOrderMsg: function (shopName, supplierName, lines) {
      return "Namaste " + supplierName + ",\nPlease send the following stock for " + shopName + ":\n" + lines.join("\n") + "\nThank you!";
    }
  },

  hi: {
    appName: "दुकान हेल्पर",
    appTagline: "आपकी दुकान का स्टॉक, उधार और ऑर्डर",

    // Language & theme
    languageLabel: "भाषा",
    langEn: "English",
    langHi: "हिंदी",
    toggleTheme: "लाइट या डार्क मोड बदलें",

    // Navigation
    navHome: "होम",
    navStock: "स्टॉक",
    navUdhaar: "उधार",
    navOrders: "ऑर्डर",
    openSettings: "सेटिंग्स खोलें",
    back: "वापस",

    // Sign-in (demo)
    signInTitle: "दुकान हेल्पर में स्वागत है",
    signInSubtitle: "किराना और जनरल स्टोर के लिए आसान रोज़मर्रा का रजिस्टर",
    shopNameLabel: "दुकान का नाम",
    shopNamePlaceholder: "जैसे: शर्मा किराना स्टोर",
    shopNameRequired: "कृपया अपनी दुकान का नाम लिखें।",
    emailLabel: "ईमेल पता",
    emailPlaceholder: "जैसे: sharma.kirana@example.com",
    emailInvalid: "कृपया सही ईमेल पता लिखें (जैसे: name@example.com)।",
    continueBtn: "आगे बढ़ें",
    demoNote: "डेमो मोड: सारा डेटा केवल इसी फ़ोन के ब्राउज़र में सेव होता है। कोई लॉगिन या इंटरनेट सर्वर नहीं है।",

    // Home
    lowStockCardTitle: "कम हो रहा सामान",
    pendingUdhaarCardTitle: "कुल बाकी उधार",
    topLowStockTitle: "सबसे कम स्टॉक सामान",
    goToOrdersBtn: "ऑर्डर",
    topDuesTitle: "सबसे ज़्यादा बाकी उधार",
    remindBtn: "याद दिलाएं",
    recentMessagesTitle: "हाल के संदेश",
    seeAllBtn: "सभी देखें",
    emptyHomeLowStock: "अभी सभी सामान पर्याप्त मात्रा में हैं।",
    emptyHomeDues: "किसी ग्राहक पर उधार बाकी नहीं है।",
    emptyHomeMessages: "अभी तक कोई व्हाट्सएप संदेश नहीं खोला गया है।",

    // Stock
    stockSearchPlaceholder: "सामान या सप्लायर खोजें...",
    filterAll: "सभी",
    filterLow: "कम स्टॉक",
    addBtn: "जोड़ें",
    statusLow: "स्टॉक कम है",
    statusFine: "पर्याप्त",
    reorderAt: "रीऑर्डर स्तर",
    supplierLabel: "सप्लायर",
    noSupplier: "सप्लायर नहीं",
    decreaseQty: "मात्रा घटाएं",
    increaseQty: "मात्रा बढ़ाएं",
    qtyInputLabel: "मात्रा",
    editBtn: "बदलें",
    emptyStock: "आपके स्टॉक में कोई मिलता हुआ सामान नहीं मिला।",

    // Stock Add/Edit sheet
    addItemTitle: "नया सामान जोड़ें",
    editItemTitle: "सामान की जानकारी बदलें",
    itemNameLabel: "सामान का नाम *",
    itemNamePlaceholder: "जैसे: बासमती चावल",
    itemQtyLabel: "मौजूदा मात्रा",
    itemReorderLabel: "रीऑर्डर स्तर",
    itemUnitLabel: "इकाई (यूनिट)",
    itemSupplierLabel: "सप्लायर का नाम",
    itemSupplierPlaceholder: "जैसे: महावीर होलसेल",
    itemSupplierPhoneLabel: "सप्लायर का व्हाट्सएप नंबर",
    phonePlaceholder: "10 अंकों का मोबाइल नंबर, जैसे 9876543210",
    saveBtn: "सेव करें",
    cancelBtn: "रद्द करें",
    removeBtn: "सामान हटाएं",
    itemNameRequired: "कृपया सामान का नाम लिखें।",
    confirmRemoveTitle: "क्या यह सामान हटाएं?",
    confirmRemoveBody: "यह सामान आपकी स्टॉक सूची से हटा दिया जाएगा।",
    confirmRemoveBtn: "हाँ, हटाएं",

    // Units
    units: {
      kg: "किग्रा",
      L: "लीटर",
      pkt: "पैकेट",
      pcs: "नग"
    },

    // Udhaar
    totalPendingLabel: "ग्राहकों से कुल बाकी उधार",
    udhaarSearchPlaceholder: "ग्राहक या फ़ोन नंबर खोजें...",
    filterHasDues: "बाकी उधार",
    addCustomerBtn: "ग्राहक जोड़ें",
    noPhoneShort: "फ़ोन नहीं",
    noConsentShort: "सहमति नहीं",
    dueLabel: "बाकी",
    settledLabel: "हिसाब साफ़",
    emptyUdhaar: "कोई मिलता हुआ ग्राहक नहीं मिला।",

    // Add customer sheet
    addCustomerTitle: "नया ग्राहक जोड़ें",
    customerNameLabel: "ग्राहक का नाम *",
    customerNamePlaceholder: "जैसे: रमेश वर्मा",
    customerPhoneLabel: "व्हाट्सएप नंबर",
    openingAmountLabel: "शुरुआती उधार राशि (₹)",
    consentCheckboxLabel: "ग्राहक ने व्हाट्सएप रिमाइंडर पाने की सहमति दी है",
    customerNameRequired: "कृपया ग्राहक का नाम लिखें।",
    invalidAmount: "कृपया ₹0 या उससे अधिक की राशि लिखें।",

    // Customer detail
    currentBalanceLabel: "मौजूदा बाकी उधार",
    phoneLabel: "फ़ोन",
    notProvided: "नहीं जोड़ा गया",
    amountFieldLabel: "राशि लिखें (₹)",
    amountPlaceholder: "जैसे: 250",
    gaveCreditBtn: "उधार दिया",
    gotPaymentBtn: "भुगतान मिला",
    remindWhatsAppBtn: "व्हाट्सएप पर याद दिलाएं",
    reasonNoPhone: "बंद है: व्हाट्सएप रिमाइंडर भेजने के लिए फ़ोन नंबर जोड़ें।",
    reasonNoConsent: "बंद है: पहले ऊपर व्हाट्सएप सहमति बॉक्स पर टिक करें।",
    reasonNoDue: "बंद है: कोई उधार राशि बाकी नहीं है।",
    disabledNoPhoneShort: "फ़ोन नहीं",
    disabledNoConsentShort: "सहमति नहीं",
    historyTitle: "उधार का हिसाब",
    entryCredit: "उधार दिया",
    entryPayment: "भुगतान मिला",
    entryOpening: "शुरुआती बाकी",
    emptyHistory: "अभी तक कोई उधार या भुगतान दर्ज नहीं हुआ है।",
    errEnterPositiveAmount: "कृपया ₹0 से ज़्यादा राशि लिखें।",
    errPaymentTooLarge: "भुगतान की राशि कुल बाकी उधार ({balance}) से ज़्यादा नहीं हो सकती।",

    // Orders
    ordersSubtitle: "सप्लायर के अनुसार कम स्टॉक सामान",
    orderQtyLabel: "ऑर्डर मात्रा",
    currentShort: "मौजूदा",
    previewLabel: "व्हाट्सएप संदेश का पूर्वावलोकन",
    sendWhatsAppBtn: "व्हाट्सएप पर भेजें",
    copyBtn: "कॉपी करें",
    orderedTodayBadge: "आज ऑर्डर किया गया",
    noSupplierPhoneNote: "सप्लायर का नंबर सेव नहीं है — व्हाट्सएप में संपर्क चुनें।",
    emptyOrders: "कोई भी सामान कम नहीं है, इसलिए अभी ऑर्डर की ज़रूरत नहीं है।",

    // Messages log
    messagesTitle: "संदेश लॉग",
    messagesSubtitle: "इस फ़ोन से खोले गए व्हाट्सएप संदेश",
    msgTypeReminder: "उधार रिमाइंडर",
    msgTypeOrder: "सप्लायर ऑर्डर",
    msgStatusSent: "व्हाट्सएप में खोला गया",
    msgStatusFailed: "असफल",
    sampleDataBadge: "सैंपल डेटा",
    retryBtn: "फिर कोशिश करें",
    emptyMessages: "अभी तक कोई संदेश दर्ज नहीं हुआ है।",

    // Settings
    settingsTitle: "सेटिंग्स",
    settingsSavedHint: "बदलाव इसी फ़ोन में सेव होते हैं।",
    signOutBtn: "साइन आउट",
    signOutNote: "साइन आउट करने से आप शुरुआती स्क्रीन पर लौट जाएंगे। आपकी दुकान का डेटा इसी फ़ोन में सुरक्षित रहेगा।",

    // Toasts
    toastSaved: "सेव हो गया",
    toastRemoved: "सामान हटा दिया गया",
    toastCopied: "संदेश कॉपी हो गया",
    toastCopyFailed: "अपने आप कॉपी नहीं हो सका। कृपया टेक्स्ट चुनकर कॉपी करें।",
    toastWhatsAppOpened: "व्हाट्सएप खुल रहा है...",
    toastSignedOut: "साइन आउट हो गया",

    // WhatsApp message drafts
    draftReminderMsg: function (shopName, customerName, amountFormatted) {
      return "नमस्ते " + customerName + " जी,\n" + shopName + " की ओर से विनम्र निवेदन है कि आपका " + amountFormatted + " का उधार बाकी है।\nधन्यवाद!";
    },
    draftOrderMsg: function (shopName, supplierName, lines) {
      return "नमस्ते " + supplierName + ",\nकृपया " + shopName + " के लिए यह सामान भेज दें:\n" + lines.join("\n") + "\nधन्यवाद!";
    }
  }
};
