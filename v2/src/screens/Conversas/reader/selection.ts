/** How the reader brings a newly selected message into view. */
export interface SelectOpts {
  /** center: deep links, search hits, jumps. nearest: arrow keys (no jumping view). */
  scroll?: 'center' | 'center-smooth' | 'nearest'
  focus?: boolean
}
