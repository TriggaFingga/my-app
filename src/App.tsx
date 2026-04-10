import React, { useState } from 'react';
import WorldMap from './components/WorldMap';
import Player from './components/Player';
import { Station } from './types';
import { STATIONS } from './data/stations';
import { Radio, Search, Menu, X, Globe } from 'lucide-react';
import { cn } from './lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#020202] text-white font-sans selection:bg-orange-500/30 overflow-hidden flex flex-col">
      {/* Atmospheric Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,#0a0a0a_0%,#020202_100%)]" />
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-orange-500/[0.03] blur-[120px] rounded-full" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] bg-blue-500/[0.03] blur-[150px] rounded-full" />
      </div>

      {/* Header */}
      <header className="relative z-50 px-10 py-8 flex items-center justify-between">
        <div className="flex items-center gap-5">
          <div className="w-12 h-12 bg-white text-black rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(255,255,255,0.15)]">
            <Radio size={24} />
          </div>
          <div className="space-y-0.5">
            <h1 className="text-2xl font-light tracking-tight">World Radio <span className="text-orange-500 font-medium">Slices</span></h1>
            <div className="flex items-center gap-2">
              <div className="w-1 h-1 rounded-full bg-green-500 animate-pulse" />
              <p className="text-[9px] font-mono uppercase tracking-[0.4em] text-white/20">Global Frequency Explorer // v1.2.0</p>
            </div>
          </div>
        </div>

        <nav className="hidden lg:flex items-center gap-10 text-[10px] font-mono uppercase tracking-[0.4em] text-white/30">
          <a href="#" className="hover:text-white transition-all duration-300 text-white border-b border-orange-500 pb-1">Explorer</a>
          <a href="#" className="hover:text-white transition-all duration-300">Stations</a>
          <a href="#" className="hover:text-white transition-all duration-300">Archive</a>
          <div className="w-px h-4 bg-white/10 mx-2" />
          <button className="w-10 h-10 rounded-full bg-white/[0.03] border border-white/5 flex items-center justify-center hover:bg-white/10 transition-all duration-300">
            <Search size={16} className="text-white/40" />
          </button>
        </nav>

        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="lg:hidden w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center hover:bg-white/10 transition-all"
        >
          {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 px-10 pb-10 flex flex-col lg:flex-row gap-10 overflow-hidden">
        {/* Map Section */}
        <section className="flex-[1.4] h-full min-h-[450px] lg:min-h-0">
          <WorldMap 
            onSelectStation={setSelectedStation} 
            selectedStationId={selectedStation?.id} 
          />
        </section>

        {/* Player Section */}
        <section className="flex-1 h-full min-h-[500px] lg:min-h-0">
          <Player station={selectedStation} />
        </section>
      </main>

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
                <div className="flex flex-col gap-8 text-4xl font-light">
                  <a href="#" onClick={() => setIsSidebarOpen(false)} className="text-orange-500">Explorer</a>
                  <a href="#" onClick={() => setIsSidebarOpen(false)} className="text-white/40 hover:text-white transition-colors">Stations</a>
                  <a href="#" onClick={() => setIsSidebarOpen(false)} className="text-white/40 hover:text-white transition-colors">Archive</a>
                </div>
              </div>
              
              <div className="space-y-6">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.5em] text-white/20 font-bold">Featured Nodes</h3>
                <div className="grid grid-cols-1 gap-4">
                  {STATIONS.slice(0, 3).map(station => (
                    <button
                      key={station.id}
                      onClick={() => {
                        setSelectedStation(station);
                        setIsSidebarOpen(false);
                      }}
                      className="p-6 bg-white/[0.03] rounded-[2rem] border border-white/5 text-left hover:bg-white/10 transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-lg font-medium group-hover:text-orange-500 transition-colors">{station.name}</div>
                          <div className="text-[10px] text-white/20 font-mono uppercase tracking-widest mt-1">{station.location}</div>
                        </div>
                        <Globe size={20} className="text-white/10 group-hover:text-orange-500/50 transition-all" />
                      </div>
                    </button>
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
