'use client';

import { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import { GameEvent, MapId } from '@/lib/types';
import { worldToPixel, MAP_CONFIGS } from '@/lib/coordinates';
import styles from './MapCanvas.module.css';

interface MapCanvasProps {
    mapId: MapId;
    events: GameEvent[];
    currentTime: number;
    minTs: number;
    maxTs: number;
    showHumans: boolean;
    showBots: boolean;
    visibleEvents: Set<string>;
    heatmapMode: string;
    isAIPanelOpen?: boolean;
    playbackTimeRef: React.MutableRefObject<number>;
}

const EVENT_COLORS: Record<string, string> = {
    Kill: '#ff3a5c',
    BotKill: '#ff6b35',
    Killed: '#ff3a5c',
    BotKilled: '#ff6b35',
    KilledByStorm: '#a855f7',
    Loot: '#22c55e',
};

const EVENT_SYMBOLS: Record<string, string> = {
    Kill: '×',
    BotKill: '×',
    Killed: '☠',
    BotKilled: '☠',
    KilledByStorm: '⚡',
    Loot: '◆',
};

const LOGICAL_SIZE = 1024;

export default function MapCanvas({
    mapId,
    events,
    currentTime,
    minTs,
    maxTs,
    showHumans,
    showBots,
    visibleEvents,
    heatmapMode,
    isAIPanelOpen = false,
    playbackTimeRef,
}: MapCanvasProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);
    const heatmapLayerRef = useRef<HTMLCanvasElement | null>(null);

    const panRef = useRef({ x: 0, y: 0, scale: 1, dragging: false, startX: 0, startY: 0, startPanX: 0, startPanY: 0 });
    const [hasInit, setHasInit] = useState(false);
    const [showLabels, setShowLabels] = useState(true);

    const drawRef = useRef<() => void>(() => {});

    const resetView = useCallback(() => {
        const container = containerRef.current;
        if (!container) return;
        const rect = container.getBoundingClientRect();
        const fitScale = Math.min(rect.width / LOGICAL_SIZE, rect.height / LOGICAL_SIZE) * 0.95;
        panRef.current = {
            ...panRef.current,
            x: rect.width / 2,
            y: rect.height / 2,
            scale: fitScale
        };
        if (imgRef.current) requestAnimationFrame(() => drawRef.current());
    }, []);

    const zoomTo = useCallback((zoomFactor: number, focusX?: number, focusY?: number) => {
        const container = containerRef.current;
        if (!container) return;
        const rect = container.getBoundingClientRect();

        const fx = focusX ?? rect.width / 2;
        const fy = focusY ?? rect.height / 2;

        const pan = panRef.current;
        const newScale = Math.max(0.2, Math.min(20, pan.scale * zoomFactor));

        pan.x = fx - (fx - pan.x) * (newScale / pan.scale);
        pan.y = fy - (fy - pan.y) * (newScale / pan.scale);
        pan.scale = newScale;

        requestAnimationFrame(() => drawRef.current());
    }, []);

    // Pre-parse data heavily to ensure buttery smooth pan/zoom frames
    const parsedData = useMemo(() => {
        const paths = new Map<string, { b: number, pixels: { px: number, py: number, t: number }[] }>();
        const markers: { e: string, color: string, symbol: string, px: number, py: number, t: number }[] = [];

        for (const evt of events) {
            const pt = worldToPixel(evt.x, evt.z, mapId);
            if (evt.e === 'Position' || evt.e === 'BotPosition') {
                if (!paths.has(evt.u)) paths.set(evt.u, { b: evt.b, pixels: [] });
                paths.get(evt.u)!.pixels.push({ px: pt.px, py: pt.py, t: evt.t });
            } else {
                markers.push({
                    e: evt.e,
                    color: EVENT_COLORS[evt.e] || '#fff',
                    symbol: EVENT_SYMBOLS[evt.e] || '●',
                    px: pt.px,
                    py: pt.py,
                    t: evt.t,
                });
            }
        }
        return { paths: Array.from(paths.values()), markers };
    }, [events, mapId]);

    // Load minimap image
    useEffect(() => {
        const img = new Image();
        img.src = MAP_CONFIGS[mapId].minimapFile;
        img.onload = () => {
            imgRef.current = img;
            resetView();
        };
    }, [mapId, resetView]);

    // Generate heatmap only when time or mode changes, NOT on zoom/pan
    useEffect(() => {
        if (heatmapMode === 'none') {
            heatmapLayerRef.current = null;
            requestAnimationFrame(() => drawRef.current());
            return;
        }

        let heatItems: { px: number, py: number }[] = [];
        if (heatmapMode === 'kills') {
            heatItems = parsedData.markers.filter(m => m.t <= currentTime && (m.e === 'Kill' || m.e === 'BotKill'));
        } else if (heatmapMode === 'deaths') {
            heatItems = parsedData.markers.filter(m => m.t <= currentTime && (m.e === 'Killed' || m.e === 'BotKilled' || m.e === 'KilledByStorm'));
        } else if (heatmapMode === 'traffic') {
            heatItems = [];
            for (const p of parsedData.paths) {
                for (let i = 0; i < p.pixels.length; i++) {
                    if (p.pixels[i].t <= currentTime) {
                        heatItems.push(p.pixels[i]);
                    } else break;
                }
            }
            if (heatItems.length > 2000) {
                const step = Math.ceil(heatItems.length / 2000);
                heatItems = heatItems.filter((_, i) => i % step === 0);
            }
        }

        if (heatItems.length === 0) {
            heatmapLayerRef.current = null;
            requestAnimationFrame(() => drawRef.current());
            return;
        }

        const radius = heatmapMode === 'traffic' ? 15 : 20;
        const intensity = heatmapMode === 'traffic' ? 0.3 : 0.8;

        const tCanvas = document.createElement('canvas');
        tCanvas.width = LOGICAL_SIZE;
        tCanvas.height = LOGICAL_SIZE;
        const tCtx = tCanvas.getContext('2d')!;

        for (const item of heatItems) {
            const gradient = tCtx.createRadialGradient(item.px, item.py, 0, item.px, item.py, radius);
            gradient.addColorStop(0, `rgba(255, 0, 0, ${intensity})`);
            gradient.addColorStop(1, 'rgba(255, 0, 0, 0)');
            tCtx.fillStyle = gradient;
            tCtx.fillRect(item.px - radius, item.py - radius, radius * 2, radius * 2);
        }

        const imageData = tCtx.getImageData(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);
        const data = imageData.data;
        const palette = createHeatPalette();

        for (let i = 0; i < data.length; i += 4) {
            const alpha = data[i + 3];
            if (alpha > 0) {
                const idx = Math.min(255, alpha) * 4;
                data[i] = palette[idx];
                data[i + 1] = palette[idx + 1];
                data[i + 2] = palette[idx + 2];
                data[i + 3] = Math.min(200, alpha * 2);
            }
        }

        tCtx.putImageData(imageData, 0, 0);
        heatmapLayerRef.current = tCanvas;

        // Trigger render after updating heatmap
        requestAnimationFrame(() => drawRef.current());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [parsedData, currentTime, heatmapMode]);

    const draw = useCallback(() => {
        const canvas = canvasRef.current;
        const img = imgRef.current;
        if (!canvas || !img) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const { x: panX, y: panY, scale } = panRef.current;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Support high precision displays
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

        ctx.translate(panX, panY);
        ctx.scale(scale, scale);

        // 1. Draw minimap
        ctx.drawImage(img, -LOGICAL_SIZE / 2, -LOGICAL_SIZE / 2, LOGICAL_SIZE, LOGICAL_SIZE);

        // 2. Hide baked-in compass
        ctx.fillStyle = '#070b14';
        ctx.fillRect(-LOGICAL_SIZE / 2, LOGICAL_SIZE / 2 - 120, 120, 120);

        // 3. Draw Heatmap (from precomputed logical canvas buffer)
        if (heatmapLayerRef.current) {
            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = 0.8;
            ctx.drawImage(heatmapLayerRef.current, -LOGICAL_SIZE / 2, -LOGICAL_SIZE / 2, LOGICAL_SIZE, LOGICAL_SIZE);
            ctx.globalAlpha = 1.0;
            ctx.globalCompositeOperation = 'source-over';
        }

        // 4. Draw Player Paths
        const renderTime = playbackTimeRef ? playbackTimeRef.current : currentTime;

        for (const { b, pixels } of parsedData.paths) {
            const isBot = b === 1;

            if (isBot && (!showBots || !visibleEvents.has('BotPosition'))) continue;
            if (!isBot && (!showHumans || !visibleEvents.has('Position'))) continue;
            if (pixels.length === 0 || pixels[0].t > renderTime) continue;

            let drawCount = 0;
            for (let i = 0; i < pixels.length; i++) {
                if (pixels[i].t > renderTime) break;
                drawCount++;
            }

            if (drawCount < 2) continue;

            ctx.beginPath();
            ctx.strokeStyle = isBot ? 'rgba(255, 107, 53, 0.4)' : 'rgba(0, 212, 255, 0.5)';
            ctx.lineWidth = isBot ? 1.2 / scale : 1.8 / scale;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';

            ctx.moveTo(pixels[0].px - LOGICAL_SIZE / 2, pixels[0].py - LOGICAL_SIZE / 2);
            for (let i = 1; i < drawCount; i++) {
                ctx.lineTo(pixels[i].px - LOGICAL_SIZE / 2, pixels[i].py - LOGICAL_SIZE / 2);
            }
            ctx.stroke();

            // Path Head
            const lastPt = pixels[drawCount - 1];
            const headX = lastPt.px - LOGICAL_SIZE / 2;
            const headY = lastPt.py - LOGICAL_SIZE / 2;

            ctx.save();
            ctx.translate(headX, headY);
            ctx.scale(1 / scale, 1 / scale);

            ctx.beginPath();
            ctx.arc(0, 0, isBot ? 4 : 5, 0, Math.PI * 2);
            ctx.fillStyle = isBot ? '#ff6b35' : '#00d4ff';
            ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.5)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            if (showLabels) {
                ctx.fillStyle = isBot ? '#ff6b35' : '#00d4ff';
                ctx.font = `600 14px Inter, sans-serif`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(isBot ? 'Bot' : 'Human', 8, 0);
            }
            ctx.restore();
        }

        // 5. Draw Markers
        for (const m of parsedData.markers) {
            if (m.t > renderTime || !visibleEvents.has(m.e)) continue;

            const px = m.px - LOGICAL_SIZE / 2;
            const py = m.py - LOGICAL_SIZE / 2;

            ctx.save();
            ctx.translate(px, py);
            ctx.scale(1 / scale, 1 / scale);

            ctx.shadowColor = m.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(0, 0, 10, 0, Math.PI * 2);
            ctx.fillStyle = m.color + '40';
            ctx.fill();
            ctx.strokeStyle = m.color;
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = m.color;
            ctx.font = `bold 16px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(m.symbol, 0, 0);

            if (showLabels) {
                ctx.font = `500 13px Inter, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'top';
                ctx.shadowBlur = 4;
                ctx.shadowColor = '#000000';
                ctx.fillText(m.e, 0, 14);
            }
            ctx.restore();
        }
    }, [parsedData, showHumans, showBots, visibleEvents, showLabels, playbackTimeRef, currentTime]);

    useEffect(() => {
        drawRef.current = draw;
    }, [draw]);

    // Unconditional render loop decoupled from React state for 60fps stable playback
    useEffect(() => {
        let animId: number;
        const loop = () => {
             drawRef.current();
             animId = requestAnimationFrame(loop);
        };
        animId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(animId);
    }, []);

    useEffect(() => {
        const container = containerRef.current;
        const canvas = canvasRef.current;
        if (!container || !canvas) return;

        const ro = new ResizeObserver(() => {
            const rect = container.getBoundingClientRect();
            canvas.width = rect.width * window.devicePixelRatio;
            canvas.height = rect.height * window.devicePixelRatio;
            canvas.style.width = rect.width + 'px';
            canvas.style.height = rect.height + 'px';

            if (!hasInit && imgRef.current) {
                resetView();
                setHasInit(true);
            } else {
                requestAnimationFrame(() => drawRef.current());
            }
        });
        ro.observe(container);
        return () => ro.disconnect();
    }, [draw, resetView, hasInit]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            
            // Use exponential scale based on deltaY for buttery smooth trackpad and mouse wheel support
            // This prevents the map from instantly zooming to 20x or 0.2x and "vanishing"
            const zoomFactor = Math.pow(0.995, e.deltaY);
            zoomTo(zoomFactor, mouseX, mouseY);
        };

        const onMouseDown = (e: MouseEvent) => {
            const pan = panRef.current;
            pan.dragging = true;
            pan.startX = e.clientX;
            pan.startY = e.clientY;
            pan.startPanX = pan.x;
            pan.startPanY = pan.y;
        };

        const onMouseMove = (e: MouseEvent) => {
            const pan = panRef.current;
            if (!pan.dragging) return;
            pan.x = pan.startPanX + (e.clientX - pan.startX);
            pan.y = pan.startPanY + (e.clientY - pan.startY);
            requestAnimationFrame(() => drawRef.current());
        };

        const onMouseUp = () => {
            panRef.current.dragging = false;
        };

        canvas.addEventListener('wheel', onWheel, { passive: false });
        canvas.addEventListener('mousedown', onMouseDown);
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);

        return () => {
            canvas.removeEventListener('wheel', onWheel);
            canvas.removeEventListener('mousedown', onMouseDown);
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
        };
    }, [draw, zoomTo]);

    return (
        <div ref={containerRef} className={styles.container}>
            <canvas ref={canvasRef} className={styles.canvas} />

            <div className={`${styles.controls} ${isAIPanelOpen ? styles.controlsShifted : ''}`}>
                <button onClick={() => zoomTo(1.2)} title="Zoom In">＋</button>
                <button onClick={resetView} title="Reset View">⤢</button>
                <button onClick={() => zoomTo(1 / 1.2)} title="Zoom Out">−</button>
                <div style={{ height: '8px' }} />
                <button
                    onClick={() => setShowLabels(!showLabels)}
                    title="Toggle Text Labels"
                    style={{
                        fontSize: '12px',
                        fontWeight: 'bold',
                        background: showLabels ? 'rgba(0, 212, 255, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                        borderColor: showLabels ? '#00d4ff' : 'rgba(255, 255, 255, 0.1)'
                    }}
                >
                    {showLabels ? '🏷️' : <s>🏷️</s>}
                </button>
            </div>

            {events.length === 0 && (
                <div className={styles.placeholder}>
                    <p className={styles.placeholderIcon}>🗺️</p>
                    <p className={styles.placeholderText}>Select a match to visualize</p>
                    <p className={styles.placeholderHint}>Choose a match from the sidebar to see player journeys on the map</p>
                </div>
            )}
        </div>
    );
}

function createHeatPalette(): Uint8ClampedArray {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 1;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createLinearGradient(0, 0, 256, 0);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(0.15, '#0b1354');
    gradient.addColorStop(0.3, '#3b1f8e');
    gradient.addColorStop(0.45, '#db2763');
    gradient.addColorStop(0.65, '#ff6b35');
    gradient.addColorStop(0.85, '#ffc233');
    gradient.addColorStop(1, '#fffdf0');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 1);
    return ctx.getImageData(0, 0, 256, 1).data as unknown as Uint8ClampedArray;
}
