'use client';

import { HeatmapMode } from '@/lib/types';
import styles from './Legend.module.css';

interface LegendProps {
    showHumans: boolean;
    showBots: boolean;
    visibleEvents: Set<string>;
    heatmapMode: HeatmapMode;
    onToggleHumans: () => void;
    onToggleBots: () => void;
    onToggleEvent: (event: string) => void;
    onHeatmapChange: (mode: HeatmapMode) => void;
}

const EVENTS = [
    { key: 'Position', label: 'Human Paths', color: '#00d4ff', symbol: '―' },
    { key: 'BotPosition', label: 'Bot Paths', color: '#ff6b35', symbol: '―' },
    { key: 'Kill', label: 'Kill', color: '#ff3a5c', symbol: '×' },
    { key: 'BotKill', label: 'Bot Kill', color: '#ff6b35', symbol: '×' },
    { key: 'Killed', label: 'Death', color: '#ff3a5c', symbol: '☠' },
    { key: 'BotKilled', label: 'Bot Death', color: '#ff6b35', symbol: '☠' },
    { key: 'KilledByStorm', label: 'Storm Death', color: '#a855f7', symbol: '⚡' },
    { key: 'Loot', label: 'Loot', color: '#22c55e', symbol: '◆' },
];

const HEATMAP_MODES: { key: HeatmapMode; label: string }[] = [
    { key: 'none', label: 'Off' },
    { key: 'kills', label: 'Kill Zones' },
    { key: 'deaths', label: 'Death Zones' },
    { key: 'traffic', label: 'Traffic' },
];

export default function Legend({
    showHumans,
    showBots,
    visibleEvents,
    heatmapMode,
    onToggleHumans,
    onToggleBots,
    onToggleEvent,
    onHeatmapChange,
}: LegendProps) {
    return (
        <div className={styles.legend}>
            {/* Player Filters */}
            <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Players</h3>
                <label className={styles.toggle}>
                    <input
                        type="checkbox"
                        checked={showHumans}
                        onChange={onToggleHumans}
                        className={styles.checkbox}
                    />
                    <span className={styles.toggleDot} style={{ background: '#00d4ff' }} />
                    <span>Humans</span>
                </label>
                <label className={styles.toggle}>
                    <input
                        type="checkbox"
                        checked={showBots}
                        onChange={onToggleBots}
                        className={styles.checkbox}
                    />
                    <span className={styles.toggleDot} style={{ background: '#ff6b35' }} />
                    <span>Bots</span>
                </label>
            </section>

            {/* Event Types */}
            <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Events</h3>
                {EVENTS.map(evt => (
                    <label key={evt.key} className={styles.toggle}>
                        <input
                            type="checkbox"
                            checked={visibleEvents.has(evt.key)}
                            onChange={() => onToggleEvent(evt.key)}
                            className={styles.checkbox}
                        />
                        <span className={styles.eventSymbol} style={{ color: evt.color }}>
                            {evt.symbol}
                        </span>
                        <span>{evt.label}</span>
                    </label>
                ))}
            </section>

            {/* Heatmap */}
            <section className={styles.section}>
                <h3 className={styles.sectionTitle}>Heatmap</h3>
                <div className={styles.heatmapButtons}>
                    {HEATMAP_MODES.map(mode => (
                        <button
                            key={mode.key}
                            className={`${styles.heatBtn} ${heatmapMode === mode.key ? styles.heatBtnActive : ''}`}
                            onClick={() => onHeatmapChange(mode.key)}
                        >
                            {mode.label}
                        </button>
                    ))}
                </div>
            </section>
        </div>
    );
}
