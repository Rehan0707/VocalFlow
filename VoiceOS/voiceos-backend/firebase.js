const admin = require("firebase-admin");

// TODO: Replace with your Firebase Service Account JSON
// 1. Go to console.firebase.google.com -> Project Settings -> Service Accounts
// 2. Generate New Private Key
// 3. Save the downloaded JSON file as 'serviceAccountKey.json' in this folder
try {
  const serviceAccount = require("./serviceAccountKey.json");

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });

  console.log("Firebase Admin Initialized");
} catch (error) {
  console.warn("⚠️ Firebase Admin Key Missing. Database features requiring Firebase will be disabled until you add 'serviceAccountKey.json'.");
}

module.exports = admin;
