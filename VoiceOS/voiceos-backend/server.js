const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve the generated audio files

// Database Setup
const connectDB = require('./db');
connectDB();

// Routes
const voiceRoutes = require("./routes/voice");
app.use("/api/voice", voiceRoutes);

// Health Check
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
