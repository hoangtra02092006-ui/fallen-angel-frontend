import { Page, useTitle } from "@/app/feedback";

export default function LoginPage() {
  useTitle("Đăng nhập");
  return (
    <Page>
      <h1 className="t-h1">Đăng nhập</h1>
    </Page>
  );
}
