import { parquetRead } from 'hyparquet';
import { GameEvent, MatchData, MatchManifestEntry } from './types';

function isBot(userId: string): boolean {
    return /^\d+$/.test(userId);
}

function decodeBytes(val: any): string {
    if (val instanceof Uint8Array || val instanceof ArrayBuffer) {
        return new TextDecoder().decode(val);
    }
    if (typeof val === 'string') return val;
    if (val && val.type === 'Buffer' && Array.isArray(val.data)) {
        return new TextDecoder().decode(new Uint8Array(val.data));
    }
    return String(val);
}

export async function parseParquetFiles(
    files: File[],
    onProgress?: (filename: string, index: number, total: number) => void
): Promise<{ match: MatchData; manifestEntry: MatchManifestEntry }> {

    const allEvents: GameEvent[] = [];
    const players = new Set<string>();
    const humans = new Set<string>();
    const bots = new Set<string>();

    let matchId = '';
    let mapId = '';
    let day = 'Imported';

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (onProgress) onProgress(file.name, i + 1, files.length);

        const arrayBuffer = await file.arrayBuffer();

        await parquetRead({
            file: arrayBuffer,
            onComplete: (data) => {
                for (const row of data) {
                    const u = decodeBytes(row[0]);
                    const m = decodeBytes(row[1]).replace('.nakama-0', '');
                    const mp = decodeBytes(row[2]);
                    const x = Number(row[3]);
                    const y = Number(row[4]);
                    const z = Number(row[5]);

                    let t;
                    if (row[6] instanceof Date) {
                        t = row[6].getTime();
                    } else {
                        t = Number(row[6]);
                    }
                    const e = decodeBytes(row[7]);
                    const b = isBot(u) ? 1 : 0;

                    if (!matchId) matchId = m;
                    if (!mapId) mapId = mp;

                    allEvents.push({
                        u,
                        x: Math.round(x * 100) / 100,
                        z: Math.round(z * 100) / 100,
                        t,
                        e,
                        b
                    });

                    players.add(u);
                    if (b) bots.add(u);
                    else humans.add(u);
                }
            }
        });
    }

    // Sort events by time
    allEvents.sort((a, b) => a.t - b.t);

    const minTs = allEvents.length > 0 ? allEvents[0].t : 0;
    const maxTs = allEvents.length > 0 ? allEvents[allEvents.length - 1].t : 0;

    const eventCounts: Record<string, number> = {};
    for (const e of allEvents) {
        eventCounts[e.e] = (eventCounts[e.e] || 0) + 1;
    }

    const match: MatchData = {
        id: matchId || 'imported_match',
        map: mapId || 'AmbroseValley',
        day,
        minTs,
        maxTs,
        events: allEvents,
    };

    const manifestEntry: MatchManifestEntry = {
        id: match.id,
        map: match.map,
        day,
        players: players.size,
        humans: humans.size,
        bots: bots.size,
        events: allEvents.length,
        duration: maxTs - minTs,
        eventCounts,
    };

    return { match, manifestEntry };
}
