import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Accordion, Alert, Breadcrumb, Button, EmptyState, Price, ProductImage, QtyStepper, SizeChips, Swatches, Tag } from "@fa/ui";
import { ApiError, catalogApi, GROUP_LABEL, type ProductDetail } from "@/api";
import { useCartMutations } from "@/app/cart";
import { errorMessage, LoadError, Page, useTitle } from "@/app/feedback";
import { SizeChartModal } from "./product/SizeChartModal";
import { StoreStockModal } from "./product/StoreStockModal";
import "./product/product.css";

/** K03 - trang sản phẩm (+ K03a bảng size, K03b cửa hàng còn hàng dạng modal). */
export default function ProductPage() {
  const { slug = "" } = useParams();
  const q = useQuery({
    queryKey: ["product", slug],
    queryFn: () => catalogApi.product(slug),
    retry: (n, e) => !(e instanceof ApiError && e.code === "NOT_FOUND") && n < 1,
  });
  useTitle(q.data?.name ?? "Sản phẩm");

  if (q.isPending) return <Page><ProductSkeleton /></Page>;
  if (q.isError) {
    if (q.error instanceof ApiError && q.error.code === "NOT_FOUND") {
      // E2 - sản phẩm ngừng bán / không tồn tại
      return (
        <Page>
          <EmptyState
            title="Sản phẩm này hiện không còn bán."
            text="Bạn có thể xem các sản phẩm khác."
            action={<Link className="btn btn-secondary btn-md" to="/">Về trang chủ</Link>}
          />
        </Page>
      );
    }
    return <Page><LoadError error={q.error} onRetry={() => q.refetch()} /></Page>;
  }
  return <ProductView key={q.data.slug} product={q.data} />;
}

function ProductView({ product: p }: { product: ProductDetail }) {
  const qc = useQueryClient();
  const { add } = useCartMutations();
  const [params, setParams] = useSearchParams();
  const colorParam = params.get("mau");
  const color = p.colors.find((c) => c.id === colorParam) ?? p.colors[0];
  const [size, setSize] = useState<string>();
  const [qty, setQty] = useState(1);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [storesOpen, setStoresOpen] = useState(false);
  const [added, setAdded] = useState<{ color: string; size: string; qty: number } | null>(null);

  const options = p.sizes.map((s) => ({
    size: s,
    available: p.variants.find((v) => v.colorId === color.id && v.size === s)?.available ?? 0,
  }));
  const variant = size ? p.variants.find((v) => v.colorId === color.id && v.size === size) : undefined;
  const available = variant?.available ?? 0;
  const lowStock = !!variant && available > 0 && available <= p.lowStockThreshold; // BR-03

  // Đổi màu hoặc size vừa hết -> bỏ size không còn hợp lệ, kẹp số lượng theo tồn.
  useEffect(() => {
    if (size && available <= 0) setSize(undefined);
  }, [size, available]);
  useEffect(() => {
    setQty((n) => Math.max(1, Math.min(n, available || 1)));
  }, [available]);

  // Thông báo "Đã thêm vào giỏ" tự ẩn.
  useEffect(() => {
    if (!added) return;
    const t = window.setTimeout(() => setAdded(null), 8000);
    return () => window.clearTimeout(t);
  }, [added]);

  const resetFeedback = () => {
    setAdded(null);
    add.reset();
  };
  const chooseColor = (id: string) => {
    resetFeedback();
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("mau", id);
        return next;
      },
      { replace: true },
    );
  };
  const chooseSize = (s: string) => {
    resetFeedback();
    setSize(s);
    setQty(1);
  };
  const onAdd = () => {
    if (!variant) return;
    setAdded(null);
    add.mutate(
      { sku: variant.sku, qty },
      {
        onSuccess: () => setAdded({ color: color.name, size: variant.size, qty }),
        // E4 - tồn vừa đổi: tải lại tồn để size hết hiện gạch chéo.
        onError: (e) => {
          if (e instanceof ApiError && e.code === "OUT_OF_STOCK") qc.invalidateQueries({ queryKey: ["product", p.slug] });
        },
      },
    );
  };
  const closeSizeChart = useCallback(() => setSizeChartOpen(false), []);
  const closeStores = useCallback(() => setStoresOpen(false), []);
  const onSale = p.originalPrice != null && p.originalPrice > p.price;
  const stockError = add.error instanceof ApiError && add.error.code === "OUT_OF_STOCK";

  return (
    <Page>
      <Breadcrumb
        items={[
          { label: "Trang chủ", render: <Link to="/">Trang chủ</Link> },
          { label: GROUP_LABEL[p.group], render: <Link to={`/danh-muc/${p.group}`}>{GROUP_LABEL[p.group]}</Link> },
          { label: p.categoryName, render: <Link to={`/danh-muc/${p.group}/${p.categorySlug}`}>{p.categoryName}</Link> },
          { label: p.name },
        ]}
      />
      <div className="layout-2col">
        <div className="pdp-gallery">
          {["mặt trước", "mặt sau", "chi tiết"].map((view) => (
            <ProductImage key={view} kind={p.kind} label={`${p.name}, màu ${color.name} - ${view}`} caption={`${color.name} - ${view}`} />
          ))}
        </div>

        <div className="stack-lg">
          <div className="stack-sm">
            {p.buy2 && (
              <span>
                <Tag tone="brand">{p.buy2.label}</Tag>
              </span>
            )}
            <h1 className="t-h1">{p.name}</h1>
            <p className="t-caption">Mã {p.code}</p>
            <Price price={p.price} original={p.originalPrice} size="lg" />
            {(onSale || p.buy2) && (
              <p className="t-caption">
                {onSale && "Giá giảm có thời hạn. "}
                {p.buy2 && "Ưu đãi mua 2 áp khi giỏ có từ 2 sản phẩm trong nhóm ưu đãi, khác màu/size vẫn tính."}
              </p>
            )}
          </div>

          <div className="stack">
            <div className="stack-sm">
              <p className="t-label">
                Màu: <span className="t-strong">{color.name}</span>
              </p>
              <Swatches options={p.colors} value={color.id} onChange={chooseColor} />
            </div>

            <div className="stack-sm">
              <div className="between">
                <p className="t-label">
                  Size{size && <>: <span className="t-strong">{size}</span></>}
                </p>
                <button type="button" className="link t-small" onClick={() => setSizeChartOpen(true)}>Bảng size</button>
              </div>
              <SizeChips options={options} value={size} onChange={chooseSize} label="Size" />
              {lowStock && <p className="stock-note">Size {size}: Còn {available} chiếc</p>}
            </div>

            <div className={`stack-sm${stockError ? " pdp-qty-error" : ""}`}>
              <p className="t-label" aria-hidden="true">Số lượng</p>
              <QtyStepper value={qty} max={Math.max(1, available)} onChange={(n) => { resetFeedback(); setQty(n); }} disabled={!variant} />
            </div>

            {add.isError && <Alert tone="danger">{errorMessage(add.error)}</Alert>}
            {added && (
              <Alert tone="success" title="Đã thêm vào giỏ">
                <span className="stack-sm" style={{ display: "inline-flex" }}>
                  <span>{p.name} · {added.color} / {added.size} · {added.qty} chiếc</span>
                  <Link className="link" to="/gio-hang">Xem giỏ hàng</Link>
                </span>
              </Alert>
            )}

            <div className="stack-sm">
              <Button
                block
                disabled={!variant || add.isPending}
                loading={add.isPending}
                aria-describedby={!variant ? "pdp-size-hint" : undefined}
                onClick={onAdd}
              >
                Thêm vào giỏ
              </Button>
              {!variant && <p className="hint" id="pdp-size-hint">Chọn size để thêm vào giỏ.</p>}
            </div>

            <div className="stack-sm">
              <button
                type="button"
                className="link t-small"
                style={{ alignSelf: "flex-start" }}
                aria-disabled={!size || undefined}
                aria-describedby={!size ? "pdp-store-hint" : undefined}
                onClick={() => size && setStoresOpen(true)}
              >
                Xem cửa hàng còn hàng
              </button>
              {!size && <p className="hint" id="pdp-store-hint">Chọn màu và size để xem cửa hàng còn hàng.</p>}
            </div>
          </div>

          <Accordion
            items={[
              { title: "Mô tả", content: p.description, open: true },
              {
                title: "Chất liệu và cách giặt",
                content: (
                  <div className="stack-sm">
                    <p>{p.materialDetail}</p>
                    <p>{p.care}</p>
                  </div>
                ),
              },
            ]}
          />
        </div>
      </div>

      <SizeChartModal product={p} open={sizeChartOpen} onClose={closeSizeChart} />
      {size && (
        <StoreStockModal
          open={storesOpen}
          onClose={closeStores}
          sku={p.variants.find((v) => v.colorId === color.id && v.size === size)?.sku ?? null}
          productName={p.name}
          color={color}
          size={size}
        />
      )}
    </Page>
  );
}

function ProductSkeleton() {
  return (
    <div className="layout-2col" aria-busy="true" aria-label="Đang tải sản phẩm">
      <div className="ph skeleton" />
      <div>
        <div className="skeleton-text w-40" />
        <div className="skeleton-text w-80 pdp-skeleton-title" />
        <div className="skeleton-text w-40 pdp-skeleton-price" />
        <div className="skeleton-text w-60" />
        <div className="skeleton pdp-skeleton-btn" />
      </div>
    </div>
  );
}
