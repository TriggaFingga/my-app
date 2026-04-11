import React, { useEffect, useState } from 'react';
import WorldMap from './components/WorldMap';
import Player from './components/Player';
import { Station } from './types';
import { STATIONS } from './data/stations';
import { Radio, Search, Menu, X, Globe, Shuffle } from 'lucide-react';
import { cn } from './lib/utils';
import { motion, AnimatePresence } from 'motion/react';

type StationCheck = {
  id: string;
  name: string;
  location: string;
  isOnAir: boolean;
  stationTime: string;
  taiwanTime: string;
};

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function formatTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function isWithinWindow(current: string, start: string, end: string): boolean {
  const currentMinutes = toMinutes(current);
  const startMinutes = toMinutes(start);
  const endMinutes = toMinutes(end);

  if (startMinutes <= endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  }

  return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
}

function getStationLiveStatus(station: Station) {
  const now = new Date();
  const stationNow = formatTime(now, station.timezone);
  const withinSchedule = isWithinWindow(
    stationNow,
    station.broadcastWindow.start,
    station.broadcastWindow.end,
  );

  return {
    stationNow,
    isLive: station.isPlayable && withinSchedule,
  };
}

export default function App() {
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);
  const [stations, setStations] = useState<Station[]>(STATIONS);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [stationChecks, setStationChecks] = useState<StationCheck[]>([]);
  const [checkTimestamp, setCheckTimestamp] = useState<string>('');
  const [autoplaySignal, setAutoplaySignal] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [recentStationIds, setRecentStationIds] = useState<string[]>([]);
  const [strictStationIds, setStrictStationIds] = useState<Set<string>>(new Set());
  const [failedStationUntil, setFailedStationUntil] = useState<Record<string, number>>({});
  const [isProbing, setIsProbing] = useState(false);

  useEffect(() => {
    const loadStations = async () => {
      try {
        const response = await fetch('/api/stations?mode=both&limit=180');
        const payload = await response.json();
        if (!response.ok) {
          return;
        }
        const strictList = Array.isArray(payload?.strict) ? payload.strict : [];
        const extendedList = Array.isArray(payload?.extended) ? payload.extended : [];
        const baseList = extendedList.length > 0 ? extendedList : Array.isArray(payload?.data) ? payload.data : [];
        if (baseList.length === 0) return;

        const strictIds = new Set<string>(strictList.map((station: Station) => station.id));
        setStrictStationIds(strictIds);
        setStations(
          baseList.map((station: Station) => ({
            ...station,
            isPlayable: strictIds.has(station.id),
          })),
        );
      } catch (_error) {
        // Keep local fallback stations if API fails.
      }
    };

    loadStations();
    const timer = setInterval(loadStations, 30_000);
    return () => clearInterval(timer);
  }, []);

  const startPlayback = (station: Station) => {
    const cooldownUntil = failedStationUntil[station.id] || 0;
    if (cooldownUntil > Date.now()) {
      setPlaybackError(`"${station.name}" is temporarily skipped due to recent playback failures.`);
      return;
    }
    setSelectedStation(station);
    setPlaybackError(null);
    setAutoplaySignal((prev) => prev + 1);
  };

  const handleSelectStation = async (station: Station) => {
    const isStrict = strictStationIds.has(station.id) || strictStationIds.size === 0;
    if (isStrict) {
      startPlayback(station);
      return;
    }

    setIsProbing(true);
    setPlaybackError(`Checking "${station.name}" stream...`);
    try {
      const response = await fetch('/api/stations/probe', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({url: station.streamUrl}),
      });
      const result = await response.json();
      if (result?.ok) {
        startPlayback(station);
      } else {
        setPlaybackError(`"${station.name}" is currently unavailable.`);
      }
    } catch (_error) {
      setPlaybackError(`"${station.name}" probe failed. Please try another station.`);
    } finally {
      setIsProbing(false);
    }
  };

  const getStablePlayablePool = (excludeIds: string[] = []) => {
    const now = Date.now();
    return stations.filter((station) => {
      const inStrict = strictStationIds.has(station.id) || station.isPlayable;
      const notExcluded = !excludeIds.includes(station.id);
      const notInCooldown = (failedStationUntil[station.id] || 0) <= now;
      return inStrict && notExcluded && notInCooldown;
    });
  };

  const handleNotionSearch = async () => {
    const query = searchQuery.trim();
    if (!query) return;

    setIsSearching(true);
    setSearchError(null);
    try {
      const response = await fetch('/api/notion/search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({query, page_size: 5}),
      });
      const payload = await response.json();
      if (!response.ok) {
        setSearchResults([]);
        setSearchError(payload?.error || 'Search failed');
        return;
      }

      const results = Array.isArray(payload?.data?.results) ? payload.data.results : [];
      setSearchResults(results);
    } catch (_error) {
      setSearchResults([]);
      setSearchError('Search failed');
    } finally {
      setIsSearching(false);
    }
  };

  const handleCheckOnAirStations = () => {
    const now = new Date();
    const taiwanNow = formatTime(now, 'Asia/Taipei');

    const checks = stations.map((station) => {
      const stationNow = formatTime(now, station.timezone);
      const onAir = isWithinWindow(
        stationNow,
        station.broadcastWindow.start,
        station.broadcastWindow.end,
      );

      return {
        id: station.id,
        name: station.name,
        location: station.location,
        isOnAir: onAir && station.isPlayable,
        stationTime: stationNow,
        taiwanTime: taiwanNow,
      };
    });

    setCheckTimestamp(taiwanNow);
    setStationChecks(checks);
  };

  const handleRandomStationPlay = () => {
    const stablePool = getStablePlayablePool();
    const extendedPool = stations.filter((station) => !recentStationIds.includes(station.id));
    const fallbackPool = extendedPool.length > 0 ? extendedPool : stations;

    const pool = stablePool.length > 0 ? stablePool : fallbackPool;
    if (pool.length === 0) {
      const localFallback = STATIONS[Math.floor(Math.random() * STATIONS.length)];
      void handleSelectStation(localFallback);
      return;
    }

    const index = Math.floor(Math.random() * pool.length);
    const next = pool[index];
    setRecentStationIds((prev) => [next.id, ...prev].slice(0, 8));
    void handleSelectStation(next);
  };

  const handlePlaybackError = (failedStation: Station) => {
    const cooldownUntil = Date.now() + 5 * 60 * 1000;
    setFailedStationUntil((prev) => ({
      ...prev,
      [failedStation.id]: cooldownUntil,
    }));

    const fallbackPool = getStablePlayablePool([failedStation.id]);
    const fallback = fallbackPool.length > 0
      ? fallbackPool[Math.floor(Math.random() * fallbackPool.length)]
      : null;
    if (fallback) {
      setSelectedStation(fallback);
      setAutoplaySignal((prev) => prev + 1);
      setPlaybackError(`"${failedStation.name}" failed. Switched to "${fallback.name}".`);
      return;
    }

    setPlaybackError(`"${failedStation.name}" is unavailable right now. Please try again.`);
  };

  return (
    <div className="min-h-screen bg-[#020202] text-white font-sans selection:bg-orange-500/30 overflow-hidden flex flex-col">
      {/* Atmospheric Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,#0a0a0a_0%,#020202_100%)]" />
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-orange-500/[0.03] blur-[120px] rounded-full" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] bg-blue-500/[0.03] blur-[150px] rounded-full" />
      </div>

      {/* Header */}
      <header className="relative z-50 px-4 sm:px-6 lg:px-10 py-5 sm:py-6 lg:py-8 flex items-start sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 sm:gap-5 min-w-0">
          <div className="w-12 h-12 bg-white text-black rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(255,255,255,0.15)]">
            <Radio size={24} />
          </div>
          <div className="space-y-0.5 min-w-0">
            <h1 className="text-lg sm:text-xl lg:text-2xl font-light tracking-tight leading-tight">
              World Radio <span className="text-orange-500 font-medium">Slices</span>
            </h1>
            <div className="flex items-center gap-2">
              <div className="w-1 h-1 rounded-full bg-green-500 animate-pulse" />
              <p className="text-[8px] sm:text-[9px] font-mono uppercase tracking-[0.25em] sm:tracking-[0.4em] text-white/20 truncate">
                Global Frequency Explorer // v1.2.0
              </p>
            </div>
          </div>
          <button
            onClick={handleRandomStationPlay}
            className="ml-1 sm:ml-2 h-10 sm:h-11 px-3 sm:px-5 rounded-full bg-orange-500 text-black border border-orange-300/60 hover:bg-orange-400 transition-all flex items-center gap-2 shrink-0 shadow-[0_0_24px_rgba(255,120,40,0.45)] font-semibold"
            title="Start random global radio"
          >
            <Globe size={14} className="text-black" />
            <Shuffle size={14} className="text-black/80" />
            <span className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.15em] text-black/85">
              START RADIO
            </span>
          </button>
        </div>

        <nav className="hidden lg:flex items-center gap-10 text-[10px] font-mono uppercase tracking-[0.4em] text-white/30">
          <a href="#" className="hover:text-white transition-all duration-300 text-white border-b border-orange-500 pb-1">Explorer</a>
          <a href="#" className="hover:text-white transition-all duration-300">Stations</a>
          <a href="#" className="hover:text-white transition-all duration-300">Archive</a>
          <div className="w-px h-4 bg-white/10 mx-2" />
          <div className="flex items-center gap-2">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNotionSearch();
              }}
              placeholder="Notion search"
              className="w-44 h-10 px-3 rounded-full bg-white/[0.03] border border-white/5 text-[11px] normal-case tracking-normal text-white/80 placeholder:text-white/30 outline-none"
            />
            <button
              onClick={handleNotionSearch}
              disabled={isSearching}
              className="w-10 h-10 rounded-full bg-white/[0.03] border border-white/5 flex items-center justify-center hover:bg-white/10 transition-all duration-300 disabled:opacity-60"
            >
              <Search size={16} className="text-white/40" />
            </button>
          </div>
        </nav>

        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="lg:hidden w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center hover:bg-white/10 transition-all"
        >
          {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 px-4 sm:px-6 lg:px-10 pb-4 sm:pb-6 lg:pb-10 flex flex-col lg:flex-row gap-4 sm:gap-6 lg:gap-10 overflow-hidden">
        {/* Map Section */}
        <section className="flex-[1.4] h-full min-h-[450px] lg:min-h-0">
          <WorldMap 
            stations={stations}
            onSelectStation={handleSelectStation} 
            selectedStationId={selectedStation?.id} 
          />
        </section>

        {/* Player Section */}
        <section className="flex-1 h-full min-h-[500px] lg:min-h-0 flex flex-col gap-4 sm:gap-6">
          <Player
            station={selectedStation}
            autoplaySignal={autoplaySignal}
            onPlaybackError={handlePlaybackError}
          />
          {playbackError && (
            <div className={cn(
              "px-4 py-3 border rounded-2xl text-xs",
              isProbing
                ? "bg-blue-500/10 border-blue-400/30 text-blue-200"
                : "bg-red-500/10 border-red-400/30 text-red-300",
            )}>
              {playbackError}
            </div>
          )}
          <div className="p-4 sm:p-5 bg-white/[0.03] border border-white/5 rounded-2xl sm:rounded-3xl">
            <div className="text-[10px] font-mono uppercase tracking-[0.4em] text-white/30 mb-3">Notion Search</div>
            {searchError ? (
              <p className="text-xs text-red-400">{searchError}</p>
            ) : isSearching ? (
              <p className="text-xs text-white/40">Searching...</p>
            ) : searchResults.length === 0 ? (
              <p className="text-xs text-white/40">No results yet. Use the search box above.</p>
            ) : (
              <ul className="space-y-2">
                {searchResults.map((item, index) => (
                  <li key={item.id || index} className="text-xs text-white/70 break-all">
                    {item.object} · {item.id}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-4 sm:p-5 bg-white/[0.03] border border-white/5 rounded-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="text-[10px] font-mono uppercase tracking-[0.4em] text-white/30">On-Air Check</div>
              <button
                onClick={handleCheckOnAirStations}
                className="px-3 sm:px-4 py-2 text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.15em] sm:tracking-[0.25em] rounded-full bg-white/[0.06] border border-white/10 hover:bg-white/[0.12] transition-all"
              >
                CHECK LIVE NOW
              </button>
            </div>
            {checkTimestamp ? (
              <p className="text-xs text-white/40 mb-3">Taiwan current time: {checkTimestamp}</p>
            ) : (
              <p className="text-xs text-white/40 mb-3">Press the button to compare Taiwan and local station time.</p>
            )}
            <div className="space-y-2">
              {stationChecks.length === 0 ? (
                <p className="text-xs text-white/40">No checks yet.</p>
              ) : (
                stationChecks.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      'p-3 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3',
                      item.isOnAir
                        ? 'bg-orange-500/10 border-orange-500/30 text-white'
                        : 'bg-white/[0.02] border-white/10 text-white/35',
                    )}
                  >
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-[10px] uppercase tracking-widest">{item.location}</p>
                    </div>
                    <div className="sm:text-right">
                      <p>Taiwan: {item.taiwanTime}</p>
                      <p>Local: {item.stationTime}</p>
                      <p className={item.isOnAir ? 'text-green-400' : 'text-white/35'}>
                        {item.isOnAir ? 'LIVE' : 'OFFLINE'}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </main>

      {!isSidebarOpen && (
        <button
          onClick={handleRandomStationPlay}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] lg:hidden h-12 px-6 rounded-full bg-orange-500 text-black border border-orange-300/70 shadow-[0_0_30px_rgba(255,120,40,0.5)] flex items-center gap-2 font-semibold"
        >
          <Globe size={16} />
          <Shuffle size={16} />
          <span className="text-[11px] font-mono uppercase tracking-[0.18em]">START RADIO</span>
        </button>
      )}

      {/* Mobile/iPad Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-2xl lg:hidden"
          >
            <div className="p-12 pt-32 space-y-12 max-w-lg mx-auto">
              <div className="space-y-6">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.5em] text-white/20 font-bold">Navigation</h3>
                <button
                  onClick={() => {
                    void handleRandomStationPlay();
                    setIsSidebarOpen(false);
                  }}
                  className="w-full mb-4 h-12 rounded-full bg-orange-500 text-black border border-orange-300/70 shadow-[0_0_30px_rgba(255,120,40,0.5)] flex items-center justify-center gap-2 font-semibold"
                >
                  <Globe size={16} />
                  <Shuffle size={16} />
                  <span className="text-[11px] font-mono uppercase tracking-[0.18em]">START RADIO</span>
                </button>
                <div className="flex flex-col gap-8 text-4xl font-light">
                  <a href="#" onClick={() => setIsSidebarOpen(false)} className="text-orange-500">Explorer</a>
                  <a href="#" onClick={() => setIsSidebarOpen(false)} className="text-white/40 hover:text-white transition-colors">Stations</a>
                  <a href="#" onClick={() => setIsSidebarOpen(false)} className="text-white/40 hover:text-white transition-colors">Archive</a>
                </div>
              </div>
              
              <div className="space-y-6">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.5em] text-white/20 font-bold">Featured Nodes</h3>
                <div className="grid grid-cols-1 gap-4">
                  {stations.slice(0, 3).map(station => (
                    (() => {
                      const status = getStationLiveStatus(station);
                      return (
                    <button
                      key={station.id}
                      onClick={() => {
                        void handleSelectStation(station);
                        setIsSidebarOpen(false);
                      }}
                      className="p-6 bg-white/[0.03] rounded-[2rem] border border-white/5 text-left hover:bg-white/10 transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-lg font-medium group-hover:text-orange-500 transition-colors">{station.name}</div>
                          <div className="text-[10px] text-white/20 font-mono uppercase tracking-widest mt-1">
                            {station.location} // {station.country}
                          </div>
                          <div className="mt-3 flex items-center gap-2 text-[10px]">
                            <span
                              className={cn(
                                'px-2 py-1 rounded-full border font-mono uppercase tracking-widest',
                                status.isLive
                                  ? 'border-green-400/40 text-green-300 bg-green-500/10'
                                  : 'border-white/20 text-white/40 bg-white/5',
                              )}
                            >
                              {status.isLive ? 'Live Now' : 'Offline'}
                            </span>
                            <span className="text-white/35 font-mono">Local {status.stationNow}</span>
                          </div>
                          <div className="text-[10px] text-white/35 font-mono uppercase tracking-widest mt-2">
                            Genre: {station.genre || 'Mixed'}
                          </div>
                        </div>
                        <Globe size={20} className="text-white/10 group-hover:text-orange-500/50 transition-all" />
                      </div>
                    </button>
                      );
                    })()
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Decorative Elements */}
      <div className="fixed bottom-10 left-10 hidden xl:flex flex-col gap-6 items-center z-20">
        <div className="w-px h-32 bg-gradient-to-t from-white/10 to-transparent" />
        <span className="writing-mode-vertical-rl rotate-180 text-[9px] font-mono uppercase tracking-[0.6em] text-white/10 font-bold">
          Orbital Scanning Active
        </span>
      </div>
    </div>
  );
}
