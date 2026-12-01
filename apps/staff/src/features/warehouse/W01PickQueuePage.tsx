// W01 Đơn cần nhặt (QT-01 bước 20, E13).
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, EmptyState, SkeletonText, Tabs, Tag } from "@fa/ui";
import { ApiError, warehouseApi, type StaffOrder, type WarehouseTab } from "@/api";
import { LoadError, PageHead, errorMessage, useTitle } from "@/app/feedback";
import { useStaff } from "@/app/session";
import { StatusTag, hasAlteration, itemCount, shortDateTime } from "./w01-shared";

const TABS: Array<{ id: WarehouseTab; label: string }> = [
  { id: "confirmed", label: "Đã xác nhận" },
  { id: "picking", label: "Đang nhặt" },
  { id: "packed", label: "Đã đóng gói" },
];
const isTab = (v: string | null): v is WarehouseTab => TABS.some((t) => t.id === v);

const EMPTY: Record<WarehouseTab, { title: string; text: string }> = {
  confirmed: { title: "Chưa có đơn cần nhặt", text: "Đơn giao tận nhà mới sẽ tự hiện ở đây khi được xác nhận." },
  picking: { title: "Không có đơn đang nhặt", text: "Đơn đã nhận sẽ hiện ở đây cho tới khi đóng gói." },
  packed: { title: "Không có đơn đã đóng gói", text: "Kiện đã đóng gói chờ bàn giao vận chuyển sẽ hiện ở đây." },
};

export default function W01PickQueuePage() {
  useTitle("Đơn cần nhặt");
  const [params, setParams] = useSearchParams();
  const raw = params.get("tab");
  const tab: WarehouseTab = isTab(raw) ? raw : "confirmed";
  const { user } = useStaff();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [flash] = useState<string | null>(() => (location.state as { flash?: string } | null)?.flash ?? null);
  const [claimError, setClaimError] = useState<{ code: string; message: string } | null>(null);

  useEffect(() => {
    if (flash) navigate({ search: location.search }, { replace: true, state: null });
    // Chỉ xóa state điều hướng một lần sau khi đã đọc thông báo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const list = useQuery({ queryKey: ["wh-orders", tab], queryFn: () => warehouseApi.orders(tab), refetchInterval: 15_000 });

  const claim = useMutation({
    mutationFn: (code: string) => warehouseApi.claim(code),
    onMutate: () => setClaimError(null),
    onSuccess: (o) => {
      qc.setQueryData(["wh-order", o.code], o);
      void qc.invalidateQueries({ queryKey: ["wh-orders"] });
      void qc.invalidateQueries({ queryKey: ["nav-counts"] });
      navigate(`/kho/don/${o.code}`);
    },
    onError: (e, code) => {
      // E13: người bấm sau thấy lỗi, danh sách làm mới để đơn chuyển sang "Đang nhặt".
      setClaimError({ code, message: errorMessage(e) });
      if (e instanceof ApiError && e.code === "CONFLICT") {
        void qc.invalidateQueries({ queryKey: ["wh-orders"] });
        void qc.invalidateQueries({ queryKey: ["nav-counts"] });
      }
    },
  });

  const counts = list.data?.counts;
  const switchTab = (t: WarehouseTab) => {
    setClaimError(null);
    setParams(t === "confirmed" ? {} : { tab: t }, { replace: true });
  };

  return (
    <>
      <PageHead title="Đơn cần nhặt" caption="Đơn giao tận nhà của kho tổng, xếp theo giờ đặt (cũ nhất trên cùng)." />
      <div className="stack">
        {flash && <Alert tone="success">{flash}</Alert>}
        <Tabs
          label="Trạng thái đơn"
          value={tab}
          onChange={switchTab}
          tabs={TABS.map((t) => ({ ...t, count: counts?.[t.id] }))}
        />

        {list.isPending ? (
          <LoadingTable tab={tab} />
        ) : list.isError ? (
          <div className="table-wrap">
            <LoadError error={list.error} onRetry={() => void list.refetch()} />
          </div>
        ) : list.data.items.length === 0 ? (
          <div className="table-wrap">
            <EmptyState
              icon={<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><rect x="8" y="12" width="32" height="28" /><path d="M8 20h32M20 28h8" /></svg>}
              title={EMPTY[tab].title}
              text={EMPTY[tab].text}
            />
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Giờ đặt</th>
                  <th className="num">Số món</th>
                  <th>{tab === "packed" ? "Mã vận đơn" : "Sửa lai"}</th>
                  <th>Người nhận</th>
                  <th>Trạng thái</th>
                  <th><span className="visually-hidden">Thao tác</span></th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((o) => (
                  <Row
                    key={o.code}
                    o={o}
                    tab={tab}
                    meId={user?.id}
                    claiming={claim.isPending && claim.variables === o.code}
                    busy={claim.isPending}
                    failed={claimError?.code === o.code}
                    onClaim={() => claim.mutate(o.code)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {claimError && (
          <p className="error-text" role="alert">
            <span className="t-code">{claimError.code}</span>: {claimError.message}
          </p>
        )}

        {tab === "packed" ? (
          <p className="hint">
            Kiện có mã vận đơn được bàn giao ở màn hình <Link className="link" to="/kho/ban-giao">Bàn giao vận chuyển</Link>.
          </p>
        ) : (
          <p className="hint">Bấm "Nhận đơn" để giữ đơn cho bạn và mở phiếu nhặt. Đơn đã có người nhận chỉ người đó tiếp tục được.</p>
        )}
      </div>
    </>
  );
}

function Row({
  o,
  tab,
  meId,
  claiming,
  busy,
  failed,
  onClaim,
}: {
  o: StaffOrder;
  tab: WarehouseTab;
  meId: string | undefined;
  claiming: boolean;
  busy: boolean;
  failed: boolean;
  onClaim: () => void;
}) {
  const mine = !!o.claimedBy && o.claimedBy.id === meId;
  return (
    <tr className={failed ? "is-scan-error" : undefined}>
      <td data-label="Mã đơn" className="t-code">{o.code}</td>
      <td data-label="Giờ đặt">{shortDateTime(o.createdAt)}</td>
      <td data-label="Số món" className="num">{itemCount(o)}</td>
      {tab === "packed" ? (
        <td data-label="Mã vận đơn" className={o.waybill ? "t-code" : undefined}>
          {o.waybill ?? <Tag tone="danger">Chưa tạo được</Tag>}
        </td>
      ) : (
        <td data-label="Sửa lai">{hasAlteration(o) ? <Tag tone="brand">Có sửa lai</Tag> : <span className="t-secondary">Không</span>}</td>
      )}
      <td data-label="Người nhận">
        {o.claimedBy ? `${o.claimedBy.name}${mine ? " (bạn)" : ""}` : <span className="t-secondary">-</span>}
      </td>
      <td data-label="Trạng thái"><StatusTag status={o.status} /></td>
      <td data-label="Thao tác">
        {tab === "confirmed" && (
          <Button size="sm" onClick={onClaim} loading={claiming} disabled={busy || failed} aria-label={`Nhận đơn ${o.code}`}>
            Nhận đơn
          </Button>
        )}
        {tab === "picking" &&
          (mine ? (
            <Link className="btn btn-secondary btn-sm" to={`/kho/don/${o.code}`} aria-label={`Tiếp tục nhặt đơn ${o.code}`}>Tiếp tục</Link>
          ) : (
            <span className="t-caption">Đang do người khác nhặt</span>
          ))}
        {tab === "packed" &&
          (o.waybill ? (
            <Link className="btn btn-ghost btn-sm" to={`/kho/don/${o.code}/dong-goi`} aria-label={`In lại nhãn đơn ${o.code}`}>In lại nhãn</Link>
          ) : (
            <Link className="btn btn-secondary btn-sm" to={`/kho/don/${o.code}/dong-goi`} aria-label={`Thử lại vận đơn đơn ${o.code}`}>Thử lại vận đơn</Link>
          ))}
      </td>
    </tr>
  );
}

function LoadingTable({ tab }: { tab: WarehouseTab }) {
  const cols = ["Mã đơn", "Giờ đặt", "Số món", tab === "packed" ? "Mã vận đơn" : "Sửa lai", "Người nhận", "Trạng thái", "Thao tác"];
  return (
    <div className="table-wrap">
      <table className="table table-stack" aria-busy="true">
        <caption className="visually-hidden">Đang tải danh sách</caption>
        <thead>
          <tr>
            {cols.map((c, i) => (
              <th key={c} className={i === 2 ? "num" : undefined}>{i === 6 ? <span className="visually-hidden">{c}</span> : c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2].map((r) => (
            <tr key={r}>
              {cols.map((c, i) => (
                <td key={c} data-label={c}><SkeletonText width={i === 2 ? 40 : i === 0 || i === 5 ? 80 : 60} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
