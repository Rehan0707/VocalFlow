import { useState, useRef, useEffect } from 'react';
import { processVoiceCommand } from './services/api';
import { Mic, Settings, Loader2, X, Bluetooth, CheckCircle2, History, ListTodo, Activity, Smile, Frown, Coffee, Zap, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ActionLog {
  id: string;
  transcription: string;
  intent: any;
  response: string;
  emotion: string; // VoiceOS+ additions
  time: Date;
}

function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [logs, setLogs] = useState<ActionLog[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBluetoothConnected, setIsBluetoothConnected] = useState(false); 
  
  const [sessionId] = useState(`session_${Math.random().toString(36).substr(2, 9)}`);
  const [voiceStyle, setVoiceStyle] = useState('alloy');
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<any>(null); 
  const audioChunksRef = useRef<Blob[]>([]);

  // Soundwave animation component
  const AudioVisualizer = () => (
    <div className="flex items-center justify-center space-x-1.5 h-32 w-full max-w-sm mx-auto overflow-hidden opacity-70">
       {[...Array(24)].map((_, i) => (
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
      recognition.continuous = false; 
      recognition.interimResults = false;
      
      recognition.onresult = (event: any) => {
         const transcript = event.results[0][0].transcript;
         handleStopAmbientRecording(transcript);
      };
      
      recognition.onerror = (event: any) => {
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
    if (isBluetoothConnected) return; 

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
      alert('Microphone access is required to use VoiceOS+.');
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
  };

  const processAndLogCommand = async (audioBlob: Blob | null, transcript?: string) => {
    try {
      const result = await processVoiceCommand(audioBlob, sessionId, voiceStyle, transcript);
      
      const newLog: ActionLog = {
        id: Math.random().toString(36).substr(2, 9),
        transcription: result.transcription,
        intent: result.intent, 
        response: result.response,
        emotion: result.intent?.emotion || 'neutral',
        time: new Date()
      };
      
      setLogs((prev) => [newLog, ...prev]);

      if (result.audioUrl && result.audioUrl !== "/mock-audio.mp3") {
         const audio = new Audio(`http://localhost:3001${result.audioUrl}`);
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

  // Helper to get emotion badge
  const getEmotionBadge = (emotion: string) => {
    switch(emotion.toLowerCase()) {
      case 'happy': return <span className="flex items-center space-x-1 text-xs font-semibold bg-orange-500/20 text-orange-400 px-2 py-1 rounded-md border border-orange-500/30"><Smile className="w-3 h-3"/> <span>HAPPY</span></span>;
      case 'sad': return <span className="flex items-center space-x-1 text-xs font-semibold bg-blue-500/20 text-blue-400 px-2 py-1 rounded-md border border-blue-500/30"><Frown className="w-3 h-3"/> <span>SAD</span></span>;
      case 'stressed': return <span className="flex items-center space-x-1 text-xs font-semibold bg-red-500/20 text-red-400 px-2 py-1 rounded-md border border-red-500/30"><Activity className="w-3 h-3"/> <span>STRESSED</span></span>;
      case 'tired': return <span className="flex items-center space-x-1 text-xs font-semibold bg-purple-500/20 text-purple-400 px-2 py-1 rounded-md border border-purple-500/30"><Coffee className="w-3 h-3"/> <span>TIRED</span></span>;
      case 'bored': return <span className="flex items-center space-x-1 text-xs font-semibold bg-yellow-500/20 text-yellow-500 px-2 py-1 rounded-md border border-yellow-500/30"><Zap className="w-3 h-3"/> <span>BORED</span></span>;
      default: return <span className="flex items-center space-x-1 text-xs font-semibold bg-gray-500/20 text-gray-400 px-2 py-1 rounded-md border border-gray-500/30"><Info className="w-3 h-3"/> <span>NEUTRAL</span></span>;
    }
  };

  return (
    <div className="w-full h-screen bg-deep-bg text-white flex flex-col font-sans relative overflow-hidden selection:bg-neon-cyan/30">
      
      {/* Background ambient glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[70vw] h-[70vw] bg-neon-cyan opacity-5 rounded-full blur-[120px] pointer-events-none z-0"></div>

      {/* Header */}
      <header className="flex justify-between items-center p-6 border-b border-white/5 bg-black/30 backdrop-blur-xl relative z-20">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className="flex space-x-1">
               <div className="w-1.5 h-6 bg-neon-blue rounded-full"></div>
               <div className="w-1.5 h-8 bg-neon-cyan rounded-full"></div>
               <div className="w-1.5 h-4 bg-neon-green rounded-full"></div>
            </div>
            <h1 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-neon-blue to-neon-green">VoiceOS+</h1>
          </div>
          <div className="h-6 w-px bg-white/20 mx-2"></div>
          <span className="text-sm font-medium text-gray-400">Emotion-Aware AI OS</span>
        </div>
        
        <div className="flex items-center space-x-4">
          <button 
             onClick={() => setIsBluetoothConnected(!isBluetoothConnected)}
             className={`p-2.5 rounded-full transition-all duration-300 ${isBluetoothConnected ? 'bg-neon-blue text-white shadow-[0_0_15px_rgba(0,210,255,0.5)]' : 'bg-transparent text-gray-400 hover:text-white hover:bg-white/10 border border-white/10'}`}
             title="Ambient Bluetooth Sync"
          >
            <Bluetooth size={20} />
          </button>
          <button onClick={() => setIsSettingsOpen(true)} className="p-2.5 rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition-colors border border-white/10">
            <Settings size={20} />
          </button>
        </div>
      </header>

      {/* VoiceOS+ Split Dashboard Layout */}
      <main className="flex-1 relative z-10 flex w-full p-6 space-x-6">
         
         {/* LEFT PANEL: Parsed Intents (Live memory) */}
         <div className="w-1/4 h-full glassmorphism rounded-3xl p-6 flex flex-col">
            <div className="flex items-center space-x-2 mb-6 border-b border-white/10 pb-4">
               <ListTodo className="w-5 h-5 text-neon-cyan" />
               <h2 className="text-lg font-semibold tracking-wide text-white">Parsed Intents</h2>
            </div>
            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-4">
              {logs.map((log) => {
                 const intentArr = Array.isArray(log.intent?.intents) ? log.intent.intents : [];
                 return (
                    <div key={`intent-${log.id}`} className="bg-black/40 rounded-2xl p-4 border border-white/5">
                       <div className="flex justify-between items-start mb-3">
                          <p className="text-sm text-gray-300 font-medium leading-relaxed">"{log.transcription}"</p>
                          {getEmotionBadge(log.emotion)}
                       </div>
                       <div className="space-y-2">
                          {intentArr.map((i: any, idx: number) => (
                             <div key={idx} className="bg-white/5 rounded-lg p-2.5 text-xs font-mono">
                                <span className="text-neon-green font-semibold">Intent: </span> {i.intent}
                                {Object.keys(i.entities || {}).length > 0 && (
                                   <div className="mt-1.5 pl-2 border-l-2 border-white/10 text-gray-400">
                                      {JSON.stringify(i.entities)}
                                   </div>
                                )}
                             </div>
                          ))}
                       </div>
                    </div>
                 );
              })}
              {logs.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-gray-500 opacity-50">
                   <Activity className="w-12 h-12 mb-4" />
                   <p className="text-sm text-center">Waiting for voice commands...</p>
                </div>
              )}
            </div>
         </div>

         {/* CENTER PANEL: Activity & Mic */}
         <div className="w-2/4 flex flex-col items-center justify-center relative">
            <div className="absolute top-10 w-full px-8 pointer-events-none">
               <AudioVisualizer />
            </div>

            <div className="z-30 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 mt-12">
               <button
                  onMouseDown={startRecording}
                  onMouseUp={stopRecording}
                  onTouchStart={startRecording}
                  onTouchEnd={stopRecording}
                  disabled={isProcessing}
                  className={`
                     relative flex items-center justify-center w-40 h-40 rounded-full transition-all duration-500
                     ${isRecording ? 'orb-glow-active scale-110' : 'orb-glow hover:scale-105'}
                  `}
               >
                  {isProcessing ? (
                    <Loader2 className="w-14 h-14 text-white/50 animate-spin" />
                  ) : (
                    <Mic className={`w-16 h-16 ${isRecording ? 'text-neon-green' : 'text-neon-cyan/80'}`} />
                  )}
               </button>
               {isBluetoothConnected && (
                 <p className="absolute -bottom-10 left-1/2 -translate-x-1/2 text-xs text-neon-blue font-mono uppercase tracking-widest whitespace-nowrap animate-pulse">Ambient Sync Active</p>
               )}
            </div>
         </div>

         {/* RIGHT PANEL: Execution Steps */}
         <div className="w-1/4 h-full glassmorphism rounded-3xl p-6 flex flex-col">
            <div className="flex items-center space-x-2 mb-6 border-b border-white/10 pb-4">
               <History className="w-5 h-5 text-neon-green" />
               <h2 className="text-lg font-semibold tracking-wide text-white">Execution Steps</h2>
            </div>
            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-4">
               {logs.map((log) => (
                  <motion.div 
                     key={`exec-${log.id}`} 
                     initial={{ opacity: 0, x: 20 }}
                     animate={{ opacity: 1, x: 0 }}
                     className="bg-black/40 rounded-2xl p-4 border border-neon-cyan/20 relative overflow-hidden"
                  >
                     <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-neon-blue to-neon-green"></div>
                     <div className="flex items-center space-x-2 mb-2">
                        <CheckCircle2 className="w-4 h-4 text-neon-cyan" />
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Completed Task</span>
                     </div>
                     <p className="text-sm text-white leading-relaxed">{log.response}</p>
                  </motion.div>
               ))}
               {logs.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-gray-500 opacity-50">
                   <ListTodo className="w-12 h-12 mb-4" />
                   <p className="text-sm text-center">No actions executed yet.</p>
                </div>
              )}
            </div>
         </div>

      </main>

      {/* BOTTOM PANEL: Live Voice Response */}
      {logs.length > 0 && !isProcessing && (
         <motion.div 
           initial={{ opacity: 0, y: 50 }}
           animate={{ opacity: 1, y: 0 }}
           className="w-full bg-black/40 border-t border-white/10 p-6 flex items-center justify-center z-20"
         >
            <div className="max-w-4xl text-center space-y-2">
               <p className="text-xs text-neon-cyan font-mono uppercase tracking-widest">VoiceOS+ Response System</p>
               <p className="text-xl md:text-2xl font-medium text-white">"{logs[0].response}"</p>
            </div>
         </motion.div>
      )}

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
