import React, { createContext, useContext, useEffect, useRef, useCallback, useState } from 'react';
import api from '../api/client';
import type { WsEvent } from '../types/events';
import { useAuth } from '../hooks/useAuth';

type Handler = (event: WsEvent) => void;
export type WsStatus = 'connecting' | 'connected' | 'disconnected';
interface WsContextValue {
  send: (action: string, payload: object) => void;
  subscribe: (eventType: WsEvent['event'], handler: Handler) => () => void;
  status: WsStatus;
}

const WsContext = createContext<WsContextValue>({ send: () => {}, subscribe: () => () => {}, status: 'disconnected' });
export const useWsContext = () => useContext(WsContext);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const wsRef = useRef<WebSocket | null>(null);
  const handlers = useRef<Map<string, Set<Handler>>>(new Map());
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mountedRef = useRef(true);
  const attemptsRef = useRef(0);
  const [status, setStatus] = useState<WsStatus>('disconnected');

  const connect = useCallback(async () => {
    if (!user || !mountedRef.current) return;
    setStatus('connecting');
    try {
      const { data } = await api.post<{ ticket: string }>('/ws-ticket');
      if (!mountedRef.current) return;

      const ws = new WebSocket(`${import.meta.env.VITE_WS_URL as string}?ticket=${data.ticket}`);
      wsRef.current = ws;

      ws.onopen = () => {
        attemptsRef.current = 0;
        setStatus('connected');
      };

      ws.onerror = (e) => {
        console.error('[WS] error', e);
      };

      ws.onmessage = (ev) => {
        try {
          const event = JSON.parse(ev.data) as WsEvent;
          const set = handlers.current.get(event.event);
          if (set) set.forEach(h => h(event));
        } catch {
          console.error('[WS] Failed to parse message', ev.data);
        }
      };

      ws.onclose = (e) => {
        if (!mountedRef.current) return;
        setStatus('disconnected');
        if (e.code === 1000) return;
        const delay = Math.min(1000 * 2 ** attemptsRef.current, 30000) + Math.random() * 500;
        attemptsRef.current += 1;
        reconnectTimer.current = window.setTimeout(connect, delay);
      };
    } catch (err) {
      console.error('[WS] connect failed', err);
      setStatus('disconnected');
    }
  }, [user]);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close(1000);
    };
  }, [connect]);

  const send = useCallback((action: string, payload: object) => {
    wsRef.current?.send(JSON.stringify({ action, ...payload }));
  }, []);

  const subscribe = useCallback((eventType: WsEvent['event'], handler: Handler) => {
    if (!handlers.current.has(eventType)) handlers.current.set(eventType, new Set());
    handlers.current.get(eventType)!.add(handler);
    return () => handlers.current.get(eventType)?.delete(handler);
  }, []);

  return <WsContext.Provider value={{ send, subscribe, status }}>{children}</WsContext.Provider>;
}
