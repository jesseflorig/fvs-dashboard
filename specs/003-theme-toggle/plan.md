# Implementation Plan: Theme Toggle System

**Branch**: `003-theme-toggle` | **Date**: 2026-04-14 | **Spec**: [link](spec.md)
**Input**: Feature specification from `/specs/003-theme-toggle/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

This plan defines the implementation approach for the light/dark theme toggle system that will be added to the dashboard. It will implement a theme preference system with localStorage persistence that supports light, dark, and system modes.

## Technical Context

**Language/Version**: TypeScript 5 (strict mode)  
**Primary Dependencies**: React 19, Vite 6, Tailwind CSS v4, Untitled UI  
**Storage**: Browser local storage for theme preferences  
**Testing**: Vitest (not yet specified)  
**Target Platform**: Web browser  
**Project Type**: Web application with React components  
**Performance Goals**: Instant theme switching with no perceptible delay  
**Constraints**: Must comply with TypeScript strict mode, follow Untitled UI design tokens, use CSS variables for theming  
**Scale/Scope**: Dashboard with 10-20 panels and UI components

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

✅ Principle I. Component-First UI: The theme system will be implemented as a React component with proper UI integration. 
✅ Principle II. Type Safety (NON-NEGOTIABLE): The plan will use TypeScript interfaces and strict mode as required.
✅ Principle III. Static-First Data Layer: The data model for theme preferences will be defined in `src/types/` and accessed through a service layer (`src/services/`).
✅ Principle IV. Simplicity & YAGNI: The approach is simple and only addresses the specified requirements for theme switching.
✅ Principle V. Self-Hosted, Static-Deployable Builds: The theme system uses only client-side technology that works with static builds.
✅ Principle VI. Untitled UI Design System: The approach will use design tokens for consistent theming.

## Project Structure

### Documentation (this feature)

```text
specs/003-theme-toggle/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
# [REMOVE IF UNUSED] Option 1: Single project (DEFAULT)
src/
├── types/
│   └── theme.ts         # Theme preference data model
├── services/
│   └── theme.service.ts # Theme management service
├── components/
│   └── theme/           # Theme-related components
│       ├── ThemeProvider.tsx  # Theme context provider
│       └── ThemeToggle.tsx    # Theme toggle button component
└── styles/
    └── theme.css          # Theme CSS variables

tests/
├── unit/
│   └── theme.service.test.ts # Theme service tests
└── integration/
    └── theme-toggle.test.ts # Theme toggle integration tests
```

**Structure Decision**: Single project structure (Option 1) is selected. The theme system will be placed in the appropriate directories according to the project's structure. This follows the "Static-First Data Layer" principle by defining data shapes in src/types/ and accessing them through a service layer in src/services.

## Phase 0: Research & Analysis

### Research Findings

- Browser local storage is available in all modern browsers we target
- CSS variables provide good theming support for React applications
- System preference detection using `window.matchMedia('(prefers-color-scheme: dark)')` is reliable across browsers
- React context works well for theme state management across components
- UI toggle buttons with appropriate icons are standard and discoverable

### Integration Considerations

None required beyond standard React component integration.

## Phase 1: Data Model Implementation

### Theme Preference Model

The theme preference model will store:
- `mode`: The selected theme mode (light, dark, or system)
- `timestamp`: When the preference was last updated (for potential future use)

This model is simple but extensible - it could support additional preferences in the future.

### Generated Files

- **src/types/theme.ts**: Contains the TypeScript interface definitions
- **specs/003-theme-toggle/data-model.md**: Documentation of the data model
- **specs/003-theme-toggle/quickstart.md**: Quickstart guide for implementing theme support

## Phase 2: Implementation Tasks

### Implementation Strategy

The implementation will follow a component-first approach using React Context for theme management, combined with CSS variables for styling and local storage for persistence. The components will be minimal and focused.

1. **Core Service Layer**: Implement `theme.service.ts` that manages theme logic and local storage
2. **UI Components**: Create `ThemeProvider` context and `ThemeToggle` button component
3. **CSS Styling**: Implement theme CSS variables with appropriate fallbacks
4. **Integration**: Integrate with existing navigation bar

This approach will produce a complete, testable implementation that meets all feature requirements.