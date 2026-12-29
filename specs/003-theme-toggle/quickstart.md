# Quickstart Guide: Theme System

## Getting Started

This guide explains how to implement and use the theme system in the FVS Dashboard.

## Prerequisites

- Existing dashboard structure with navigation bar
- React 19 with TypeScript 5 (strict mode)
- Tailwind CSS v4 with Untitled UI design tokens
- Browser environment with local storage support

## Theme System Components

### 1. Theme Service (`src/services/theme.service.ts`)

The theme service handles:
- Retrieving theme preferences from local storage
- Saving theme preferences to local storage
- Detecting system preference when mode is 'system'
- Validating theme preferences

### 2. Theme Provider (`src/components/theme/ThemeProvider.tsx`)

The theme provider:
- Manages global theme state using React Context
- Applies CSS variables to document root
- Provides theme context to components

### 3. Theme Toggle Component (`src/components/theme/ThemeToggle.tsx`)

The theme toggle:
- Displays a button to switch between theme modes
- Shows current theme indicator
- Integrates with navigation bar

## Implementation Steps

### Step 1: Initialize Theme Service

Import and initialize the theme service in your application's entry point:

```typescript
import { initializeTheme } from '../services/theme.service';

// Initialize theme when app starts
initializeTheme();
```

### Step 2: Wrap Application with Theme Provider

Wrap your main application with the ThemeProvider:

```typescript
import { ThemeProvider } from '../components/theme/ThemeProvider';

function App() {
  return (
    <ThemeProvider>
      {/* Rest of your app components */}
    </ThemeProvider>
  );
}
```

### Step 3: Add Theme Toggle to Navigation

Add the theme toggle button to your navigation bar:

```typescript
import { ThemeToggle } from '../components/theme/ThemeToggle';

function Navigation() {
  return (
    <nav>
      {/* Other navigation items */}
      <ThemeToggle />
    </nav>
  );
}
```

## Usage Examples

### Basic Usage

```typescript
// Get current theme
const currentTheme = getThemePreference();

// Change theme
setThemePreference('dark');
```

### System Preference Detection

When theme mode is set to 'system', the system automatically detects the user's OS preference:

```typescript
const systemTheme = detectSystemTheme(); // Returns 'light' or 'dark'
```

## Theme CSS Variables

The theme system uses CSS variables defined in `src/styles/theme.css`:

```css
:root {
  --theme-primary: #000000;
  --theme-secondary: #ffffff;
  --theme-background: #ffffff; 
  --theme-text: #000000;
}

[data-theme="dark"] {
  --theme-primary: #ffffff;
  --theme-secondary: #000000;
  --theme-background: #000000;
  --theme-text: #ffffff;
}
```

## Best Practices

1. **Always use the theme service**: Never access local storage directly
2. **Validate preferences**: The service validates all stored preferences
3. **Handle edge cases**: The system gracefully handles missing or corrupt preferences
4. **Test across devices**: Verify system preference detection works correctly