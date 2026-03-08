'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Sidebar from '@/components/Sidebar';
import MapCanvas from '@/components/MapCanvas';
import Timeline from '@/components/Timeline';
import Legend from '@/components/Legend';
import Importer from '@/components/Importer';
import AIPanel from '@/components/AIPanel';
import { loadManifest, loadMatch } from '@/lib/dataLoader';
import { MatchManifestEntry, GameEvent, MapId, HeatmapMode, MatchData } from '@/lib/types';

const ALL_EVENTS = new Set([
  'Position', 'BotPosition',
  'Kill', 'Killed', 'BotKill', 'BotKilled',
  'KilledByStorm', 'Loot',
]);

export default function Home() {
  const [manifest, setManifest] = useState<MatchManifestEntry[]>([]);
  const [selectedMap, setSelectedMap] = useState<MapId>('AmbroseValley');
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [minTs, setMinTs] = useState(0);
  const [maxTs, setMaxTs] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(5);
  const [showHumans, setShowHumans] = useState(true);
  const [showBots, setShowBots] = useState(true);
  const [visibleEvents, setVisibleEvents] = useState<Set<string>>(new Set(ALL_EVENTS));
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('none');
  const [loading, setLoading] = useState(false);
  const [showImporter, setShowImporter] = useState(false);
  const [showAIPanel, setShowAIPanel] = useState(false);

  // High-performance time reference to completely bypass React rendering during 60FPS playback
  const playbackTimeRef = useRef(0);

  // Load manifest on mount
  useEffect(() => {
    loadManifest().then(setManifest);
  }, []);

  // Load match data when selection changes
  useEffect(() => {
    if (!selectedMatchId) {
      setEvents([]);
      return;
    }

    setLoading(true);
    setIsPlaying(false);

    loadMatch(selectedMatchId).then(data => {
      setEvents(data.events);
      setMinTs(data.minTs);
      setMaxTs(data.maxTs);
      setCurrentTime(data.maxTs); 
      playbackTimeRef.current = data.maxTs;
      setSelectedMap(data.map as MapId);
      setLoading(false);
    });
  }, [selectedMatchId]);

  const handlePlayPause = useCallback(() => {
    setIsPlaying(prev => {
      // Sync the true time into state right when pausing
      if (prev) {
         setCurrentTime(playbackTimeRef.current);
      } else {
         if (playbackTimeRef.current >= maxTs) {
            playbackTimeRef.current = minTs;
            setCurrentTime(minTs);
         }
      }
      return !prev;
    });
  }, [maxTs, minTs]);

  const handleToggleEvent = useCallback((event: string) => {
    setVisibleEvents(prev => {
      const next = new Set(prev);
      if (next.has(event)) {
        next.delete(event);
      } else {
        next.add(event);
      }
      return next;
    });
  }, []);

  const handleImportComplete = useCallback((match: MatchData, manifestEntry: MatchManifestEntry) => {
    setManifest(prev => {
      // Remove any existing entry with the same ID to prevent React key duplicates
      const filtered = prev.filter(m => m.id !== manifestEntry.id);
      return [manifestEntry, ...filtered];
    });
    setShowImporter(false);

    // Inject directly into state without needing loadMatch
    setEvents(match.events);
    setMinTs(match.minTs);
    setMaxTs(match.maxTs);
    setCurrentTime(match.maxTs);
    playbackTimeRef.current = match.maxTs;
    setSelectedMap(match.map as MapId);
    setSelectedMatchId(match.id);
    if (!selectedDays.includes('Imported')) {
      setSelectedDays(prev => [...prev, 'Imported']);
    }
  }, [selectedDays]);

  return (
    <div className="appLayout">
      {showImporter && (
        <Importer
          onImportComplete={handleImportComplete}
          onClose={() => setShowImporter(false)}
        />
      )}
      <AIPanel
        isOpen={showAIPanel}
        onClose={() => setShowAIPanel(false)}
        currentMatchData={{ events, minTs, maxTs, map: selectedMap, id: selectedMatchId || '', day: selectedDays[0] || '' }}
        manifestEntry={manifest.find(m => m.id === selectedMatchId) || null}
      />
      <Sidebar
        manifest={manifest}
        selectedMap={selectedMap}
        selectedDays={selectedDays}
        selectedMatchId={selectedMatchId}
        onMapChange={setSelectedMap}
        onDaysChange={setSelectedDays}
        onMatchSelect={setSelectedMatchId}
        onImportClick={() => setShowImporter(true)}
        onAIToggle={() => setShowAIPanel(!showAIPanel)}
      />

      <div className="centerColumn">
        <MapCanvas
          mapId={selectedMap}
          events={events}
          currentTime={currentTime}
          minTs={minTs}
          maxTs={maxTs}
          showHumans={showHumans}
          showBots={showBots}
          visibleEvents={visibleEvents}
          heatmapMode={heatmapMode}
          isAIPanelOpen={showAIPanel}
          playbackTimeRef={playbackTimeRef}
        />

        {loading && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            color: '#00d4ff',
            fontSize: '14px',
            fontWeight: 500,
            pointerEvents: 'none',
            zIndex: 10,
          }}>
            Loading match data...
          </div>
        )}

        <Timeline
          minTs={minTs}
          maxTs={maxTs}
          currentTime={currentTime}
          playbackTimeRef={playbackTimeRef}
          isPlaying={isPlaying}
          speed={speed}
          onTimeChange={setCurrentTime}
          onPlayPause={handlePlayPause}
          onSpeedChange={setSpeed}
        />
      </div>

      <Legend
        showHumans={showHumans}
        showBots={showBots}
        visibleEvents={visibleEvents}
        heatmapMode={heatmapMode}
        onToggleHumans={() => setShowHumans(prev => !prev)}
        onToggleBots={() => setShowBots(prev => !prev)}
        onToggleEvent={handleToggleEvent}
        onHeatmapChange={setHeatmapMode}
      />
    </div>
  );
}
