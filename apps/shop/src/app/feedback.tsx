import { useEffect, type ReactNode } from "react";
import { Alert, Button, EmptyState, IconAlert, Spinner } from "@fa/ui";
import { ApiError } from "@/api";

/** Thông điệp lỗi hiển thị được (message của ApiError đã là câu tiếng Việt). */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return "Đã có lỗi xảy ra. Vui lòng thử lại.";
}
export function fieldErrors(e: unknown): Record<string, string> {
  return e instanceof ApiError && e.fields ? e.fields : {};
}

/** Trạng thái lỗi khi tải dữ liệu, có nút thử lại. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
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
    document.title = title ? `${title} - Fallen Angel` : "Fallen Angel";
  }, [title]);
}

export function Page({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return <main id="noi-dung" className="container page" style={narrow ? { maxWidth: 680 } : undefined}>{children}</main>;
}
