const PATHS = {
  van: 'M3 16V7a2 2 0 0 1 2-2h9l5 5 2 1v5h-2M3 16h2m4 0h6M14 5v5h5M7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4m10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  server: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01',
  camera: 'M3 7h12v10H3zM15 11l6-3v8l-6-3',
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14m6-12v14',
  settings: 'M4 7h9m4 0h3M4 17h3m4 0h9M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  bulb: 'M9 18h6m-5 3h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2v.5h-5v-.5c0-.8-.4-1.5-1-2',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5',
  locked: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  unlocked: 'M6 11h12v9H6zM8 11V7a4 4 0 0 1 7.5-2',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6z',
  fuel: 'M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3 20h13M8 8h3m3 4h2a1 1 0 0 1 1 1v3a1.5 1.5 0 0 0 3 0V9l-3-3',
  droplet: 'M12 3.5s6 6 6 10.5a6 6 0 0 1-12 0c0-4.5 6-10.5 6-10.5',
  thermometer: 'M14 13.5V5a2 2 0 0 0-4 0v8.5a4 4 0 1 0 4 0M12 9v8',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4',
  cloud: 'M7 18a4 4 0 0 1-.5-7.97 5.5 5.5 0 0 1 10.6 1.02A3.5 3.5 0 0 1 17 18z',
  cloudSun: 'M8 20a3.5 3.5 0 0 1-.4-6.98 5 5 0 0 1 9.6 1A3 3 0 0 1 17 20zM6.2 10.6a4 4 0 0 1 7.3-2.3M10 2.5v1.3M3.9 5l1 .9M2.3 11h1.4M16.1 5l-1 .9',
  fog: 'M7 15a4 4 0 0 1-.5-7.97 5.5 5.5 0 0 1 10.6 1.02A3.5 3.5 0 0 1 17 15zM5 18.5h14M8 21.5h8',
  rain: 'M7 15a4 4 0 0 1-.5-7.97 5.5 5.5 0 0 1 10.6 1.02A3.5 3.5 0 0 1 17 15zM8.5 18l-1 3m5-3-1 3m5-3-1 3',
  storm: 'M7 15a4 4 0 0 1-.5-7.97 5.5 5.5 0 0 1 10.6 1.02A3.5 3.5 0 0 1 17 15zM12.5 16.5l-2 3h3l-2 3',
  snow: 'M7 15a4 4 0 0 1-.5-7.97 5.5 5.5 0 0 1 10.6 1.02A3.5 3.5 0 0 1 17 15zM8 18.5h.01M12 18.5h.01M16 18.5h.01M10 21.5h.01M14 21.5h.01',
  gauge: 'M5 18a9 9 0 1 1 14 0M12 12.5l4-4',
  flame: 'M12 3c1 3.5 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.5 1 2.3 2 2.5C10 8.5 10.5 5.5 12 3',
  snowflake: 'M12 3v18M4.2 7.5l15.6 9m0-9-15.6 9M9.5 4.5 12 7l2.5-2.5m-5 15L12 17l2.5 2.5',
  yield: 'M2.5 4h19L12 20.5zM8 7.5h8l-4 7z',
  recenter: 'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12M12 2v4m0 12v4M2 12h4m12 0h4',
  pin: 'M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  close: 'm6 6 12 12M18 6 6 18',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  check: 'm5 12 5 5 9-10',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11v5m0-8h.01',
  alert: 'M12 4 2.5 20h19zM12 10v4m0 3h.01',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, className = 'size-6' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
