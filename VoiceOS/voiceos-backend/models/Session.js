const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        unique: true
    },
    history: [
        {
            role: { type: String, enum: ['system', 'user', 'assistant'], required: true },
            content: { type: String, required: true }
        }
    ],
    createdAt: {
        type: Date,
        default: Date.now,
        expires: 86400 // Automatically delete sessions after 24 hours (optional polish feature)
    }
});

module.exports = mongoose.model('Session', sessionSchema);
