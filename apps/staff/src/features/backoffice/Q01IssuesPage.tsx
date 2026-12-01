// Q01 Đơn cần xử lý (quản lý) · QT-01 E10, E14, §7.1.
// /quan-ly/don-can-xu-ly?tab=            danh sách theo tab
// /quan-ly/don-can-xu-ly/:code?tab=      danh sách + chi tiết 1 đơn
import { useEffect, useRef, type RefObject } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { EmptyState, IconCheck, SkeletonText, Tabs, Tag, formatVnd } from "@fa/ui";
import { ORDER_STATUS_LABEL, backofficeApi, type IssueTab, type StaffOrder } from "@/api";
import { LoadError, PageHead, PageLoading, useTitle } from "@/app/feedback";
import { PaymentPanel } from "./Q01PaymentPanel";
import { ShortStockPanel } from "./Q01ShortStockPanel";
import { Q01_PATH, SuccessAlert, channelLabel, dateTime, listUrl, type Flash } from "./q01-shared";
import "./q01-issues.css";

const TABS: Array<{ id: IssueTab; label: string }> = [
  { id: "short_stock", label: "Thiếu hàng" },
  { id: "payment_review", label: "Cần kiểm tra thanh toán" },
];
const EMPTY: Record<IssueTab, { title: string; text: string }> = {
  short_stock: { title: "Không có đơn thiếu hàng", text: "Khi kho báo thiếu, đơn sẽ hiện ở đây." },
  payment_review: { title: "Không có thanh toán cần kiểm tra", text: "Đơn có số tiền cổng báo lệch hoặc báo 2 lần sẽ hiện ở đây." },
};
const isTab = (v: string | null): v is IssueTab => v === "short_stock" || v === "payment_review";

export default function Q01IssuesPage() {
  const { code } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const loc = useLocation();
  const flash = (loc.state as { flash?: Flash } | null)?.flash ?? null;

  const detail = useQuery({ queryKey: ["mg-issue", code], queryFn: () => backofficeApi.issue(code!), enabled: !!code });
  const tabParam = params.get("tab");
  const tab: IssueTab = isTab(tabParam) ? tabParam : detail.data?.issue?.kind === "payment_review" ? "payment_review" : "short_stock";
  const list = useQuery({ queryKey: ["mg-issues", tab], queryFn: () => backofficeApi.issues(tab) });
  useTitle(code ? `${code} - Đơn cần xử lý` : "Đơn cần xử lý");

  const titleRef = useRef<HTMLHeadingElement>(null);
  const detailReady = detail.isSuccess;
  useEffect(() => {
    if (code && detailReady) titleRef.current?.focus();
  }, [code, detailReady]);

  function onDone(f: Flash, leave: boolean) {
    navigate(leave ? listUrl(tab) : `${Q01_PATH}/${code}?tab=${tab}`, { replace: true, state: { flash: f } });
  }

  if (list.error) return <LoadError error={list.error} onRetry={() => void list.refetch()} />;
  if (code && detail.error) return <LoadError error={detail.error} onRetry={() => void detail.refetch()} />;

  const counts = list.data?.counts;
  const tabLabel = TABS.find((t) => t.id === tab)!.label;

  const table = list.isPending ? (
    <PageLoading />
  ) : list.data.items.length === 0 ? (
    <EmptyState icon={<IconCheck />} title={EMPTY[tab].title} text={EMPTY[tab].text} />
  ) : (
    <IssueTable items={list.data.items} tab={tab} selected={code} />
  );

  return (
    <>
      <PageHead title="Đơn cần xử lý" caption="Đơn bị kẹt cần quản lý quyết định. Lỗi hoàn tiền: đợt sau." />
      <Tabs
        label="Loại việc"
        value={tab}
        onChange={(id) => navigate(listUrl(id))}
        tabs={TABS.map((t) => ({ ...t, count: counts?.[t.id] }))}
      />
      {flash && (
        <div className="q01-flash">
          <SuccessAlert flash={flash} />
        </div>
      )}
      <div role="tabpanel" aria-label={tabLabel} className={code ? "q01-body layout-2col" : "q01-body"}>
        <div>{table}</div>
        {code && (
          <section className="panel stack" aria-labelledby="q01-detail-title" aria-busy={detail.isPending || undefined}>
            {detail.isPending ? (
              <>
                <h2 className="panel__title" id="q01-detail-title">{code}</h2>
                <SkeletonText width={80} />
                <SkeletonText width={60} />
                <SkeletonText width={40} />
              </>
            ) : (
              <Detail order={detail.data!} titleRef={titleRef} tab={tab} onDone={onDone} />
            )}
          </section>
        )}
      </div>
    </>
  );
}

function IssueTable({ items, tab, selected }: { items: StaffOrder[]; tab: IssueTab; selected?: string }) {
  return (
    <div className="table-wrap">
      <table className="table table-stack">
        <caption className="visually-hidden">Danh sách đơn {tab === "short_stock" ? "thiếu hàng" : "cần kiểm tra thanh toán"}</caption>
        <thead>
          <tr>
            <th scope="col">Mã đơn</th>
            <th scope="col">Lý do</th>
            <th scope="col">Chi tiết</th>
            <th scope="col">Thời điểm</th>
            <th scope="col">Kênh/điểm</th>
            <th scope="col"><span className="visually-hidden">Thao tác</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((o) => {
            const open = o.code === selected;
            const issue = o.issue;
            return (
              <tr key={o.code} className={open ? "is-selected" : undefined}>
                <td data-label="Mã đơn">
                  <span className="t-code">{o.code}</span>
                </td>
                <td data-label="Lý do">
                  {issue?.kind === "payment_review" ? (
                    <Tag tone="warning">{issue.reason === "double" ? "Trùng thanh toán" : "Sai số tiền"}</Tag>
                  ) : (
                    <Tag tone="danger">Thiếu hàng</Tag>
                  )}
                </td>
                <td data-label="Chi tiết">
                  {issue?.kind === "short_stock"
                    ? issue.lines.map((l) => `${l.sku} thiếu ${l.qtyShort}`).join(", ")
                    : issue?.kind === "payment_review"
                      ? issue.reason === "double"
                        ? "Báo thanh toán 2 lần"
                        : `Cổng báo ${formatVnd(issue.gatewayAmount)}, đơn ${formatVnd(issue.expectedAmount)}`
                      : "-"}
                </td>
                <td data-label="Thời điểm">{issue ? dateTime(issue.reportedAt) : "-"}</td>
                <td data-label="Kênh/điểm">{channelLabel(o)}</td>
                <td data-label="Thao tác">
                  <Link
                    className="btn btn-secondary btn-sm"
                    to={`${Q01_PATH}/${o.code}?tab=${tab}`}
                    aria-current={open ? "true" : undefined}
                    aria-label={`${open ? "Đang mở" : "Xử lý"} đơn ${o.code}`}
                  >
                    {open ? "Đang mở" : "Xử lý"}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Detail({
  order: o,
  titleRef,
  tab,
  onDone,
}: {
  order: StaffOrder;
  titleRef: RefObject<HTMLHeadingElement>;
  tab: IssueTab;
  onDone: (f: Flash, leave: boolean) => void;
}) {
  const issue = o.issue;
  const live = (issue?.kind === "short_stock" && o.status === "short_stock") || (issue?.kind === "payment_review" && o.status === "needs_review");
  return (
    <>
      <div className="between">
        <h2 className="panel__title q01-panel__title" id="q01-detail-title" ref={titleRef} tabIndex={-1}>
          {o.code}
        </h2>
        {live && issue?.kind === "short_stock" && <Tag tone="danger">Thiếu hàng</Tag>}
        {live && issue?.kind === "payment_review" && <Tag tone="warning">Cần kiểm tra</Tag>}
        {!live && <Tag>{ORDER_STATUS_LABEL[o.status]}</Tag>}
      </div>
      {live && issue?.kind === "short_stock" && <ShortStockPanel key={o.code} order={o} issue={issue} onDone={onDone} />}
      {live && issue?.kind === "payment_review" && <PaymentPanel key={o.code} order={o} issue={issue} onDone={onDone} />}
      {!live && (
        <>
          <p>Đơn này không còn cần xử lý (đang "{ORDER_STATUS_LABEL[o.status]}").</p>
          <Link to={listUrl(tab)}>Về danh sách</Link>
        </>
      )}
    </>
  );
}
