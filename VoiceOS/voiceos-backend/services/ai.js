const fs = require('fs');
const path = require('path');
const OpenAI = require('openai');
const axios = require('axios');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'mock-key',
});

// Mock state if no valid API key is present
const useMock = !process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'your_openai_api_key_here';

// Provided Murf AI Key
const murfApiKey = 'ap2_f4ba9c14-0339-4b9b-8c86-ae00a6665cd1';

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
       { role: "system", content: "Extract the user's intent(s) from their speech. Return a valid JSON object with an 'intents' key containing an ARRAY of objects. Each object should have an 'intent' key (MUST BE: 'send_email', 'summarize', 'open_app', 'create_reminder', or 'general_query') and an 'entities' object containing variables like 'app', 'recipient', 'subject', or 'query'. You have conversation memory, so resolve pronouns. For 'open_app', the 'app' entity must be the strict MacOS app name like 'Calculator', 'Notes', 'Music', 'Safari', etc. For 'general_query', use it when the user asks a question about the world, facts, or weather, and set the 'query' entity." }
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

const generateTTS = async (text, voice = "en-US-marcus") => {
  try {
    const speechFile = path.resolve(`./public/response-${Date.now()}.mp3`);
    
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
    
    try {
      console.log("Falling back to OpenAI TTS...");
      const fallbackFile = path.resolve(`./public/fallback-${Date.now()}.mp3`);
      const fallback = await openai.audio.speech.create({ model: "tts-1", voice: "alloy", input: text });
      const buffer = Buffer.from(await fallback.arrayBuffer());
      await fs.promises.writeFile(fallbackFile, buffer);
      return `/fallback-${path.basename(fallbackFile)}`;
    } catch(e) {
      return "/mock-audio.mp3";
    }
  }
};

module.exports = { transcribeAudio, parseIntent, generateTTS };
