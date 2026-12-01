import { Page, useTitle } from "@/app/feedback";

export default function OrderSuccessPage() {
  useTitle("Đặt hàng thành công");
  return (
    <Page>
      <h1 className="t-h1">Đặt hàng thành công</h1>
    </Page>
  );
}
