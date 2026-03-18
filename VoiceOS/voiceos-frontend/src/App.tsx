import { useState, useRef, useEffect } from 'react';
import { processVoiceCommand } from './services/api';
import { Mic, Settings, Loader2, X, Bluetooth, CheckCircle2, History, ListTodo } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ActionLog {
  id: string;
  transcription: string;
  intent: any;
  response: string;
  time: Date;
}

function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [logs, setLogs] = useState<ActionLog[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBluetoothConnected, setIsBluetoothConnected] = useState(false); // Phase 3 Mock Ambient
  
  // Extra Features State
  const [sessionId] = useState(`session_${Math.random().toString(36).substr(2, 9)}`);
  const [voiceStyle, setVoiceStyle] = useState('alloy');
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<any>(null); // For ambient listening phase 3
  const audioChunksRef = useRef<Blob[]>([]);

  // Soundwave animation component
  const AudioVisualizer = () => (
    <div className="flex items-center justify-center space-x-1 h-32 w-full max-w-3xl mx-auto overflow-hidden opacity-70">
       {[...Array(40)].map((_, i) => (
         <motion.div
           key={i}
           className="w-1.5 rounded-full bg-gradient-to-t from-neon-blue to-neon-green"
           animate={isRecording ? {
             height: [8, Math.random() * 80 + 20, 8],
             opacity: [0.5, 1, 0.5]
           } : {
             height: 4, opacity: 0.3
           }}
           transition={isRecording ? {
             repeat: Infinity,
             duration: Math.random() * 0.5 + 0.5,
             ease: "easeInOut"
           } : { duration: 0.5 }}
         />
       ))}
    </div>
  );

  // Initialize SpeechRecognition for ambient mode
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false; // Capture one complete sentence at a time
      recognition.interimResults = false;
      
      recognition.onresult = (event: any) => {
         const transcript = event.results[0][0].transcript;
         handleStopAmbientRecording(transcript);
      };
      
      recognition.onerror = (event: any) => {
         // Silently restart if no speech was detected for the timeout
         if (event.error === 'no-speech' && isBluetoothConnected) {
             try { recognition.start(); } catch {}
         }
      };

      recognition.onend = () => {
         if (isBluetoothConnected && !isProcessing) {
             try { recognition.start(); } catch {}
         }
      };
      
      recognitionRef.current = recognition;
    }
  }, [isBluetoothConnected, isProcessing]);

  useEffect(() => {
     if (isBluetoothConnected && recognitionRef.current) {
        setIsRecording(true);
        try { recognitionRef.current.start(); } catch {}
     } else if (!isBluetoothConnected && recognitionRef.current) {
        setIsRecording(false);
        try { recognitionRef.current.stop(); } catch {}
     }
  }, [isBluetoothConnected]);

  const startRecording = async () => {
    if (isBluetoothConnected) return; // Ignore manual mic clicking when BT is active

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
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const handleStopRecording = async () => {
    setIsProcessing(true);
    const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
    await processAndLogCommand(audioBlob, undefined);
  };

  const handleStopAmbientRecording = async (transcript: string) => {
    if (!transcript.trim()) return;
    setIsProcessing(true);
    await processAndLogCommand(null, transcript);
    // After processing finishes, the useEffect will safely restart the microphone if BT is active
  };

  // Shared processing logic
  const processAndLogCommand = async (audioBlob: Blob | null, transcript?: string) => {
    try {
      const result = await processVoiceCommand(audioBlob, sessionId, voiceStyle, transcript);
      
      const newLog: ActionLog = {
        id: Math.random().toString(36).substr(2, 9),
        transcription: result.transcription,
        intent: result.intent, 
        response: result.response,
        time: new Date()
      };
      
      setLogs((prev) => [newLog, ...prev]);

      if (result.audioUrl && result.audioUrl !== "/mock-audio.mp3") {
         const audio = new Audio(`http://localhost:3001${result.audioUrl}`);
         // Re-enable listening after TTS finishes
         audio.onended = () => {
            setIsProcessing(false);
            if(isBluetoothConnected && recognitionRef.current) {
              try { recognitionRef.current.start(); } catch {}
            }
         };
         audio.play().catch(e => {
             console.error("Audio play error:", e);
             setIsProcessing(false);
         });
      } else {
         setIsProcessing(false);
      }

    } catch (error) {
       console.error(error);
       alert("Failed to process command.");
       setIsProcessing(false);
    }
  };

  return (
    <div className="w-full h-screen bg-deep-bg text-white flex flex-col font-sans relative overflow-hidden selection:bg-neon-cyan/30">
      
      {/* Background ambient glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[60vw] h-[60vw] bg-neon-cyan opacity-10 rounded-full blur-[100px] pointer-events-none z-0"></div>

      {/* Header */}
      <header className="flex justify-between items-center p-6 border-b border-white/5 bg-black/20 backdrop-blur-md relative z-20">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className="flex space-x-1">
               <div className="w-1.5 h-6 bg-neon-blue rounded-full"></div>
               <div className="w-1.5 h-8 bg-neon-cyan rounded-full"></div>
               <div className="w-1.5 h-4 bg-neon-green rounded-full"></div>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">VoiceOS</h1>
          </div>
          <div className="h-6 w-px bg-white/20 mx-2"></div>
          <span className="text-sm font-medium text-gray-400">Your Voice. Your System.</span>
        </div>
        
        <div className="flex items-center space-x-4">
          <button 
             onClick={() => setIsBluetoothConnected(!isBluetoothConnected)}
             className={`p-2.5 rounded-full transition-all duration-300 ${isBluetoothConnected ? 'bg-neon-blue text-white shadow-[0_0_15px_rgba(0,210,255,0.5)]' : 'bg-transparent text-gray-400 hover:text-white hover:bg-white/10'}`}
             title="Ambient Bluetooth Sync"
          >
            <Bluetooth size={20} />
          </button>
          <button onClick={() => setIsSettingsOpen(true)} className="p-2.5 rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition-colors">
            <Settings size={20} />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 relative z-10 flex flex-col items-center justify-center p-8">
         
         {/* Visualizer Waveform */}
         <div className="absolute top-1/4 w-full px-8 pointer-events-none">
            <AudioVisualizer />
         </div>

         {/* Current Transcription Pill */}
         <div className="absolute top-1/3 mt-12 w-full flex justify-center z-20">
           <AnimatePresence mode="wait">
             <motion.div 
               key={logs[0]?.id || 'empty'}
               initial={{ opacity: 0, scale: 0.9 }}
               animate={{ opacity: 1, scale: 1 }}
               exit={{ opacity: 0, scale: 0.9 }}
               className="glassmorphism rounded-2xl px-12 py-4 shadow-xl border border-white/10"
             >
               <p className="font-medium text-lg text-gray-300">
                 {isRecording ? (
                   <span className="animate-pulse text-neon-cyan">Listening...</span>
                 ) : isProcessing ? (
                   <span className="animate-pulse text-neon-blue">Understanding intent...</span>
                 ) : logs.length > 0 ? (
                   logs[0].transcription
                 ) : (
                   "Hold the microphone to command your system."
                 )}
               </p>
             </motion.div>
           </AnimatePresence>
         </div>

         {/* Central Glowing Mic */}
         <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 mt-20">
            <button
               onMouseDown={startRecording}
               onMouseUp={stopRecording}
               onTouchStart={startRecording}
               onTouchEnd={stopRecording}
               disabled={isProcessing}
               className={`
                  relative flex items-center justify-center w-36 h-36 rounded-full transition-all duration-500
                  ${isRecording ? 'orb-glow-active scale-110' : 'orb-glow hover:scale-105'}
               `}
            >
               {isProcessing ? (
                 <Loader2 className="w-12 h-12 text-white/50 animate-spin" />
               ) : (
                 <Mic className={`w-14 h-14 ${isRecording ? 'text-neon-green' : 'text-neon-cyan/80'}`} />
               )}
            </button>
            {isBluetoothConnected && (
              <p className="absolute -bottom-10 left-1/2 -translate-x-1/2 text-xs text-neon-blue font-mono uppercase tracking-widest whitespace-nowrap animate-pulse">Ambient Sync Active</p>
            )}
         </div>

         {/* Bottom Left: Latest Action Status Pill */}
         {logs.length > 0 && (
           <motion.div 
             initial={{ opacity: 0, x: -50 }}
             animate={{ opacity: 1, x: 0 }}
             className="absolute bottom-16 left-12 glassmorphism rounded-2xl p-4 flex items-center space-x-4 max-w-sm z-20"
           >
             <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6 text-neon-cyan" />
             </div>
             <div>
                <p className="font-semibold text-sm text-white">Action Complete</p>
                <p className="text-xs text-gray-400 line-clamp-2 mt-0.5">{logs[0].response}</p>
             </div>
           </motion.div>
         )}

         {/* Bottom Right: Action History Dashboard */}
         {logs.length > 0 && (
           <motion.div
             initial={{ opacity: 0, x: 50 }}
             animate={{ opacity: 1, x: 0 }}
             className="absolute bottom-16 right-12 w-96 glassmorphism rounded-3xl p-5 z-20"
           >
              <div className="flex items-center justify-between mb-4 px-2">
                 <div className="flex items-center space-x-2">
                   <History className="w-4 h-4 text-gray-400" />
                   <h3 className="text-sm font-semibold tracking-wide text-gray-300">Action History</h3>
                 </div>
                 <ListTodo className="w-4 h-4 text-gray-500" />
              </div>
              
              <div className="space-y-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                 {logs.map((log) => {
                    const intentArr = Array.isArray(log.intent?.intents) ? log.intent.intents : [];
                    return (
                       <div key={log.id} className="bg-black/30 rounded-xl p-3 border border-white/5 flex items-center justify-between">
                          <div className="flex flex-col">
                             <span className="text-sm font-medium text-white truncate w-56">{log.transcription}</span>
                             <span className="text-xs text-gray-500 mt-1 flex space-x-1">
                               {intentArr.map((i: any, idx: number) => (
                                 <span key={idx} className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] uppercase">{i.intent}</span>
                               ))}
                               {intentArr.length === 0 && <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] uppercase">Unknown</span>}
                             </span>
                          </div>
                          <CheckCircle2 className="w-5 h-5 text-neon-green shrink-0" />
                       </div>
                    );
                 })}
              </div>
           </motion.div>
         )}

      </main>

       {/* Settings Modal (Dark Variant) */}
       <AnimatePresence>
        {isSettingsOpen && (
          <motion.div 
             initial={{ opacity: 0 }}
             animate={{ opacity: 1 }}
             exit={{ opacity: 0 }}
             className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          >
             <motion.div 
               initial={{ scale: 0.95, y: 20 }}
               animate={{ scale: 1, y: 0 }}
               exit={{ scale: 0.95, y: 20 }}
               className="glassmorphism w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
             >
                <div className="flex justify-between items-center p-6 border-b border-white/10">
                   <h3 className="text-xl font-semibold text-white">Settings</h3>
                   <button onClick={() => setIsSettingsOpen(false)} className="p-2 rounded-full hover:bg-white/10 transition">
                     <X size={20} className="text-gray-400" />
                   </button>
                </div>
                <div className="p-6 space-y-6">
                   
                   <div>
                     <label className="block text-sm font-medium text-gray-300 mb-2">
                       Voice Personality
                     </label>
                     <p className="text-xs text-gray-500 mb-3">Powered by Murf AI.</p>
                     <select 
                       value={voiceStyle}
                       onChange={(e) => setVoiceStyle(e.target.value)}
                       className="w-full bg-black/50 border border-white/10 text-white rounded-xl p-3 focus:ring-2 focus:ring-neon-blue focus:border-transparent outline-none appearance-none"
                     >
                        <option value="alloy">Alloy (Neutral, balanced)</option>
                        <option value="echo">Echo (Warm, natural)</option>
                        <option value="fable">Fable (Expressive, British-ish)</option>
                        <option value="onyx">Onyx (Deep, authoritative)</option>
                        <option value="nova">Nova (Energetic, female)</option>
                        <option value="shimmer">Shimmer (Clear, female)</option>
                     </select>
                   </div>
                   
                   <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <p className="text-sm font-medium mb-1 text-neon-cyan">Session ID Memory</p>
                      <p className="text-xs text-gray-400 font-mono break-all">{sessionId}</p>
                   </div>
                   
                </div>
                <div className="p-4 bg-black/30 border-t border-white/10">
                   <button 
                     onClick={() => setIsSettingsOpen(false)}
                     className="w-full py-3 bg-gradient-to-r from-neon-blue/80 to-neon-cyan/80 hover:from-neon-blue hover:to-neon-cyan text-white font-medium rounded-xl transition shadow-[0_0_15px_rgba(0,210,255,0.3)]"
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
