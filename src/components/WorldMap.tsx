import React, { useState, useEffect, useRef } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
  Graticule,
} from 'react-simple-maps';
import { Station } from '../types';
import { motion } from 'motion/react';
import { geoOrthographic, geoPath } from 'd3-geo';

const geoUrl = "https://raw.githubusercontent.com/lotusms/world-map-data/main/world.json";
const TAIWAN_COORDS: [number, number] = [121.0, 23.7];

interface WorldMapProps {
  stations: Station[];
  onSelectStation: (station: Station) => void;
  selectedStationId?: string;
}

export default function WorldMap({ stations, onSelectStation, selectedStationId }: WorldMapProps) {
  const [rotation, setRotation] = useState([0, -20, 0]);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const lastTimeRef = useRef<number>(0);
  const dragStartPos = useRef<{ x: number, y: number } | null>(null);
  const dragStartRotation = useRef<number[] | null>(null);

  // Auto-rotation logic
  useEffect(() => {
    let frameId: number;
    
    const animate = (time: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = time;
      const delta = time - lastTimeRef.current;
      lastTimeRef.current = time;

      // Only auto-rotate if not dragging and not hovering
      if (!isDragging && !isHovering) {
        setRotation(prev => [prev[0] + 0.008 * delta, prev[1], prev[2]]);
      }
      
      frameId = requestAnimationFrame(animate);
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [isDragging, isHovering]);

  // Unified Drag Handlers for Mouse and Touch
  const handleStart = (clientX: number, clientY: number) => {
    setIsDragging(true);
    dragStartPos.current = { x: clientX, y: clientY };
    dragStartRotation.current = [...rotation];
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    handleStart(e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    handleStart(touch.clientX, touch.clientY);
  };

  useEffect(() => {
    const handleMove = (clientX: number, clientY: number) => {
      if (!isDragging || !dragStartPos.current || !dragStartRotation.current) return;

      const deltaX = clientX - dragStartPos.current.x;
      const deltaY = clientY - dragStartPos.current.y;

      const sensitivity = 0.4;

      setRotation([
        dragStartRotation.current[0] + deltaX * sensitivity,
        dragStartRotation.current[1] - deltaY * sensitivity,
        dragStartRotation.current[2]
      ]);
    };

    const handleMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const handleTouchMove = (e: TouchEvent) => {
      if (isDragging) {
        const touch = e.touches[0];
        handleMove(touch.clientX, touch.clientY);
        // Prevent scrolling while rotating the globe
        if (e.cancelable) e.preventDefault();
      }
    };

    const handleEnd = () => {
      setIsDragging(false);
      dragStartPos.current = null;
      dragStartRotation.current = null;
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleEnd);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [isDragging]);

  // Helper to check if a coordinate is on the visible side of the globe
  const isVisible = (coords: [number, number]) => {
    const projection = geoOrthographic()
      .translate([400, 300])
      .scale(250)
      .rotate(rotation as [number, number, number]);
    
    const path = geoPath().projection(projection);
    return path({ type: 'Point', coordinates: coords }) !== null;
  };

  const hasTaiwanStations = stations.some((station) => {
    const country = station.country.toLowerCase();
    return country.includes('taiwan') || country.includes('台灣') || country.includes('臺灣');
  });

  return (
    <div 
      className={`w-full h-full bg-[#080808] rounded-[1.75rem] sm:rounded-[2.5rem] overflow-hidden relative border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)] flex items-center justify-center select-none touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
    >
      {/* Outer Atmosphere Glow */}
      <div className="absolute w-[520px] h-[520px] rounded-full bg-blue-500/5 blur-[80px] pointer-events-none" />
      <div className="absolute w-[500px] h-[500px] rounded-full border border-white/5 pointer-events-none" />

      <div className="w-full aspect-square max-w-[520px] sm:max-w-[580px] pointer-events-none relative z-10">
        <ComposableMap
          projection="geoOrthographic"
          projectionConfig={{
            scale: 250,
            rotate: rotation as [number, number, number],
          }}
          className="w-full h-full"
        >
          {/* Globe Ocean / Background */}
          <circle cx="400" cy="300" r="250" fill="#0a0a0a" />
          
          {/* Graticules for structure */}
          <Graticule stroke="#ffffff" strokeWidth={0.1} opacity={0.2} />
          
          <Geographies geography={geoUrl}>
            {({ geographies }) =>
              geographies.map((geo) => (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  fill="#222222"
                  stroke="#444444"
                  strokeWidth={0.5}
                  style={{
                    default: { outline: "none" },
                    hover: { fill: "#222222", outline: "none" },
                    pressed: { fill: "#222222", outline: "none" },
                  }}
                />
              ))
            }
          </Geographies>

          {/* Inner Shadow for depth */}
          <circle cx="400" cy="300" r="250" fill="url(#globe-gradient)" pointerEvents="none" />
          
          <defs>
            <radialGradient id="globe-gradient" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
              <stop offset="70%" stopColor="transparent" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.6)" />
            </radialGradient>
          </defs>

          {isVisible(TAIWAN_COORDS) && (
            <Marker coordinates={TAIWAN_COORDS}>
              <g className="pointer-events-none">
                <circle r={hasTaiwanStations ? 13 : 11} fill="none" stroke="rgba(255,78,0,0.75)" strokeWidth={2} className="animate-ping" />
                <circle r={6} fill="#ff4e00" style={{ filter: 'drop-shadow(0 0 14px #ff4e00)' }} />
                <circle r={hasTaiwanStations ? 18 : 15} fill="none" stroke="rgba(255,78,0,0.25)" strokeWidth={1.5} />
              </g>
            </Marker>
          )}

          {stations.map((station) => {
            if (!isVisible(station.coordinates)) return null;
            
            return (
              <Marker key={station.id} coordinates={station.coordinates}>
                <motion.g
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  whileHover={{ scale: 1.3 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectStation(station);
                  }}
                  className="cursor-pointer pointer-events-auto"
                >
                  <circle
                    r={5}
                    fill={
                      !station.isPlayable
                        ? '#60a5fa'
                        : selectedStationId === station.id
                          ? '#ff4e00'
                          : '#ffffff'
                    }
                    className={selectedStationId === station.id && station.isPlayable ? "animate-pulse" : ""}
                    style={{
                      filter: !station.isPlayable
                        ? 'drop-shadow(0 0 6px rgba(96,165,250,0.65))'
                        : selectedStationId === station.id
                          ? "drop-shadow(0 0 12px #ff4e00)"
                          : "drop-shadow(0 0 8px rgba(255,255,255,0.8))"
                    }}
                  />
                  {selectedStationId === station.id && (
                    <circle
                      r={10}
                      fill="none"
                      stroke={station.isPlayable ? "#ff4e00" : "#60a5fa"}
                      strokeWidth={2}
                      className="animate-ping opacity-60"
                    />
                  )}
                  {station.isPlayable && selectedStationId !== station.id && (
                    <circle
                      r={8}
                      fill="none"
                      stroke="rgba(255,255,255,0.35)"
                      strokeWidth={1.2}
                      className="animate-pulse"
                    />
                  )}
                </motion.g>
              </Marker>
            );
          })}
        </ComposableMap>
      </div>

      {/* Decorative Overlay */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_50%,transparent_50%,rgba(0,0,0,0.6)_100%)]" />
      
      <div className="absolute top-8 left-10 flex items-center gap-3">
        <div className="w-2 h-2 rounded-full bg-orange-500 shadow-[0_0_12px_#ff4e00]" />
        <span className="text-[10px] font-mono uppercase tracking-[0.5em] text-white/50 font-bold">Orbital Node Explorer</span>
      </div>

      <div className="absolute bottom-8 right-10 text-[9px] font-mono text-white/30 uppercase tracking-[0.5em] flex flex-col items-end gap-2 font-bold">
        <span>Touch or Drag to Rotate</span>
        <div className="w-16 h-[1px] bg-white/20" />
        <span>Select Signal to Tune</span>
      </div>
    </div>
  );
}
