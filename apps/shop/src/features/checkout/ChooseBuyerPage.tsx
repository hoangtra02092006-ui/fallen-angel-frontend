import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, EmptyState, Field, IconBag, Input, formatVnd } from "@fa/ui";
import { ApiError, authApi } from "@/api";
import { useCart } from "@/app/cart";
import { useRefreshAfterAuth, useSession } from "@/app/session";
import { LoadError, Page, PageLoading, errorMessage, useTitle } from "@/app/feedback";
import { CheckoutSteps } from "./components/CheckoutSteps";

/** K05 Chọn cách mua: đăng nhập thành viên (gộp giỏ) hoặc mua không cần tài khoản (BR-21, BR-23). */
export default function ChooseBuyerPage() {
  useTitle("Chọn cách mua");
  const { customer, isLoading: sessionLoading } = useSession();
  const cart = useCart();
  const refreshAfterAuth = useRefreshAfterAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const login = useMutation({
    mutationFn: (v: { email: string; password: string }) => authApi.login(v.email, v.password),
    onSuccess: (s) => {
      refreshAfterAuth(s);
      navigate("/thanh-toan", { replace: true, state: { cartMerged: true } });
    },
  });

  if (sessionLoading || cart.isLoading) return <Page><PageLoading /></Page>;
  if (customer && !login.isPending && !login.isSuccess) return <Navigate to="/thanh-toan" replace />;
  if (cart.isError || !cart.data)
    return (
      <Page>
        <h1 className="t-h1">Bạn muốn mua thế nào?</h1>
        <LoadError error={cart.error} onRetry={() => cart.refetch()} />
      </Page>
    );
  if (cart.data.lines.length === 0)
    return (
      <Page>
        <CheckoutSteps current={1} />
        <div className="panel">
          <EmptyState
            icon={<IconBag />}
            title="Giỏ hàng của bạn đang trống"
            text="Thêm sản phẩm vào giỏ trước khi thanh toán."
            action={<Link className="btn btn-primary" to="/">Tiếp tục mua sắm</Link>}
          />
        </div>
      </Page>
    );

  const credError = login.error instanceof ApiError && login.error.code === "INVALID_CREDENTIALS";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!email.trim()) next.email = "Vui lòng nhập email.";
    if (!password) next.password = "Vui lòng nhập mật khẩu.";
    setErrors(next);
    if (next.email || next.password) return;
    login.mutate({ email: email.trim(), password });
  };

  return (
    <Page>
      <CheckoutSteps current={1} />
      <h1 className="t-h1">Bạn muốn mua thế nào?</h1>
      <p className="t-secondary section-sm">
        Giỏ hàng: {cart.data.itemCount} sản phẩm · tiền hàng {formatVnd(cart.data.summary.goodsTotal)} · <Link className="link" to="/gio-hang">Sửa giỏ</Link>
      </p>

      <div className="field-row section-sm">
        <section className="panel stack" aria-labelledby="k05-member">
          <h2 className="t-h2" id="k05-member">Đăng nhập thành viên</h2>
          <form className="stack" onSubmit={submit} noValidate>
            {login.isError && <Alert tone="danger">{errorMessage(login.error)}</Alert>}
            <Field label="Email" required error={errors.email}>
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  type="email"
                  autoComplete="email"
                  placeholder="ten@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={login.isPending}
                  invalid={invalid || credError}
                  aria-describedby={describedBy}
                />
              )}
            </Field>
            <Field label="Mật khẩu" required error={errors.password}>
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={login.isPending}
                  invalid={invalid || credError}
                  aria-describedby={describedBy}
                />
              )}
            </Field>
            <Link className="link t-small" to="/quen-mat-khau">Quên mật khẩu?</Link>
            <Button type="submit" block loading={login.isPending}>Đăng nhập</Button>
          </form>
          <p className="hint">Sau khi đăng nhập, sản phẩm đã lưu trong giỏ của tài khoản được gộp với giỏ hiện tại.</p>
          <ul className="stack-sm t-small">
            <li>Tích điểm: 1.000đ tiền hàng = 1 điểm, dùng cho đơn sau.</li>
            <li>Chọn địa chỉ đã lưu khi giao tận nhà.</li>
            <li>Trả bằng thẻ, thanh toán khi nhận hàng (giao tận nhà) hoặc trả tại cửa hàng (nhận tại cửa hàng).</li>
          </ul>
          <p className="t-small">
            Chưa có tài khoản? <Link className="link" to="/dang-nhap">Đăng ký thành viên</Link>
          </p>
        </section>

        <section className="panel-surface stack" aria-labelledby="k05-guest">
          <h2 className="t-h2" id="k05-guest">Mua không cần tài khoản</h2>
          <ul className="stack-sm t-small">
            <li>Chỉ thanh toán bằng thẻ tín dụng/ghi nợ.</li>
            <li>Không tích điểm và không dùng điểm.</li>
            <li>Người nhận phải là người đặt hàng. Muốn gửi cho người khác, vui lòng đăng ký thành viên.</li>
            <li>Email bắt buộc. Chúng tôi không gửi email xác minh, vì vậy bạn tự xác nhận email đúng.</li>
            <li>Mỗi đơn có một mã khách 8 ký tự. Dùng mã này cùng email để tra đơn gần nhất.</li>
          </ul>
          <Link className="btn btn-secondary btn-block" to="/thanh-toan">Mua không cần tài khoản</Link>
        </section>
      </div>
    </Page>
  );
}
