# fallen-angel-frontend

Giao diện web Fallen Angel: pnpm workspace gồm `apps/shop` (khách), `apps/staff` (nhân viên) và `packages/ui` (token + component dùng chung).

Giai đoạn hiện tại: **dữ liệu giả lập**, chưa có backend. Kiến trúc: `../docs/02-ky-thuat/architecture.md`. Thiết kế: `../docs/06-design/`.

## Chạy thử (Windows, không cần Docker)

```powershell
corepack enable          # bật pnpm (chạy 1 lần; Node 22 có sẵn corepack)
pnpm install
pnpm dev:shop            # http://localhost:5173
```

Kiểm tra kiểu và build:

```powershell
pnpm typecheck
pnpm build
```

## Tài khoản và dữ liệu thử

| Mục | Giá trị |
|---|---|
| Thành viên | `lan.nguyen@example.com` / `matkhau123` (800 điểm, 2 địa chỉ, 3 đơn mẫu) |
| Khách vãng lai tra đơn | mã khách `K7P2Q9XM` + `quan.tran@example.com` |
| Mã giảm giá | `FA50K` (giảm 50.000đ cho đơn từ 300.000đ) |
| Ví dụ giá | 2 × Áo thun cổ tròn cotton + 1 × Quần jeans ống suông = 767.000đ; dùng 800 điểm → 687.000đ |
| Cổng thẻ | Trang giả lập `/thanh-toan/cong-gia-lap/:id` với nút thành công / thất bại / sai số tiền / gửi 2 lần |

Dữ liệu (giỏ, đơn, tài khoản) lưu trong `localStorage` của trình duyệt.

## Tài khoản thử - app nhân viên

Mật khẩu chung: `nhanvien123`.

| Vai trò | Email | Vào trang |
|---|---|---|
| NV kho | `hung.tran@fallenangel.vn` (Trần Văn Hùng), `mai.do@fallenangel.vn` (Đỗ Thị Mai) | W01 Đơn cần nhặt |
| NV cửa hàng | `trang.le@fallenangel.vn` (CH Hoàn Kiếm), `bao.vo@fallenangel.vn` (CH Quận 1) | S01 Đơn nhận tại cửa hàng |
| Quản lý | `duc.pham@fallenangel.vn` (Phạm Minh Đức) | Q01 Đơn cần xử lý |
| Chưa gán vai trò | `khoa.nguyen@fallenangel.vn` | Bị từ chối ở N00 |

Phân quyền kiểm ở 2 tầng: route theo vai trò (sai vai trò → N01) và máy chủ giả lập (`mocks/server.ts`) kiểm vai trò + cửa hàng trên mọi thao tác (BR-20, AC-14, AC-15); thao tác bị từ chối được ghi nhật ký.

Dữ liệu app nhân viên độc lập với app khách (localStorage khác cổng). Đổi vai trò: Đăng xuất rồi đăng nhập tài khoản khác; mở 2 tab để thấy "Tự cập nhật".

## Kịch bản giả lập qua URL

Thêm vào cuối bất kỳ đường dẫn nào:

| Tham số | Tác dụng |
|---|---|
| `?mock=slow` | Mọi lệnh gọi chậm 2,5 giây (xem trạng thái đang tải) |
| `?mock=error` | Lệnh đọc dữ liệu báo lỗi (xem trạng thái lỗi + thử lại) |
| `?mock=empty` | Danh sách trả rỗng (xem trạng thái rỗng) |
| `?mock=reset` | Xóa dữ liệu giả lập, nạp lại từ đầu (app nhân viên: đăng xuất luôn) |
| `?mock=carrier-fail` | App nhân viên: tạo vận đơn luôn lỗi (E16) |

## Cấu trúc

```
apps/shop/src/
├── api/          # LỚP GỌI DỮ LIỆU DUY NHẤT cho màn hình (index.ts) + kiểu dữ liệu (types.ts)
├── mocks/        # backend giả: data.ts (dữ liệu mẫu), server.ts (tính giá, giữ hàng, phiên...)
├── app/          # router, layout header/footer, phiên đăng nhập, giỏ, tiện ích hiển thị lỗi
└── features/     # catalog, search, cart, checkout, orders, account (mỗi màn hình + component + CSS riêng)
apps/staff/src/   # cùng khung: api/ (index.ts, types.ts, rules.ts), mocks/, app/ (khung, phiên, quyền), components/ (ô quét), features/ (auth, warehouse, store, backoffice)
packages/ui/src/  # tokens.css, components.css (từ bản thiết kế), component React dùng chung
```

## Bước nối API thật (roadmap Đ1-Đ12 phần BE)

1. Giữ nguyên chữ ký hàm trong `apps/shop/src/api/index.ts` và `apps/staff/src/api/index.ts`, thay thân hàm bằng gọi HTTP tới `/api/v1/...` (đường dẫn ghi ở comment từng hàm).
2. Thêm 1 axios instance có interceptor 401 → `POST /auth/renew`; access token giữ trong bộ nhớ (`app/session.ts`).
3. Xóa `apps/shop/src/mocks/`, `apps/staff/src/mocks/` và các file `address-options.ts` tạm (lấy tỉnh/phường từ API).
4. App nhân viên: thay `subscribeChanges` bằng EventSource `GET /staff/events` (SSE).
5. Màn hình không cần sửa nếu backend trả đúng kiểu trong `api/types.ts`.
