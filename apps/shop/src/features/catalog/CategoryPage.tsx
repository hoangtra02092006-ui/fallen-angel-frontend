import { Link, NavLink, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Breadcrumb, EmptyState } from "@fa/ui";
import { catalogApi, GROUP_LABEL, type Group } from "@/api";
import { Page, useTitle } from "@/app/feedback";
import { ProductListing } from "./components/ProductListing";
import "./catalog.css";

const isGroup = (g?: string): g is Group => !!g && g in GROUP_LABEL;
const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? "is-active" : undefined);

function CategoryNotFound() {
  useTitle("Không tìm thấy danh mục");
  return (
    <Page>
      <EmptyState
        title="Không tìm thấy danh mục"
        text="Đường dẫn không đúng hoặc danh mục đã được chuyển."
        action={<Link className="btn btn-primary btn-md" to="/">Về trang chủ</Link>}
      />
    </Page>
  );
}

/** K02 Danh mục: /danh-muc/:group/:category? - bộ lọc lưu trên URL. */
export default function CategoryPage() {
  const { group, category } = useParams();
  const valid = isGroup(group);
  const cats = useQuery({ queryKey: ["categories"], queryFn: catalogApi.categories, enabled: valid });

  const groupLabel = valid ? GROUP_LABEL[group] : "";
  const groupCats = valid ? cats.data?.filter((c) => c.group === group) ?? [] : [];
  const current = category ? groupCats.find((c) => c.slug === category) : undefined;
  const title = current ? `${current.name} ${groupLabel.toLowerCase()}` : groupLabel;
  useTitle(title);

  if (!valid) return <CategoryNotFound />;
  if (category && cats.isSuccess && !current) return <CategoryNotFound />;

  return (
    <>
      {groupCats.length > 0 && (
        <nav className="subnav" aria-label={`Danh mục ${groupLabel}`}>
          <NavLink to={`/danh-muc/${group}`} end className={navClass}>Tất cả</NavLink>
          {groupCats.map((c) => (
            <NavLink key={c.id} to={`/danh-muc/${group}/${c.slug}`} className={navClass}>{c.name}</NavLink>
          ))}
        </nav>
      )}
      <Page>
        <Breadcrumb
          items={[
            { label: "Trang chủ", render: <Link to="/">Trang chủ</Link> },
            ...(category
              ? [{ label: groupLabel, render: <Link to={`/danh-muc/${group}`}>{groupLabel}</Link> }, { label: current?.name ?? "..." }]
              : [{ label: groupLabel }]),
          ]}
        />
        <div className="between page-head">
          <h1 className="t-h1">{title}</h1>
        </div>
        <ProductListing base={{ group, category }} errorText="Không tải được sản phẩm." />
      </Page>
    </>
  );
}
