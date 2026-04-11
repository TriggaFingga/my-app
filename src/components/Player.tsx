import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, MapPin, Radio, Info, Activity } from 'lucide-react';
import { Station } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface PlayerProps {
  station: Station | null;
  autoplaySignal?: number;
  onPlaybackError?: (station: Station) => void;
}

export default function Player({ station, autoplaySignal = 0, onPlaybackError }: PlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  const ensureAudioGraph = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext();
    }

    if (!gainNodeRef.current) {
      gainNodeRef.current = audioContextRef.current.createGain();
      gainNodeRef.current.connect(audioContextRef.current.destination);
    }

    if (!sourceNodeRef.current) {
      sourceNodeRef.current = audioContextRef.current.createMediaElementSource(audio);
      sourceNodeRef.current.connect(gainNodeRef.current);
    }

    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume();
    }
  };

  useEffect(() => {
    if (station && isPlaying) {
      if (audioRef.current) {
        audioRef.current.src = station.streamUrl;
        audioRef.current.play().catch(err => {
          console.error("Playback failed:", err);
          setIsPlaying(false);
          onPlaybackError?.(station);
        });
      }
    } else if (!isPlaying && audioRef.current) {
      audioRef.current.pause();
    }
  }, [station, isPlaying]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = isMuted;
    }

    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    const mediaSession = navigator.mediaSession;

    if (!station) {
      mediaSession.metadata = new MediaMetadata({
        title: 'World Radio Slices',
        artist: 'Global Frequency Explorer',
      });
      return;
    }

    mediaSession.metadata = new MediaMetadata({
      title: station.name,
      artist: `${station.location} • ${station.country}`,
      album: 'World Radio Slices',
    });

    mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [station, isPlaying]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    const mediaSession = navigator.mediaSession;
    mediaSession.setActionHandler('play', () => setIsPlaying(true));
    mediaSession.setActionHandler('pause', () => setIsPlaying(false));
    mediaSession.setActionHandler('stop', () => setIsPlaying(false));
  }, []);

  useEffect(() => {
    if (station) {
      setIsPlaying(true);
    }
  }, [autoplaySignal, station]);

  const togglePlay = () => {
    if (!station) return;
    void ensureAudioGraph();
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    setIsMuted((prev) => !prev);
  };

  return (
    <div className="w-full h-full flex flex-col gap-5 sm:gap-8 p-5 sm:p-8 lg:p-10 bg-white/[0.03] backdrop-blur-2xl border border-white/5 rounded-[1.75rem] sm:rounded-[2.5rem] shadow-2xl relative overflow-hidden">
      {/* Background Glows */}
      <div className="absolute -top-32 -right-32 w-80 h-80 bg-orange-500/[0.07] blur-[120px] rounded-full" />
      <div className="absolute -bottom-32 -left-32 w-80 h-80 bg-blue-500/[0.07] blur-[120px] rounded-full" />

      <div className="flex-1 flex flex-col justify-center gap-10 relative z-10">
        <AnimatePresence mode="wait">
          {station ? (
            <motion.div
              key={station.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="space-y-8"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-orange-500">
                  <Activity size={14} className={cn(isPlaying && "animate-pulse")} />
                  <span className="text-[9px] font-mono uppercase tracking-[0.4em] font-bold">Signal Active</span>
                </div>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light tracking-tight text-white leading-tight">{station.name}</h2>
                <div className="flex items-center gap-2 text-white/30 font-mono text-[10px] uppercase tracking-widest">
                  <MapPin size={12} className="text-white/20" />
                  <span>{station.location} // {station.country}</span>
                </div>
              </div>

              <div className="p-6 bg-white/[0.02] rounded-3xl border border-white/5 space-y-3">
                <div className="flex items-center gap-2 text-white/20">
                  <Info size={12} />
                  <span className="text-[9px] uppercase tracking-[0.2em] font-bold">Transmission Details</span>
                </div>
                <p className="text-sm text-white/60 leading-relaxed font-serif italic">
                  {station.description}
                </p>
                <div className="pt-3">
                  <span className="px-3 py-1 rounded-full bg-white/5 text-[9px] text-white/40 uppercase tracking-[0.2em] font-bold border border-white/5">
                    {station.genre}
                  </span>
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center space-y-6 py-16">
              <div className="w-20 h-20 rounded-full bg-white/[0.02] flex items-center justify-center border border-white/5 shadow-inner">
                <Radio size={36} className="text-white/10" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-light text-white/30">Awaiting Signal</h3>
                <p className="text-[9px] text-white/10 font-mono uppercase tracking-[0.5em]">Select a coordinate on the globe</p>
              </div>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Controls Section */}
      <div className="space-y-8 relative z-10">
        <div className="flex items-center gap-8">
          <button
            onClick={togglePlay}
            disabled={!station}
            className={cn(
              "w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center transition-all duration-500",
              station 
                ? "bg-white text-black hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(255,255,255,0.2)]" 
                : "bg-white/[0.02] text-white/10 cursor-not-allowed border border-white/5"
            )}
          >
            {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" className="ml-1" />}
          </button>

          <div className="flex-1 space-y-3">
            <div className="flex items-center justify-between text-[9px] font-mono text-white/20 uppercase tracking-[0.3em] font-bold">
              <span>Output Gain</span>
              <span>{isMuted ? 'Muted' : `${Math.round(volume * 100)}%`}</span>
            </div>
            <div className="relative group">
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={(e) => {
                  const nextVolume = parseFloat(e.target.value);
                  setVolume(nextVolume);
                  void ensureAudioGraph();
                  if (nextVolume > 0 && isMuted) {
                    setIsMuted(false);
                  }
                }}
                className="w-full h-1 bg-white/5 rounded-full appearance-none cursor-pointer accent-white hover:accent-orange-500 transition-all"
              />
            </div>
          </div>

          <button
            onClick={toggleMute}
            disabled={!station}
            className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center border transition-all",
              station
                ? isMuted
                  ? "bg-orange-500/15 text-orange-300 border-orange-400/50"
                  : "bg-white/[0.02] text-white/20 border-white/5 hover:bg-white/[0.08]"
                : "bg-white/[0.02] text-white/10 border-white/5 cursor-not-allowed",
            )}
          >
            <Volume2 size={20} />
          </button>
        </div>

        {/* System Status */}
        <div className="pt-8 border-t border-white/5 flex items-center justify-between text-[8px] font-mono text-white/10 uppercase tracking-[0.4em] font-bold">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2">
              <div className={cn("w-1 h-1 rounded-full", isPlaying ? "bg-green-500 shadow-[0_0_8px_#22c55e]" : "bg-white/10")} />
              {isPlaying ? "Streaming" : "Standby"}
            </span>
            <div className="w-px h-2 bg-white/5" />
            <span>HQ Audio / 128kbps</span>
          </div>
          <span>v1.2.0</span>
        </div>
      </div>

      <audio ref={audioRef} hidden playsInline />
    </div>
  );
}
