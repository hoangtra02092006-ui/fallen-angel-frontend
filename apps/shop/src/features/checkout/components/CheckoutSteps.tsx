import { Fragment } from "react";
import { Link } from "react-router-dom";

const STEPS = [
  { label: "Giỏ hàng", to: "/gio-hang" },
  { label: "Cách mua", to: "/thanh-toan/cach-mua" },
  { label: "Thanh toán", to: "/thanh-toan" },
];

/** Thanh các bước mua (K04-K06). Bước trước bước hiện tại là link. */
export function CheckoutSteps({ current }: { current: 0 | 1 | 2 }) {
  return (
    <nav className="breadcrumb" aria-label="Các bước mua">
      {STEPS.map((s, i) => (
        <Fragment key={s.label}>
          {i > 0 && <span aria-hidden="true">/</span>}
          {i === current ? (
            <span aria-current="step">{s.label}</span>
          ) : i < current ? (
            <Link to={s.to}>{s.label}</Link>
          ) : (
            <span>{s.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
