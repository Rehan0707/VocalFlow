const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { transcribeAudio, parseIntent, generateTTS } = require('../services/ai');
const { executeAction } = require('../services/actions');

// Setup multer for temporary audio storage
const upload = multer({ dest: 'uploads/' });

router.post('/process', upload.single('audio'), async (req, res) => {
  try {
    const sessionId = req.body.sessionId || 'default-session';
    const voiceStyle = req.body.voiceStyle || 'alloy';
    
    let transcription = req.body.text; // Use text from body if provided
    let audioFilePath = null;
    
    if (req.file) {
      audioFilePath = req.file.path;
    }

    // Only run Whisper if there's no direct text provided and an audio file exists
    if (!transcription && audioFilePath) {
      console.log('Transcribing audio via Whisper...');
      transcription = await transcribeAudio(audioFilePath);
    }

    if (!transcription) {
      return res.status(400).json({ error: "No text or audio file provided." });
    }
    
    // 2. Intent Parsing (now returns an array of intents inside `parsedData.intents`)
    const parsedData = await parseIntent(transcription, sessionId);
    
    // 3. Action Execution (handles array chaining)
    const actionResult = await executeAction(parsedData);
    
    // 4. Test to Speech (Voice Output) with Voice Style
    const audioUrl = await generateTTS(actionResult, voiceStyle);

    // Clean up uploaded file if it exists
    if (audioFilePath && fs.existsSync(audioFilePath)) {
      fs.unlinkSync(audioFilePath);
    }

    res.json({
      transcription,
      intent: parsedData,
      response: actionResult,
      audioUrl
    });

  } catch (error) {
    console.error('Error processing voice command:', error);
    res.status(500).json({ error: 'Failed to process voice command.' });
  }
});

module.exports = router;
