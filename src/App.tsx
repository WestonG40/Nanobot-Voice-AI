import React, { useState, useCallback, useEffect, useRef } from 'react';
import { NanoBot } from './components/NanoBot';
import { connectToGeminiLive, LiveSession } from './services/geminiLiveService';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { Mic, MicOff, Power, Terminal, Cpu, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const sessionRef = useRef<LiveSession | null>(null);
  const { isRecording, startRecording, stopRecording } = useAudioRecorder();
  const { playChunk, stopAll } = useAudioPlayer();

  const handleConnect = async () => {
    if (isConnected) {
      sessionRef.current?.close();
      stopRecording();
      stopAll();
      setIsConnected(false);
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      const session = await connectToGeminiLive({
        onAudioData: (base64) => {
          setIsSpeaking(true);
          playChunk(base64);
          // Reset speaking state after a short delay if no more chunks come
          // In a real app, we'd track the audio buffer duration
        },
        onInterrupted: () => {
          stopAll();
          setIsSpeaking(false);
        },
        onTranscription: (text, isModel) => {
          console.log(`${isModel ? 'Bot' : 'User'}: ${text}`);
        },
        onError: (err) => {
          setError("Connection error. Please try again.");
          setIsConnecting(false);
          setIsConnected(false);
        },
        onOpen: () => {
          setIsConnecting(false);
          setIsConnected(true);
          // Start recording once connected
          startRecording((base64) => {
            session.sendRealtimeInput({
              media: { data: base64, mimeType: 'audio/pcm;rate=16000' }
            });
          });
        },
        onClose: () => {
          setIsConnected(false);
          setIsConnecting(false);
          stopRecording();
        }
      });
      sessionRef.current = session;
    } catch (err) {
      setError("Failed to initialize NanoBot.");
      setIsConnecting(false);
    }
  };

  // Simple heuristic for speaking state (reset if no audio for 500ms)
  useEffect(() => {
    if (isSpeaking) {
      const timeout = setTimeout(() => setIsSpeaking(false), 1000);
      return () => clearTimeout(timeout);
    }
  }, [isSpeaking]);

  return (
    <div className="min-h-screen bg-[#050505] text-emerald-500 font-sans selection:bg-emerald-500/30 overflow-hidden flex flex-col">
      {/* Header / HUD */}
      <header className="p-6 flex justify-between items-center border-b border-emerald-500/10 backdrop-blur-md bg-black/50 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
            <Cpu size={18} className="text-emerald-400" />
          </div>
          <div>
            <h1 className="text-sm font-mono font-bold tracking-widest uppercase">NanoBot v3.1</h1>
            <p className="text-[10px] opacity-50 font-mono">SYSTEM STATUS: {isConnected ? 'ONLINE' : 'OFFLINE'}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-6 text-[10px] font-mono uppercase tracking-tighter opacity-70">
          <div className="flex items-center gap-2">
            <Activity size={12} />
            <span>Neural Link: {isConnected ? 'Active' : 'Standby'}</span>
          </div>
          <div className="flex items-center gap-2">
            <Terminal size={12} />
            <span>Core: Gemini 3 Flash</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 relative flex flex-col items-center justify-center p-4">
        {/* Background Grid */}
        <div className="absolute inset-0 opacity-10 pointer-events-none" 
             style={{ backgroundImage: 'radial-gradient(circle, #10b981 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute top-8 bg-red-500/10 border border-red-500/50 text-red-400 px-4 py-2 rounded-md text-xs font-mono"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative z-10 flex flex-col items-center gap-16">
          <NanoBot 
            isListening={isConnected && isRecording} 
            isSpeaking={isSpeaking} 
            isConnecting={isConnecting} 
          />

          <div className="flex flex-col items-center gap-4">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleConnect}
              disabled={isConnecting}
              className={`group relative flex items-center justify-center w-20 h-20 rounded-full border-2 transition-all duration-500 ${
                isConnected 
                  ? 'border-red-500/50 bg-red-500/5 text-red-500' 
                  : 'border-emerald-500/50 bg-emerald-500/5 text-emerald-500'
              } ${isConnecting ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
            >
              <div className={`absolute inset-0 rounded-full blur-md opacity-0 group-hover:opacity-40 transition-opacity duration-500 ${
                isConnected ? 'bg-red-500' : 'bg-emerald-500'
              }`} />
              {isConnecting ? (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                >
                  <Power size={32} />
                </motion.div>
              ) : isConnected ? (
                <MicOff size={32} />
              ) : (
                <Mic size={32} />
              )}
            </motion.button>
            <p className="text-[10px] font-mono uppercase tracking-[0.3em] opacity-50">
              {isConnecting ? "Establishing Link" : isConnected ? "Tap to Disconnect" : "Tap to Initialize"}
            </p>
          </div>
        </div>

        {/* Decorative Side Elements */}
        <div className="absolute left-8 bottom-8 hidden lg:block">
          <div className="space-y-2 opacity-30 font-mono text-[9px]">
            <p className="text-emerald-400">0x4F2A // MEMORY_ALLOC</p>
            <p>0x91B3 // BUFFER_SYNC</p>
            <p>0xCC12 // LATENCY_LOW</p>
            <div className="w-32 h-1 bg-emerald-500/20 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-emerald-500"
                animate={{ width: isConnected ? "80%" : "10%" }}
              />
            </div>
          </div>
        </div>

        <div className="absolute right-8 bottom-8 hidden lg:block text-right">
          <div className="space-y-1 opacity-30 font-mono text-[9px]">
            <p>ENCRYPTION: AES-256</p>
            <p>PROTOCOL: WEBSOCKET_LIVE</p>
            <p>MODALITY: AUDIO_NATIVE</p>
          </div>
        </div>
      </main>

      {/* Footer / Info */}
      <footer className="p-6 border-t border-emerald-500/10 flex justify-center">
        <p className="text-[9px] font-mono opacity-40 uppercase tracking-widest">
          &copy; 2026 NanoBot Systems // Powered by Google Gemini
        </p>
      </footer>
    </div>
  );
}
