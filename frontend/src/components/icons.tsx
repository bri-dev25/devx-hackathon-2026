/**
 * The interface icon set, inline.
 *
 * One stroke weight, one 24-unit grid, `currentColor` throughout, so an icon
 * takes the colour of the text next to it and never needs its own rule. Inline
 * rather than an icon font: no extra request, nothing to fail offline, and the
 * app keeps working with the network blocked.
 */
import type { ReactElement } from "react";

export type IconName =
  | "building"
  | "shield"
  | "check"
  | "checkCircle"
  | "arrowLeft"
  | "arrowRight"
  | "pin"
  | "document"
  | "swap"
  | "chevron"
  | "copy"
  | "pay"
  | "clock"
  | "share"
  | "home"
  | "user"
  | "external"
  | "bell"
  | "logout";

const PATHS: Record<IconName, ReactElement> = {
  /* A block of flats, not a house: it has to read differently from `home`,
     which is the dashboard. */
  building: (
    <>
      <rect x="5" y="3.2" width="14" height="17.6" rx="2" />
      <path d="M9 7.4h1.2M13.8 7.4H15M9 11h1.2M13.8 11H15M9 14.6h1.2M13.8 14.6H15" />
      <path d="M10.2 20.8v-2.6h3.6v2.6" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 5.5 6v5.4c0 4 2.7 7.5 6.5 9.1 3.8-1.6 6.5-5.1 6.5-9.1V6L12 3.5Z" />
      <path d="m9.2 12.2 2 2 3.6-4" />
    </>
  ),
  check: <path d="m5 12.5 4.3 4.2L19 7.3" />,
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="m8.3 12.2 2.6 2.5 4.8-5.2" />
    </>
  ),
  arrowLeft: (
    <>
      <path d="M19 12H5.4" />
      <path d="m10.6 6.6-5 5.4 5 5.4" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M5 12h13.6" />
      <path d="m13.4 6.6 5 5.4-5 5.4" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21c4-4.2 6-7.4 6-10a6 6 0 1 0-12 0c0 2.6 2 5.8 6 10Z" />
      <circle cx="12" cy="10.8" r="2.3" />
    </>
  ),
  document: (
    <>
      <path d="M14 3.5H7.5A1.5 1.5 0 0 0 6 5v14a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 19V7.5L14 3.5Z" />
      <path d="M13.8 3.6v4.1h4" />
      <path d="M9 13h6M9 16.3h4" />
    </>
  ),
  swap: (
    <>
      <path d="M4.5 8.6h13M14.2 5.3l3.3 3.3-3.3 3.3" />
      <path d="M19.5 15.4h-13M9.8 12.1l-3.3 3.3 3.3 3.3" />
    </>
  ),
  chevron: <path d="m6.5 9.5 5.5 5.4 5.5-5.4" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.2" />
      <path d="M15 6.2A2.2 2.2 0 0 0 12.8 4H6.2A2.2 2.2 0 0 0 4 6.2v6.6A2.2 2.2 0 0 0 6.2 15" />
    </>
  ),
  pay: (
    <>
      <rect x="3.2" y="5.8" width="17.6" height="12.4" rx="2.4" />
      <path d="M3.2 10.2h17.6" />
      <path d="M7 14.6h3.4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.6V12l3 1.9" />
    </>
  ),
  share: (
    <>
      <path d="M12 15.4V4.3" />
      <path d="m8.3 7.8 3.7-3.5 3.7 3.5" />
      <path d="M5.5 13.4V18a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4.6" />
    </>
  ),
  home: (
    <>
      <path d="M3.5 10.4 12 3.8l8.5 6.6V20h-5.6v-6.4H9.1V20H3.5Z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.2" r="3.9" />
      <path d="M4.4 20.4v-1.8a7.6 7.6 0 0 1 15.2 0v1.8" />
    </>
  ),
  external: (
    <>
      <path d="M13.6 4.4H19v5.4" />
      <path d="M18.6 4.8 11 12.4" />
      <path d="M18 14.4V18a2 2 0 0 1-2 2H6.4a2 2 0 0 1-2-2V8.4a2 2 0 0 1 2-2H10" />
    </>
  ),
  bell: (
    <>
      <path d="M6.6 10.4a5.4 5.4 0 0 1 10.8 0c0 3.3.8 4.8 1.6 5.8H5c.8-1 1.6-2.5 1.6-5.8Z" />
      <path d="M10.2 19.2a2 2 0 0 0 3.6 0" />
    </>
  ),
  logout: (
    <>
      <path d="M14.6 7.4V5.6a1.8 1.8 0 0 0-1.8-1.8H6.2a1.8 1.8 0 0 0-1.8 1.8v12.8a1.8 1.8 0 0 0 1.8 1.8h6.6a1.8 1.8 0 0 0 1.8-1.8v-1.8" />
      <path d="M9.6 12h10" />
      <path d="m16.6 8.8 3.2 3.2-3.2 3.2" />
    </>
  ),
};

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
