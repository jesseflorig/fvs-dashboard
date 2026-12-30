export type NavPosition = 'left' | 'right' | 'top' | 'bottom'

/** Lighter previews use much less data. Faster ones are sharper and smoother. */
export type CameraPreviews = 'lighter' | 'faster'

export interface Settings {
  navPosition: NavPosition
  cameraPreviews: CameraPreviews
}
