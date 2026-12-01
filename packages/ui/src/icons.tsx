import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (props: P) => ({
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  "aria-hidden": true,
  ...props,
});

export const IconMenu = (p: P) => (<svg {...base(p)}><path d="M3 6h18M3 12h18M3 18h18" /></svg>);
export const IconSearch = (p: P) => (<svg {...base(p)}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>);
export const IconUser = (p: P) => (<svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>);
export const IconBag = (p: P) => (<svg {...base(p)}><path d="M5 7h14l-1.2 13H6.2z" /><path d="M9 7V5a3 3 0 0 1 6 0v2" /></svg>);
export const IconClose = (p: P) => (<svg {...base(p)}><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const IconCheck = (p: P) => (<svg {...base(p)}><path d="M5 12l4 4 10-10" /></svg>);
export const IconAlert = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /></svg>);
export const IconChevronDown = (p: P) => (<svg {...base(p)}><path d="M6 9l6 6 6-6" /></svg>);
export const IconStore = (p: P) => (<svg {...base(p)}><path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6" /></svg>);
export const IconTruck = (p: P) => (<svg {...base(p)}><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.5" /><circle cx="17" cy="18" r="1.5" /></svg>);
export const IconFilter = (p: P) => (<svg {...base(p)}><path d="M4 6h16M7 12h10M10 18h4" /></svg>);
export const IconPin = (p: P) => (<svg {...base(p)}><path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" /><circle cx="12" cy="9" r="2.5" /></svg>);
export const IconBox = (p: P) => (<svg {...base(p)}><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></svg>);

/** Hình áo / quần đơn giản cho ảnh sản phẩm giả (không dùng ảnh thật). */
export function GarmentSvg({ kind }: { kind: "top" | "bottom" }) {
  return kind === "top" ? (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <path d="M22 10l-12 8 5 9 5-3v30h24V24l5 3 5-9-12-8c-2 4-6 6-10 6s-8-2-10-6z" />
    </svg>
  ) : (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <path d="M20 8h24l4 48H36l-4-30-4 30H16z" />
    </svg>
  );
}
