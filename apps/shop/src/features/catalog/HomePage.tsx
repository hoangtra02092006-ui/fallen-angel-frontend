import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, SkeletonText } from "@fa/ui";
import { catalogApi, GROUP_LABEL, type Group } from "@/api";
import { Page, useTitle } from "@/app/feedback";
import { ProductGrid, ProductGridSkeleton } from "./components/ProductCard";
import "./catalog.css";

const GROUPS: Group[] = ["nu", "nam", "tre-em"];

/** K01 Trang chủ: nhóm, danh mục cấp 2, khối "Đang giảm giá". */
export default function HomePage() {
  useTitle("");
  const home = useQuery({ queryKey: ["home"], queryFn: catalogApi.home });

  return (
    <Page>
      <h1 className="visually-hidden">Fallen Angel - cửa hàng thời trang</h1>

      <section aria-labelledby="nhom">
        <div className="section-title"><h2 className="t-h2" id="nhom">Mua theo nhóm</h2></div>
        <ul className="tile-grid">
          {GROUPS.map((g) => (
            <li key={g}>
              <Link className="p-card" to={`/danh-muc/${g}`}>
                <div className="p-card__body"><span className="t-h2 p-card__name">{GROUP_LABEL[g]}</span></div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {home.isError ? (
        <div className="section">
          <Alert tone="danger">
            Không tải được sản phẩm.{" "}
            <button type="button" className="link" onClick={() => home.refetch()}>Thử lại</button>
          </Alert>
        </div>
      ) : (
        <>
          <section className="section" aria-labelledby="danh-muc" aria-busy={home.isPending || undefined}>
            <div className="section-title"><h2 className="t-h2" id="danh-muc">Danh mục</h2></div>
            <div className="cat-cols">
              {GROUPS.map((g) => {
                const cats = home.data?.groups.find((x) => x.group === g)?.categories ?? [];
                return (
                  <div key={g}>
                    <h3 className="t-h3 t-upper t-strong cat-cols__title">{GROUP_LABEL[g]}</h3>
                    {home.isPending ? (
                      <>
                        <SkeletonText width={80} />
                        <SkeletonText width={60} />
                      </>
                    ) : (
                      <ul className="row-sm" aria-label={`Danh mục ${GROUP_LABEL[g]}`}>
                        {cats.map((c) => (
                          <li key={c.id}>
                            <Link className="btn btn-secondary btn-sm" to={`/danh-muc/${g}/${c.slug}`}>
                              {c.name} <span className="t-secondary">({c.productCount})</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {home.isPending ? (
            <section className="section" aria-labelledby="giam-gia">
              <div className="section-title"><h2 className="t-h2" id="giam-gia">Đang giảm giá</h2></div>
              <ProductGridSkeleton />
            </section>
          ) : (
            home.data.onSale.length > 0 && (
              <section className="section" aria-labelledby="giam-gia">
                <div className="section-title">
                  <h2 className="t-h2" id="giam-gia">Đang giảm giá</h2>
                  <span className="t-caption">{home.data.onSale.length} sản phẩm</span>
                </div>
                <ProductGrid items={home.data.onSale} />
              </section>
            )
          )}
        </>
      )}
    </Page>
  );
}
