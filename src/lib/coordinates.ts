import { MapConfig, MapId } from './types';

export const MAP_CONFIGS: Record<MapId, MapConfig> = {
    AmbroseValley: {
        scale: 900,
        originX: -370,
        originZ: -370,
        minimapFile: '/minimaps/AmbroseValley_Minimap.png',
    },
    GrandRift: {
        scale: 581,
        originX: -290,
        originZ: -290,
        minimapFile: '/minimaps/GrandRift_Minimap.png',
    },
    Lockdown: {
        scale: 1000,
        originX: -500,
        originZ: -500,
        minimapFile: '/minimaps/Lockdown_Minimap.jpg',
    },
};

const MINIMAP_SIZE = 1024;

export function worldToPixel(
    x: number,
    z: number,
    mapId: MapId
): { px: number; py: number } {
    const config = MAP_CONFIGS[mapId];
    const u = (x - config.originX) / config.scale;
    const v = (z - config.originZ) / config.scale;
    return {
        px: u * MINIMAP_SIZE,
        py: (1 - v) * MINIMAP_SIZE,
    };
}
