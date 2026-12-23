/* Browser Firebase configuration. Firestore access is restricted by firestore.rules. */
(function () {
  var firebaseConfig = {
    apiKey: "AIzaSyCdClpWPNbEQN8SX-2yXtQUGtqmxEAb4zQ",
    authDomain: "dukaan-helper-e3bc0.firebaseapp.com",
    projectId: "dukaan-helper-e3bc0",
    storageBucket: "dukaan-helper-e3bc0.firebasestorage.app",
    messagingSenderId: "994832098624",
    appId: "1:994832098624:web:4261a5e3be17f36d0306a5"
  };
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  window.dukaanAuth = firebase.auth();
  window.dukaanDb = firebase.firestore();
})();
