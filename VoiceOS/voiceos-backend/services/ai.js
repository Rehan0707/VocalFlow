const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');
const Session = require('../models/Session');
const mongoose = require('mongoose');

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'mock-key');

// Mock state if no valid API key is present
const useMock = !process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your_gemini_api_key_here';

// Provided Murf AI Key (or fallback)
const murfApiKey = process.env.MURF_API_KEY || 'ap2_f4ba9c14-0339-4b9b-8c86-ae00a6665cd1';

// Fallback session memory store if MongoDB is offline
const fallbackSessions = {};

const transcribeAudio = async (audioFilePath) => {
  if (useMock) {
    console.log("Using mock Voice API because no GEMINI_API_KEY was found in .env");
    await new Promise(resolve => setTimeout(resolve, 1500));
    return "I am feeling sad, please order me some food. Then open the calendar app.";
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const audioContent = fs.readFileSync(audioFilePath).toString("base64");
    
    const result = await model.generateContent([
      {
        inlineData: {
          mimeType: "audio/webm",
          data: audioContent
        }
      },
      { text: "Transcribe this audio exactly as it was spoken without any added commentary." }
    ]);
    
    return result.response.text();
  } catch (error) {
    console.error("Gemini API Error transcribing audio:", error);
    return "Error: Could not transcribe audio with Gemini.";
  }
};

const parseIntent = async (text, sessionId) => {
  const isMongoConnected = mongoose.connection.readyState === 1;
  let historyTracker = [];

  const defaultSystemPrompt = { role: "system", content: "Extract the user's overarching emotion and intent(s) from their speech. Return a valid JSON object with an 'emotion' string (MUST BE: 'sad', 'happy', 'stressed', 'bored', 'tired', or 'neutral') and an 'intents' key containing an ARRAY of objects. Each object should have an 'intent' key (MUST BE: 'send_email', 'summarize', 'open_app', 'create_reminder', 'general_query', 'book_uber', or 'mood_food') and an 'entities' object containing variables. For 'mood_food', you do not need entities, the backend will read the overarching emotion. You have conversation memory, so resolve pronouns. For 'open_app', the 'app' entity must be strict MacOS app names." };

  if (isMongoConnected) {
    let session = await Session.findOne({ sessionId });
    if (!session) {
      session = new Session({
        sessionId,
        history: [defaultSystemPrompt]
      });
    }
    historyTracker = session.history;
  } else {
    // Graceful fallback to RAM
    if (!fallbackSessions[sessionId]) {
      fallbackSessions[sessionId] = [defaultSystemPrompt];
    }
    historyTracker = fallbackSessions[sessionId];
  }

  historyTracker.push({ role: "user", content: text });

  let structuredIntents;
  try {
    const model = genAI.getGenerativeModel({ 
       model: "gemini-1.5-flash",
       generationConfig: { responseMimeType: "application/json" }
    });

    // Gemini API format requires "user" and "model" instead of "user" and "assistant"
    const geminiHistory = historyTracker.map(msg => ({
       role: msg.role === 'assistant' ? 'model' : msg.role === 'system' ? 'user' : msg.role,
       parts: [{ text: msg.content }]
    }));

    const result = await model.generateContent({
       contents: geminiHistory
    });

    const intentJSON = result.response.text();
    structuredIntents = JSON.parse(intentJSON);
    
    // Save assistant response to memory array
    historyTracker.push({ role: "assistant", content: intentJSON });

    // Persist to mongo if online
    if (isMongoConnected) {
       await Session.findOneAndUpdate({ sessionId }, { history: historyTracker }, { upsert: true });
    }

  } catch (error) {
    console.error("Gemini API Error parsing intent:", error);
    structuredIntents = {
      intents: [
        { intent: "unknown", entities: {} }
      ]
    };
  }

  return structuredIntents;
};

const generateTTS = async (text, voice = "en-US-marcus") => {
  try {
    const publicDir = path.join(__dirname, '../public');
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }
    const speechFile = path.join(publicDir, `response-${Date.now()}.mp3`);
    
    // Default available Murf Voice ID if the user didn't specify one of Murf's
    // Mapping OpenAI voice requests to Murf voices for backward compatibility with our UI
    const voiceMap = {
       "alloy": "en-US-marcus",
       "echo": "en-US-terrell",
       "fable": "en-GB-hazel",
       "onyx": "en-US-clint",
       "nova": "en-US-natalie",
       "shimmer": "en-US-julie"
    };

    const targetVoiceId = voiceMap[voice] || "en-US-marcus";

    console.log(`Generating Murf TTS for voice: ${targetVoiceId}`);

    const response = await axios.post(
      'https://api.murf.ai/v1/speech/generate',
      {
        voiceId: targetVoiceId,
        style: "Conversational",
        text: text,
        rate: 0,
        pitch: 0,
        sampleRate: 48000,
        format: "MP3",
        channelType: "MONO"
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'api-key': murfApiKey
        }
      }
    );

    if (response.data && response.data.audioFile) {
      // Download the audio file from Murf's S3 bucket
      const audioResponse = await axios.get(response.data.audioFile, { responseType: 'arraybuffer' });
      const buffer = Buffer.from(audioResponse.data, 'binary');
      
      await fs.promises.mkdir(path.dirname(speechFile), { recursive: true });
      await fs.promises.writeFile(speechFile, buffer);
      
      return `/response-${path.basename(speechFile)}`;
    } else {
      throw new Error("Invalid response from Murf API");
    }

  } catch (error) {
    console.error("Murf TTS API Error:", error?.response?.data || error.message);
    
    // Fallback if Murf fails or rate limits
    if (useMock) return "/mock-audio.mp3";
    
    return "/mock-audio.mp3"; // Since OpenAI is removed, if Murf fails we just return the mock fallback directly.
  }
};

module.exports = { transcribeAudio, parseIntent, generateTTS };
