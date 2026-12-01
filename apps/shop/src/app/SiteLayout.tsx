import { useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, matchPath, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { IconBag, IconClose, IconMenu, IconSearch, IconUser } from "@fa/ui";
import { catalogApi, GROUP_LABEL, type Group } from "@/api";
import { useCart } from "./cart";
import { useSession } from "./session";

const GROUPS: Group[] = ["nu", "nam", "tre-em"];

function SearchBox({ className, id }: { className: string; id: string }) {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [q, setQ] = useState(pathname === "/tim-kiem" ? params.get("q") ?? "" : "");
  useEffect(() => {
    if (pathname === "/tim-kiem") setQ(params.get("q") ?? "");
  }, [pathname, params]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/tim-kiem?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <form className={className} role="search" onSubmit={submit}>
      <IconSearch />
      <label htmlFor={id} className="visually-hidden">Tìm sản phẩm</label>
      <input id={id} type="search" name="q" placeholder="Tìm áo, quần..." value={q} onChange={(e) => setQ(e.target.value)} />
    </form>
  );
}

export function SiteLayout() {
  const { data: cart } = useCart();
  const { customer } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  // Trang sản phẩm: gạch chân nhóm của sản phẩm, đọc từ cache query của ProductPage (không gọi thêm)
  const slug = matchPath("/san-pham/:slug", pathname)?.params.slug ?? "";
  const product = useQuery({ queryKey: ["product", slug], queryFn: () => catalogApi.product(slug), enabled: false });
  const activeGroup = slug ? product.data?.group : undefined;
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const count = cart?.itemCount ?? 0;
  const accountTo = customer ? "/tai-khoan/don-hang" : "/dang-nhap";

  return (
    <>
      <a href="#noi-dung" className="skip-link">Bỏ qua tới nội dung chính</a>
      <div className="site-promo">Miễn phí giao hàng cho đơn từ 500.000đ · Nhận tại cửa hàng luôn miễn phí</div>
      <header className="site-header">
        <div className="container site-header__bar">
          <button type="button" className="icon-btn site-header__menu-btn" aria-label="Mở menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <IconMenu />
          </button>
          <Link className="logo" to="/">FALLEN ANGEL</Link>
          <nav className="site-nav" aria-label="Nhóm sản phẩm">
            {GROUPS.map((g) => (
              <NavLink
                key={g}
                to={`/danh-muc/${g}`}
                className={({ isActive }) => (isActive || activeGroup === g ? "is-active" : undefined)}
                aria-current={activeGroup === g ? "true" : undefined}
              >
                {GROUP_LABEL[g]}
              </NavLink>
            ))}
          </nav>
          <div className="site-header__actions">
            <SearchBox className="search site-header__search" id="q-desktop" />
            <Link className="icon-btn" to={accountTo} aria-label={customer ? `Tài khoản của ${customer.fullName}` : "Đăng nhập"}>
              <IconUser />
            </Link>
            <Link className="icon-btn" to="/gio-hang" aria-label={`Giỏ hàng, ${count} sản phẩm`}>
              <IconBag />
              {count > 0 && <span className="badge-count">{count}</span>}
            </Link>
          </div>
        </div>
        <div className="site-header__search-mobile">
          <SearchBox className="search" id="q-mobile" />
        </div>
      </header>

      {menuOpen && (
        <div className="modal-backdrop" style={{ alignItems: "stretch", justifyContent: "flex-start", padding: 0 }} onMouseDown={(e) => e.target === e.currentTarget && setMenuOpen(false)}>
          <nav className="menu" aria-label="Menu" style={{ width: "min(320px, 85vw)", height: "100%", boxShadow: "var(--shadow-lg)" }}>
            <div className="between" style={{ padding: "0 var(--space-2) 0 var(--space-4)" }}>
              <span className="logo">FALLEN ANGEL</span>
              <button type="button" className="icon-btn" aria-label="Đóng menu" onClick={() => setMenuOpen(false)}><IconClose /></button>
            </div>
            <hr />
            {GROUPS.map((g) => (
              <Link key={g} to={`/danh-muc/${g}`} className="t-upper">{GROUP_LABEL[g]}</Link>
            ))}
            <hr />
            <Link to={accountTo}>{customer ? "Tài khoản của tôi" : "Đăng nhập / Đăng ký"}</Link>
            <Link to="/tra-don">Tra đơn không cần tài khoản</Link>
            <Link to="/gio-hang">Giỏ hàng ({count})</Link>
          </nav>
        </div>
      )}

      <Outlet />

      <footer className="site-footer">
        <div className="container">
          <div className="site-footer__grid">
            <div>
              <h4>Đơn hàng</h4>
              <ul>
                <li><Link to="/tra-don">Tra đơn không cần tài khoản</Link></li>
                <li><Link to="/tai-khoan/don-hang">Đơn hàng của tôi</Link></li>
              </ul>
            </div>
            <div>
              <h4>Cửa hàng</h4>
              <ul>
                <li>Hà Nội: Hoàn Kiếm, Cầu Giấy</li>
                <li>TP.HCM: Quận 1, Quận 3, Thủ Đức</li>
              </ul>
            </div>
            <div>
              <h4>Chính sách</h4>
              <ul>
                <li>Giao hàng: miễn phí từ 500.000đ, dưới mức này 50.000đ</li>
                <li>Đổi tại cửa hàng trong 30 ngày</li>
              </ul>
            </div>
          </div>
          <p className="site-footer__legal">© 2026 Fallen Angel</p>
        </div>
      </footer>
    </>
  );
}
