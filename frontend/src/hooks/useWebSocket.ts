import { useCallback, useEffect, useRef, useState } from 'react';

export type WebSocketConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';

interface UseWebSocketOptions<TPayload> {
  enabled?: boolean;
  parser?: (raw: string) => TPayload;
  onMessage?: (payload: TPayload) => void;
  maxReconnectAttempts?: number;
  heartbeatMs?: number;
}

interface UseWebSocketResult<TPayload> {
  status: WebSocketConnectionStatus;
  lastMessage: TPayload | null;
  lastMessageAt: string | null;
  latencyMs: number | null;
  reconnectAttempt: number;
  sendMessage: (message: string | Record<string, unknown>) => void;
  disconnect: () => void;
}

function defaultParser<TPayload>(raw: string): TPayload {
  return JSON.parse(raw) as TPayload;
}

export function useWebSocket<TPayload = Record<string, unknown>>(
  deviceId?: number | string | null,
  options: UseWebSocketOptions<TPayload> = {},
): UseWebSocketResult<TPayload> {
  const {
    enabled = true,
    parser = defaultParser,
    onMessage,
    maxReconnectAttempts = 6,
    heartbeatMs = 25000,
  } = options;

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const heartbeatRef = useRef<number | null>(null);
  const manuallyClosedRef = useRef(false);
  const connectStartedAtRef = useRef<number | null>(null);
  const lastHeartbeatAtRef = useRef<number | null>(null);

  const [status, setStatus] = useState<WebSocketConnectionStatus>('idle');
  const [lastMessage, setLastMessage] = useState<TPayload | null>(null);
  const [lastMessageAt, setLastMessageAt] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  const clearTimers = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      window.clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    if (heartbeatRef.current) {
      window.clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  }, []);

  const disconnect = useCallback(() => {
    manuallyClosedRef.current = true;
    clearTimers();
    socketRef.current?.close();
    socketRef.current = null;
    setStatus('disconnected');
  }, [clearTimers]);

  useEffect(() => {
    if (!enabled || !deviceId) {
      disconnect();
      return undefined;
    }

    manuallyClosedRef.current = false;
    let cancelled = false;

    const connect = () => {
      if (cancelled || manuallyClosedRef.current) {
        return;
      }

      const baseUrl = (import.meta.env.VITE_WS_URL ?? '').replace(/\/+$/, '');
      connectStartedAtRef.current = Date.now();
      setStatus('connecting');

      const socket = new WebSocket(`${baseUrl}/ws/live/${deviceId}`);
      socketRef.current = socket;

      socket.onopen = () => {
        if (cancelled) {
          return;
        }

        setStatus('connected');
        setReconnectAttempt(0);
        setLatencyMs(connectStartedAtRef.current ? Date.now() - connectStartedAtRef.current : null);

        heartbeatRef.current = window.setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            lastHeartbeatAtRef.current = Date.now();
            socket.send('ping');
          }
        }, heartbeatMs);
      };

      socket.onmessage = (event) => {
        if (cancelled) {
          return;
        }

        try {
          const payload = parser(event.data);
          setLastMessage(payload);
          setLastMessageAt(new Date().toISOString());
          setLatencyMs(
            lastHeartbeatAtRef.current
              ? Date.now() - lastHeartbeatAtRef.current
              : connectStartedAtRef.current
                ? Date.now() - connectStartedAtRef.current
                : null,
          );
          onMessage?.(payload);
        } catch {
          // Ignore malformed payloads and keep the connection alive.
        }
      };

      socket.onerror = () => {
        if (!cancelled) {
          setStatus('error');
        }
      };

      socket.onclose = () => {
        clearTimers();

        if (cancelled || manuallyClosedRef.current) {
          setStatus('disconnected');
          return;
        }

        setStatus('disconnected');
        setReconnectAttempt((attempt) => {
          const nextAttempt = attempt + 1;
          if (nextAttempt <= maxReconnectAttempts) {
            const delay = Math.min(1000 * 2 ** attempt, 10000);
            reconnectTimeoutRef.current = window.setTimeout(connect, delay);
          }
          return nextAttempt;
        });
      };
    };

    connect();

    return () => {
      cancelled = true;
      clearTimers();
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [deviceId, enabled, clearTimers, disconnect, heartbeatMs, maxReconnectAttempts, onMessage, parser]);

  const sendMessage = useCallback((message: string | Record<string, unknown>) => {
    if (socketRef.current?.readyState !== WebSocket.OPEN) {
      return;
    }

    socketRef.current.send(typeof message === 'string' ? message : JSON.stringify(message));
  }, []);

  return {
    status,
    lastMessage,
    lastMessageAt,
    latencyMs,
    reconnectAttempt,
    sendMessage,
    disconnect,
  };
}
