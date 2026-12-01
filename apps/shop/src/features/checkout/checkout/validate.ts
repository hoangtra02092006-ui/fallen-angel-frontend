import type { CheckoutInput } from "@/api";

/** Kiểm tra ô bắt buộc phía trình duyệt (E3). Máy chủ vẫn kiểm tra lại, kể cả khoảng số đo sửa lai (Q-07). */
export function validateCheckout(
  input: CheckoutInput,
  opts: { isGuest: boolean; alterationRaw: Record<string, string> },
): Record<string, string> {
  const f: Record<string, string> = {};
  if (input.recipientName.trim().length < 2) f.recipientName = "Vui lòng nhập họ tên.";
  if (!input.phone.trim()) f.phone = "Vui lòng nhập số điện thoại.";
  else if (!/^0\d{9}$/.test(input.phone.trim())) f.phone = "Số điện thoại phải gồm 10 số.";
  if (!input.email.trim()) f.email = "Vui lòng nhập email.";
  else if (!/^\S+@\S+\.\S+$/.test(input.email.trim())) f.email = "Email không đúng định dạng.";
  if (opts.isGuest && !input.emailConfirmed) f.emailConfirmed = "Vui lòng xác nhận email trước khi đặt hàng."; // BR-23
  if (input.fulfillment === "home") {
    if (!input.address?.province) f.province = "Vui lòng chọn tỉnh/thành.";
    if (!input.address?.ward) f.ward = "Vui lòng chọn phường/xã.";
    if (!input.address?.streetLine.trim()) f.streetLine = "Vui lòng nhập số nhà, tên đường.";
  } else if (!input.storeCode) f.storeCode = "Vui lòng chọn cửa hàng nhận.";
  for (const [lineId, raw] of Object.entries(opts.alterationRaw)) {
    const n = Number(raw.replace(",", "."));
    if (!raw.trim()) f[`alteration-${lineId}`] = "Vui lòng nhập chiều dài quần sau khi sửa.";
    else if (!Number.isFinite(n) || n <= 0) f[`alteration-${lineId}`] = "Chiều dài phải là số (cm).";
  }
  if (!input.paymentMethod) f.paymentMethod = "Vui lòng chọn phương thức thanh toán.";
  return f;
}
