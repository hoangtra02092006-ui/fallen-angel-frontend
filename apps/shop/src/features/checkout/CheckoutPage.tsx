// K06 Thanh toán (+ K06a hộp thoại). QT-01 bước 11-17; BR-06, BR-10, BR-12, BR-18, BR-21, BR-23, BR-25; E3, E5-E8, E11, E32, E33.
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Check,
  EmptyState,
  Field,
  Input,
  OptionCard,
  Select,
  Spinner,
  Tag,
  formatVnd,
} from "@fa/ui";
import {
  addressApi,
  ApiError,
  catalogApi,
  checkoutApi,
  PAYMENT_LABEL,
  type CartLine,
  type CheckoutInput,
  type FulfillmentType,
  type PaymentMethod,
} from "@/api";
import { useCart } from "@/app/cart";
import { useSession } from "@/app/session";
import { errorMessage, fieldErrors, LoadError, Page, PageLoading, useTitle } from "@/app/feedback";
import { PROVINCES, PROVINCE_NAMES } from "./address-options";
import { useDebouncedValue } from "./checkout/use-debounced-value";
import { validateCheckout } from "./checkout/validate";
import { etaText, OrderSummary } from "./checkout/OrderSummary";
import { OutOfStockDialog, PriceChangedDialog } from "./checkout/CheckoutDialogs";
import { CheckoutSteps } from "./components/CheckoutSteps";
import "./checkout/checkout.css";

const GUEST_IDLE_MS = 60 * 60 * 1000; // BR-23: xóa dữ liệu đã nhập sau khoảng 1 giờ không thao tác
const NEW_ADDRESS = "new";

interface FormState {
  fulfillment: FulfillmentType;
  storeCode: string;
  recipientName: string;
  phone: string;
  email: string;
  emailConfirmed: boolean;
  addressChoice: string | null; // id địa chỉ đã lưu | "new" | null (chưa tải sổ địa chỉ)
  province: string;
  ward: string;
  streetLine: string;
  saveAddress: boolean;
  alterOn: Record<string, boolean>;
  alterCm: Record<string, string>;
  couponInput: string;
  couponCode: string;
  pointsInput: string;
  pointsToUse: number;
  paymentMethod: PaymentMethod | undefined;
}

const INITIAL: FormState = {
  fulfillment: "home",
  storeCode: "",
  recipientName: "",
  phone: "",
  email: "",
  emailConfirmed: false,
  addressChoice: null,
  province: "",
  ward: "",
  streetLine: "",
  saveAddress: true,
  alterOn: {},
  alterCm: {},
  couponInput: "",
  couponCode: "",
  pointsInput: "",
  pointsToUse: 0,
  paymentMethod: undefined,
};

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="co-fieldset">
      <legend className="co-legend">
        <h2 className="step-title"><b>{n}</b>{title}</h2>
      </legend>
      {children}
    </fieldset>
  );
}

const onEnter = (fn: () => void) => (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === "Enter") {
    e.preventDefault();
    fn();
  }
};

export default function CheckoutPage() {
  useTitle("Thanh toán");
  const navigate = useNavigate();
  const location = useLocation();
  const cartMerged = !!(location.state as { cartMerged?: boolean } | null)?.cartMerged;
  const qc = useQueryClient();
  const { customer, isLoading: sessionLoading } = useSession();
  const isGuest = !customer;
  const cart = useCart();
  const stores = useQuery({ queryKey: ["stores"], queryFn: () => catalogApi.stores(), staleTime: Infinity });
  const addresses = useQuery({ queryKey: ["addresses"], queryFn: () => addressApi.list(), enabled: !!customer });

  const [f, setF] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [emailTaken, setEmailTaken] = useState(false);
  const [pointsMsg, setPointsMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [priceChanged, setPriceChanged] = useState<{ oldTotal: number; newTotal: number; input: CheckoutInput } | null>(null);
  const [outOfStock, setOutOfStock] = useState<CartLine[] | null>(null);
  const [idleCleared, setIdleCleared] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  // E11: cùng một lần đặt giữ nguyên key; chỉ tạo key mới khi dữ liệu đổi hoặc máy chủ đã từ chối rõ ràng.
  const idemKey = useRef<string | null>(null);
  const keyAttempts = useRef(0); // số lần gửi với key hiện tại; >1 mà thành công = đơn đã có (E11)

  const set = (patch: Partial<FormState>) => {
    idemKey.current = null;
    setF((p) => ({ ...p, ...patch }));
    const keys = Object.keys(patch);
    if (keys.some((k) => k in errors)) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !keys.includes(k))));
  };
  const clearError = (key: string) => {
    if (key in errors) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)));
  };

  // Thành viên: điền sẵn họ tên, SĐT, email từ tài khoản.
  useEffect(() => {
    if (!customer) return;
    setF((p) => ({
      ...p,
      recipientName: p.recipientName || customer.fullName,
      phone: p.phone || customer.phone,
      email: p.email || customer.email,
    }));
  }, [customer]);

  // Chọn sẵn địa chỉ mặc định trong sổ địa chỉ.
  useEffect(() => {
    if (!addresses.data || f.addressChoice !== null) return;
    const def = addresses.data.find((a) => a.isDefault) ?? addresses.data[0];
    setF((p) => ({ ...p, addressChoice: def?.id ?? NEW_ADDRESS }));
  }, [addresses.data, f.addressChoice]);

  // Khách vãng lai: xóa dữ liệu sau ~1 giờ không thao tác (BR-23).
  const idleTimer = useRef<number | undefined>(undefined);
  const touch = useCallback(() => {
    window.clearTimeout(idleTimer.current);
    if (!isGuest) return;
    idleTimer.current = window.setTimeout(() => {
      idemKey.current = null;
      setF(INITIAL);
      setErrors({});
      setBanner(null);
      setEmailTaken(false);
      setIdleCleared(true);
    }, GUEST_IDLE_MS);
  }, [isGuest]);
  useEffect(() => {
    touch();
    return () => window.clearTimeout(idleTimer.current);
  }, [touch]);

  const savedAddr = !isGuest ? addresses.data?.find((a) => a.id === f.addressChoice) : undefined;
  const useNewAddress = isGuest || f.addressChoice === NEW_ADDRESS || (addresses.isSuccess && !savedAddr);
  const address = savedAddr
    ? { province: savedAddr.province, ward: savedAddr.ward, streetLine: savedAddr.streetLine }
    : { province: f.province, ward: f.ward, streetLine: f.streetLine };
  const home = f.fulfillment === "home";

  const alterableLines = cart.data?.lines.filter((l) => l.alterable) ?? [];
  const otherLines = cart.data?.lines.filter((l) => !l.alterable) ?? [];
  const alterations = alterableLines
    .filter((l) => f.alterOn[l.id])
    .map((l) => ({ lineId: l.id, lengthCm: Number((f.alterCm[l.id] ?? "").replace(",", ".")) || 0 }));

  // Tính lại giá: ô chữ chờ 400ms trước khi gọi.
  const altJson = JSON.stringify(alterations);
  const debAltJson = useDebouncedValue(altJson);
  const debStreet = useDebouncedValue(address.streetLine);
  const synced = altJson === debAltJson && debStreet === address.streetLine;
  const quoteInput = useMemo<CheckoutInput>(
    () => ({
      fulfillment: f.fulfillment,
      storeCode: f.fulfillment === "pickup" ? f.storeCode || undefined : undefined,
      recipientName: "",
      phone: "",
      email: "",
      address: f.fulfillment === "home" ? { province: address.province, ward: address.ward, streetLine: debStreet } : undefined,
      alterations: JSON.parse(debAltJson) as CheckoutInput["alterations"],
      couponCode: f.couponCode || undefined,
      pointsToUse: isGuest ? undefined : f.pointsToUse,
    }),
    [f.fulfillment, f.storeCode, address.province, address.ward, debStreet, debAltJson, f.couponCode, f.pointsToUse, isGuest],
  );
  const hasLines = !!cart.data && cart.data.lines.length > 0;
  const quote = useQuery({
    queryKey: ["checkout-quote", quoteInput],
    queryFn: () => checkoutApi.quote(quoteInput),
    enabled: hasLines && !sessionLoading,
    placeholderData: keepPreviousData,
  });
  const q = quote.data;
  const fresh = !!q && !quote.isPlaceholderData;
  const quoteReady = fresh && !quote.isFetching && synced;

  // E8: điểm vượt mức -> tự giảm về mức tối đa.
  useEffect(() => {
    const p = quote.data?.points;
    if (!p || quote.isPlaceholderData) return;
    if (f.pointsToUse > p.used) {
      setPointsMsg(p.message ?? `Bạn dùng được tối đa ${p.used} điểm cho đơn này.`);
      setF((s) => ({ ...s, pointsToUse: p.used, pointsInput: String(p.used) }));
    }
  }, [quote.data, quote.isPlaceholderData, f.pointsToUse]);

  // Chỉ giữ phương thức máy chủ cho phép (BR-21); còn 1 lựa chọn thì chọn sẵn.
  useEffect(() => {
    const allowed = quote.data?.allowedPayments;
    if (!allowed || quote.isPlaceholderData) return;
    if (f.paymentMethod && allowed.includes(f.paymentMethod)) return;
    setF((s) => ({ ...s, paymentMethod: allowed.length === 1 ? allowed[0] : undefined }));
  }, [quote.data, quote.isPlaceholderData, f.paymentMethod]);

  // Sau khi báo lỗi: đưa focus tới ô sai đầu tiên.
  useEffect(() => {
    if (!focusTick) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"] input')?.focus();
  }, [focusTick]);

  if (sessionLoading || cart.isLoading) {
    return (
      <Page>
        <PageLoading />
      </Page>
    );
  }
  if (!cart.data) {
    return (
      <Page>
        <LoadError error={cart.error} onRetry={() => cart.refetch()} />
      </Page>
    );
  }
  if (cart.data.lines.length === 0) {
    return (
      <Page>
        <EmptyState
          title="Giỏ hàng đang trống"
          text="Thêm sản phẩm vào giỏ trước khi thanh toán."
          action={<Link className="btn btn-primary btn-md" to="/">Tiếp tục mua sắm</Link>}
        />
      </Page>
    );
  }

  const store = stores.data?.find((s) => s.code === f.storeCode);
  const allowed = q?.allowedPayments ?? (isGuest ? ["card"] : []);
  const alterationMap = Object.fromEntries(alterations.map((a) => [a.lineId, a.lengthCm]));
  const couponState = fresh && q.coupon && f.couponCode && q.coupon.code.toUpperCase() === f.couponCode ? q.coupon : null;

  const buildInput = (): CheckoutInput => ({
    fulfillment: f.fulfillment,
    storeCode: home ? undefined : f.storeCode || undefined,
    recipientName: f.recipientName.trim(),
    phone: f.phone.trim(),
    email: f.email.trim(),
    emailConfirmed: isGuest ? f.emailConfirmed : undefined,
    address: home ? address : undefined,
    saveAddress: home && !isGuest && useNewAddress ? f.saveAddress : undefined,
    alterations,
    couponCode: f.couponCode || undefined,
    pointsToUse: isGuest ? undefined : f.pointsToUse,
    paymentMethod: f.paymentMethod,
  });

  const showFieldErrors = (fe: Record<string, string>) => {
    setErrors(fe);
    const n = Object.keys(fe).length;
    setBanner(n > 1 ? `Vui lòng kiểm tra lại ${n} ô đang báo lỗi.` : null);
    setFocusTick((t) => t + 1);
  };

  const submit = async (input: CheckoutInput, expectedTotal: number) => {
    if (!idemKey.current) {
      idemKey.current = crypto.randomUUID();
      keyAttempts.current = 0;
    }
    keyAttempts.current += 1;
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await checkoutApi.placeOrder(input, idemKey.current, expectedTotal);
      const state = keyAttempts.current > 1 ? { duplicate: true } : undefined;
      if (res.paymentRedirect) navigate(`/thanh-toan/ket-qua/${res.paymentRedirect.split("/").filter(Boolean).pop()}`, { state });
      else navigate(`/dat-hang-thanh-cong/${res.order.code}`, { state });
      qc.invalidateQueries({ queryKey: ["cart"] });
      qc.invalidateQueries({ queryKey: ["myOrders"] });
      qc.invalidateQueries({ queryKey: ["session"] });
      if (input.saveAddress) qc.invalidateQueries({ queryKey: ["addresses"] });
    } catch (e) {
      if (!(e instanceof ApiError)) {
        // Lỗi mạng: giữ key để bấm lại không tạo đơn trùng (E11).
        setPriceChanged(null);
        setBanner(errorMessage(e));
        return;
      }
      idemKey.current = null;
      if (e.code !== "PRICE_CHANGED") setPriceChanged(null);
      switch (e.code) {
        case "VALIDATION_FAILED": {
          const fe = fieldErrors(e);
          if (Object.keys(fe).length) showFieldErrors(fe);
          else setBanner(e.message);
          break;
        }
        case "EMAIL_HAS_ACCOUNT": // E33
          setEmailTaken(true);
          showFieldErrors({ email: e.fields?.email ?? e.message });
          break;
        case "PAYMENT_METHOD_NOT_ALLOWED": // E32
          setBanner(e.message);
          quote.refetch();
          break;
        case "OUT_OF_STOCK": // E5
          setOutOfStock((e.details?.lines as CartLine[] | undefined) ?? []);
          qc.invalidateQueries({ queryKey: ["cart"] });
          break;
        case "PRICE_CHANGED": // E6
          setPriceChanged({ oldTotal: Number(e.details?.oldTotal ?? expectedTotal), newTotal: Number(e.details?.newTotal), input });
          quote.refetch();
          break;
        default:
          setBanner(e.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const input = buildInput();
    const alterationRaw = Object.fromEntries(alterableLines.filter((l) => f.alterOn[l.id]).map((l) => [l.id, f.alterCm[l.id] ?? ""]));
    const fe = validateCheckout(input, { isGuest, alterationRaw });
    if (Object.keys(fe).length) {
      showFieldErrors(fe);
      return;
    }
    setErrors({});
    if (!q || !quoteReady) return;
    submit(input, q.summary.grandTotal);
  };

  const applyCoupon = () => set({ couponCode: f.couponInput.trim().toUpperCase() });
  const applyPoints = () => {
    setPointsMsg(null);
    set({ pointsToUse: Number(f.pointsInput.replace(/\D/g, "")) || 0 });
  };

  let n = 0;
  const pointsAvailable = q?.points?.available ?? customer?.pointsAvailable ?? 0;
  const goodsForFree = q ? q.summary.goodsTotal >= q.summary.freeShippingThreshold : false;

  const details = [
    home
      ? { label: "Giao tới", value: address.streetLine && address.ward ? `${address.streetLine}, ${address.ward}, ${address.province}` : "Chưa nhập địa chỉ" }
      : { label: "Nhận tại", value: store?.name ?? "Chưa chọn cửa hàng" },
    ...(q ? [{ label: "Dự kiến", value: <>{etaText(q.eta)}{q.eta.note && <span className="t-caption" style={{ display: "block" }}>{q.eta.note}</span>}</> }] : []),
    { label: "Thanh toán", value: f.paymentMethod ? PAYMENT_LABEL[f.paymentMethod] : "Chưa chọn" },
  ];

  return (
    <Page>
      <CheckoutSteps current={2} />
      <div className="between">
        <h1 className="t-h1">Thanh toán</h1>
        <span className="t-caption">{customer ? `Thành viên: ${customer.fullName}` : "Mua không cần tài khoản"}</span>
      </div>
      {cartMerged && customer && (
        <div className="section-sm">
          <Alert tone="info">Xin chào {customer.fullName}. Giỏ hàng trước đó đã được gộp vào tài khoản.</Alert>
        </div>
      )}

      <form ref={formRef} className="layout-2col section-sm" onSubmit={onSubmit} onInput={touch} noValidate>
        <fieldset className="co-fieldset stack-lg" disabled={submitting}>
          {idleCleared && (
            <Alert tone="info">Dữ liệu đã nhập được xóa do không thao tác khoảng 1 giờ. Vui lòng nhập lại.</Alert>
          )}

          {/* (1) Cách nhận */}
          <Step n={++n} title="Cách nhận hàng">
            <div className="option-list">
              <OptionCard
                name="fulfillment"
                value="home"
                checked={home}
                onChange={() => set({ fulfillment: "home" })}
                title="Giao tận nhà"
                meta={
                  home && fresh
                    ? `Giao từ kho tổng · dự kiến ${etaText(q.eta)}${alterations.length ? ", cộng 2-4 ngày làm việc nếu sửa lai quần" : ""}`
                    : "Giao từ kho tổng · miễn phí cho đơn từ 500.000đ"
                }
                aside={home && q ? formatVnd(q.summary.shippingFee) : goodsForFree ? "0đ" : undefined}
              />
              <OptionCard
                name="fulfillment"
                value="pickup"
                checked={!home}
                onChange={() => set({ fulfillment: "pickup" })}
                title="Nhận tại cửa hàng"
                meta="Giữ hàng 14 ngày từ khi đơn sẵn sàng · nhận bằng email mã QR"
                aside="Miễn phí"
              />
            </div>

            {!home && (
              <fieldset className="co-fieldset section-sm">
                <legend className="label">
                  Chọn cửa hàng<span className="req" aria-hidden="true">*</span>
                </legend>
                {stores.isLoading ? (
                  <Spinner label="Đang tải cửa hàng" />
                ) : !stores.data ? (
                  <LoadError error={stores.error} onRetry={() => stores.refetch()} />
                ) : (
                  <div className="option-list section-sm" data-invalid={errors.storeCode ? "true" : undefined} aria-describedby={errors.storeCode ? "co-store-err" : undefined}>
                    {stores.data.map((s) => {
                      const sel = s.code === f.storeCode;
                      const status = q?.stores.find((x) => x.storeCode === s.code);
                      return (
                        <OptionCard
                          key={s.code}
                          name="storeCode"
                          value={s.code}
                          checked={sel}
                          onChange={() => set({ storeCode: s.code })}
                          title={s.name}
                          meta={`${s.address} · ${s.hours}`}
                        >
                          {status &&
                            (status.shortLines > 0 ? (
                              <span className="option__meta t-warning" style={{ display: "block" }}>
                                Thiếu {status.shortLines} sản phẩm. Hàng chuyển từ kho, dự kiến {etaText(status.eta)}
                              </span>
                            ) : (
                              <span className="option__meta t-success" style={{ display: "block" }}>
                                Có đủ hàng · dự kiến {etaText(status.eta)}
                              </span>
                            ))}
                        </OptionCard>
                      );
                    })}
                  </div>
                )}
                {errors.storeCode && <p className="error-text" id="co-store-err" role="alert">{errors.storeCode}</p>}
              </fieldset>
            )}
            <div className="section-sm">
              <Alert tone="warning">
                Sau khi đặt hàng, bạn không đổi được cách nhận hay cửa hàng nhận. Muốn đổi, hủy đơn trong 30 phút rồi đặt lại.
              </Alert>
            </div>
            <p className="hint section-sm">Ngày dự kiến không tính ngày đặt, Chủ nhật và ngày lễ.</p>
          </Step>

          {/* (2) Người nhận */}
          <Step n={++n} title="Thông tin người nhận">
            <div className="stack">
              {isGuest && (
                <Alert tone="info">
                  Bạn đang mua không cần tài khoản. Người nhận phải là người đặt hàng. Dữ liệu đã nhập sẽ bị xóa sau khoảng 1 giờ không thao tác.
                </Alert>
              )}
              <Field label="Họ tên" required error={errors.recipientName}>
                {({ id, describedBy, invalid }) => (
                  <Input id={id} aria-describedby={describedBy} invalid={invalid} autoComplete="name" value={f.recipientName} onChange={(e) => set({ recipientName: e.target.value })} />
                )}
              </Field>
              <div className="field-row">
                <Field label="Số điện thoại" required error={errors.phone}>
                  {({ id, describedBy, invalid }) => (
                    <Input id={id} aria-describedby={describedBy} invalid={invalid} type="tel" inputMode="numeric" autoComplete="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} />
                  )}
                </Field>
                <Field
                  label="Email"
                  required
                  error={
                    errors.email && (
                      <>
                        {errors.email}
                        {emailTaken && (
                          <>
                            {" "}
                            <Link className="link" to="/dang-nhap">Đăng nhập</Link>
                          </>
                        )}
                      </>
                    )
                  }
                  hint={!home ? "Xác nhận đơn và email mã QR nhận hàng gửi về địa chỉ này." : "Xác nhận đơn gửi về địa chỉ này."}
                >
                  {({ id, describedBy, invalid }) => (
                    <Input
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      type="email"
                      autoComplete="email"
                      value={f.email}
                      onChange={(e) => {
                        setEmailTaken(false);
                        set({ email: e.target.value });
                      }}
                    />
                  )}
                </Field>
              </div>
              {isGuest && (
                <div>
                  <Check
                    label="Tôi xác nhận email trên là đúng"
                    checked={f.emailConfirmed}
                    invalid={!!errors.emailConfirmed}
                    aria-describedby={errors.emailConfirmed ? "co-confirm-err" : "co-confirm-hint"}
                    onChange={(e) => set({ emailConfirmed: e.target.checked })}
                  />
                  {errors.emailConfirmed && <p className="error-text" id="co-confirm-err" role="alert">{errors.emailConfirmed}</p>}
                  <p className="hint" id="co-confirm-hint">Chúng tôi không gửi email xác minh. Mã khách và xác nhận đơn gửi về email này.</p>
                </div>
              )}

              {home ? (
                <>
                  {!isGuest && addresses.isLoading && <Spinner label="Đang tải sổ địa chỉ" />}
                  {!isGuest && addresses.data && addresses.data.length > 0 && (
                    <fieldset className="co-fieldset">
                      <legend className="label">
                        Địa chỉ giao<span className="req" aria-hidden="true">*</span>
                      </legend>
                      <div className="option-list section-sm">
                        {addresses.data.map((a) => (
                          <OptionCard
                            key={a.id}
                            name="addressChoice"
                            value={a.id}
                            checked={f.addressChoice === a.id}
                            onChange={() => set({ addressChoice: a.id, recipientName: a.recipientName, phone: a.phone })}
                            title={a.streetLine}
                            meta={`${a.ward}, ${a.province} · ${a.recipientName} · ${a.phone}`}
                            aside={a.isDefault ? <Tag>Mặc định</Tag> : undefined}
                          />
                        ))}
                        <OptionCard
                          name="addressChoice"
                          value={NEW_ADDRESS}
                          checked={f.addressChoice === NEW_ADDRESS}
                          onChange={() => set({ addressChoice: NEW_ADDRESS })}
                          title="Nhập địa chỉ mới"
                        />
                      </div>
                    </fieldset>
                  )}
                  {!isGuest && addresses.isError && <Alert tone="warning">Không tải được sổ địa chỉ. Bạn vẫn có thể nhập địa chỉ mới.</Alert>}
                  {useNewAddress && (
                    <>
                      <div className="field-row">
                        <Field label="Tỉnh/thành" required error={errors.province}>
                          {({ id, describedBy, invalid }) => (
                            <Select id={id} aria-describedby={describedBy} invalid={invalid} value={f.province} onChange={(e) => set({ province: e.target.value, ward: "" })}>
                              <option value="">Chọn tỉnh/thành</option>
                              {PROVINCE_NAMES.map((p) => <option key={p} value={p}>{p}</option>)}
                            </Select>
                          )}
                        </Field>
                        <Field label="Phường/xã" required error={errors.ward}>
                          {({ id, describedBy, invalid }) => (
                            <Select id={id} aria-describedby={describedBy} invalid={invalid} value={f.ward} disabled={!f.province} onChange={(e) => set({ ward: e.target.value })}>
                              <option value="">{f.province ? "Chọn phường/xã" : "Chọn tỉnh/thành trước"}</option>
                              {(PROVINCES[f.province] ?? []).map((w) => <option key={w} value={w}>{w}</option>)}
                            </Select>
                          )}
                        </Field>
                      </div>
                      <Field label="Số nhà, tên đường" required error={errors.streetLine}>
                        {({ id, describedBy, invalid }) => (
                          <Input id={id} aria-describedby={describedBy} invalid={invalid} autoComplete="street-address" value={f.streetLine} onChange={(e) => set({ streetLine: e.target.value })} />
                        )}
                      </Field>
                      <p className="hint">Địa chỉ 2 cấp: tỉnh/thành và phường/xã (không còn quận/huyện từ 7/2025).</p>
                      {!isGuest && (
                        <Check label="Lưu vào sổ địa chỉ" checked={f.saveAddress} onChange={(e) => set({ saveAddress: e.target.checked })} />
                      )}
                    </>
                  )}
                </>
              ) : (
                <p className="hint">Nhận tại cửa hàng: không cần địa chỉ giao.</p>
              )}
            </div>
          </Step>

          {/* (3) Sửa lai quần (BR-18) */}
          {alterableLines.length > 0 && (
            <Step n={++n} title="Sửa lai quần">
              <div className="stack">
                {alterableLines.map((l) => {
                  const errKey = `alteration-${l.id}`;
                  return (
                    <div key={l.id} className="panel stack">
                      <p className="t-strong">{l.name} · {l.colorName} · {l.size}</p>
                      <Check
                        label="Sửa lai miễn phí"
                        checked={!!f.alterOn[l.id]}
                        onChange={(e) => {
                          clearError(errKey);
                          set({ alterOn: { ...f.alterOn, [l.id]: e.target.checked } });
                        }}
                      />
                      {f.alterOn[l.id] && (
                        <Field
                          label="Chiều dài quần sau khi sửa (cm)"
                          required
                          error={errors[errKey]}
                          hint="Chỉ làm ngắn. Không nới dài, không bóp ống, không giữ gấu cũ."
                        >
                          {({ id, describedBy, invalid }) => (
                            <Input
                              id={id}
                              className="co-input-sm"
                              aria-describedby={describedBy}
                              invalid={invalid}
                              inputMode="decimal"
                              value={f.alterCm[l.id] ?? ""}
                              onChange={(e) => {
                                clearError(errKey);
                                set({ alterCm: { ...f.alterCm, [l.id]: e.target.value } });
                              }}
                            />
                          )}
                        </Field>
                      )}
                      <p className="t-caption">Nhận tại cửa hàng: thêm 2-3 ngày. Giao tận nhà: thêm 2-4 ngày làm việc.</p>
                    </div>
                  );
                })}
                {otherLines.length > 0 && (
                  <p className="hint">{otherLines.map((l) => l.name).join(", ")} không thuộc loại sửa lai.</p>
                )}
              </div>
            </Step>
          )}

          {/* (4) Mã giảm giá */}
          <Step n={++n} title="Mã giảm giá">
            {couponState?.applied ? (
              <div className="co-coupon panel-surface">
                <span>
                  <Tag tone="success">{couponState.code}</Tag> <span className="t-small">Giảm {formatVnd(q!.summary.couponDiscount)}</span>
                </span>
                <Button variant="ghost" size="sm" onClick={() => set({ couponCode: "", couponInput: "" })}>Bỏ mã</Button>
              </div>
            ) : (
              <Field
                label="Nhập mã"
                error={couponState && !couponState.applied ? couponState.message : undefined}
                hint="Mỗi đơn dùng tối đa 1 mã."
              >
                {({ id, describedBy, invalid }) => (
                  <div className="input-group">
                    <Input
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      placeholder="Ví dụ: FA50K"
                      autoCapitalize="characters"
                      value={f.couponInput}
                      onChange={(e) => set({ couponInput: e.target.value })}
                      onKeyDown={onEnter(applyCoupon)}
                    />
                    <Button size="md" loading={!!f.couponCode && quote.isFetching} onClick={applyCoupon}>Áp dụng</Button>
                  </div>
                )}
              </Field>
            )}
          </Step>

          {/* (5) Điểm - chỉ thành viên (BR-12, E8) */}
          {!isGuest && (
            <Step n={++n} title="Dùng điểm">
              <Field
                label="Số điểm muốn dùng"
                hint={`Bạn có ${pointsAvailable} điểm khả dụng. 1 điểm = 100đ. Dùng tối đa 50% tiền hàng sau giảm giá${q?.points ? ` (đơn này: tối đa ${Math.min(q.points.maxUsable, q.points.available)} điểm)` : ""}.`}
              >
                {({ id, describedBy }) => (
                  <>
                    <div className="input-group">
                      <Input
                        id={id}
                        aria-describedby={[describedBy, pointsMsg ? "co-points-msg" : "co-points-ok"].filter(Boolean).join(" ")}
                        inputMode="numeric"
                        value={f.pointsInput}
                        onChange={(e) => {
                          setPointsMsg(null);
                          set({ pointsInput: e.target.value.replace(/\D/g, "") });
                        }}
                        onKeyDown={onEnter(applyPoints)}
                      />
                      <Button size="md" onClick={applyPoints}>Dùng</Button>
                    </div>
                    {pointsMsg && <p className="stock-note" id="co-points-msg" role="status">{pointsMsg}</p>}
                    {fresh && q.points && q.points.used > 0 && (
                      <p className="success-text" id="co-points-ok">Đã dùng {q.points.used} điểm: -{formatVnd(q.summary.pointsDiscount)}.</p>
                    )}
                  </>
                )}
              </Field>
            </Step>
          )}

          {/* (6) Thanh toán (BR-21) */}
          <Step n={++n} title="Phương thức thanh toán">
            <div className="option-list" data-invalid={errors.paymentMethod ? "true" : undefined}>
              {allowed.map((m) => (
                <OptionCard
                  key={m}
                  name="paymentMethod"
                  value={m}
                  checked={f.paymentMethod === m}
                  onChange={() => set({ paymentMethod: m })}
                  title={PAYMENT_LABEL[m]}
                  meta={
                    m === "card"
                      ? isGuest
                        ? "Khách không đăng nhập chỉ thanh toán bằng thẻ. Hoàn tất trong 15 phút."
                        : "Chuyển sang trang thanh toán của cổng. Hoàn tất trong 15 phút, quá hạn đơn tự hủy."
                      : m === "cod"
                        ? "Trả tiền mặt cho nhân viên giao hàng."
                        : `Thanh toán tại quầy ${store?.name ?? "cửa hàng đã chọn"} khi nhận hàng.`
                  }
                />
              ))}
              {!q && quote.isLoading && <Spinner label="Đang tải phương thức thanh toán" />}
            </div>
            {errors.paymentMethod && <p className="error-text" role="alert">{errors.paymentMethod}</p>}
            {isGuest && (
              <p className="hint section-sm">
                Đăng nhập để thanh toán khi nhận hàng, trả tại cửa hàng và tích điểm. <Link className="link" to="/dang-nhap">Đăng nhập</Link>
              </p>
            )}
          </Step>
        </fieldset>

        <OrderSummary
          quote={q}
          loading={quote.isLoading}
          refreshing={quote.isFetching && !quote.isLoading}
          error={quote.error}
          onRetry={() => quote.refetch()}
          itemCount={cart.data.itemCount}
          alterations={alterationMap}
          details={details}
          action={
            <>
              {banner && <Alert tone="danger">{banner}</Alert>}
              <Button type="submit" block loading={submitting} disabled={submitting || !quoteReady}>Đặt hàng</Button>
            </>
          }
        />
      </form>

      <PriceChangedDialog
        open={!!priceChanged}
        oldTotal={priceChanged?.oldTotal ?? 0}
        newTotal={priceChanged?.newTotal ?? 0}
        quote={fresh ? q : undefined}
        submitting={submitting}
        onContinue={() => priceChanged && submit(priceChanged.input, priceChanged.newTotal)}
        onBackToCart={() => navigate("/gio-hang")}
        onClose={() => setPriceChanged(null)}
      />
      <OutOfStockDialog open={!!outOfStock} lines={outOfStock ?? []} onBackToCart={() => navigate("/gio-hang")} />
    </Page>
  );
}
