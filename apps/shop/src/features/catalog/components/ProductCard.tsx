import { Link } from "react-router-dom";
import { Price, ProductImage, SwatchDots } from "@fa/ui";
import type { ProductSummary } from "@/api";
import "../catalog.css";

const PROMO_FLAGS = new Set(["Giá giảm", "Mua 2 giảm thêm"]);

/** Thẻ sản phẩm dùng chung (K01, K02, K12). Nhãn khuyến mãi màu thương hiệu. */
export function ProductCard({ product: p }: { product: ProductSummary }) {
  const firstColor = p.colors[0]?.name;
  return (
    <Link className="p-card" to={`/san-pham/${p.slug}`}>
      <div className="p-card__media" aria-hidden="true">
        <ProductImage kind={p.kind} />
        {firstColor && <span className="ph__label">{firstColor}</span>}
      </div>
      <div className="p-card__body">
        {p.flags.map((f) => (
          <span key={f} className={PROMO_FLAGS.has(f) ? "p-card__flag is-promo" : "p-card__flag"}>{f}</span>
        ))}
        <span className="t-h3 p-card__name">{p.name}</span>
        <Price price={p.price} original={p.originalPrice} />
        <SwatchDots colors={p.colors} />
      </div>
    </Link>
  );
}

export function ProductGrid({ items }: { items: ProductSummary[] }) {
  return (
    <ul className="p-grid">
      {items.map((p) => (
        <li key={p.slug}>
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="p-grid p-grid--skeleton" aria-busy="true" role="status" aria-label="Đang tải sản phẩm">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden="true">
          <div className="ph skeleton" />
          <div className="p-card__body">
            <div className="skeleton-text w-40" />
            <div className="skeleton-text w-80" />
            <div className="skeleton-text w-60" />
          </div>
        </div>
      ))}
    </div>
  );
}
