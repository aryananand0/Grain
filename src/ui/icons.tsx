import type { SVGProps } from 'react'

/** Grain's own marks for photographic controls. One grid (24), one line weight (1.6), round joins. */
const Mark = ({ size = 24, children, ...p }: SVGProps<SVGSVGElement> & { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
)
type P = { size?: number }
const bolt = 'M13.2 3 6.4 13.2h4.9L10.4 21l7-10.6h-5l.8-7.4Z'
export const FlashOff = (p: P) => <Mark {...p}><path d={bolt} opacity=".45" /><path d="M4.5 4.5l15 15" /></Mark>
export const FlashOn = (p: P) => <Mark {...p}><path d={bolt} fill="currentColor" /></Mark>
export const Torch = (p: P) => <Mark {...p}><path d="M8 9.5h8l-1.6 3.2V20a1 1 0 0 1-1 1h-2.8a1 1 0 0 1-1-1v-7.3L8 9.5ZM12 15v1.6" /><path d="M12 2.8v2.4M6.8 4.4l1.3 2M17.2 4.4l-1.3 2" /></Mark>
/** Two overlapping filter rings, one slid out of the other. */
export const Filters = (p: P) => <Mark {...p}><circle cx="9.6" cy="12" r="6.6" /><path d="M13.4 5.6a6.6 6.6 0 1 1 0 12.8" /></Mark>
/** Half-lit disc: how much light, and what colour. */
export const Light = (p: P) => <Mark {...p}><circle cx="12" cy="12" r="8.4" /><path d="M12 3.6a8.4 8.4 0 0 1 0 16.8Z" fill="currentColor" stroke="none" /></Mark>
export const Timer = (p: P) => <Mark {...p}><circle cx="12" cy="13.2" r="7.6" /><path d="M12 13.2V8.8M9.8 2.8h4.4M18.2 6.4l1.3-1.3" /></Mark>
export const Flip = (p: P) => <Mark {...p}><path d="M4.2 12a7.8 7.8 0 0 1 13.6-5.2L20 9M20 4.6V9h-4.4M19.8 12a7.8 7.8 0 0 1-13.6 5.2L4 15M4 19.4V15h4.4" /></Mark>
export const More = (p: P) => <Mark {...p} stroke="none" fill="currentColor"><circle cx="5.2" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18.8" cy="12" r="1.6" /></Mark>
/** Frame split down the middle: before and after. */
export const Compare = (p: P) => <Mark {...p}><rect x="3.6" y="5" width="16.8" height="14" rx="1.4" /><path d="M12 2.8v18.4" /><path d="M12 5h7a1.4 1.4 0 0 1 1.4 1.4v11.2A1.4 1.4 0 0 1 19 19h-7Z" fill="currentColor" stroke="none" opacity=".9" /></Mark>
/** Contact sheet. */
export const Contact = (p: P) => <Mark {...p}><path d="M4 4.4h6.8v6.8H4zM13.2 4.4H20v6.8h-6.8zM4 12.8h6.8v6.8H4zM13.2 12.8H20v6.8h-6.8z" /></Mark>
