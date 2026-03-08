import { MatchManifestEntry, MatchData } from './types';

let cachedManifest: MatchManifestEntry[] | null = null;

export async function loadManifest(): Promise<MatchManifestEntry[]> {
    if (cachedManifest) return cachedManifest;
    const res = await fetch('/data/matches.json');
    cachedManifest = await res.json();
    return cachedManifest!;
}

const matchCache = new Map<string, MatchData>();

export async function loadMatch(matchId: string): Promise<MatchData> {
    if (matchCache.has(matchId)) return matchCache.get(matchId)!;
    const res = await fetch(`/data/match_${matchId}.json`);
    const data = await res.json();
    matchCache.set(matchId, data);
    return data;
}
