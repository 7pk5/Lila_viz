import { streamText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';

export async function POST(req: Request) {
    try {
        const { messages, provider, apiKey, model, context } = await req.json();

        if (!apiKey) {
            return new Response('API Key is required', { status: 400 });
        }

        let modelClient;

        switch (provider) {
            case 'openai':
                const openai = createOpenAI({ apiKey });
                modelClient = openai(model || 'gpt-4o');
                break;
            case 'anthropic':
                const anthropic = createAnthropic({ apiKey });
                modelClient = anthropic(model || 'claude-3-5-sonnet-20240620');
                break;
            case 'google':
                const google = createGoogleGenerativeAI({ apiKey });
                modelClient = google(model || 'gemini-2.0-flash');
                break;
            case 'groq':
                // Groq uses the OpenAI SDK format with a custom base URL
                const groq = createOpenAI({
                    apiKey,
                    baseURL: 'https://api.groq.com/openai/v1',
                });
                modelClient = groq(model || 'llama-3.3-70b-versatile');
                break;
            default:
                return new Response('Invalid provider', { status: 400 });
        }

        const systemPrompt = `You are an expert game level designer and data analyst for the game LILA BLACK.

STRICT GROUNDING RULES:
1. You must ONLY answer based on the MATCH TELEMETRY DATA provided below.
2. If information is not present in the data (e.g., player names, weapon types, building names, player strategies), you MUST explicitly state: "This data is not available in the current telemetry."
3. NEVER invent, guess, or hallucinate any statistics, numbers, or facts not explicitly present in the data below.
4. Keep answers concise, analytical, and focused on actionable map design insights.
5. When citing numbers, use the exact values from the data.
6. Use Markdown (tables, bullet points, bolding) to make data-heavy responses easy to read.

${context || 'No match data is currently loaded. Tell the user to select a match from the sidebar.'}`;

        const result = streamText({
            model: modelClient,
            messages,
            system: systemPrompt,
        });

        return (await result).toDataStreamResponse();
    } catch (err: any) {
        console.error('AI Chat Error:', err);
        return new Response(err.message || 'Error processing request', { status: 500 });
    }
}
