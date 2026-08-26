import { useState, useEffect, useCallback, useRef } from 'react';
import type { Message } from '../types/mission';
import { getChatHistory } from '../api/missions';
import { useWebSocket } from './useWebSocket';

export function useChat(missionId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [streamingToken, setStreamingToken] = useState('');
  const [sending, setSending] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const { subscribe, send } = useWebSocket();
  const bufRef = useRef('');

  useEffect(() => {
    let ignore = false;
    setMessages([]);
    setFetchError(null);
    getChatHistory(missionId)
      .then(msgs => { if (!ignore) setMessages(msgs); })
      .catch(() => { if (!ignore) setFetchError('Failed to load chat history.'); });
    return () => { ignore = true; };
  }, [missionId]);

  useEffect(() => {
    const u1 = subscribe('hint.token', (e) => {
      if (e.event === 'hint.token') {
        bufRef.current += e.token;
        setStreamingToken(bufRef.current);
      }
    });
    const u2 = subscribe('hint.complete', () => {
      const content = bufRef.current;
      bufRef.current = '';
      setStreamingToken('');
      setSending(false);
      if (content) {
        setMessages(prev => [...prev, {
          missionId,
          messageId: crypto.randomUUID(),
          role: 'assistant',
          content,
          createdAt: new Date().toISOString(),
        }]);
      }
    });
    const u3 = subscribe('hint.error', () => { setSending(false); setStreamingToken(''); bufRef.current = ''; });
    return () => { u1(); u2(); u3(); };
  }, [missionId, subscribe]);

  const sendMessage = useCallback((content: string) => {
    if (sending) return;
    setSending(true);
    setMessages(prev => [...prev, { missionId, messageId: crypto.randomUUID(), role: 'user', content, createdAt: new Date().toISOString() }]);
    send('sendHint', { missionId, message: content });
  }, [missionId, send, sending]);

  return { messages, streamingToken, sending, sendMessage, fetchError };
}
