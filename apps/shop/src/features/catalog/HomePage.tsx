import { Page, useTitle } from "@/app/feedback";

export default function HomePage() {
  useTitle("Trang chủ");
  return (
    <Page>
      <h1 className="t-h1">Trang chủ</h1>
    </Page>
  );
}
