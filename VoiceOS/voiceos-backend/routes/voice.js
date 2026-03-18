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
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    const audioFilePath = req.file.path;
    const sessionId = req.body.sessionId || 'default-session';
    const voiceStyle = req.body.voiceStyle || 'alloy';

    // 1. Speech to Text
    const transcription = await transcribeAudio(audioFilePath);
    
    // 2. Intent Parsing (now returns an array of intents inside `parsedData.intents`)
    const parsedData = await parseIntent(transcription, sessionId);
    
    // 3. Action Execution (handles array chaining)
    const actionResult = await executeAction(parsedData);
    
    // 4. Test to Speech (Voice Output) with Voice Style
    const audioUrl = await generateTTS(actionResult, voiceStyle);

    // Clean up uploaded file
    fs.unlinkSync(audioFilePath);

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
