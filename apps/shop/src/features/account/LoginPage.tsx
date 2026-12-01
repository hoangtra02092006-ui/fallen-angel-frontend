import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Field, Input } from "@fa/ui";
import { ApiError, authApi } from "@/api";
import { errorMessage, fieldErrors, Page, PageLoading, useTitle } from "@/app/feedback";
import { useRefreshAfterAuth, useSession } from "@/app/session";
import { PasswordInput } from "./components/PasswordInput";
import "./account.css";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

/** Chỉ nhận đường dẫn nội bộ cho ?next (tránh chuyển hướng ra ngoài). */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/tai-khoan/don-hang";
}

export default function LoginPage() {
  useTitle("Đăng nhập");
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const { customer, isLoading } = useSession();
  const [registeredName, setRegisteredName] = useState<string | null>(null);

  if (isLoading)
    return (
      <Page>
        <PageLoading />
      </Page>
    );

  if (customer)
    return (
      <Page narrow>
        <div className="panel stack">
          <h1 className="t-h1">Bạn đã đăng nhập</h1>
          {registeredName ? (
            <Alert tone="success">Đã tạo tài khoản cho {registeredName}. Bạn đã được đăng nhập.</Alert>
          ) : (
            <p className="t-secondary">Đang đăng nhập bằng {customer.email}.</p>
          )}
          <div className="row">
            <Link className="btn btn-primary btn-md" to={next}>{next === "/tai-khoan/don-hang" ? "Đơn hàng của tôi" : "Tiếp tục"}</Link>
            <Link className="btn btn-secondary btn-md" to="/">Tiếp tục mua sắm</Link>
          </div>
        </div>
      </Page>
    );

  return (
    <Page>
      <h1 className="t-h1 mt-0">Tài khoản thành viên</h1>
      <div className="field-row account-forms mt-5">
        <LoginForm next={next} />
        <RegisterForm focusOnMobile={params.get("tab") === "dang-ky"} onRegistered={setRegisteredName} />
      </div>
    </Page>
  );
}

function LoginForm({ next }: { next: string }) {
  const navigate = useNavigate();
  const refresh = useRefreshAfterAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const login = useMutation({
    mutationFn: () => authApi.login(email.trim(), password),
    onSuccess: (s) => {
      refresh(s);
      navigate(next, { replace: true });
    },
    onError: () => setPassword(""), // xóa ô mật khẩu sau lần sai
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (email.trim() && password) login.mutate();
  };
  const busy = login.isPending;
  const err = login.error;

  return (
    <section className="panel stack" aria-labelledby="login-title">
      <h2 className="t-h2" id="login-title">Đăng nhập</h2>
      <form className="stack" onSubmit={submit} noValidate>
        {err && (
          <Alert tone="danger">
            {err instanceof ApiError && (err.code === "INVALID_CREDENTIALS" || err.code === "LOCKED_OUT") ? err.message : errorMessage(err)}
          </Alert>
        )}
        <Field label="Email" required>
          {({ id }) => (
            <Input id={id} type="email" autoComplete="email" placeholder="email@example.com" value={email} disabled={busy} onChange={(e) => setEmail(e.target.value)} />
          )}
        </Field>
        <Field label="Mật khẩu" required>
          {({ id }) => (
            <>
              <PasswordInput id={id} autoComplete="current-password" value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} />
              <Link className="link t-small" to="/quen-mat-khau">Quên mật khẩu?</Link>
            </>
          )}
        </Field>
        <Button type="submit" block loading={busy} disabled={!email.trim() || !password}>Đăng nhập</Button>
      </form>
      <p className="hint">Đăng nhập khi đang thanh toán: giỏ hàng cũ của tài khoản được gộp với giỏ hiện tại.</p>
    </section>
  );
}

function RegisterForm({ focusOnMobile, onRegistered }: { focusOnMobile: boolean; onRegistered: (name: string) => void }) {
  const refresh = useRefreshAfterAuth();
  const nameRef = useRef<HTMLInputElement>(null);
  const [v, setV] = useState({ fullName: "", email: "", phone: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));

  // ?tab=dang-ky: trên mobile (2 khối xếp chồng) đưa khách tới thẳng form đăng ký
  useEffect(() => {
    if (focusOnMobile && window.matchMedia("(max-width: 599px)").matches) nameRef.current?.focus();
  }, [focusOnMobile]);

  const register = useMutation({
    mutationFn: () => authApi.register({ fullName: v.fullName.trim(), email: v.email.trim(), phone: v.phone.trim(), password: v.password }),
    onSuccess: (s) => {
      onRegistered(s.customer.fullName);
      refresh(s);
    },
    onError: (e) => setErrors(fieldErrors(e)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const f: Record<string, string> = {};
    const name = v.fullName.trim();
    if (name.length < 2 || name.length > 100) f.fullName = "Họ tên từ 2 đến 100 ký tự.";
    if (!EMAIL_RE.test(v.email.trim())) f.email = "Email không đúng định dạng.";
    if (!/^0\d{9}$/.test(v.phone.trim())) f.phone = "Số điện thoại phải gồm 10 số.";
    if (v.password.length < 8) f.password = "Mật khẩu cần ít nhất 8 ký tự."; // BR-26
    if (v.confirm !== v.password) f.confirm = "Mật khẩu nhập lại không khớp.";
    setErrors(f);
    register.reset();
    if (!Object.keys(f).length) register.mutate();
  };

  const busy = register.isPending;
  const filled = Object.values(v).every((x) => x.trim() !== "");
  const generalError = register.error && !Object.keys(fieldErrors(register.error)).length;
  const emailTaken = register.error instanceof ApiError && register.error.code === "EMAIL_HAS_ACCOUNT";

  return (
    <section className="panel stack" aria-labelledby="reg-title">
      <h2 className="t-h2" id="reg-title">Tạo tài khoản</h2>
      <ul className="stack-sm t-small t-secondary">
        <li>Tích điểm cho đơn hàng: 1.000đ được 1 điểm.</li>
        <li>Lưu địa chỉ giao hàng để dùng lại.</li>
        <li>Thanh toán COD (giao tận nhà) hoặc trả tại cửa hàng.</li>
        <li>Xem lại mọi đơn trong "Đơn hàng của tôi".</li>
      </ul>
      <form className="stack" onSubmit={submit} noValidate>
        {generalError && <Alert tone="danger">{errorMessage(register.error)}</Alert>}
        <Field label="Họ tên" required error={errors.fullName}>
          {({ id, describedBy, invalid }) => (
            <Input ref={nameRef} id={id} aria-describedby={describedBy} invalid={invalid} autoComplete="name" placeholder="Nguyễn Thị Lan" value={v.fullName} disabled={busy} onChange={set("fullName")} />
          )}
        </Field>
        <Field
          label="Email"
          required
          error={errors.email && (emailTaken ? <span>{errors.email} <a className="link" href="#login-title">Đăng nhập</a></span> : errors.email)}
        >
          {({ id, describedBy, invalid }) => (
            <Input id={id} aria-describedby={describedBy} invalid={invalid} type="email" autoComplete="email" placeholder="email@example.com" value={v.email} disabled={busy} onChange={set("email")} />
          )}
        </Field>
        <Field label="Số điện thoại" required hint="Số điện thoại Việt Nam 10 số." error={errors.phone}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} aria-describedby={describedBy} invalid={invalid} type="tel" inputMode="numeric" autoComplete="tel" placeholder="0912345678" value={v.phone} disabled={busy} onChange={set("phone")} />
          )}
        </Field>
        <Field label="Mật khẩu" required hint="Ít nhất 8 ký tự." error={errors.password}>
          {({ id, describedBy, invalid }) => (
            <PasswordInput id={id} aria-describedby={describedBy} invalid={invalid} autoComplete="new-password" value={v.password} disabled={busy} onChange={set("password")} />
          )}
        </Field>
        <Field label="Nhập lại mật khẩu" required error={errors.confirm}>
          {({ id, describedBy, invalid }) => (
            <PasswordInput id={id} aria-describedby={describedBy} invalid={invalid} autoComplete="new-password" value={v.confirm} disabled={busy} onChange={set("confirm")} />
          )}
        </Field>
        <Button type="submit" block loading={busy} disabled={!filled} aria-describedby={filled ? undefined : "reg-submit-hint"}>Tạo tài khoản</Button>
        {!filled && <p className="hint" id="reg-submit-hint">Nút bật khi đã điền đủ các ô bắt buộc.</p>}
      </form>
    </section>
  );
}
