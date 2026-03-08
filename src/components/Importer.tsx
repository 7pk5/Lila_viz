'use client';

import { useState, useCallback } from 'react';
import { parseParquetFiles } from '@/lib/importer';
import { MatchData, MatchManifestEntry } from '@/lib/types';
import styles from './Importer.module.css';

interface ImporterProps {
    onImportComplete: (match: MatchData, manifest: MatchManifestEntry) => void;
    onClose: () => void;
}

export default function Importer({ onImportComplete, onClose }: ImporterProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState({ current: 0, total: 0, file: '' });

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const processFiles = async (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;

        // Filter out non-parquet files (though parquet might not have an extension, typically we just check size or assume all drops are valid)
        const files = Array.from(fileList).filter(f => !f.name.startsWith('.'));
        if (files.length === 0) return;

        setIsProcessing(true);
        try {
            const { match, manifestEntry } = await parseParquetFiles(files, (filename, index, total) => {
                setProgress({ current: index, total, file: filename });
            });
            onImportComplete(match, manifestEntry);
        } catch (err) {
            console.error('Import failed:', err);
            alert('Failed to parse the imported files. Ensure they are valid LILA BLACK parquet files.');
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        processFiles(e.dataTransfer.files);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        processFiles(e.target.files);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={e => e.stopPropagation()}>
                <div className={styles.header}>
                    <h2 className={styles.title}>Import Parquet Data</h2>
                    <button className={styles.closeBtn} onClick={onClose}>×</button>
                </div>

                <div
                    className={`${styles.dropZone} ${isDragging ? styles.dragging : ''} ${isProcessing ? styles.processing : ''}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                >
                    {isProcessing ? (
                        <div className={styles.loadingState}>
                            <div className={styles.spinner} />
                            <p className={styles.statusText}>
                                Parsing {progress.current} / {progress.total}
                            </p>
                            <p className={styles.filenameText}>{progress.file}</p>
                        </div>
                    ) : (
                        <div className={styles.emptyState}>
                            <span className={styles.uploadIcon}>📥</span>
                            <p className={styles.primaryText}>Drag & drop raw .parquet files here</p>
                            <p className={styles.secondaryText}>or</p>
                            <label className={styles.browseBtn}>
                                Browse Files
                                <input
                                    type="file"
                                    multiple
                                    className={styles.fileInput}
                                    onChange={handleFileSelect}
                                />
                            </label>
                            <p className={styles.noteText}>
                                Select all the player files for a single match to merge them locally. Data is processed in-browser.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
