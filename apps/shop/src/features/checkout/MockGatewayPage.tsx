import { Page, useTitle } from "@/app/feedback";

export default function MockGatewayPage() {
  useTitle("Cổng thanh toán giả lập");
  return (
    <Page>
      <h1 className="t-h1">Cổng thanh toán giả lập</h1>
    </Page>
  );
}
