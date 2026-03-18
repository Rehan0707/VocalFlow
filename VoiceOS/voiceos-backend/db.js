const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/voiceos', {
            serverSelectionTimeoutMS: 2000 // Short timeout to gracefully fail if no local DB exists
        });
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        return true;
    } catch (error) {
        console.error(`MongoDB Connection Failed: ${error.message}`);
        console.warn("⚠️ Running in RAM-only mode for session storage. (Start mongod if you want persistent history).");
        return false;
    }
};

module.exports = connectDB;
