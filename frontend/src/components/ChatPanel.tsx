import { useRef, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import type { Components } from 'react-markdown';
import { useChat } from '../hooks/useChat';
import { useWebSocket } from '../hooks/useWebSocket';

const mdComponents: Components = {
  code({ className, children, ...props }) {
    const langMatch = className ? className.match(/language-(\w+)/) : null;
    if (!langMatch) return <code className="bg-gray-200 rounded px-1 text-xs font-mono" {...props}>{children}</code>;
    return (
      <SyntaxHighlighter style={oneLight} language={langMatch[1]} PreTag="div" className="rounded text-xs">
        {String(children).replace(/\n$/, '')}
      </SyntaxHighlighter>
    );
  },
};

const STATUS_DOT: Record<string, string> = {
  connected: 'bg-green-400',
  connecting: 'bg-yellow-400 animate-pulse',
  disconnected: 'bg-red-400',
};

export function ChatPanel({ missionId }: { missionId: string }) {
  const { messages, streamingToken, sending, sendMessage } = useChat(missionId);
  const { status } = useWebSocket();
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, streamingToken]);

  const submit = () => {
    if (!input.trim() || sending) return;
    sendMessage(input.trim());
    setInput('');
  };

  return (
    <div className="flex flex-col h-full border border-gray-200 rounded-lg overflow-hidden">
      <div className="bg-gray-50 px-4 py-2 border-b text-sm font-medium text-gray-700 flex items-center justify-between">
        <span>AI Hints</span>
        <span className="flex items-center gap-1.5 text-xs text-gray-500">
          <span className={`w-2 h-2 rounded-full ${STATUS_DOT[status]}`} />
          {status}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map(m => (
          <div key={m.messageId} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-prose px-3 py-2 rounded-lg text-sm ${m.role === 'user' ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-800'}`}>
              {m.role === 'user' ? m.content : (
                <div className="prose prose-sm max-w-none">
                  <ReactMarkdown components={mdComponents}>{m.content}</ReactMarkdown>
                </div>
              )}
            </div>
          </div>
        ))}
        {streamingToken && (
          <div className="flex justify-start">
            <div className="max-w-prose px-3 py-2 rounded-lg text-sm bg-gray-100 text-gray-800">
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown components={mdComponents}>{streamingToken}</ReactMarkdown>
              </div>
              <span className="animate-pulse">&#x258A;</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="border-t p-3 flex gap-2">
        <input
          value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && submit()}
          disabled={sending} placeholder="Ask for a hint..."
          className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm disabled:opacity-50"
        />
        <button onClick={submit} disabled={sending || !input.trim()}
          className="px-4 py-2 bg-orange-500 text-white rounded text-sm disabled:opacity-50">
          Send
        </button>
      </div>
    </div>
  );
}
