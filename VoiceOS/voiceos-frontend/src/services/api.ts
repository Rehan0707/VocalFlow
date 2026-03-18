import axios from 'axios';

const API_BASE_URL = 'http://localhost:3001/api';

export const processVoiceCommand = async (audioBlob: Blob, sessionId: string, voiceStyle: string) => {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'command.webm');
  formData.append('sessionId', sessionId);
  formData.append('voiceStyle', voiceStyle);

  try {
    const response = await axios.post(`${API_BASE_URL}/voice/process`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  } catch (error) {
    console.error('Error processing voice command:', error);
    throw error;
  }
};
