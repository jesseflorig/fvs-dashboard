export interface ServiceLink {
  name: string
  purpose: string
  url: string
  brandColor: string
  glowPercent?: number // strength of the color, 35 unless set
}

// Brand colors from Simple Icons. Two logos are black, which would not show here: Frigate
// uses white, its logo color on dark, and Vaultwarden the blue of Bitwarden, whose apps it serves.
// Grafana's yellow and Argo CD's light purple were chosen to set them apart from the oranges.
export const SERVICE_LINKS: ServiceLink[] = [
  { name: 'Home Assistant', purpose: 'Automation', url: 'https://hass.fleet1.lan', brandColor: '#18BCF2' },
  { name: 'Frigate', purpose: 'Cameras', url: 'https://frigate.fleet1.lan', brandColor: '#FFFFFF' },
  { name: 'Grafana', purpose: 'Metrics', url: 'https://grafana.fleet1.lan', brandColor: '#FFC400', glowPercent: 55 },
  { name: 'Argo CD', purpose: 'Deployments', url: 'https://argocd.fleet1.lan', brandColor: '#C4A1FF' },
  { name: 'Gitea', purpose: 'Code', url: 'https://gitea.fleet1.lan', brandColor: '#609926' },
  { name: 'Node-RED', purpose: 'Flows', url: 'https://node-red.fleet1.lan', brandColor: '#8F0000' },
  { name: 'Vaultwarden', purpose: 'Passwords', url: 'https://vault.fleet1.lan', brandColor: '#175DDC' },
  { name: 'OPNsense', purpose: 'Firewall', url: 'https://opnsense.fleet1.lan', brandColor: '#D94F00' },
]
