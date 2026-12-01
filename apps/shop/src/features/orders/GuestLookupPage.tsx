import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Alert, Breadcrumb, Button, Field, Input } from "@fa/ui";
import { ApiError, orderApi } from "@/api";
import { fieldErrors, Page, useTitle } from "@/app/feedback";
import "./orders.css";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export default function GuestLookupPage() {
  useTitle("Tra đơn hàng");
  return (
    <Page>
      <Breadcrumb items={[{ label: "Trang chủ", render: <Link to="/">Trang chủ</Link> }, { label: "Tra đơn hàng" }]} />
      <div className="layout-2col">
        <div className="stack-lg">
          <div className="stack-sm">
            <h1 className="t-h1">Tra đơn hàng</h1>
            <p className="t-secondary">
              Dành cho khách mua không cần tài khoản. Nhập mã khách 8 ký tự trong email xác nhận đơn và email đã dùng khi đặt hàng.
            </p>
          </div>
          <LookupForm />
        </div>
        <ForgotCode />
      </div>
    </Page>
  );
}

function LookupForm() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const lookup = useMutation({
    mutationFn: () => orderApi.guestLookup(code.trim(), email.trim()), // BR-23
    onSuccess: (order) => navigate(`/don-hang/${order.code}`),
    onError: (e) => setErrors(fieldErrors(e)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const f: Record<string, string> = {};
    if (!/^[A-Z0-9]{8}$/.test(code.trim())) f.guestCode = "Mã khách gồm đúng 8 ký tự.";
    if (!EMAIL_RE.test(email.trim())) f.email = "Email không đúng định dạng.";
    setErrors(f);
    lookup.reset();
    if (!Object.keys(f).length) lookup.mutate();
  };

  const notFound = lookup.error instanceof ApiError && lookup.error.code === "NOT_FOUND";
  const otherError = lookup.error && !notFound && !Object.keys(errors).length;
  const busy = lookup.isPending;

  return (
    <form className="panel stack" onSubmit={submit} noValidate aria-label="Tra đơn hàng">
      {notFound && <Alert tone="danger">Không tìm thấy đơn hàng, vui lòng kiểm tra lại mã.</Alert>}
      {otherError && <Alert tone="danger">{lookup.error instanceof ApiError ? lookup.error.message : "Đã có lỗi xảy ra. Vui lòng thử lại."}</Alert>}
      <Field label="Mã khách" required hint="8 ký tự gồm chữ và số, có trong email xác nhận đơn." error={errors.guestCode}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            aria-describedby={describedBy}
            invalid={invalid}
            className="t-upper"
            name="guest_code"
            maxLength={8}
            autoComplete="off"
            placeholder="VD: K7P2Q9XM"
            value={code}
            disabled={busy}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          />
        )}
      </Field>
      <Field label="Email" required error={errors.email}>
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            aria-describedby={describedBy}
            invalid={invalid}
            type="email"
            name="email"
            autoComplete="email"
            placeholder="email@example.com"
            value={email}
            disabled={busy}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
      </Field>
      <Alert tone="info">
        Mỗi mã khách chỉ xem được <strong>đơn gần nhất</strong> đặt bằng email này.
      </Alert>
      <Button type="submit" block loading={busy} disabled={!code.trim() || !email.trim()}>Tra đơn</Button>
    </form>
  );
}

function ForgotCode() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [sentTo, setSentTo] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: (to: string) => orderApi.guestForgotCode(to),
    onSuccess: (_, to) => setSentTo(to),
    onError: (e) => setError(fieldErrors(e).email),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = email.trim();
    if (!EMAIL_RE.test(v)) return setError("Email không đúng định dạng.");
    setError(undefined);
    send.mutate(v);
  };

  return (
    <aside className="panel-surface stack" aria-labelledby="forgot-code-title">
      <h2 className="panel__title" id="forgot-code-title">Quên mã khách?</h2>
      {sentTo ? (
        <>
          <Alert tone="success">
            Nếu email <strong>{sentTo}</strong> có đơn hàng, mã khách đã được gửi tới email này. Vui lòng kiểm tra cả hộp thư rác.
          </Alert>
          <div>
            <button type="button" className="link" disabled={send.isPending} onClick={() => send.mutate(sentTo)}>
              {send.isPending ? "Đang gửi lại..." : "Gửi lại"}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="t-small t-secondary">
            Nhập email đã dùng khi đặt hàng. Chúng tôi sẽ gửi lại mã khách của đơn gần nhất vào email này.
          </p>
          <form className="stack" onSubmit={submit} noValidate aria-label="Gửi lại mã khách">
            {send.error && !error && <Alert tone="danger">{send.error instanceof ApiError ? send.error.message : "Đã có lỗi xảy ra. Vui lòng thử lại."}</Alert>}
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
            <Button type="submit" variant="secondary" block loading={send.isPending} disabled={!email.trim()}>Gửi lại mã</Button>
          </form>
        </>
      )}
      <hr className="divider" />
      <p className="t-small">
        Có tài khoản thành viên? <Link className="link" to="/dang-nhap?next=/tai-khoan/don-hang">Đăng nhập</Link> để xem mọi đơn trong{" "}
        <Link className="link" to="/tai-khoan/don-hang">Đơn hàng của tôi</Link>.
      </p>
    </aside>
  );
}
