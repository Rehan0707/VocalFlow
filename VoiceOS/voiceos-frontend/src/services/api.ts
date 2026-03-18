import axios from 'axios';

const API_BASE_URL = 'http://localhost:3001/api';

export const processVoiceCommand = async (audioBlob: Blob | null, sessionId: string, voiceStyle: string, text?: string) => {
  const formData = new FormData();
  if (audioBlob) formData.append('audio', audioBlob, 'command.webm');
  formData.append('sessionId', sessionId);
  formData.append('voiceStyle', voiceStyle);
  if (text) formData.append('text', text);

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
