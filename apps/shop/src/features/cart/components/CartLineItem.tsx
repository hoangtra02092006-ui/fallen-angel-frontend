import { Link } from "react-router-dom";
import { Button, Price, ProductImage, QtyStepper, Tag, formatVnd } from "@fa/ui";
import type { CartLine } from "@/api";

/** Một dòng giỏ (K04). problem: E4 vượt tồn / E5 hết hàng. */
export function CartLineItem({
  line,
  buy2Applied,
  disabled,
  error,
  onQty,
  onRemove,
}: {
  line: CartLine;
  buy2Applied: boolean;
  disabled: boolean;
  error?: string;
  onQty: (qty: number) => void;
  onRemove: () => void;
}) {
  const out = line.problem === "out_of_stock";
  const href = `/san-pham/${line.slug}`;
  return (
    <article className={out ? "line is-out" : "line"} aria-label={line.name}>
      <Link className="cart-line__img" to={href} tabIndex={-1} aria-hidden="true">
        <ProductImage kind={line.kind} label={line.name} />
      </Link>
      <div className="stack-sm">
        <div className="between cart-line__head">
          <Link className="t-product-name link-plain line__name" to={href}>{line.name}</Link>
          <Button variant={out ? "secondary" : "ghost"} size="sm" disabled={disabled} onClick={onRemove} aria-label={`Xóa ${line.name} khỏi giỏ`}>
            Xóa
          </Button>
        </div>
        <p className="line__meta">Màu: {line.colorName} · Size: {line.size} · {line.sku}</p>
        <p className="row-sm">
          <Price price={line.lineTotal} original={line.originalUnitPrice != null ? line.originalUnitPrice * line.qty : null} />
          {line.qty > 1 && <span className="t-caption">({line.qty} × {formatVnd(line.unitPrice)})</span>}
        </p>
        {line.buy2Label && !out && (
          <span>
            <Tag tone="brand">{line.buy2Label}{buy2Applied ? " · đã áp dụng" : ""}</Tag>
          </span>
        )}
        {out && (
          <span>
            <Tag tone="danger">Size này đã hết</Tag>
          </span>
        )}
        <QtyStepper
          value={line.qty}
          max={out ? line.qty : Math.max(line.available, 1)}
          disabled={disabled || out}
          onChange={(v) => v !== line.qty && onQty(v)}
          label={`Số lượng ${line.name}`}
        />
        {line.problem === "qty_capped" && (
          <p className="stock-note" role="status">
            Size này chỉ còn {line.available} chiếc. Vui lòng giảm số lượng.
          </p>
        )}
        {error && <p className="error-text" role="alert">{error}</p>}
      </div>
    </article>
  );
}
