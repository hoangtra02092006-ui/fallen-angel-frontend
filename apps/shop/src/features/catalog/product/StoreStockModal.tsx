import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Modal, Tag } from "@fa/ui";
import { catalogApi, type Color, type StockStatus } from "@/api";

const STATUS: Record<StockStatus, { tone: "success" | "warning" | "danger"; label: string }> = {
  in: { tone: "success", label: "Còn hàng" },
  low: { tone: "warning", label: "Sắp hết" },
  out: { tone: "danger", label: "Hết hàng" },
};

/** K03b - tồn tại 5 cửa hàng cho đúng màu + size đang chọn (AC-02). Chỉ xem, không giữ hàng. */
export function StoreStockModal({
  open,
  onClose,
  sku,
  productName,
  color,
  size,
}: {
  open: boolean;
  onClose: () => void;
  sku: string | null;
  productName: string;
  color: Color;
  size: string;
}) {
  const q = useQuery({
    queryKey: ["store-stock", sku],
    queryFn: () => catalogApi.storeStock(sku!),
    enabled: open && !!sku,
    staleTime: 0,
  });
  const allOut = q.data?.every((s) => s.status === "out");
  const variantLabel = `${color.name} / ${size}`;

  return (
    <Modal open={open} onClose={onClose} title="Cửa hàng còn hàng" footer={<Button variant="secondary" onClick={onClose}>Đóng</Button>}>
      <div className="stack">
        <div className="row-sm">
          <span className="swatch-dots" aria-hidden="true">
            <i style={{ background: color.hex }} />
          </span>
          <span>
            {productName} · <span className="t-strong">{variantLabel}</span>
          </span>
        </div>

        {q.isPending && (
          <div aria-busy="true" aria-label="Đang tải tình trạng cửa hàng">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="store-list__skeleton">
                <div className="skeleton-text w-40" />
                <div className="skeleton-text w-80" />
              </div>
            ))}
          </div>
        )}

        {q.isError && (
          <>
            <Alert tone="danger">Không tải được tình trạng cửa hàng, thử lại.</Alert>
            <Button size="md" block loading={q.isFetching} disabled={q.isFetching} onClick={() => q.refetch()}>Thử lại</Button>
          </>
        )}

        {q.data && (
          <>
            <ul className="store-list">
              {q.data.map(({ store, status }) => (
                <li key={store.code} className="between">
                  <div>
                    <p className="t-strong">{store.name}</p>
                    <p className="t-caption">{store.address}</p>
                    <p className="t-caption">Mở cửa {store.hours}</p>
                  </div>
                  <Tag tone={STATUS[status].tone}>
                    <span className="dot" aria-hidden="true" />
                    {STATUS[status].label}
                  </Tag>
                </li>
              ))}
            </ul>
            <p className="t-caption">
              {allOut
                ? `${variantLabel} hiện đã hết ở cả ${q.data.length} cửa hàng.`
                : "Tình trạng tại thời điểm xem, có thể thay đổi. Cửa hàng không giữ hàng khi xem; muốn nhận tại cửa hàng, thêm vào giỏ và chọn cửa hàng khi thanh toán."}
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}
