'use client';

import { useState, useEffect, useRef } from 'react';
import { useChat } from 'ai/react';
import { MatchManifestEntry, MatchData } from '@/lib/types';
import styles from './AIPanel.module.css';
import { Settings, X, Send, Bot, User, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface AIPanelProps {
    isOpen: boolean;
    onClose: () => void;
    currentMatchData: MatchData | null;
    manifestEntry: MatchManifestEntry | null;
}

type Provider = 'openai' | 'anthropic' | 'google' | 'groq';

const PROVIDER_MODELS: Record<Provider, string[]> = {
    openai: ['gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    anthropic: ['claude-3-5-sonnet-20240620', 'claude-3-opus-20240229', 'claude-3-haiku-20240307'],
    google: [
        'gemini-2.0-flash', 
        'gemini-1.5-pro', 
        'gemini-1.5-flash'
    ],
    groq: [
        'llama-3.3-70b-versatile', 
        'llama-3.1-8b-instant', 
        'mixtral-8x7b-32768', 
        'gemma2-9b-it', 
        'deepseek-r1-distill-llama-70b'
    ]
};

export default function AIPanel({
    isOpen,
    onClose,
    currentMatchData,
    manifestEntry
}: AIPanelProps) {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [provider, setProvider] = useState<Provider>('openai');
    const [model, setModel] = useState('gpt-4o');
    const [apiKey, setApiKey] = useState('');

    // Load config from localStorage
    useEffect(() => {
        const savedProvider = localStorage.getItem('ai_provider') as Provider;
        const savedModel = localStorage.getItem('ai_model');
        const savedKey = localStorage.getItem('ai_apikey_' + (savedProvider || 'openai'));

        if (savedProvider && PROVIDER_MODELS[savedProvider]) {
            setProvider(savedProvider);
            
            // Validate that the saved model still exists for this provider
            if (savedModel && PROVIDER_MODELS[savedProvider].includes(savedModel)) {
                setModel(savedModel);
            } else {
                // Reset to default if model is decommissioned or unknown
                const defaultModel = PROVIDER_MODELS[savedProvider][0];
                setModel(defaultModel);
                localStorage.setItem('ai_model', defaultModel);
            }
        }
        
        if (savedKey) setApiKey(savedKey);
    }, []);

    const handleProviderChange = (newProvider: Provider) => {
        setProvider(newProvider);
        setModel(PROVIDER_MODELS[newProvider][0]);
        const savedKey = localStorage.getItem('ai_apikey_' + newProvider) || '';
        setApiKey(savedKey);

        localStorage.setItem('ai_provider', newProvider);
        localStorage.setItem('ai_model', PROVIDER_MODELS[newProvider][0]);
    };

    const handleKeyChange = (key: string) => {
        setApiKey(key);
    };

    const handleSaveKey = () => {
        localStorage.setItem('ai_apikey_' + provider, apiKey);
        setIsSettingsOpen(false);
    };

    const handleModelChange = (newModel: string) => {
        setModel(newModel);
        localStorage.setItem('ai_model', newModel);
    };

    // Build rich context from the actual match data
    const buildMatchContext = (): string => {
        if (!currentMatchData || !manifestEntry) {
            return 'No match is currently selected. Ask the user to select a match from the sidebar first.';
        }

        const ec = manifestEntry.eventCounts || {};
        const durationSec = manifestEntry.duration;
        const durationMin = Math.round(durationSec / 60);

        // Gather per-player stats from the raw events
        const playerStats: Record<string, { positions: number; kills: number; deaths: number; loots: number; isBot: boolean }> = {};
        for (const evt of currentMatchData.events) {
            const id = evt.u;
            if (!playerStats[id]) {
                playerStats[id] = { positions: 0, kills: 0, deaths: 0, loots: 0, isBot: evt.b === 1 };
            }
            const s = playerStats[id];
            if (evt.e === 'Position' || evt.e === 'BotPosition') s.positions++;
            else if (evt.e === 'Kill' || evt.e === 'BotKill') s.kills++;
            else if (evt.e === 'Killed' || evt.e === 'BotKilled') s.deaths++;
            else if (evt.e === 'Loot') s.loots++;
        }

        const playerLines = Object.entries(playerStats).map(([id, s]) => {
            const type = s.isBot ? 'Bot' : 'Human';
            return `  - ${type} ${id.substring(0, 8)}: ${s.kills} kills, ${s.deaths} deaths, ${s.loots} loots, ${s.positions} position samples`;
        }).join('\n');

        return `MATCH TELEMETRY DATA (This is the ONLY data you have access to):
- Match ID: ${currentMatchData.id}
- Map: ${currentMatchData.map}
- Day: ${currentMatchData.day}
- Duration: ${durationMin} minutes (${durationSec} seconds)
- Total Players: ${manifestEntry.players} (Humans: ${manifestEntry.humans}, Bots: ${manifestEntry.bots})
- Total Events: ${manifestEntry.events}

EVENT BREAKDOWN:
- Human Position samples: ${ec.Position || 0}
- Bot Position samples: ${ec.BotPosition || 0}
- Human Kills: ${ec.Kill || 0}
- Bot Kills (human killed bot): ${ec.BotKill || 0}
- Human Deaths: ${ec.Killed || 0}
- Bot Deaths (bot killed human): ${ec.BotKilled || 0}
- Loot Pickups: ${ec.Loot || 0}
- Storm Deaths: ${ec.KilledByStorm || 0}

PER-PLAYER BREAKDOWN:
${playerLines}

You must ONLY use the data above to answer questions. If a question asks about something not present (weapon names, player usernames, specific building names, etc.), state that this telemetry does not include that data.`;
    };

    const matchContext = buildMatchContext();

    const { messages, input, handleInputChange, handleSubmit, setMessages, isLoading } = useChat({
        api: '/api/chat',
        body: { provider, apiKey, model, context: matchContext },
        initialMessages: [{
            id: 'welcome',
            role: 'assistant',
            content: 'Hello! I am your AI Map Analyst. Select a match from the sidebar, then ask me about kills, loot patterns, bot performance, or map balance.'
        }]
    });

    // Auto-scroll to bottom of chat
    const messagesEndRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    if (!isOpen) return null;

    return (
        <div className={styles.panelOverlay}>
            <div className={styles.panel}>
                {/* Header */}
                <div className={styles.header}>
                    <div className={styles.headerTitle}>
                        <Sparkles size={18} className={styles.accentIcon} />
                        <h2>LILA AI Assistant</h2>
                    </div>
                    <div className={styles.headerActions}>
                        <button
                            className={`${styles.iconBtn} ${isSettingsOpen ? styles.iconBtnActive : ''}`}
                            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                            title="AI Settings"
                        >
                            <Settings size={18} />
                        </button>
                        <button className={styles.iconBtn} onClick={onClose} title="Close Panel">
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Settings Overlay */}
                {isSettingsOpen && (
                    <div className={styles.settingsBox}>
                        <h3>API Configuration</h3>
                        <p className={styles.settingsSub}>Keys are stored locally in your browser and never saved to our servers.</p>

                        <div className={styles.formGroup}>
                            <label>Provider</label>
                            <select value={provider} onChange={(e) => handleProviderChange(e.target.value as Provider)}>
                                <option value="openai">OpenAI</option>
                                <option value="anthropic">Anthropic (Claude)</option>
                                <option value="google">Google (Gemini)</option>
                                <option value="groq">Groq (Llama/Mixtral)</option>
                            </select>
                        </div>

                        <div className={styles.formGroup}>
                            <label>Model</label>
                            <select value={model} onChange={(e) => handleModelChange(e.target.value)}>
                                {PROVIDER_MODELS[provider].map(m => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </select>
                        </div>

                        <div className={styles.formGroup}>
                            <label>API Key</label>
                            <input
                                type="password"
                                placeholder={`Enter ${provider} API Key...`}
                                value={apiKey}
                                onChange={(e) => handleKeyChange(e.target.value)}
                            />
                        </div>

                        <button
                            className={styles.saveBtn}
                            onClick={handleSaveKey}
                        >
                            Save Settings
                        </button>
                    </div>
                )}

                {/* Chat Control Header */}
                <div className={styles.chatControls}>
                    <button
                        className={styles.resetChatBtn}
                        onClick={() => {
                            if (confirm('Are you sure you want to clear the chat history?')) {
                                setMessages([{ id: 'welcome', role: 'assistant', content: 'Chat cleared. How can I help?' }]);
                            }
                        }}
                        title="Clear Chat History"
                    >
                        🗑️ Clear Chat
                    </button>
                </div>

                {/* Chat Message List */}
                <div className={styles.chatArea}>
                    {messages.map((m: any) => {
                        if (m.role === 'system') return null;

                        return (
                            <div key={m.id} className={`${styles.message} ${m.role === 'user' ? styles.userMessage : styles.aiMessage}`}>
                                <div className={styles.avatar}>
                                    {m.role === 'user' ? <User size={14} /> : <Bot size={14} />}
                                </div>
                                <div className={styles.messageContent}>
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        {m.content}
                                    </ReactMarkdown>
                                </div>
                            </div>
                        );
                    })}
                    {isLoading && (
                        <div className={`${styles.message} ${styles.aiMessage}`}>
                            <div className={styles.avatar}><Bot size={14} /></div>
                            <div className={styles.messageContent}>
                                <span className={styles.thinking}>Thinking...</span>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Suggestion Chips */}
                {messages.length <= 1 && (
                    <div className={styles.suggestions}>
                        <button onClick={() => handleInputChange({ target: { value: "Where are the deadliest choke points in this match?" } } as any)}>Where are the deadly choke points?</button>
                        <button onClick={() => handleInputChange({ target: { value: "Analyze the bot performance compared to human players." } } as any)}>Bots vs Humans performance?</button>
                        <button onClick={() => handleInputChange({ target: { value: "Where does most of the looting happen on this map?" } } as any)}>Analyze looting clusters</button>
                    </div>
                )}

                {/* Input Area */}
                <form
                    className={styles.inputArea}
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!apiKey) {
                            alert('Please set your API key in the settings (⚙️) first!');
                            setIsSettingsOpen(true);
                            return;
                        }
                        handleSubmit(e);
                    }}
                >
                    <input
                        className={styles.textInput}
                        value={input}
                        onChange={handleInputChange}
                        placeholder={apiKey ? "Ask about the current match data..." : "Set API Key in settings first..."}
                        disabled={isLoading}
                    />
                    <button type="submit" disabled={!input || isLoading} className={styles.sendButton}>
                        <Send size={16} />
                    </button>
                </form>
            </div>
        </div>
    );
}
