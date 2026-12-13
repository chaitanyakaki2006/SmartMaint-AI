import React, { useState } from 'react';
import { Bot, Send, Sparkles, User } from 'lucide-react';
import { api } from '../api';
import type { AssistantResponse } from '../types';

interface MessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: string[];
  followups?: string[];
}

const STARTER_PROMPTS = [
  'Which machine needs maintenance first?',
  'What happens if M-103 fails tomorrow?',
  'Which spare parts should we purchase?',
  'Which production line has the highest risk?',
  'How can we reduce production downtime?',
];

export const AIAssistant: React.FC = () => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! I am the SmartMaint AI Operations Assistant. Ask me about maintenance priorities, what-if breakdown impacts (e.g., M-103), spare-part procurement, or production line risk. Every answer is retrieved directly from live backend models and simulations.',
      sources: ['RF Failure Model', 'Maintenance Priority Engine', 'Demand Forecasting'],
      followups: STARTER_PROMPTS.slice(0, 3),
    },
  ]);

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: MessageItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const res: AssistantResponse = await api.askAssistant(trimmed);
      const botMsg: MessageItem = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.answer,
        sources: res.data_sources,
        followups: res.suggested_followups,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
      {/* Main Chat Panel */}
      <section className="xl:col-span-3 glass-panel rounded-2xl p-5 flex flex-col h-[620px]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">AI Operations Assistant</h2>
              <p className="text-[11px] text-slate-400">
                Grounded rule-based engine · Zero fabricated values
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
            LIVE DATA GROUNDED
          </span>
        </div>

        {/* Message History */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="h-7 w-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 mt-1">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                  msg.role === 'user'
                    ? 'bg-sky-600/25 border border-sky-500/40 text-white'
                    : 'bg-slate-900/85 border border-slate-800 text-slate-200'
                }`}
              >
                <p>{msg.text}</p>
                {msg.sources && msg.sources.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {msg.sources.map((src) => (
                      <span
                        key={src}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700"
                      >
                        {src}
                      </span>
                    ))}
                  </div>
                )}
                {msg.followups && msg.followups.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {msg.followups.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendQuestion(q)}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/25 transition text-left"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="h-7 w-7 rounded-lg bg-sky-500/20 border border-sky-500/40 flex items-center justify-center shrink-0 mt-1">
                  <User className="h-3.5 w-3.5 text-sky-300" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="text-xs text-slate-400 font-mono pl-10">
              Querying backend models and simulator...
            </div>
          )}
        </div>

        {error && <div className="text-xs text-rose-400 pb-2">{error}</div>}

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="pt-3 border-t border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask e.g. 'What happens if M-103 fails tomorrow?'..."
            className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length < 2}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-semibold text-sm inline-flex items-center gap-1.5 disabled:opacity-50 transition"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </section>

      {/* Quick Prompt Sidebar */}
      <aside className="glass-panel rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Quick Operational Queries</h3>
          <p className="text-xs text-slate-400 mt-1">
            Click any prompt to query real-time backend state.
          </p>
        </div>
        <div className="space-y-2">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendQuestion(prompt)}
              className="w-full text-left p-3 rounded-xl bg-slate-900/75 hover:bg-slate-800/80 border border-slate-800 hover:border-sky-500/40 text-xs text-slate-200 transition"
            >
              {prompt}
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
};
