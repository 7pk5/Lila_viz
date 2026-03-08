'use client';

import { useRef, useEffect, useCallback } from 'react';
import styles from './Timeline.module.css';

interface TimelineProps {
    minTs: number;
    maxTs: number;
    currentTime: number;
    playbackTimeRef: React.MutableRefObject<number>;
    isPlaying: boolean;
    speed: number;
    onTimeChange: (time: number) => void;
    onPlayPause: () => void;
    onSpeedChange: (speed: number) => void;
}

const SPEEDS = [1, 2, 5, 10, 25];

export default function Timeline({
    minTs,
    maxTs,
    currentTime,
    playbackTimeRef,
    isPlaying,
    speed,
    onTimeChange,
    onPlayPause,
    onSpeedChange,
}: TimelineProps) {
    const sliderRef = useRef<HTMLDivElement>(null);
    const fillNodeRef = useRef<HTMLDivElement>(null);
    const thumbNodeRef = useRef<HTMLDivElement>(null);
    const timeNodeRef = useRef<HTMLSpanElement>(null);

    const duration = maxTs - minTs;
    const progress = duration > 0 ? (currentTime - minTs) / duration : 0;

    const formatTime = (ms: number): string => {
        const totalSec = Math.floor((ms - minTs) / 1000);
        const minutes = Math.floor(totalSec / 60);
        const seconds = totalSec % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    const handleSliderClick = useCallback((e: React.MouseEvent | MouseEvent) => {
        const slider = sliderRef.current;
        if (!slider) return;
        const rect = slider.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const finalTime = Math.floor(minTs + ratio * duration);
        playbackTimeRef.current = finalTime;
        onTimeChange(finalTime);
    }, [minTs, duration, onTimeChange, playbackTimeRef]);

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        handleSliderClick(e);

        const onMove = (e: MouseEvent) => handleSliderClick(e);
        const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    }, [handleSliderClick]);

    const timeRef = useRef(currentTime);
    const speedRef = useRef(speed);
    
    // Sync React state to refs so the animation loop doesn't constantly tear down
    useEffect(() => { playbackTimeRef.current = currentTime; }, [currentTime, playbackTimeRef]);
    useEffect(() => { speedRef.current = speed; }, [speed]);

    // Playback loop
    useEffect(() => {
        if (!isPlaying) return;

        let lastFrame = performance.now();
        let animId: number;

        const step = (now: number) => {
            const delta = now - lastFrame;
            lastFrame = now;

            // Apply 0.7x multiplier to all speeds dynamically without changing the UI label
            const displaySpeed = speedRef.current * 0.7;
            const newTime = playbackTimeRef.current + delta * displaySpeed;

            if (newTime >= maxTs) {
                playbackTimeRef.current = maxTs;
                onTimeChange(maxTs);
                onPlayPause(); // Auto-pause at end
                return;
            }
            // Update ref locally immediately for MapCanvas next frame
            playbackTimeRef.current = newTime;
            
            // Bypass React virtual DOM diffing entirely to prevent performance collapse
            // Calculate progress and mutate raw CSS directly
            if (duration > 0) {
                const ratio = (newTime - minTs) / duration;
                if (fillNodeRef.current) fillNodeRef.current.style.width = `${ratio * 100}%`;
                if (thumbNodeRef.current) thumbNodeRef.current.style.left = `${ratio * 100}%`;
                if (timeNodeRef.current) timeNodeRef.current.innerText = formatTime(newTime);
            }
            
            animId = requestAnimationFrame(step);
        };

        animId = requestAnimationFrame(step);
        return () => cancelAnimationFrame(animId);
    }, [isPlaying, maxTs, minTs, onTimeChange, onPlayPause, playbackTimeRef, formatTime, duration]);

    if (duration <= 0) return null;

    return (
        <div className={styles.timeline}>
            <button className={styles.playBtn} onClick={onPlayPause}>
                {isPlaying ? '❚❚' : '▶'}
            </button>

            <span className={styles.time} ref={timeNodeRef}>{formatTime(currentTime)}</span>

            <div
                ref={sliderRef}
                className={styles.slider}
                onMouseDown={handleMouseDown}
            >
                <div className={styles.track} />
                <div
                    ref={fillNodeRef}
                    className={styles.fill}
                    style={{ width: `${progress * 100}%` }}
                />
                <div
                    ref={thumbNodeRef}
                    className={styles.thumb}
                    style={{ left: `${progress * 100}%` }}
                />
            </div>

            <span className={styles.time}>{formatTime(maxTs)}</span>

            <div className={styles.speedControls}>
                {SPEEDS.map(s => (
                    <button
                        key={s}
                        className={`${styles.speedBtn} ${speed === s ? styles.speedBtnActive : ''}`}
                        onClick={() => onSpeedChange(s)}
                    >
                        {s}×
                    </button>
                ))}
            </div>
        </div>
    );
}
