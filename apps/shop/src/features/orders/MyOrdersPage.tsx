import { Page, useTitle } from "@/app/feedback";

export default function MyOrdersPage() {
  useTitle("Đơn hàng của tôi");
  return (
    <Page>
      <h1 className="t-h1">Đơn hàng của tôi</h1>
    </Page>
  );
}
