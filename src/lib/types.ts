export interface GameEvent {
    u: string;   // user_id
    x: number;   // world X
    z: number;   // world Z
    t: number;   // timestamp (ms)
    e: string;   // event type
    b: number;   // 1 = bot, 0 = human
}

export interface MatchData {
    id: string;
    map: string;
    day: string;
    minTs: number;
    maxTs: number;
    events: GameEvent[];
}

export interface MatchManifestEntry {
    id: string;
    map: string;
    day: string;
    players: number;
    humans: number;
    bots: number;
    events: number;
    duration: number;
    eventCounts: Record<string, number>;
}

export interface MapConfig {
    scale: number;
    originX: number;
    originZ: number;
    minimapFile: string;
}

export type MapId = 'AmbroseValley' | 'GrandRift' | 'Lockdown';
export type HeatmapMode = 'kills' | 'deaths' | 'traffic' | 'none';
export type EventType = 'Position' | 'BotPosition' | 'Kill' | 'Killed' | 'BotKill' | 'BotKilled' | 'KilledByStorm' | 'Loot';
