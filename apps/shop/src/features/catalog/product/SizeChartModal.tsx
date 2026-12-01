import { Button, Modal } from "@fa/ui";
import type { ProductDetail } from "@/api";

/** K03a - bảng size: cột là size, hàng là số đo (theo thiết kế). */
export function SizeChartModal({ product, open, onClose }: { product: ProductDetail; open: boolean; onClose: () => void }) {
  const { columns, rows } = product.sizeChart;
  return (
    <Modal
      open={open}
      onClose={onClose}
      large
      title={`Bảng size · ${product.name}`}
      footer={<Button variant="secondary" onClick={onClose}>Đóng</Button>}
    >
      <div className="stack pdp-size-chart">
        {rows.length === 0 ? (
          <p className="t-secondary">Sản phẩm này chưa có bảng size.</p>
        ) : (
          <>
            <p className="t-caption">Số đo thành phẩm (cm), đo khi trải phẳng. Có thể lệch 1-2 cm. Vuốt ngang để xem hết.</p>
            <div className="table-wrap">
              <table className="table-size">
                <caption className="visually-hidden">Bảng size {product.name}, đơn vị cm</caption>
                <thead>
                  <tr>
                    <th scope="col">Số đo (cm)</th>
                    {rows.map((r) => (
                      <th scope="col" key={r.size}>{r.size}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {columns.map((c) => (
                    <tr key={c}>
                      <th scope="row">{c}</th>
                      {rows.map((r) => (
                        <td key={r.size}>{r.values[c] ?? "-"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
