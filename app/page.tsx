'use client';

import { useState, useEffect } from 'react';

type ConversionState = 'idle' | 'converting' | 'error' | 'success';

const artists = [
  '2PAC', 'BIGGIE', 'N.W.A', 'WU-TANG', 'SNOOP',
  'DR. DRE', 'ICE CUBE', 'EAZY-E', 'NAS', 'JAY-Z',
  'EMINEM', 'OUTKAST', 'TRIBE', 'DE LA SOUL',
  'PUBLIC ENEMY', 'RUN-DMC', 'BEASTIE', 'LL COOL J',
  'RAKIM', 'KRS-ONE', 'MOBB DEEP', 'BONE', 'METHOD',
  'REDMAN', 'BUSTA', 'MISSY', 'LIL KIM', 'FOXY',
  'BIG PUN', 'GURU', 'GANG STARR', 'PETE ROCK', 'PREMIER',
  'EPMD', 'UGK', 'SCARFACE', 'GETO BOYS', 'MOP',
];

const blockColors = [
  { bg: '#22d3ee', text: '#164e63', glow: 'rgba(34,211,238,0.6)' },
  { bg: '#ec4899', text: '#500724', glow: 'rgba(236,72,153,0.6)' },
  { bg: '#facc15', text: '#713f12', glow: 'rgba(250,204,21,0.6)' },
  { bg: '#4ade80', text: '#14532d', glow: 'rgba(74,222,128,0.6)' },
  { bg: '#a855f7', text: '#3b0764', glow: 'rgba(168,85,247,0.6)' },
  { bg: '#fb923c', text: '#7c2d12', glow: 'rgba(251,146,60,0.6)' },
  { bg: '#f87171', text: '#7f1d1d', glow: 'rgba(248,113,113,0.6)' },
];

interface FallingBlock {
  id: number;
  name: string;
  left: number;
  delay: number;
  duration: number;
  color: typeof blockColors[0];
}

export default function Home() {
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState<ConversionState>('idle');
  const [error, setError] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState('');
  const [blocks, setBlocks] = useState<FallingBlock[]>([]);
  const [conversionAvailable, setConversionAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/convert')
      .then((r) => r.json())
      .then((data) => setConversionAvailable(data.conversionAvailable === true))
      .catch(() => setConversionAvailable(false));
  }, []);

  useEffect(() => {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
    const count = isNarrow ? 20 : 40;
    const columns = isNarrow ? 6 : 10;
    const blockList: FallingBlock[] = [];
    for (let i = 0; i < count; i++) {
      const col = i % columns;
      blockList.push({
        id: i,
        name: artists[i % artists.length],
        left: (col * (100 / columns)) + (Math.random() * 1),
        delay: Math.floor(i / columns) * 4 + Math.random() * 3,
        duration: 15 + Math.random() * 10,
        color: blockColors[Math.floor(Math.random() * blockColors.length)],
      });
    }
    setBlocks(blockList);
  }, []);

  const handleConvert = async () => {
    if (!url.trim()) {
      setError('Please enter a YouTube URL');
      return;
    }

    setStatus('converting');
    setError('');
    setAudioUrl(null);

    try {
      const response = await fetch('/api/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Conversion failed');
      }

      const contentDisposition = response.headers.get('Content-Disposition');
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      const extractedFilename = filenameMatch ? filenameMatch[1] : 'audio.mp3';
      setFilename(extractedFilename);

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      setAudioUrl(objectUrl);
      setStatus('success');
    } catch (err: any) {
      setError(err.message || 'An error occurred');
      setStatus('error');
    }
  };

  const handleDownload = () => {
    if (!audioUrl) return;
    const a = document.createElement('a');
    a.href = audioUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleReset = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setUrl('');
    setStatus('idle');
    setError('');
    setAudioUrl(null);
    setFilename('');
  };

  return (
    <div
      className="min-h-screen relative overflow-hidden flex items-center justify-center px-3 py-4 sm:px-4"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-[#0f0f23] via-[#1a0a2e] to-[#000]" />
      
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {blocks.map((block) => (
          <div
            key={block.id}
            className="falling-block absolute font-bold select-none text-[9px] sm:text-[11px] px-1.5 py-0.5 sm:px-2.5 sm:py-1.5"
            style={{
              left: `${block.left}%`,
              animationDelay: `${block.delay}s`,
              animationDuration: `${block.duration}s`,
              fontFamily: 'var(--font-retro), monospace',
              letterSpacing: '1px',
              backgroundColor: block.color.bg,
              color: block.color.text,
              border: '3px solid',
              borderColor: 'rgba(255,255,255,0.4) transparent rgba(0,0,0,0.5) transparent',
              boxShadow: `inset -3px -3px 0 rgba(0,0,0,0.5), inset 3px 3px 0 rgba(255,255,255,0.3), 0 0 20px ${block.color.glow}, 0 4px 8px rgba(0,0,0,0.5)`,
            }}
          >
            {block.name}
          </div>
        ))}
      </div>
      
      <div className="absolute inset-0 opacity-10">
        <svg className="w-full h-full">
          <defs>
            <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
              <path d="M 60 0 L 0 0 0 60" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-black via-black/80 to-transparent" />

      <main className="relative z-10 w-full max-w-lg">
        <div className="relative">
          <div className="absolute -inset-1 bg-gradient-to-r from-pink-500 via-yellow-400 to-cyan-400 rounded-lg blur-md opacity-80" />
          
          <div className="relative bg-black/95 backdrop-blur-sm rounded-lg border-2 sm:border-4 border-pink-400 p-4 sm:p-6 md:p-8"
               style={{
                 boxShadow: '0 0 40px rgba(236,72,153,0.4), inset 0 0 0 2px rgba(255,255,255,0.1), inset -4px -4px 0 rgba(0,0,0,0.4), inset 4px 4px 0 rgba(255,255,255,0.15)'
               }}>
            <div className="absolute top-2 left-2 flex gap-1.5">
              <div className="w-3 h-3 bg-cyan-400"
                   style={{ boxShadow: '0 0 8px rgba(34,211,238,0.8)' }} />
              <div className="w-3 h-3 bg-yellow-400"
                   style={{ boxShadow: '0 0 8px rgba(250,204,21,0.8)' }} />
              <div className="w-3 h-3 bg-pink-500"
                   style={{ boxShadow: '0 0 8px rgba(236,72,153,0.8)' }} />
            </div>

            <div className="flex justify-center mb-3">
              <div className="px-4 py-1 bg-gradient-to-r from-cyan-400 via-pink-500 to-yellow-400"
                   style={{ fontFamily: 'var(--font-retro), monospace' }}>
                <span className="text-black text-xs tracking-wider font-bold">★★★ 8-BIT EDITION ★★★</span>
              </div>
            </div>

            <h1 className="text-lg md:text-xl font-bold text-center mb-2"
                style={{ 
                  fontFamily: 'var(--font-retro), monospace',
                  backgroundImage: 'linear-gradient(180deg, #fff 0%, #f472b6 50%, #c026d3 100%)',
                  backgroundClip: 'text',
                  WebkitBackgroundClip: 'text',
                  color: 'transparent',
                  textShadow: '0 4px 12px rgba(0,0,0,0.8)',
                  letterSpacing: '3px',
                }}>
              JAYDEN'S MP3ER
            </h1>
            <p className="text-center mb-6 text-pink-300 text-xs tracking-wider"
               style={{ fontFamily: 'var(--font-retro), monospace' }}>
              ▼ YOUTUBE TO MP3 ▼
            </p>

            {conversionAvailable === false && (
              <div className="mb-4 px-4 py-3 bg-amber-900/80 border-2 border-amber-500 text-amber-200 text-xs tracking-wider"
                   style={{ fontFamily: 'var(--font-retro), monospace' }}>
                ⚠ CONVERSION UNAVAILABLE ON THIS SERVER — yt-dlp and ffmpeg must be installed (e.g. run locally or on a VPS/Docker).
              </div>
            )}

            <div className="space-y-4">
              <div className="relative"
                   style={{
                     boxShadow: 'inset -3px -3px 0 rgba(0,0,0,0.5), inset 3px 3px 0 rgba(255,255,255,0.1), 0 4px 0 rgba(0,0,0,0.3)'
                   }}>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="PASTE YOUTUBE URL..."
                  className="w-full min-h-[48px] px-4 py-3 bg-[#0a0a1a] border-2 border-cyan-400 text-cyan-300 placeholder-cyan-600 focus:outline-none focus:border-pink-400 transition-all text-base sm:text-xs tracking-widest"
                  style={{ 
                    fontFamily: 'var(--font-retro), monospace',
                    boxShadow: 'inset -4px -4px 0 rgba(0,0,0,0.4), inset 4px 4px 0 rgba(255,255,255,0.05)'
                  }}
                  disabled={status === 'converting'}
                />
              </div>

              {error && (
                <div className="px-4 py-3 bg-red-900/80 border-2 border-red-400 text-red-300 text-xs tracking-wider"
                     style={{ 
                       fontFamily: 'var(--font-retro), monospace',
                       boxShadow: 'inset -3px -3px 0 rgba(0,0,0,0.4), inset 3px 3px 0 rgba(255,255,255,0.1)'
                     }}>
                  ⚠ ERROR: {error.toUpperCase()}
                </div>
              )}

              {status === 'idle' && (
                <button
                  onClick={handleConvert}
                  disabled={conversionAvailable === false}
                  className="w-full min-h-[48px] py-3 bg-gradient-to-b from-pink-500 to-pink-700 hover:from-pink-400 hover:to-pink-600 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-bold border-2 border-pink-300 transition-all text-xs tracking-widest active:translate-y-1"
                  style={{ 
                    fontFamily: 'var(--font-retro), monospace',
                    boxShadow: 'inset -4px -4px 0 rgba(0,0,0,0.4), inset 4px 4px 0 rgba(255,255,255,0.25), 0 6px 0 #831843, 0 8px 12px rgba(0,0,0,0.6)'
                  }}
                >
                  ▶▶ CONVERT TO MP3
                </button>
              )}

              {status === 'converting' && (
                <div className="flex items-center justify-center gap-3 py-3 bg-[#0a0a1a] border-2 border-yellow-400"
                     style={{
                       boxShadow: 'inset -3px -3px 0 rgba(0,0,0,0.4), inset 3px 3px 0 rgba(255,255,255,0.1), 0 4px 0 rgba(0,0,0,0.3)'
                     }}>
                  <div className="w-4 h-4 border-2 border-yellow-400 border-t-pink-500 rounded-full animate-spin" />
                  <span className="text-yellow-300 text-xs tracking-widest animate-pulse"
                        style={{ fontFamily: 'var(--font-retro), monospace' }}>
                    LOADING...
                  </span>
                </div>
              )}

              {status === 'success' && audioUrl && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 px-4 py-3 bg-green-900/80 border-2 border-green-400"
                       style={{
                         boxShadow: 'inset -3px -3px 0 rgba(0,0,0,0.4), inset 3px 3px 0 rgba(255,255,255,0.1)'
                       }}>
                    <span className="text-green-400 text-xl">★</span>
                    <span className="text-green-300 text-xs tracking-wider"
                          style={{ fontFamily: 'var(--font-retro), monospace' }}>
                      CONVERSION COMPLETE!
                    </span>
                  </div>
                  
                  <div className="bg-[#0a0a1a] border-2 border-purple-500 p-3"
                       style={{
                         boxShadow: 'inset -3px -3px 0 rgba(0,0,0,0.4), inset 3px 3px 0 rgba(255,255,255,0.1), 0 0 20px rgba(168,85,247,0.3)'
                       }}>
                    <audio controls className="w-full h-10" src={audioUrl}>
                      Your browser does not support the audio element.
                    </audio>
                  </div>

                  <p className="text-pink-300 text-xs text-center truncate tracking-wider"
                     style={{ fontFamily: 'var(--font-retro), monospace' }}>
                    📀 {filename}
                  </p>
                  
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={handleDownload}
                      className="flex-1 min-h-[48px] py-3 bg-gradient-to-b from-green-500 to-green-700 hover:from-green-400 hover:to-green-600 text-white font-bold border-2 border-green-300 transition-all text-xs tracking-widest active:translate-y-1"
                      style={{ 
                        fontFamily: 'var(--font-retro), monospace',
                        boxShadow: 'inset -4px -4px 0 rgba(0,0,0,0.4), inset 4px 4px 0 rgba(255,255,255,0.25), 0 6px 0 #14532d, 0 8px 12px rgba(0,0,0,0.6)'
                      }}
                    >
                      ⬇ DOWNLOAD MP3
                    </button>
                    <button
                      onClick={handleReset}
                      className="min-h-[48px] px-4 py-3 bg-gradient-to-b from-purple-500 to-purple-700 hover:from-purple-400 hover:to-purple-600 text-white font-bold border-2 border-purple-300 transition-all text-xs tracking-widest active:translate-y-1"
                      style={{ 
                        fontFamily: 'var(--font-retro), monospace',
                        boxShadow: 'inset -4px -4px 0 rgba(0,0,0,0.4), inset 4px 4px 0 rgba(255,255,255,0.25), 0 6px 0 #581c87, 0 8px 12px rgba(0,0,0,0.6)'
                      }}
                    >
                      NEW
                    </button>
                  </div>
                </div>
              )}

              {status === 'error' && (
                <button
                  onClick={handleReset}
                  className="w-full min-h-[48px] py-3 bg-gradient-to-b from-orange-500 to-orange-700 hover:from-orange-400 hover:to-orange-600 text-white font-bold border-2 border-orange-300 transition-all text-xs tracking-widest active:translate-y-1"
                  style={{ 
                    fontFamily: 'var(--font-retro), monospace',
                    boxShadow: 'inset -4px -4px 0 rgba(0,0,0,0.4), inset 4px 4px 0 rgba(255,255,255,0.25), 0 6px 0 #7c2d12, 0 8px 12px rgba(0,0,0,0.6)'
                  }}
                >
                  ↻ TRY AGAIN
                </button>
              )}
            </div>

            <div className="mt-6 pt-4 border-t-2 border-purple-500/30">
              <p className="text-center text-purple-400 text-xs tracking-wider"
                 style={{ fontFamily: 'var(--font-retro), monospace' }}>
                ★ PRESS START ★ 1985 ★
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
