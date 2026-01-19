
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Message, Role, EmotionHeatmap, ThumbnailCandidate, AnalysisResult, AppSettings, CutSegment, GlobalMetadata } from './types';
import { GeminiService } from './services/geminiService';
import { analyzeEmotion } from './lib/ai';
import { PlusIcon, SendIcon, MenuIcon, UserIcon, BotIcon, TrashIcon } from './components/Icons';
import { GoogleGenAI, Modality, LiveServerMessage, Blob } from '@google/genai';

// Helper functions for Live API implementation
function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function createBlob(data: Float32Array): Blob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

const App: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [view, setView] = useState<'dashboard' | 'director' | 'settings'>('dashboard');
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('king_v2_settings');
    return saved ? JSON.parse(saved) : {
      externalApiKey: '',
      analysisMode: 'precision',
      neuralProvider: 'king Brain V1'
    };
  });

  const [urlInput, setUrlInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [videoUrl, setVideoUrl] = useState('https://www.youtube.com/embed/PjG8BfNq9T8');
  
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [adviceHistory, setAdviceHistory] = useState<string>("");

  // Live Director Mode States
  const [isDirecting, setIsDirecting] = useState(false);
  const [liveAdvice, setLiveAdvice] = useState<string>("Standby for Live Direction...");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const frameIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    localStorage.setItem('king_v2_settings', JSON.stringify(settings));
  }, [settings]);

  const runAnalysis = async (url: string, context: string) => {
    setIsLoading(true);
    // Extract video ID from URL if it's a YouTube link to update preview
    const ytMatch = url.match(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com|youtu\.be)\/(?:watch\?v=)?(.+)/);
    if (ytMatch && ytMatch[1]) {
      setVideoUrl(`https://www.youtube.com/embed/${ytMatch[1]}`);
    }

    const combinedContext = `Video URL: ${url}. Instructions: ${context}`;
    const result = await analyzeEmotion(combinedContext, settings.externalApiKey);
    if (result) {
      setAnalysis(result);
      setAdviceHistory(result.advice);
    }
    setIsLoading(false);
  };

  const handleCommand = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!urlInput.trim() && !chatInput.trim()) || isLoading) return;
    const url = urlInput;
    const chat = chatInput;
    // We don't clear the URL automatically so users can refine instructions for the same video
    setChatInput('');
    await runAnalysis(url, chat);
  };

  const startDirectorMode = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert("Media devices not supported in this environment.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480 }, 
        audio: true 
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setIsDirecting(true);

      const ai = new GoogleGenAI({ apiKey: settings.externalApiKey || process.env.API_KEY || "" });
      
      const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = inputAudioContext;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            console.log("king Live Uplink established.");
            setLiveAdvice("Neural Link Established. king is watching...");

            // Stream audio
            const source = inputAudioContext.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContext.destination);

            // Stream video frames (1 frame per second for context)
            frameIntervalRef.current = window.setInterval(() => {
              if (!videoRef.current) return;
              const canvas = canvasRef.current;
              const ctx = canvas.getContext('2d');
              if (ctx && videoRef.current.videoWidth > 0) {
                canvas.width = 320; // Lower res for efficiency
                canvas.height = 240;
                ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(async (blob) => {
                  if (blob) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      const base64Data = (reader.result as string).split(',')[1];
                      sessionPromise.then((session) => {
                        session.sendRealtimeInput({
                          media: { data: base64Data, mimeType: 'image/jpeg' }
                        });
                      });
                    };
                    reader.readAsDataURL(blob);
                  }
                }, 'image/jpeg', 0.5);
              }
            }, 1000);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.outputTranscription) {
              setLiveAdvice(message.serverContent.outputTranscription.text);
            }
          },
          onclose: () => stopDirectorMode(),
          onerror: (e) => {
            console.error("Live API Error:", e);
            setLiveAdvice("Connection Interrupted.");
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          systemInstruction: "You are the king Real-time Director. You are watching and listening to the user record a YouTube video. Provide short, punchy, high-impact advice. Tell them when to smile, when to speed up, or when to show more energy. Be like a world-class producer. Respond in the user's detected language."
        }
      });

    } catch (err: any) {
      console.error("Camera access error:", err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        alert("Camera/Microphone access denied. Please check your browser permissions and ensure this page is served over HTTPS.");
      } else {
        alert(`Error accessing media: ${err.message}`);
      }
      setIsDirecting(false);
    }
  };

  const stopDirectorMode = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (frameIntervalRef.current) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    setIsDirecting(false);
    setLiveAdvice("Session Terminated.");
  };

  const changeLanguage = (lng: string) => {
    i18n.changeLanguage(lng);
  };

  const EmotionTimeline = useMemo(() => {
    if (!analysis) return null;
    const width = 1200;
    const height = 180;
    const data = analysis.timeline;
    
    const getPoints = (key: 'happy' | 'surprise' | 'bored') => {
      return data.map((d, i) => ({
        x: (i / (data.length - 1)) * width,
        y: height - (d[key] / 100) * height
      }));
    };

    const renderPath = (key: 'happy' | 'surprise' | 'bored', color: string) => {
      const points = getPoints(key);
      const d = `M ${points[0].x},${points[0].y} ` + points.slice(1).map(p => `L ${p.x},${p.y}`).join(' ');
      return <path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" className="transition-all duration-1000" />;
    };

    return (
      <div className="w-full bg-black/40 rounded-card p-6 gold-border relative overflow-hidden group">
        <div className="flex justify-between items-center mb-4">
          <div className="flex flex-col">
            <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-[#D4AF37]">{t('dashboard.emotion_heatmap')}</h3>
            <span className="text-[8px] text-[#444] font-bold mt-1 uppercase">Sovereign Sentiment Matrix</span>
          </div>
          <div className="flex gap-4 text-[8px] font-bold uppercase tracking-widest">
            <span className="flex items-center gap-1 text-green-400">● {t('dashboard.happy')}</span>
            <span className="flex items-center gap-1 text-orange-400">● {t('dashboard.surprise')}</span>
            <span className="flex items-center gap-1 text-blue-400">● {t('dashboard.bored')}</span>
          </div>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32 overflow-visible">
          {renderPath('happy', '#4ade80')}
          {renderPath('surprise', '#fb923c')}
          {renderPath('bored', '#60a5fa')}
          {analysis.alerts.map((alert, i) => (
            <g key={i} transform={`translate(${(alert.timestamp / (data.length - 1)) * width}, 0)`}>
              <line y1="0" y2={height} stroke="red" strokeWidth="1" strokeDasharray="4" />
              <circle cx="0" cy="10" r="4" fill="red" className="animate-pulse" />
              <text x="5" y="15" fill="red" fontSize="10" fontWeight="black" className="uppercase">{t('dashboard.retention_risk')}</text>
            </g>
          ))}
        </svg>
        <div className="mt-4 flex justify-between">
           <button className="px-4 py-2 bg-red-500/10 border border-red-500/30 text-red-500 text-[9px] font-black uppercase rounded-luxury hover:bg-red-500/20 transition-all">
             {t('dashboard.autocut_btn')}
           </button>
        </div>
      </div>
    );
  }, [analysis, t]);

  const ViralSimulator = useMemo(() => {
    if (!analysis) return null;
    return (
      <div className="rounded-card bg-black/60 p-8 neon-border shadow-2xl space-y-6">
        <div className="flex justify-between items-center">
          <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-[#00D1FF]">{t('dashboard.viral_simulator')}</h3>
          <span className="text-[10px] font-bold text-[#00D1FF] animate-pulse">SIMULATING 1,000 VIEWERS...</span>
        </div>
        <div className="grid grid-cols-2 gap-8">
           <div className="flex flex-col">
              <span className="text-[9px] text-[#444] font-black uppercase tracking-widest mb-1">{t('dashboard.viral_prob')}</span>
              <span className="text-4xl font-black text-[#00D1FF]">{analysis.viralProbability}%</span>
           </div>
           <div className="flex flex-col">
              <span className="text-[9px] text-[#444] font-black uppercase tracking-widest mb-1">Algorithmic Reach</span>
              <span className="text-4xl font-black gold-text">{analysis.viralScore}k+</span>
           </div>
        </div>
        <div className="h-2 w-full bg-[#111] rounded-full overflow-hidden">
           <div className="h-full bg-gradient-to-r from-[#00D1FF] to-[#005669] transition-all duration-2000" style={{ width: `${analysis.viralProbability}%` }}></div>
        </div>
      </div>
    );
  }, [analysis, t]);

  const GlobalExpansion = useMemo(() => {
    if (!analysis) return null;
    return (
      <div className="rounded-card glass p-8 border border-[#D4AF3730] shadow-xl">
        <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-[#D4AF37] mb-6">{t('dashboard.global_strategy')}</h3>
        <div className="space-y-4">
           {analysis.globalStrategy.map((strat, i) => (
             <div key={i} className="p-4 bg-black/40 rounded-xl border border-[#ffffff05] hover:border-[#D4AF3720] transition-all group">
                <div className="flex justify-between items-center mb-2">
                   <span className="text-[10px] font-black text-[#D4AF37] uppercase">{strat.language}</span>
                   <button className="text-[8px] text-[#444] uppercase font-bold group-hover:text-white transition-colors">Copy Assets</button>
                </div>
                <h4 className="text-xs font-bold text-white mb-1">{strat.title}</h4>
                <p className="text-[10px] text-[#555] line-clamp-2">{strat.description}</p>
             </div>
           ))}
        </div>
      </div>
    );
  }, [analysis, t]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#050505] text-white">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 glass transition-all duration-700 ease-in-out md:relative md:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-full flex-col p-8">
          <div className="mb-12">
            <h1 className="king-text text-5xl font-bold tracking-tight gold-text">{t('sidebar.title')}</h1>
            <p className="text-[9px] uppercase tracking-[0.6em] text-[#444] mt-2 font-black">{t('sidebar.subtitle')}</p>
          </div>

          <nav className="space-y-3">
            {[
              { id: 'dashboard', label: t('sidebar.master_console') },
              { id: 'director', label: t('sidebar.director_mode') },
              { id: 'settings', label: t('sidebar.neural_uplink') }
            ].map(item => (
              <button 
                key={item.id}
                onClick={() => setView(item.id as any)}
                className={`w-full text-left rounded-luxury px-6 py-4 text-[10px] font-black uppercase tracking-widest transition-all ${view === item.id ? 'bg-[#D4AF3715] text-[#D4AF37] border border-[#D4AF3740]' : 'text-[#444] hover:text-[#D4AF37]'}`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="mt-auto space-y-4 pt-8 border-t border-[#ffffff05]">
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-full border border-[#D4AF3740] bg-black flex items-center justify-center text-[#D4AF37] shadow-xl">
                <UserIcon />
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-black uppercase tracking-widest text-[#222]">{t('sidebar.access_level')}</span>
                <span className="text-[10px] font-bold text-white">{t('sidebar.sovereign_owner')}</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <main className="relative flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-24 items-center gap-8 border-b border-[#ffffff05] px-8 md:px-16 z-20 backdrop-blur-xl">
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="md:hidden text-[#D4AF37]"><MenuIcon /></button>
          <div className="flex-1">
            <h2 className="king-text text-2xl font-bold tracking-tight uppercase">
              {view === 'dashboard' ? t('header.performance_matrix') : view === 'director' ? t('director.title') : t('header.neural_settings')}
            </h2>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex gap-1">
              {['en', 'ja'].map((lng) => (
                <button key={lng} onClick={() => changeLanguage(lng)} className={`text-[9px] font-black uppercase px-2 py-1 rounded border transition-all ${i18n.language.startsWith(lng) ? 'border-[#D4AF37] text-[#D4AF37]' : 'border-transparent text-[#222]'}`}>{lng}</button>
              ))}
            </div>
            <div className="hidden md:flex flex-col items-end">
               <span className="text-[8px] font-black uppercase tracking-[0.4em] text-[#444]">{t('header.neural_engine')}</span>
               <span className="text-[10px] font-bold text-[#D4AF37]">{settings.neuralProvider}</span>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 md:p-10 custom-scrollbar">
          {view === 'dashboard' ? (
            <div className="mx-auto max-w-full space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-8 space-y-6">
                   <div className="aspect-video w-full rounded-card overflow-hidden border border-[#D4AF3720] bg-black shadow-2xl">
                      <iframe className="w-full h-full" src={videoUrl} frameBorder="0" allowFullScreen></iframe>
                   </div>
                   {EmotionTimeline}
                   {ViralSimulator}
                   
                   <div className="pt-4">
                      <form onSubmit={handleCommand} className="flex flex-col gap-4">
                        {/* URL Input */}
                        <div className="relative group overflow-hidden rounded-luxury border border-[#D4AF3720] bg-black px-8 py-4 focus-within:border-[#D4AF3780] shadow-xl transition-all">
                           <input
                             type="text"
                             value={urlInput}
                             onChange={(e) => setUrlInput(e.target.value)}
                             placeholder={t('dashboard.url_placeholder')}
                             className="w-full bg-transparent text-xs uppercase font-black tracking-[0.1em] outline-none placeholder:text-[#111] text-[#D4AF37]"
                           />
                        </div>
                        {/* Chat / Command Input */}
                        <div className="relative group overflow-hidden rounded-luxury border border-[#D4AF3720] bg-black px-8 py-4 focus-within:border-[#D4AF3780] shadow-xl transition-all flex items-center gap-4">
                           <textarea
                             value={chatInput}
                             onChange={(e) => setChatInput(e.target.value)}
                             onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleCommand())}
                             placeholder={t('dashboard.chat_placeholder')}
                             className="w-full resize-none bg-transparent text-xs uppercase font-black tracking-[0.1em] outline-none placeholder:text-[#111] text-[#D4AF37]"
                             rows={1}
                           />
                           <button disabled={isLoading} className="h-10 w-10 shrink-0 rounded-full bg-[#D4AF37] text-black flex items-center justify-center hover:scale-110 transition-transform">
                             {isLoading ? <div className="h-4 w-4 animate-spin border-2 border-black border-t-transparent rounded-full" /> : <SendIcon />}
                           </button>
                        </div>
                      </form>
                   </div>
                </div>

                <div className="lg:col-span-4 space-y-6">
                   <div className="rounded-card glass p-8 border border-[#D4AF3730] h-[350px] overflow-y-auto">
                      <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-[#D4AF37] mb-6 flex items-center gap-2"><BotIcon /> {t('dashboard.director_insight')}</h3>
                      <div className="text-sm leading-relaxed text-[#888] font-medium italic">{isLoading ? t('dashboard.consulting') : adviceHistory || t('dashboard.waiting')}</div>
                   </div>
                   {GlobalExpansion}
                </div>
              </div>
            </div>
          ) : view === 'director' ? (
            <div className="mx-auto max-w-5xl space-y-10">
               <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                  <div className="space-y-6">
                     <div className="aspect-video w-full rounded-card overflow-hidden border-2 border-[#D4AF3750] bg-black shadow-2xl relative">
                        <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
                        <div className="absolute top-6 left-6 flex items-center gap-2 px-3 py-1 bg-black/60 rounded-full border border-red-500/50">
                           <div className={`w-2 h-2 rounded-full ${isDirecting ? 'bg-red-500 animate-pulse' : 'bg-gray-500'}`} />
                           <span className="text-[8px] font-black uppercase text-white tracking-widest">{isDirecting ? t('director.status_active') : t('director.status_idle')}</span>
                        </div>
                     </div>
                     <div className="flex justify-center gap-6">
                        {!isDirecting ? (
                          <button onClick={startDirectorMode} className="animate-flow px-10 py-5 rounded-luxury text-black text-[10px] font-black uppercase tracking-[0.3em] shadow-2xl">
                            {t('director.start_btn')}
                          </button>
                        ) : (
                          <button onClick={stopDirectorMode} className="bg-red-600 px-10 py-5 rounded-luxury text-white text-[10px] font-black uppercase tracking-[0.3em] shadow-2xl">
                            {t('director.stop_btn')}
                          </button>
                        )}
                     </div>
                  </div>

                  <div className="rounded-card glass p-10 border border-[#D4AF3730] flex flex-col min-h-[400px]">
                     <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-[#D4AF37] mb-10">Real-Time Direction Loop</h3>
                     <div className="flex-1 flex items-center justify-center text-center">
                        <p className="king-text text-3xl font-bold leading-tight gold-text">
                           "{liveAdvice}"
                        </p>
                     </div>
                     <div className="mt-10 pt-6 border-t border-[#ffffff05] flex justify-between items-center">
                        <span className="text-[8px] font-black text-[#444] uppercase tracking-widest">Neural Latency: Live Uplink</span>
                        <div className="flex gap-1">
                           {[1, 2, 3, 4, 5].map(i => <div key={i} className="w-1 h-4 bg-[#D4AF3730] rounded-full animate-bounce" style={{ animationDelay: `${i * 0.1}s` }} />)}
                        </div>
                     </div>
                  </div>
               </div>
            </div>
          ) : (
            <div className="mx-auto max-w-4xl">
               <div className="rounded-card glass p-12 gold-border shadow-2xl space-y-10">
                  <div className="text-center">
                    <h3 className="king-text text-4xl font-bold mb-2">{t('settings.title')}</h3>
                    <p className="text-[10px] uppercase tracking-[0.5em] text-[#444] font-black">{t('settings.subtitle')}</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                     <div className="space-y-4">
                        <label className="text-[10px] font-black uppercase tracking-widest text-[#D4AF37]">{t('settings.core_uplink')}</label>
                        <select className="w-full bg-black border border-[#ffffff10] rounded-luxury px-8 py-5 text-xs text-[#D4AF37] outline-none">
                           <option>king Brain V1 (Sovereign)</option>
                           <option>Billionaire Ultra Core</option>
                        </select>
                     </div>
                     <div className="space-y-4">
                        <label className="text-[10px] font-black uppercase tracking-widest text-[#D4AF37]">{t('settings.access_token')}</label>
                        <input type="password" value={settings.externalApiKey} onChange={e => setSettings({...settings, externalApiKey: e.target.value})} className="w-full bg-black border border-[#ffffff10] rounded-luxury px-8 py-5 text-xs outline-none text-[#D4AF37]" placeholder={t('settings.token_placeholder')} />
                     </div>
                  </div>
                  <button onClick={() => setView('dashboard')} className="w-full animate-flow py-6 rounded-luxury text-black text-[10px] font-black uppercase tracking-[0.4em]">{t('settings.sync_btn')}</button>
               </div>
            </div>
          )}
        </div>

        <footer className="px-12 py-6 border-t border-[#ffffff05] flex justify-between items-center">
           <span className="text-[8px] font-black uppercase tracking-[0.6em] text-[#111]">{t('footer.env')}</span>
           <span className="text-[8px] font-black uppercase tracking-[0.6em] text-[#111]">v2.5.1_sovereign_edition</span>
        </footer>
      </main>
      {isSidebarOpen && <div onClick={() => setIsSidebarOpen(false)} className="fixed inset-0 z-40 bg-black/98 md:hidden" />}
    </div>
  );
};

export default App;
