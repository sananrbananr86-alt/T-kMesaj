// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyAUl8FYuKKaylyTNiPekCTv2aEu6y5EHBM",
    authDomain: "tikmesaj-52cbb.firebaseapp.com",
    databaseURL: "https://tikmesaj-52cbb-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "tikmesaj-52cbb",
    storageBucket: "tikmesaj-52cbb.firebasestorage.app",
    messagingSenderId: "575601090078",
    appId: "1:575601090078:web:01516ae3012f3d7d06980f"
};

// Initialize Firebase
let app, database;
try {
    app = firebase.initializeApp(firebaseConfig);
    database = firebase.database();
    console.log('Firebase initialized successfully');
} catch (error) {
    console.error('Firebase initialization error:', error);
    // Show error screen if initialization fails
    if (typeof showError === 'function') {
        showError('Firebase bağlantı hatası: ' + error.message);
    }
}

// Export for use in other files
window.firebaseApp = app;
window.firebaseDatabase = database;

// Test database connection
if (database) {
    database.ref('.info/connected').on('value', function(snapshot) {
        if (snapshot.val() === true) {
            console.log('✅ Firebase Database bağlantısı başarılı!');
        } else {
            console.log('❌ Firebase Database bağlantısı yok');
        }
    });
}