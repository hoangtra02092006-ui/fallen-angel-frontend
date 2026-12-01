import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, EmptyState, IconFilter, IconSearch, Modal } from "@fa/ui";
import { catalogApi, type ProductListParams, type ProductListResult } from "@/api";
import { ProductGrid, ProductGridSkeleton } from "./ProductCard";
import { ActiveFilterChips, FilterGroups } from "./FilterPanel";
import { useListingFilters } from "./useListingFilters";
import "../catalog.css";

type Base = Pick<ProductListParams, "group" | "category" | "q">;
const sameBase = (a: Base, b: Base) => a.group === b.group && a.category === b.category && a.q === b.q;

/**
 * Danh sách sản phẩm có bộ lọc (K02, K12): cột lọc bên trái từ 960px, drawer dưới 960px,
 * chip bộ lọc đang chọn, số kết quả, lưới sản phẩm và các trạng thái loading / empty / error.
 */
export function ProductListing({
  base,
  errorText,
  loadingExtra,
  renderNoResults,
}: {
  base: Base;
  errorText: string;
  /** Hiện phía trên lưới skeleton khi tải lần đầu (vd "Đang tìm..."). */
  loadingExtra?: ReactNode;
  /** Không có kết quả và không có bộ lọc nào (vd E34 ở K12). */
  renderNoResults?: () => ReactNode;
}) {
  const { filters, update, clear, activeCount } = useListingFilters();
  const params: ProductListParams = { ...base, ...filters };
  const query = useQuery({
    queryKey: ["products", params],
    queryFn: () => catalogApi.list(params),
    // Giữ cột lọc khi đổi bộ lọc trong cùng danh mục / từ khóa; đổi danh mục thì tải lại từ đầu.
    placeholderData: (prev: ProductListResult | undefined, prevQuery) =>
      prevQuery && sameBase((prevQuery.queryKey[1] as ProductListParams) ?? {}, base) ? prev : undefined,
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    if (!drawerOpen) return;
    const mq = window.matchMedia("(min-width: 960px)");
    const onChange = () => mq.matches && setDrawerOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [drawerOpen]);

  const { data } = query;

  if (query.isError && !data) {
    return (
      <Alert tone="danger">
        {errorText}{" "}
        <button type="button" className="link" onClick={() => query.refetch()}>Thử lại</button>
      </Alert>
    );
  }

  if (!data) {
    return (
      <>
        {loadingExtra ?? (
          <div className="between results-bar">
            <div className="skeleton-text skeleton-count" aria-hidden="true" />
          </div>
        )}
        <ProductGridSkeleton />
      </>
    );
  }

  if (data.total === 0 && activeCount === 0 && renderNoResults && !query.isPlaceholderData) return <>{renderNoResults()}</>;

  const updating = query.isPlaceholderData;
  const filterLabel = activeCount ? `Bộ lọc (${activeCount})` : "Bộ lọc";

  return (
    <div className="filter-layout">
      <aside className="filter-side" aria-label="Bộ lọc">
        <div className="between filter-side__head">
          <h2 className="panel__title">Bộ lọc</h2>
          {activeCount > 0 && <button type="button" className="link t-small" onClick={clear}>Xóa bộ lọc</button>}
        </div>
        <FilterGroups facets={data.facets} filters={filters} onChange={update} />
      </aside>

      <section aria-label="Kết quả">
        <div className="between results-bar">
          <p className="t-small" aria-live="polite">{updating ? "Đang lọc..." : `${data.total} sản phẩm`}</p>
          <Button variant="secondary" size="sm" className="filter-open" aria-haspopup="dialog" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
            <IconFilter /> {filterLabel}
          </Button>
        </div>
        <ActiveFilterChips facets={data.facets} filters={filters} onChange={update} onClear={clear} />

        {updating ? (
          <ProductGridSkeleton />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<IconSearch />}
            title="Không có sản phẩm phù hợp"
            text="Không có sản phẩm còn hàng khớp các bộ lọc đã chọn. Thử bỏ bớt bộ lọc."
            action={activeCount > 0 && <Button variant="secondary" size="md" onClick={clear}>Xóa bộ lọc</Button>}
          />
        ) : (
          <ProductGrid items={data.items} />
        )}
      </section>

      <Modal
        open={drawerOpen}
        onClose={closeDrawer}
        title="Bộ lọc"
        footer={
          <>
            <Button variant="primary" onClick={closeDrawer} loading={updating}>
              {updating ? "Đang lọc..." : `Xem ${data.total} sản phẩm`}
            </Button>
            <Button variant="secondary" onClick={clear} disabled={activeCount === 0}>Xóa bộ lọc</Button>
          </>
        }
      >
        <FilterGroups facets={data.facets} filters={filters} onChange={update} />
      </Modal>
    </div>
  );
}
