'use client';

import { useState, useMemo } from 'react';
import { MatchManifestEntry, MapId } from '@/lib/types';
import styles from './Sidebar.module.css';

const MAPS: MapId[] = ['AmbroseValley', 'GrandRift', 'Lockdown'];
const DAYS = ['February_10', 'February_11', 'February_12', 'February_13', 'February_14', 'Imported'];
const DAY_LABELS: Record<string, string> = {
    February_10: 'Feb 10',
    February_11: 'Feb 11',
    February_12: 'Feb 12',
    February_13: 'Feb 13',
    February_14: 'Feb 14',
    Imported: 'Imported',
};

interface SidebarProps {
    manifest: MatchManifestEntry[];
    selectedMap: MapId;
    selectedDays: string[];
    selectedMatchId: string | null;
    onMapChange: (map: MapId) => void;
    onDaysChange: (days: string[]) => void;
    onMatchSelect: (matchId: string) => void;
    onImportClick: () => void;
    onAIToggle: () => void;
}

export default function Sidebar({
    manifest,
    selectedMap,
    selectedDays,
    selectedMatchId,
    onMapChange,
    onDaysChange,
    onMatchSelect,
    onImportClick,
    onAIToggle,
}: SidebarProps) {
    const [search, setSearch] = useState('');

    const filteredMatches = useMemo(() => {
        let matches = manifest.filter(m => m.map === selectedMap);
        if (selectedDays.length > 0) {
            matches = matches.filter(m => selectedDays.includes(m.day));
        }
        if (search) {
            matches = matches.filter(m => m.id.includes(search));
        }
        return matches;
    }, [manifest, selectedMap, selectedDays, search]);

    const toggleDay = (day: string) => {
        if (selectedDays.includes(day)) {
            onDaysChange(selectedDays.filter(d => d !== day));
        } else {
            onDaysChange([...selectedDays, day]);
        }
    };

    const selectedMatch = manifest.find(m => m.id === selectedMatchId);

    return (
        <aside className={styles.sidebar}>
            <div className={styles.logo}>
                <span className={styles.logoIcon}>◆</span>
                <h1 className={styles.title}>LILA BLACK</h1>
                <p className={styles.subtitle}>Player Behavior Visualizer</p>
                <div className={styles.headerButtons}>
                    <button className={styles.importBtn} onClick={onImportClick}>
                        📥 Import Raw Data
                    </button>
                    <button className={styles.aiBtn} onClick={onAIToggle}>
                        ✨ AI Insights
                        <span className={styles.betaTag}>BETA</span>
                    </button>
                </div>
            </div>

            {/* Map Selector */}
            <section className={styles.section}>
                <h2 className={styles.sectionTitle}>Map</h2>
                <div className={styles.mapButtons}>
                    {MAPS.map(map => (
                        <button
                            key={map}
                            className={`${styles.mapBtn} ${selectedMap === map ? styles.mapBtnActive : ''}`}
                            onClick={() => onMapChange(map)}
                        >
                            {map === 'AmbroseValley' ? 'Ambrose Valley' : map === 'GrandRift' ? 'Grand Rift' : 'Lockdown'}
                            <span className={styles.mapCount}>
                                {manifest.filter(m => m.map === map).length}
                            </span>
                        </button>
                    ))}
                </div>
            </section>

            {/* Date Filter */}
            <section className={styles.section}>
                <h2 className={styles.sectionTitle}>Date Range</h2>
                <div className={styles.dayFilters}>
                    {DAYS.map(day => {
                        const count = manifest.filter(m => m.map === selectedMap && m.day === day).length;
                        return (
                            <label key={day} className={styles.dayLabel}>
                                <input
                                    type="checkbox"
                                    checked={selectedDays.includes(day)}
                                    onChange={() => toggleDay(day)}
                                    className={styles.dayCheckbox}
                                />
                                <span className={styles.dayText}>{DAY_LABELS[day]}</span>
                                <span className={styles.dayCount}>{count}</span>
                            </label>
                        );
                    })}
                </div>
            </section>

            {/* Match List */}
            <section className={`${styles.section} ${styles.matchSection}`}>
                <h2 className={styles.sectionTitle}>
                    Matches
                    <span className={styles.matchTotal}>{filteredMatches.length}</span>
                </h2>
                <input
                    type="text"
                    placeholder="Search match ID..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className={styles.searchInput}
                />
                <div className={styles.matchList}>
                    {filteredMatches.map(match => (
                        <button
                            key={match.id}
                            className={`${styles.matchItem} ${selectedMatchId === match.id ? styles.matchItemActive : ''}`}
                            onClick={() => onMatchSelect(match.id)}
                        >
                            <div className={styles.matchId}>{match.id.slice(0, 8)}...</div>
                            <div className={styles.matchMeta}>
                                <span className={styles.matchHumans}>👤 {match.humans}</span>
                                <span className={styles.matchBots}>🤖 {match.bots}</span>
                                <span className={styles.matchEvents}>{match.events} events</span>
                            </div>
                        </button>
                    ))}
                </div>
            </section>

            {/* Selected Match Stats */}
            {selectedMatch && (
                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>Match Info</h2>
                    <div className={styles.statsGrid}>
                        <div className={styles.stat}>
                            <span className={styles.statValue}>{selectedMatch.humans}</span>
                            <span className={styles.statLabel}>Humans</span>
                        </div>
                        <div className={styles.stat}>
                            <span className={styles.statValue}>{selectedMatch.bots}</span>
                            <span className={styles.statLabel}>Bots</span>
                        </div>
                        <div className={styles.stat}>
                            <span className={styles.statValue}>{selectedMatch.eventCounts?.Kill || 0}</span>
                            <span className={styles.statLabel}>Kills</span>
                        </div>
                        <div className={styles.stat}>
                            <span className={styles.statValue}>{selectedMatch.eventCounts?.Loot || 0}</span>
                            <span className={styles.statLabel}>Loots</span>
                        </div>
                        <div className={styles.stat}>
                            <span className={styles.statValue}>{selectedMatch.eventCounts?.KilledByStorm || 0}</span>
                            <span className={styles.statLabel}>Storm Deaths</span>
                        </div>
                        <div className={styles.stat}>
                            <span className={styles.statValue}>{Math.round((selectedMatch.duration || 0) / 60000)}m</span>
                            <span className={styles.statLabel}>Duration</span>
                        </div>
                    </div>
                </section>
            )}
        </aside>
    );
}
