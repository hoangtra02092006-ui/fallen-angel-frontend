import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Field, Input } from "@fa/ui";
import { ApiError, authApi } from "@/api";
import { HOME_BY_ROLE, useSetStaff, useStaff } from "@/app/session";
import { errorMessage, fieldErrors, PageLoading, useTitle } from "@/app/feedback";

/** N00 Đăng nhập nhân viên: vào đúng khu theo vai trò (QT-01 §3). */
export default function LoginPage() {
  useTitle("Đăng nhập nhân viên");
  const { user, loading } = useStaff();
  const setStaff = useSetStaff();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [local, setLocal] = useState<Record<string, string>>({});

  const login = useMutation({
    mutationFn: () => authApi.login(email, password),
    onSuccess: (u) => {
      setStaff(u);
      const home = HOME_BY_ROLE[u.role].path;
      navigate(from && from.startsWith(home.split("/").slice(0, 2).join("/")) ? from : home, { replace: true });
    },
  });

  if (loading) return <PageLoading />;
  if (user) return <Navigate to={HOME_BY_ROLE[user.role].path} replace />;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!email.trim()) errs.email = "Vui lòng nhập email.";
    if (!password) errs.password = "Vui lòng nhập mật khẩu.";
    setLocal(errs);
    if (Object.keys(errs).length) return;
    login.mutate();
  }

  const errs = { ...fieldErrors(login.error), ...local };
  const formError = login.error instanceof ApiError && login.error.code !== "VALIDATION_FAILED" ? errorMessage(login.error) : null;

  return (
    <main className="login-wrap" id="noi-dung">
      <div className="panel stack">
        <div className="stack-sm">
          <span className="logo">FALLEN ANGEL<small>NỘI BỘ</small></span>
          <h1 className="t-h2">Đăng nhập nhân viên</h1>
        </div>
        {formError && <Alert tone="danger">{formError}</Alert>}
        <form className="stack" onSubmit={onSubmit} noValidate>
          <Field label="Email" required error={errs.email}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} type="email" autoComplete="username" placeholder="ten@fallenangel.vn" aria-describedby={describedBy} invalid={invalid} value={email} onChange={(e) => setEmail(e.target.value)} />
            )}
          </Field>
          <Field label="Mật khẩu" required error={errs.password}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} type="password" autoComplete="current-password" aria-describedby={describedBy} invalid={invalid} value={password} onChange={(e) => setPassword(e.target.value)} />
            )}
          </Field>
          <Button type="submit" block loading={login.isPending}>Đăng nhập</Button>
          <p className="hint">Quên mật khẩu hoặc chưa có tài khoản: liên hệ quản lý.</p>
        </form>
      </div>
    </main>
  );
}
