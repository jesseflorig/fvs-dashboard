import React, { createContext, useContext, useEffect, useState } from 'react';
import { ThemePreference } from '../types/theme';
import { ThemeService } from '../services/theme.service';

interface ThemeContextType {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemePreference>({ mode: 'system' });

  useEffect(() => {
    // Initialize theme
    ThemeService.initialize();
    
    // Get current theme
    const currentTheme = ThemeService.getThemePreference();
    setTheme(currentTheme);
  }, []);

  const handleSetTheme = (newTheme: ThemePreference) => {
    ThemeService.setThemePreference(newTheme);
    setTheme(newTheme);
  };

  const handleToggleTheme = () => {
    ThemeService.toggleTheme();
    const currentTheme = ThemeService.getThemePreference();
    setTheme(currentTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme: handleSetTheme, toggleTheme: handleToggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};