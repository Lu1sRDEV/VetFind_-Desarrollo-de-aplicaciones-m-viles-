import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';

const STORAGE_KEY = 'themeDark';

// Equivalencias de color claro → oscuro, según la propiedad de estilo
const MAPS = {
  background: {
    '#fff': '#111827', '#ffffff': '#111827',
    '#f9fafb': '#1F2937', '#f3f4f6': '#1F2937', '#eff6ff': '#1E293B',
    '#eee': '#374151', '#e5e7eb': '#374151',
  },
  text: {
    '#111827': '#F9FAFB', '#1f2937': '#E5E7EB', '#374151': '#E5E7EB',
    '#1e3a8a': '#93C5FD', '#2563eb': '#60A5FA',
    '#6b7280': '#9CA3AF', '#666': '#9CA3AF', '#9ca3af': '#9CA3AF',
  },
  border: {
    '#ccc': '#4B5563', '#d1d5db': '#4B5563', '#e5e7eb': '#374151',
  },
};

const propKind = (prop) => {
  if (prop === 'backgroundColor') return 'background';
  if (prop === 'color') return 'text';
  if (/^border.*Color$/.test(prop)) return 'border';
  return null;
};

const convert = (styles) => {
  const out = {};
  Object.keys(styles).forEach((name) => {
    const style = styles[name];
    if (!style || typeof style !== 'object') { out[name] = style; return; }
    const next = {};
    Object.keys(style).forEach((prop) => {
      const kind = propKind(prop);
      const value = style[prop];
      next[prop] = kind && typeof value === 'string' ? (MAPS[kind][value.toLowerCase()] || value) : value;
    });
    out[name] = next;
  });
  return out;
};

export const lightColors = { background: '#FFFFFF', text: '#111827', primary: '#1E3A8A', accent: '#2563EB' };
export const darkColors = { background: '#111827', text: '#F9FAFB', primary: '#1E3A8A', accent: '#60A5FA' };

const ThemeContext = createContext({ dark: false, colors: lightColors, setDark: () => {} });

export function ThemeProvider({ children }) {
  const { profile } = useAuth();
  const [dark, setDarkState] = useState(false);
  const [hasLocal, setHasLocal] = useState(false);

  // Preferencia guardada en el dispositivo
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((v) => {
      if (v !== null) { setDarkState(v === '1'); setHasLocal(true); }
    }).catch(() => {});
  }, []);

  // Si no hay preferencia local, usar la guardada en el perfil (Firestore)
  useEffect(() => {
    if (!hasLocal && typeof profile?.preferencias?.modoOscuro === 'boolean') {
      setDarkState(profile.preferencias.modoOscuro);
    }
  }, [profile, hasLocal]);

  const setDark = useCallback((value) => {
    setDarkState(value);
    setHasLocal(true);
    AsyncStorage.setItem(STORAGE_KEY, value ? '1' : '0').catch(() => {});
  }, []);

  const value = useMemo(() => ({ dark, colors: dark ? darkColors : lightColors, setDark }), [dark, setDark]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

// Devuelve los estilos con los colores adaptados al tema actual
export function useThemedStyles(baseStyles) {
  const { dark } = useTheme();
  return useMemo(() => (dark ? convert(baseStyles) : baseStyles), [dark, baseStyles]);
}

