import { createBrowserRouter, Link } from "react-router-dom";
import { EmptyState } from "@fa/ui";
import { SiteLayout } from "./SiteLayout";
import { Page, useTitle } from "./feedback";
import HomePage from "@/features/catalog/HomePage";
import CategoryPage from "@/features/catalog/CategoryPage";
import ProductPage from "@/features/catalog/ProductPage";
import SearchPage from "@/features/search/SearchPage";
import CartPage from "@/features/cart/CartPage";
import ChooseBuyerPage from "@/features/checkout/ChooseBuyerPage";
import CheckoutPage from "@/features/checkout/CheckoutPage";
import PaymentResultPage from "@/features/checkout/PaymentResultPage";
import MockGatewayPage from "@/features/checkout/MockGatewayPage";
import OrderSuccessPage from "@/features/checkout/OrderSuccessPage";
import GuestLookupPage from "@/features/orders/GuestLookupPage";
import OrderDetailPage from "@/features/orders/OrderDetailPage";
import MyOrdersPage from "@/features/orders/MyOrdersPage";
import LoginPage from "@/features/account/LoginPage";
import ForgotPasswordPage from "@/features/account/ForgotPasswordPage";
import AddressBookPage from "@/features/account/AddressBookPage";

function NotFound() {
  useTitle("Không tìm thấy trang");
  return (
    <Page>
      <EmptyState title="Không tìm thấy trang" text="Đường dẫn không đúng hoặc trang đã được chuyển." action={<Link className="btn btn-primary btn-md" to="/">Về trang chủ</Link>} />
    </Page>
  );
}

/** Đường dẫn của app khách. Mã màn hình theo docs/06-design/screen-list-a-d.md. */
export const router = createBrowserRouter([
  {
    element: <SiteLayout />,
    children: [
      { path: "/", element: <HomePage /> }, // K01
      { path: "/danh-muc/:group/:category?", element: <CategoryPage /> }, // K02
      { path: "/tim-kiem", element: <SearchPage /> }, // K12
      { path: "/san-pham/:slug", element: <ProductPage /> }, // K03 (+ K03a, K03b dạng modal)
      { path: "/gio-hang", element: <CartPage /> }, // K04
      { path: "/thanh-toan/cach-mua", element: <ChooseBuyerPage /> }, // K05
      { path: "/thanh-toan", element: <CheckoutPage /> }, // K06 (+ K06a)
      { path: "/thanh-toan/ket-qua/:paymentId", element: <PaymentResultPage /> }, // K07
      { path: "/thanh-toan/cong-gia-lap/:paymentId", element: <MockGatewayPage /> }, // trang cổng thẻ giả lập
      { path: "/dat-hang-thanh-cong/:code", element: <OrderSuccessPage /> }, // K08
      { path: "/tra-don", element: <GuestLookupPage /> }, // K09
      { path: "/don-hang/:code", element: <OrderDetailPage /> }, // K10
      { path: "/dang-nhap", element: <LoginPage /> }, // K11
      { path: "/quen-mat-khau", element: <ForgotPasswordPage /> }, // K13
      { path: "/tai-khoan/don-hang", element: <MyOrdersPage /> }, // T01
      { path: "/tai-khoan/dia-chi", element: <AddressBookPage /> }, // T02
      { path: "*", element: <NotFound /> },
    ],
  },
]);
