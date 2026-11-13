'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { API_URL, ApiError } from './api';

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'LEARNER' | 'INSTRUCTOR' | 'ADMIN';
}

interface AuthState {
  user: User | null;
  ready: boolean;
  login(email: string, password: string): Promise<void>;
  register(input: { name: string; email: string; password: string; asInstructor?: boolean }): Promise<void>;
  logout(): Promise<void>;
  /** Authenticated fetch: adds the bearer token and retries once after a refresh on 401. */
  api<T>(path: string, init?: RequestInit): Promise<T>;
}

const AuthContext = createContext<AuthState | null>(null);

/**
 * The access token is kept in memory only. The refresh token is an httpOnly cookie set by the
 * API, so a page reload calls /auth/refresh to get a new access token.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const token = useRef<string | null>(null);
  const refreshing = useRef<Promise<boolean> | null>(null);

  const applySession = (s: { accessToken: string; user: User }) => {
    token.current = s.accessToken;
    setUser(s.user);
  };

  const refresh = useCallback(() => {
    const call = () => fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' });
    refreshing.current ??= call()
      // Another tab may have rotated the cookie a moment ago; by now the browser has the new one.
      .then((res) => (res.status === 401 ? new Promise<Response>((r) => setTimeout(() => r(call()), 300)) : res))
      .then(async (res) => {
        if (!res.ok) {
          token.current = null;
          setUser(null);
          return false;
        }
        applySession(await res.json());
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshing.current = null;
      });
    return refreshing.current;
  }, []);

  useEffect(() => {
    refresh().finally(() => setReady(true));
  }, [refresh]);

  const api = useCallback(
    async <T,>(path: string, init: RequestInit = {}, retried = false): Promise<T> => {
      const headers = new Headers(init.headers);
      if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
      if (token.current) headers.set('authorization', `Bearer ${token.current}`);
      const res = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' });
      if (res.status === 401 && !retried && (await refresh())) return api<T>(path, init, true);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new ApiError(res.status, [body.message].flat().join(', ') || res.statusText);
      }
      return (res.status === 204 ? undefined : await res.json()) as T;
    },
    [refresh],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      applySession(await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }));
    },
    [api],
  );

  const register = useCallback<AuthState['register']>(
    async (input) => {
      applySession(await api('/auth/register', { method: 'POST', body: JSON.stringify(input) }));
    },
    [api],
  );

  const logout = useCallback(async () => {
    await fetch(`${API_URL}/auth/logout`, { method: 'POST', credentials: 'include' });
    token.current = null;
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout, api }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
