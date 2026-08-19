import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useColorScheme } from 'react-native';
import { getSettings, saveSettings, resetSettings, deleteAllAppData, DEFAULT_SETTINGS } from '../local/settingsStore';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const systemColorScheme = useColorScheme();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const stored = await getSettings();
      setSettings(stored);
    } catch (error) {
      console.warn('Failed to load settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const updateSettings = useCallback(async (partialSettings) => {
    // Optimistic: update UI immediately, persist outside the state updater so
    // it fires exactly once (updaters can run twice under StrictMode).
    setSettings((prev) => ({ ...prev, ...partialSettings }));
    try {
      await saveSettings(partialSettings);
    } catch (e) {
      console.warn('Failed to persist settings:', e.message);
    }
  }, []);

  const handleResetSettings = useCallback(async () => {
    try {
      const defaults = await resetSettings();
      setSettings(defaults);
      return defaults;
    } catch (error) {
      console.error('Failed to reset settings:', error);
      throw error;
    }
  }, []);

  const handleDeleteAllData = useCallback(async () => {
    try {
      const defaults = await deleteAllAppData();
      setSettings(defaults);
      return defaults;
    } catch (error) {
      console.error('Failed to delete all data:', error);
      throw error;
    }
  }, []);

  const resolvedTheme = settings.theme === 'system'
    ? (systemColorScheme || 'light')
    : settings.theme;

  const value = {
    settings,
    isLoading,
    theme: resolvedTheme,
    rawTheme: settings.theme,
    updateSettings,
    resetSettings: handleResetSettings,
    deleteAllData: handleDeleteAllData,
    setTheme: (theme) => updateSettings({ theme }),
  };

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}

export default SettingsContext;