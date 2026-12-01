import { Page, useTitle } from "@/app/feedback";

export default function CartPage() {
  useTitle("Giỏ hàng");
  return (
    <Page>
      <h1 className="t-h1">Giỏ hàng</h1>
    </Page>
  );
}
