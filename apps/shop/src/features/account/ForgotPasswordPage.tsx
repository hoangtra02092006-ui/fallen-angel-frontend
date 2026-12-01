import { Page, useTitle } from "@/app/feedback";

export default function ForgotPasswordPage() {
  useTitle("Quên mật khẩu");
  return (
    <Page>
      <h1 className="t-h1">Quên mật khẩu</h1>
    </Page>
  );
}
