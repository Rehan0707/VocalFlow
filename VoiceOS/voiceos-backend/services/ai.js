const fs = require('fs');
const path = require('path');
const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'mock-key',
});

// Mock state if no valid API key is present
const useMock = !process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'your_openai_api_key_here';

// Session memory store
const sessions = {};

const transcribeAudio = async (audioFilePath) => {
  if (useMock) {
    console.log("Using mock Whisper API");
    await new Promise(resolve => setTimeout(resolve, 1500));
    return "Summarize this document and send it to my team. Then open the calendar app.";
  }

  try {
    const transcription = await openai.audio.transcriptions.create({
      file: fs.createReadStream(audioFilePath),
      model: "whisper-1",
    });
    return transcription.text;
  } catch (error) {
    console.error("Whisper API Error:", error);
    return "Error: Could not transcribe audio.";
  }
};

const parseIntent = async (text, sessionId) => {
  if (!sessions[sessionId]) {
    sessions[sessionId] = [
       { role: "system", content: "Extract the user's intent(s) from their speech. Return a valid JSON object with an 'intents' key containing an ARRAY of objects. Each object should have an 'intent' key (e.g., 'send_email', 'summarize', 'open_app') and an 'entities' object containing relevant variables. You have conversation memory, so resolve pronouns referring to past subjects." }
    ];
  }

  sessions[sessionId].push({ role: "user", content: text });

  if (useMock) {
    console.log("Using mock GPT API with chaining");
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const mockResponse = {
      intents: [
        {
          intent: "summarize_and_email",
          entities: { recipient: "team", subject: "document" }
        },
        {
          intent: "open_app",
          entities: { app: "calendar" }
        }
      ]
    };
    
    // update memory mock
    sessions[sessionId].push({ role: "assistant", content: JSON.stringify(mockResponse) });
    return mockResponse;
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4-turbo-preview",
      response_format: { type: "json_object" },
      messages: sessions[sessionId],
    });
    
    // Store response for conversational memory
    sessions[sessionId].push(response.choices[0].message);
    
    return JSON.parse(response.choices[0].message.content);
  } catch (error) {
    console.error("GPT API Error:", error);
    return { intents: [{ intent: "unknown", entities: {} }] };
  }
};

const generateTTS = async (text, voice = "alloy") => {
  if (useMock) {
    console.log("Using mock TTS API with voice:", voice);
    return "/mock-audio.mp3"; 
  }

  try {
    const speechFile = path.resolve(`./public/response-${Date.now()}.mp3`);
    const response = await openai.audio.speech.create({
      model: "tts-1",
      voice: voice,
      input: text,
    });
    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.promises.mkdir(path.dirname(speechFile), { recursive: true });
    await fs.promises.writeFile(speechFile, buffer);
    return `/response-${path.basename(speechFile)}`;
  } catch (error) {
    console.error("TTS API Error:", error);
    return "/mock-audio.mp3";
  }
};

module.exports = { transcribeAudio, parseIntent, generateTTS };
