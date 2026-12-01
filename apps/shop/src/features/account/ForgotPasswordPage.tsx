import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Breadcrumb, Button, Field, Input } from "@fa/ui";
import { ApiError, authApi } from "@/api";
import { errorMessage, fieldErrors, LoadError, Page, PageLoading, useTitle } from "@/app/feedback";
import { useRefreshAfterAuth } from "@/app/session";
import { PasswordInput } from "./components/PasswordInput";
import "./account.css";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export default function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  useTitle(token ? "Đặt mật khẩu mới" : "Quên mật khẩu");
  return (
    <Page narrow>
      <Breadcrumb
        items={[
          { label: "Trang chủ", render: <Link to="/">Trang chủ</Link> },
          { label: "Đăng nhập", render: <Link to="/dang-nhap">Đăng nhập</Link> },
          { label: token ? "Đặt mật khẩu mới" : "Quên mật khẩu" },
        ]}
      />
      {token ? <ResetForm key={token} token={token} /> : <RequestForm />}
    </Page>
  );
}

/** BR-26: luôn báo cùng một câu, không lộ email có tài khoản hay không. */
function RequestForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const send = useMutation({
    mutationFn: (to: string) => authApi.forgotPassword(to),
    onError: (e) => setError(fieldErrors(e).email),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = email.trim();
    if (!EMAIL_RE.test(v)) return setError("Email không đúng định dạng.");
    setError(undefined);
    send.mutate(v);
  };

  const sentTo = send.isSuccess ? send.variables : null;

  return (
    <section className="panel stack" aria-labelledby="fp-title">
      <h1 className="t-h1" id="fp-title">Quên mật khẩu</h1>
      {sentTo ? (
        <>
          <Alert tone="success">
            Nếu email có tài khoản, link đặt lại đã được gửi tới <strong>{sentTo}</strong>. Link hết hạn sau 30 phút. Không thấy email? Kiểm tra thư rác hoặc{" "}
            <button type="button" className="link" onClick={() => send.mutate(sentTo)}>gửi lại</button>.
          </Alert>
          {send.data?.devResetLink && (
            <p className="dev-hint">
              (Bản giả lập, thay cho email M05) <Link className="link" to={send.data.devResetLink}>Mở link đặt lại mật khẩu</Link>
            </p>
          )}
        </>
      ) : (
        <>
          <p className="t-body t-secondary">Nhập email tài khoản thành viên. Chúng tôi gửi link đặt lại mật khẩu, link dùng được 1 lần trong 30 phút.</p>
          <form className="stack" onSubmit={submit} noValidate>
            {send.error && !error && <Alert tone="danger">{errorMessage(send.error)}</Alert>}
            <Field label="Email" required error={error}>
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  aria-describedby={describedBy}
                  invalid={invalid}
                  type="email"
                  autoComplete="email"
                  placeholder="email@example.com"
                  value={email}
                  disabled={send.isPending}
                  onChange={(e) => setEmail(e.target.value)}
                />
              )}
            </Field>
            <Button type="submit" block loading={send.isPending} disabled={!email.trim()}>Gửi link đặt lại</Button>
          </form>
        </>
      )}
      <Link className="link t-small" to="/dang-nhap">Quay lại đăng nhập</Link>
      <p className="hint">
        Khách vãng lai không có mật khẩu: quên mã khách thì dùng <Link className="link" to="/tra-don">Tra đơn</Link>.
      </p>
    </section>
  );
}

function InvalidToken() {
  return (
    <section className="panel stack" aria-labelledby="rp-title">
      <h1 className="t-h1" id="rp-title">Đặt mật khẩu mới</h1>
      <Alert tone="danger">Link đặt lại mật khẩu đã hết hạn hoặc đã được dùng. Vui lòng yêu cầu link mới.</Alert>
      <div>
        <Link className="btn btn-primary btn-md" to="/quen-mat-khau">Gửi link mới</Link>
      </div>
    </section>
  );
}

function ResetForm({ token }: { token: string }) {
  const refresh = useRefreshAfterAuth();
  const check = useQuery({ queryKey: ["resetToken", token], queryFn: () => authApi.checkResetToken(token), staleTime: 0 });
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const reset = useMutation({
    mutationFn: () => authApi.resetPassword(token, pw),
    onSuccess: () => refresh(null), // đổi mật khẩu xong mọi phiên bị đăng xuất
    onError: (e) => setErrors(fieldErrors(e)),
  });

  if (check.isLoading) return <PageLoading />;
  if (reset.isSuccess)
    return (
      <section className="panel stack" aria-labelledby="rp-title">
        <h1 className="t-h1" id="rp-title">Đặt mật khẩu mới</h1>
        <Alert tone="success">
          Đã đổi mật khẩu. <Link className="link" to="/dang-nhap">Đăng nhập</Link> bằng mật khẩu mới.
        </Alert>
      </section>
    );
  const invalid = (e: unknown) => e instanceof ApiError && e.code === "INVALID_TOKEN";
  if (invalid(check.error) || invalid(reset.error)) return <InvalidToken />;
  if (check.error || !check.data) return <LoadError error={check.error} onRetry={() => check.refetch()} />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const f: Record<string, string> = {};
    if (pw.length < 8) f.password = "Mật khẩu cần ít nhất 8 ký tự."; // BR-26
    if (confirm !== pw) f.confirm = "Hai mật khẩu không khớp.";
    setErrors(f);
    reset.reset();
    if (!Object.keys(f).length) reset.mutate();
  };
  const busy = reset.isPending;

  return (
    <section className="panel stack" aria-labelledby="rp-title">
      <h1 className="t-h1" id="rp-title">Đặt mật khẩu mới</h1>
      <p className="t-small t-secondary">Tài khoản: {check.data.email}</p>
      <form className="stack" onSubmit={submit} noValidate>
        {reset.error && !Object.keys(errors).length && <Alert tone="danger">{errorMessage(reset.error)}</Alert>}
        <Field label="Mật khẩu mới" required hint="Ít nhất 8 ký tự." error={errors.password}>
          {({ id, describedBy, invalid }) => (
            <PasswordInput id={id} aria-describedby={describedBy} invalid={invalid} autoComplete="new-password" value={pw} disabled={busy} onChange={(e) => setPw(e.target.value)} />
          )}
        </Field>
        <Field label="Nhập lại mật khẩu mới" required error={errors.confirm}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} aria-describedby={describedBy} invalid={invalid} type="password" autoComplete="new-password" value={confirm} disabled={busy} onChange={(e) => setConfirm(e.target.value)} />
          )}
        </Field>
        <Button type="submit" block loading={busy} disabled={!pw || !confirm}>Lưu mật khẩu mới</Button>
      </form>
    </section>
  );
}
