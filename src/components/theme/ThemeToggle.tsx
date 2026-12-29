import React from 'react';
import { useTheme } from './ThemeProvider';

const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  
  const getThemeIcon = () => {
    if (theme.mode === 'light') return '☀️';
    if (theme.mode === 'dark') return '🌙';
    return '💻';
  };

  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-full hover:bg-gray-200 transition-colors"
      aria-label={`Switch to ${theme.mode === 'light' ? 'dark' : theme.mode === 'dark' ? 'system' : 'light'} theme`}
    >
      <span className="text-lg">{getThemeIcon()}</span>
    </button>
  );
};

export default ThemeToggle;