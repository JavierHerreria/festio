import { useEffect, useState } from 'react';

export type Rol = 'ADMIN' | 'EMPRESA' | 'CLIENTE';

export type StoredUser = {
  nombre?: string;
  correo?: string;
  rol: Rol;
  validada?: boolean;
  verificada?: boolean;
};

const STORAGE_KEY_USER = 'user';
const STORAGE_KEY_TOKEN = 'token';

export const getStoredUser = (): StoredUser | null => {
  const raw = localStorage.getItem(STORAGE_KEY_USER);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    localStorage.removeItem(STORAGE_KEY_USER);
    localStorage.removeItem(STORAGE_KEY_TOKEN);
    return null;
  }
};

export const getStoredToken = (): string | null => {
  return localStorage.getItem(STORAGE_KEY_TOKEN);
};

const AUTH_CHANGE_EVENT = 'festio:auth-change';

export const clearStoredSession = (): void => {
  localStorage.removeItem(STORAGE_KEY_USER);
  localStorage.removeItem(STORAGE_KEY_TOKEN);
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
};

export const setStoredSession = (token: string, user: StoredUser): void => {
  localStorage.setItem(STORAGE_KEY_TOKEN, token);
  localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
};

/**
 * Hook que devuelve el usuario almacenado y se mantiene sincronizado con cambios
 * en la misma pestaña (festio:auth-change) y en otras pestañas (storage).
 */
export const useStoredUser = (): StoredUser | null => {
  const [user, setUser] = useState<StoredUser | null>(() => getStoredUser());

  useEffect(() => {
    const sync = (): void => setUser(getStoredUser());

    window.addEventListener(AUTH_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return user;
};
