import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { EmptyState, IconSearch } from "@fa/ui";
import { GROUP_LABEL, type Group } from "@/api";
import { Page, useTitle } from "@/app/feedback";
import { ProductListing } from "@/features/catalog/components/ProductListing";
import "@/features/catalog/catalog.css";

const GROUPS: Group[] = ["nu", "nam", "tre-em"];

/** Ô trống: chỉ hiện khi mở thẳng /tim-kiem không có từ khóa. */
function EmptyKeyword() {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = q.trim();
    if (v) navigate(`/tim-kiem?q=${encodeURIComponent(v)}`);
  };
  return (
    <EmptyState
      icon={<IconSearch />}
      title="Nhập tên sản phẩm để tìm"
      text="Ví dụ: áo thun, quần linen, áo khoác."
      action={
        <form className="search search-empty-form" role="search" onSubmit={submit}>
          <IconSearch />
          <label htmlFor="q-page" className="visually-hidden">Tìm sản phẩm</label>
          <input id="q-page" type="search" name="q" placeholder="Tìm áo, quần..." value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
      }
    />
  );
}

/** K12 Kết quả tìm kiếm: /tim-kiem?q= (+ bộ lọc giống K02). */
export default function SearchPage() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  useTitle(q ? `Kết quả cho "${q}"` : "Tìm kiếm");

  if (!q) {
    return (
      <Page>
        <h1 className="visually-hidden">Tìm kiếm</h1>
        <EmptyKeyword />
      </Page>
    );
  }

  return (
    <Page>
      <div className="between page-head">
        <h1 className="t-h1">Kết quả cho "{q}"</h1>
      </div>
      <ProductListing
        base={{ q }}
        errorText="Không tìm được lúc này."
        loadingExtra={
          <div className="row-sm search-status" role="status">
            <span className="spinner" aria-hidden="true" />
            <span className="t-small t-secondary">Đang tìm...</span>
          </div>
        }
        renderNoResults={() => (
          <EmptyState
            icon={<IconSearch />}
            title={`Không tìm thấy sản phẩm cho "${q}"`}
            text="Kiểm tra lại chính tả, thử từ khóa ngắn hơn, hoặc xem theo nhóm sản phẩm."
            action={
              <ul className="row-sm row-center" aria-label="Nhóm sản phẩm">
                {GROUPS.map((g) => (
                  <li key={g}>
                    <Link className="btn btn-secondary btn-sm" to={`/danh-muc/${g}`}>{GROUP_LABEL[g]}</Link>
                  </li>
                ))}
              </ul>
            }
          />
        )}
      />
    </Page>
  );
}
