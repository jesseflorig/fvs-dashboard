export interface ServiceLink {
  name: string
  purpose: string
  url: string
}

export const SERVICE_LINKS: ServiceLink[] = [
  { name: 'Home Assistant', purpose: 'Automation', url: 'https://hass.fleet1.lan' },
  { name: 'Frigate', purpose: 'Cameras', url: 'https://frigate.fleet1.lan' },
  { name: 'Grafana', purpose: 'Metrics', url: 'https://grafana.fleet1.lan' },
  { name: 'Argo CD', purpose: 'Deployments', url: 'https://argocd.fleet1.lan' },
  { name: 'Gitea', purpose: 'Code', url: 'https://gitea.fleet1.lan' },
  { name: 'Node-RED', purpose: 'Flows', url: 'https://node-red.fleet1.lan' },
  { name: 'Vaultwarden', purpose: 'Passwords', url: 'https://vault.fleet1.lan' },
]
