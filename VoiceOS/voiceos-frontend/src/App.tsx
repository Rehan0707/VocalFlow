import { useState, useRef, useEffect } from 'react';
import { processVoiceCommand } from './services/api';
import { Mic, MicOff, Settings, Moon, Sun, Loader2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ActionLog {
  id: string;
  transcription: string;
  intent: any;
  response: string;
  time: Date;
}

function App() {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [logs, setLogs] = useState<ActionLog[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  
  // Extra Features State
  const [sessionId] = useState(`session_${Math.random().toString(36).substr(2, 9)}`);
  const [voiceStyle, setVoiceStyle] = useState('alloy');
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = handleStopRecording;

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Microphone access is required to use VoiceOS.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      // Stop all tracks to release mic
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const handleStopRecording = async () => {
    setIsProcessing(true);
    const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
    
    try {
      const result = await processVoiceCommand(audioBlob, sessionId, voiceStyle);
      
      const newLog: ActionLog = {
        id: Math.random().toString(36).substr(2, 9),
        transcription: result.transcription,
        intent: result.intent, // Now an object with an `intents` array internally
        response: result.response,
        time: new Date()
      };
      
      setLogs((prev) => [newLog, ...prev]);

      // Play audio response
      if (result.audioUrl) {
         if(result.audioUrl !== "/mock-audio.mp3") {
            const audio = new Audio(`http://localhost:3001${result.audioUrl}`);
            audio.play().catch(e => console.error("Audio play error:", e));
         } else {
            console.log("Mock audio simulated for UI flow.");
         }
      }

    } catch (error) {
       console.error(error);
       alert("Failed to process command. Make sure the backend is running.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className={`w-full min-h-screen transition-colors duration-500 bg-appleGray dark:bg-appleDark text-gray-900 dark:text-gray-100 flex flex-col font-sans relative`}>
      
      {/* Header */}
      <header className="flex justify-between items-center p-6 lg:px-12 glassmorphism sticky top-0 z-10">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 shadow-md"></div>
          <h1 className="text-xl font-bold tracking-tight">VoiceOS</h1>
        </div>
        <div className="flex items-center space-x-4">
          <button onClick={toggleTheme} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800 transition">
            {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button onClick={() => setIsSettingsOpen(true)} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800 transition">
            <Settings size={20} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-start pt-12 p-6 pb-24 overflow-y-auto w-full">
        
        {/* Central Display */}
        <div className="w-full max-w-2xl mb-12 flex flex-col items-center text-center">
           <h2 className="text-4xl md:text-5xl font-extrabold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600">
             How can I help you today?
           </h2>
           <p className="text-lg text-gray-500 dark:text-gray-400 max-w-md">
             "Summarize this document and then email it to John"
           </p>
        </div>

        {/* Action Logs */}
        <div className="w-full max-w-2xl space-y-6 relative mb-12">
            <AnimatePresence>
              {logs.map((log) => (
                <motion.div 
                  key={log.id} 
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="glassmorphism rounded-2xl p-6 shadow-xl"
                >
                   <div className="flex items-start justify-between mb-4">
                     <p className="font-medium text-xl text-blue-600 dark:text-blue-400">"{log.transcription}"</p>
                     <span className="text-xs text-gray-400 whitespace-nowrap ml-4">{log.time.toLocaleTimeString()}</span>
                   </div>
                   
                   <div className="space-y-2 mb-4">
                     <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Detected Intent Chain</p>
                     <div className="bg-white dark:bg-black/40 rounded-xl p-4 text-sm font-mono text-gray-600 dark:text-gray-300 overflow-x-auto border border-gray-100 dark:border-gray-800">
                       {JSON.stringify(log.intent, null, 2)}
                     </div>
                   </div>

                   <div className="flex items-center space-x-3 text-green-600 dark:text-green-400 font-semibold bg-green-50 dark:bg-green-900/20 p-4 rounded-xl">
                      <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse"></div>
                      <p className="leading-relaxed">{log.response}</p>
                   </div>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {logs.length === 0 && !isProcessing && (
              <div className="text-center text-gray-400 mt-20 opacity-50">
                 <Mic className="w-12 h-12 mx-auto mb-4" />
                 <p>Hold the microphone button to start a conversation with VoiceOS.</p>
                 <p className="text-sm mt-2">I will remember what we talk about!</p>
              </div>
            )}
        </div>

      </main>

      {/* Mic Button Fixed Bottom */}
      <div className="fixed bottom-0 left-0 right-0 p-8 flex justify-center bg-gradient-to-t from-appleGray dark:from-appleDark to-transparent pointer-events-none">
        <div className="pointer-events-auto relative">
          
          {/* Wave animations behind mic */}
          {isRecording && (
             <motion.div 
                className="absolute inset-x-0 -inset-y-0.5 bg-red-500 rounded-full opacity-40 animate-ping z-0"
             />
          )}

          <button
            onMouseDown={startRecording}
            onMouseUp={stopRecording}
            onTouchStart={startRecording}
            onTouchEnd={stopRecording}
            className={`
              relative z-10 flex items-center justify-center w-20 h-20 rounded-full shadow-2xl transition-all duration-300
              ${isRecording ? 'bg-red-500 hover:bg-red-600 scale-110' : 'bg-blue-600 hover:bg-blue-700 hover:scale-105 text-white'}
              ${isProcessing ? 'bg-gray-400 cursor-not-allowed' : ''}
            `}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <Loader2 className="w-8 h-8 text-white animate-spin" />
            ) : isRecording ? (
              <MicOff className="w-8 h-8 text-white" />
            ) : (
              <Mic className="w-8 h-8 text-white" />
            )}
          </button>
          
          <p className="text-center mt-4 text-sm text-gray-500 font-medium">
             {isRecording ? "Listening..." : "Hold to talk"}
          </p>
        </div>
      </div>

       {/* Settings Modal */}
       <AnimatePresence>
        {isSettingsOpen && (
          <motion.div 
             initial={{ opacity: 0 }}
             animate={{ opacity: 1 }}
             exit={{ opacity: 0 }}
             className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          >
             <motion.div 
               initial={{ scale: 0.95, y: 20 }}
               animate={{ scale: 1, y: 0 }}
               exit={{ scale: 0.95, y: 20 }}
               className="bg-white dark:bg-[#1d1d1f] w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-gray-200 dark:border-gray-800"
             >
                <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800">
                   <h3 className="text-xl font-semibold">Settings</h3>
                   <button onClick={() => setIsSettingsOpen(false)} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition">
                     <X size={20} />
                   </button>
                </div>
                <div className="p-6 space-y-6">
                   
                   <div>
                     <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                       Voice Personality
                     </label>
                     <p className="text-xs text-gray-500 mb-3">Choose the AI's speaking voice.</p>
                     <select 
                       value={voiceStyle}
                       onChange={(e) => setVoiceStyle(e.target.value)}
                       className="w-full bg-gray-50 dark:bg-black border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-gray-100 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none appearance-none"
                     >
                        <option value="alloy">Alloy (Neutral, balanced)</option>
                        <option value="echo">Echo (Warm, natural)</option>
                        <option value="fable">Fable (Expressive, British-ish)</option>
                        <option value="onyx">Onyx (Deep, authoritative)</option>
                        <option value="nova">Nova (Energetic, female)</option>
                        <option value="shimmer">Shimmer (Clear, female)</option>
                     </select>
                   </div>
                   
                   <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
                      <p className="text-sm text-blue-800 dark:text-blue-300 font-medium mb-1">Session Info</p>
                      <p className="text-xs text-blue-600/70 dark:text-blue-400/70 font-mono break-all">{sessionId}</p>
                      <p className="text-xs text-blue-600/70 dark:text-blue-400/70 mt-2">Memory is active for this session ID.</p>
                   </div>
                   
                </div>
                <div className="p-4 bg-gray-50 dark:bg-black/50 border-t border-gray-100 dark:border-gray-800">
                   <button 
                     onClick={() => setIsSettingsOpen(false)}
                     className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition"
                   >
                     Done
                   </button>
                </div>
             </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

export default App;
