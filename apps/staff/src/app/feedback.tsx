import { useEffect, type ReactNode } from "react";
import { Alert, Button, EmptyState, IconAlert, Spinner } from "@fa/ui";
import { ApiError } from "@/api";
import { NoAccess } from "@/features/auth/NoAccessPage";

/** Thông điệp lỗi hiển thị được (message của ApiError đã là câu tiếng Việt). */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return "Đã có lỗi xảy ra. Vui lòng thử lại.";
}
export function fieldErrors(e: unknown): Record<string, string> {
  return e instanceof ApiError && e.fields ? e.fields : {};
}

/** Lỗi khi tải dữ liệu: 403 / 404 hiện màn hình N01, lỗi khác có nút thử lại. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (error instanceof ApiError && error.code === "FORBIDDEN") return <NoAccess kind="forbidden" />;
  if (error instanceof ApiError && error.code === "NOT_FOUND") return <NoAccess kind="order" message={error.message} />;
  return (
    <EmptyState
      icon={<IconAlert />}
      title={errorMessage(error)}
      action={onRetry && <Button variant="secondary" size="md" onClick={onRetry}>Thử lại</Button>}
    />
  );
}

export function PageLoading({ label = "Đang tải" }: { label?: string }) {
  return (
    <div className="empty" aria-busy="true">
      <Spinner label={label} />
    </div>
  );
}

export function InlineError({ error }: { error: unknown }) {
  if (!error) return null;
  return <Alert tone="danger">{errorMessage(error)}</Alert>;
}

/** Đặt tiêu đề tab trình duyệt. */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} - Fallen Angel nội bộ` : "Fallen Angel nội bộ";
  }, [title]);
}

/** Đầu trang: tiêu đề + mô tả ngắn + thao tác bên phải. */
export function PageHead({ title, caption, actions }: { title: ReactNode; caption?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1 className="t-h1">{title}</h1>
        {caption && <p className="t-caption">{caption}</p>}
      </div>
      {actions}
    </div>
  );
}
