export type NavPosition = 'left' | 'right' | 'top' | 'bottom'

/** Narrow screens have no width to spare beside the page, and short ones no height above or below it. */
export type ScreenShape = 'narrow' | 'short' | 'roomy'

/** Lighter previews use much less data. Faster ones are sharper and smoother. */
export type CameraPreviews = 'lighter' | 'faster'

export interface Settings {
  navPosition: NavPosition
  cameraPreviews: CameraPreviews
  /** From 0, heavily frosted, to 100, nearly see-through. */
  glassClarity: number
}
