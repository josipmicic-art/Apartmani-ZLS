const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, "aria-hidden": true } as const;

export const IconSun = () => (<svg {...base}><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>);
export const IconCalendar = () => (<svg {...base}><rect x="3" y="5" width="18" height="16" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>);
export const IconBroom = () => (<svg {...base}><path d="M5 21h14M7 21l2-9h6l2 9M12 12V3" /></svg>);
export const IconWrench = () => (<svg {...base}><path d="M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9a4 4 0 0 0-2-2z" /></svg>);
export const IconHouse = () => (<svg {...base}><path d="M3 21V10l9-6 9 6v11M9 21v-6h6v6" /></svg>);
export const IconList = () => (<svg {...base}><path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1" /></svg>);
export const IconAlert = () => (<svg {...base}><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v5M12 18v.5" /></svg>);
export const IconCamera = () => (<svg {...base} width={28} height={28}><path d="M4 8h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13" r="3.5" /></svg>);
export const IconPlus = () => (<svg {...base} width={26} height={26} strokeWidth={1.8}><path d="M12 5v14M5 12h14" /></svg>);
export const IconBack = () => (<svg {...base}><path d="M15 5l-7 7 7 7" /></svg>);
export const IconChevron = ({ dir = "right" }: { dir?: "left" | "right" }) => (
  <svg {...base} width={20} height={20}><path d={dir === "right" ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} /></svg>
);
export const IconSettings = () => (<svg {...base}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>);
export const IconWhatsApp = () => (<svg {...base}><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1 -.5-2-1.5-2.5-2.5l1-1-1-2z" /></svg>);
