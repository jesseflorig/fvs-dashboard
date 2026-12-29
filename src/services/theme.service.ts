import { ThemePreference } from '../types/theme';

export class ThemeService {
  private static readonly THEME_KEY = 'fvs-dashboard-theme';
  
  /**
   * Initializes the theme system by applying stored theme or default
   */
  static initialize(): void {
    const theme = this.getThemePreference();
    this.applyTheme(theme);
  }
  
  /**
   * Gets the current theme preference from local storage
   */
  static getThemePreference(): ThemePreference {
    try {
      const stored = localStorage.getItem(this.THEME_KEY);
      if (stored) {
        const preference = JSON.parse(stored);
        // Validate the theme mode
        if (preference.mode === 'light' || preference.mode === 'dark' || preference.mode === 'system') {
          return preference;
        }
      }
    } catch (error) {
      console.warn('Failed to read theme preference from localStorage', error);
    }
    
    // Default to system preference
    return { mode: 'system' };
  }
  
  /**
   * Sets the theme preference and saves to local storage
   */
  static setThemePreference(preference: ThemePreference): void {
    try {
      // Validate preference before saving
      if (preference.mode !== 'light' && preference.mode !== 'dark' && preference.mode !== 'system') {
        throw new Error('Invalid theme mode');
      }
      
      // Set timestamp if not provided
      if (!preference.timestamp) {
        preference.timestamp = Date.now();
      }
      
      localStorage.setItem(this.THEME_KEY, JSON.stringify(preference));
      this.applyTheme(preference);
    } catch (error) {
      console.error('Failed to save theme preference', error);
    }
  }
  
  /**
   * Applies the theme to the document
   */
  static applyTheme(preference: ThemePreference): void {
    // Remove any existing theme attributes
    document.documentElement.removeAttribute('data-theme');
    
    if (preference.mode === 'system') {
      const systemTheme = this.detectSystemTheme();
      document.documentElement.setAttribute('data-theme', systemTheme);
    } else {
      document.documentElement.setAttribute('data-theme', preference.mode);
    }
  }
  
  /**
   * Detects the user's system theme preference
   */
  static detectSystemTheme(): 'light' | 'dark' {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  
  /**
   * Toggles between light and dark themes (only works when not in system mode)
   */
  static toggleTheme(): void {
    const current = this.getThemePreference();
    if (current.mode === 'system') {
      // If in system mode, switch to light (default)
      this.setThemePreference({ mode: 'light' });
    } else if (current.mode === 'light') {
      // Switch to dark
      this.setThemePreference({ mode: 'dark' });
    } else {
      // Switch to light
      this.setThemePreference({ mode: 'light' });
    }
  }
  
  /**
   * Sets theme to specific mode
   */
  static setThemeMode(mode: 'light' | 'dark' | 'system'): void {
    this.setThemePreference({ mode });
  }
}