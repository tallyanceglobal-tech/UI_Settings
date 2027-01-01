function Svg({ children, className = '' }) {
  return (
    <svg
      className={`nav-icon${className ? ` ${className}` : ''}`}
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function IconHome(props) {
  return (
    <Svg {...props}>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z" />
    </Svg>
  )
}

export function IconGrid(props) {
  return (
    <Svg {...props}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
    </Svg>
  )
}

export function IconUsers(props) {
  return (
    <Svg {...props}>
      <path d="M16 20v-1.2A3.8 3.8 0 0 0 12.2 15H7.8A3.8 3.8 0 0 0 4 18.8V20" />
      <circle cx="10" cy="8.5" r="3" />
      <path d="M20 20v-1.1A3.2 3.2 0 0 0 17.4 16" />
      <path d="M15.5 5.6a3 3 0 0 1 0 5.8" />
    </Svg>
  )
}

export function IconDoc(props) {
  return (
    <Svg {...props}>
      <path d="M8 3.5h6.5L19 8v12.5a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z" />
      <path d="M14.5 3.5V8H19" />
      <path d="M9.5 12h5" />
      <path d="M9.5 15.5h5" />
    </Svg>
  )
}

export function IconChart(props) {
  return (
    <Svg {...props}>
      <path d="M4 19h16" />
      <path d="M7 16V10" />
      <path d="M12 16V6" />
      <path d="M17 16v-4" />
    </Svg>
  )
}

export function IconBuilding(props) {
  return (
    <Svg {...props}>
      <path d="M5 20V6.5A1.5 1.5 0 0 1 6.5 5h7A1.5 1.5 0 0 1 15 6.5V20" />
      <path d="M15 10h2.5A1.5 1.5 0 0 1 19 11.5V20" />
      <path d="M8 8.5h3" />
      <path d="M8 12h3" />
      <path d="M8 15.5h3" />
      <path d="M9.5 20v-2.5" />
    </Svg>
  )
}

export function IconBox(props) {
  return (
    <Svg {...props}>
      <path d="M12 3.5 20 8v8l-8 4.5L4 16V8l8-4.5z" />
      <path d="M12 12.5 20 8" />
      <path d="M12 12.5 4 8" />
      <path d="M12 12.5V21" />
    </Svg>
  )
}

export function IconSettings(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1.08 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.41 1.15H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </Svg>
  )
}

export function IconWallet(props) {
  return (
    <Svg {...props}>
      <path d="M4 8.5h16v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-10z" />
      <path d="M4 8.5 6.2 5.8A1.5 1.5 0 0 1 7.4 5.3h9.2a1.5 1.5 0 0 1 1.2.5L20 8.5" />
      <circle cx="16.5" cy="13.5" r="1" />
    </Svg>
  )
}

export function IconShip(props) {
  return (
    <Svg {...props}>
      <path d="M3.5 15.5c1.4 1.8 3.5 2.8 5.8 2.8s4.1-1 5.5-2.6c1.3 1.6 3.3 2.6 5.5 2.6.4 0 .8 0 1.2-.1" />
      <path d="M5 15.2 12 5.5l7 9.7" />
      <path d="M9.2 15.2V10" />
      <path d="M12 15.2V8.5" />
      <path d="M14.8 15.2V10" />
    </Svg>
  )
}

export function IconFactory(props) {
  return (
    <Svg {...props}>
      <path d="M3.5 20.5V10l5 3V10l5 3V10l5 3V4.5h2.5v16z" />
      <path d="M3.5 20.5h17" />
      <path d="M7 17h2M11.5 17h2M16 17h2" />
    </Svg>
  )
}

export function IconClipboardCheck(props) {
  return (
    <Svg {...props}>
      <rect x="5" y="4.5" width="14" height="16.5" rx="1.5" />
      <path d="M9 4.5V3.5h6v1" />
      <path d="m9 13 2.2 2.2L15.5 11" />
    </Svg>
  )
}

export function IconReceipt(props) {
  return (
    <Svg {...props}>
      <path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z" />
      <path d="M9 8h6M9 11.5h6M9 15h4" />
    </Svg>
  )
}

export function IconBook(props) {
  return (
    <Svg {...props}>
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" />
      <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3" />
      <path d="M9 7.5h6" />
    </Svg>
  )
}

export function IconCalculator(props) {
  return (
    <Svg {...props}>
      <rect x="5" y="3" width="14" height="18" rx="1.5" />
      <rect x="8" y="6" width="8" height="3.5" rx="0.6" />
      <path d="M8.5 13h.01M12 13h.01M15.5 13h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01" />
    </Svg>
  )
}

export function IconQuote(props) {
  return (
    <Svg {...props}>
      <path d="M8 3.5h6.5L19 8v12.5a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z" />
      <path d="M14.5 3.5V8H19" />
      <path d="M10 12h4.5M10 12c1.6 0 2.6.9 2.6 2s-1 2-2.6 2l3.4 3" />
    </Svg>
  )
}

export function IconTruck(props) {
  return (
    <Svg {...props}>
      <path d="M2.5 6.5h11v9h-11z" />
      <path d="M13.5 9.5h4l3 3v3h-7" />
      <circle cx="6.5" cy="17.5" r="1.8" />
      <circle cx="16.5" cy="17.5" r="1.8" />
    </Svg>
  )
}

// Icons picked by name: the menu's ui_icon or name containing one of these words.
const ICON_WORDS = [
  [/production|fabricat|manufactur/, IconFactory],
  [/inspection|quality|qc\b/, IconClipboardCheck],
  [/report|analytic|insight/, IconChart],
  [/billing|invoice/, IconReceipt],
  [/ledger|account/, IconBook],
  [/raw.?material|receipt|transfer/, IconTruck],
  [/inventory|stock|warehouse/, IconBox],
  [/estimat|calculat/, IconCalculator],
  [/quotation|quatation|quote/, IconQuote],
  [/dashboard|home/, IconGrid],
  [/order/, IconDoc],
  [/user|role|people/, IconUsers],
]

const MODULE_ICONS = [
  IconGrid,
  IconDoc,
  IconUsers,
  IconChart,
  IconBuilding,
  IconBox,
  IconSettings,
  IconWallet,
  IconShip,
]

/** Pick a stable icon for a module from its name/id. */
export function moduleIcon(seed) {
  const text = String(seed || '')
  const lower = text.toLowerCase()
  const named = ICON_WORDS.find(([pattern]) => pattern.test(lower))
  if (named) return named[1]
  let hash = 0
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  }
  return MODULE_ICONS[hash % MODULE_ICONS.length]
}
