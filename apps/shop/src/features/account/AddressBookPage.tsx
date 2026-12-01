import { useCallback, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Check, EmptyState, Field, Input, Modal, Select, Tag } from "@fa/ui";
import { addressApi, type Address } from "@/api";
import { errorMessage, fieldErrors, InlineError, LoadError, useTitle } from "@/app/feedback";
import { useSession } from "@/app/session";
import { AccountLayout } from "./components/AccountLayout";
import { PROVINCES } from "./address-options";
import "./account.css";

type Draft = Omit<Address, "id"> & { id?: string };
const EMPTY: Draft = { recipientName: "", phone: "", province: "", ward: "", streetLine: "", isDefault: false };
const addressText = (a: Address) => `${a.streetLine}, ${a.ward}, ${a.province}`;

export default function AddressBookPage() {
  useTitle("Sổ địa chỉ");
  return (
    <AccountLayout title="Sổ địa chỉ">
      <AddressBook />
    </AccountLayout>
  );
}

function AddressBook() {
  const { customer } = useSession();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["addresses"], queryFn: () => addressApi.list(), enabled: !!customer });
  const nameRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [toDelete, setToDelete] = useState<Address | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["addresses"] });

  const save = useMutation({
    mutationFn: (a: Draft) => addressApi.save(a),
    onSuccess: () => {
      setDraft(EMPTY);
      setErrors({});
      setSaved(true);
      invalidate();
    },
    onError: (e) => setErrors(fieldErrors(e)),
  });
  const makeDefault = useMutation({ mutationFn: (a: Address) => addressApi.save({ ...a, isDefault: true }), onSuccess: invalidate });
  const remove = useMutation({
    mutationFn: (id: string) => addressApi.remove(id),
    onSuccess: (_, id) => {
      setToDelete(null);
      if (draft.id === id) setDraft(EMPTY);
      invalidate();
    },
  });

  const openForm = (a?: Address) => {
    setDraft(a ? { ...a } : EMPTY);
    setErrors({});
    setSaved(false);
    save.reset();
    formRef.current?.scrollIntoView({ block: "start" });
    nameRef.current?.focus({ preventScroll: true });
  };
  const cancelForm = () => {
    setDraft(EMPTY);
    setErrors({});
    save.reset();
  };
  const set = <K extends keyof Draft>(k: K, value: Draft[K]) => {
    setSaved(false);
    setDraft((d) => ({ ...d, [k]: value }));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ ...draft, recipientName: draft.recipientName.trim(), phone: draft.phone.trim(), streetLine: draft.streetLine.trim() });
  };

  const editing = !!draft.id;
  const busy = save.isPending;
  const wards = PROVINCES[draft.province] ?? [];
  const provinces = draft.province && !PROVINCES[draft.province] ? [draft.province, ...Object.keys(PROVINCES)] : Object.keys(PROVINCES);
  const wardOptions = draft.ward && !wards.includes(draft.ward) ? [draft.ward, ...wards] : wards;
  // onClose ổn định để Modal không chạy lại effect bẫy focus mỗi lần render
  const closeDeleteImpl = useRef(() => {});
  closeDeleteImpl.current = () => {
    if (remove.isPending) return;
    setToDelete(null);
    remove.reset();
  };
  const closeDelete = useCallback(() => closeDeleteImpl.current(), []);
  const list = q.data ?? [];

  return (
    <div className="stack-lg">
      <div className="page-head account-head">
        <h2 className="t-h2">Sổ địa chỉ</h2>
        <Button variant="secondary" size="md" onClick={() => openForm()}>Thêm địa chỉ</Button>
      </div>
      <p className="hint">Địa chỉ mặc định được chọn sẵn khi thanh toán đơn giao tận nhà.</p>

      {makeDefault.error != null && <InlineError error={makeDefault.error} />}

      {q.isLoading ? (
        <div className="panel" aria-busy="true">
          <span className="visually-hidden" role="status">Đang tải sổ địa chỉ</span>
          <div className="skeleton-text w-40" />
          <div className="skeleton-text w-60" />
          <div className="skeleton-text w-80" />
        </div>
      ) : q.error ? (
        <LoadError error={q.error} onRetry={() => q.refetch()} />
      ) : list.length === 0 ? (
        <div className="panel">
          <EmptyState
            title="Chưa có địa chỉ nào"
            text="Lưu địa chỉ để chọn nhanh khi thanh toán đơn giao tận nhà."
            action={<Button size="md" onClick={() => openForm()}>Thêm địa chỉ</Button>}
          />
        </div>
      ) : (
        <ul className="stack" aria-label="Địa chỉ đã lưu">
          {list.map((a) => (
            <li key={a.id} className="panel stack-sm">
              <div className="between">
                <span className="t-strong">{a.recipientName}</span>
                {a.isDefault && <Tag tone="dark">Mặc định</Tag>}
              </div>
              <p className="t-small">{a.phone}</p>
              <p className="t-small">{addressText(a)}</p>
              <div className="row-sm address-actions">
                <Button variant="secondary" size="sm" onClick={() => openForm(a)} aria-label={`Sửa địa chỉ ${a.streetLine}`}>Sửa</Button>
                <Button variant="ghost" size="sm" onClick={() => setToDelete(a)} aria-label={`Xóa địa chỉ ${a.streetLine}`}>Xóa</Button>
                {!a.isDefault && (
                  <button
                    type="button"
                    className="link t-small"
                    disabled={makeDefault.isPending}
                    onClick={() => makeDefault.mutate(a)}
                  >
                    {makeDefault.isPending && makeDefault.variables?.id === a.id ? "Đang đặt..." : "Đặt làm mặc định"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {saved && <Alert tone="success">Đã lưu địa chỉ.</Alert>}

      <form ref={formRef} className="panel stack" id="addr-form" onSubmit={submit} noValidate aria-labelledby="addr-form-title">
        <h3 className="panel__title account-head" id="addr-form-title">{editing ? "Sửa địa chỉ" : "Thêm địa chỉ"}</h3>
        {save.error != null && !Object.keys(errors).length && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
        <div className="field-row">
          <Field label="Người nhận" required error={errors.recipientName}>
            {({ id, describedBy, invalid }) => (
              <Input ref={nameRef} id={id} aria-describedby={describedBy} invalid={invalid} autoComplete="name" placeholder="Họ tên người nhận" value={draft.recipientName} disabled={busy} onChange={(e) => set("recipientName", e.target.value)} />
            )}
          </Field>
          <Field label="Số điện thoại" required error={errors.phone}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} aria-describedby={describedBy} invalid={invalid} type="tel" inputMode="numeric" autoComplete="tel" placeholder="0912345678" value={draft.phone} disabled={busy} onChange={(e) => set("phone", e.target.value)} />
            )}
          </Field>
        </div>
        <div className="field-row">
          <Field label="Tỉnh/thành" required error={errors.province}>
            {({ id, describedBy, invalid }) => (
              <Select
                id={id}
                aria-describedby={describedBy}
                invalid={invalid}
                autoComplete="address-level1"
                value={draft.province}
                disabled={busy}
                onChange={(e) => {
                  setSaved(false);
                  setDraft((d) => ({ ...d, province: e.target.value, ward: "" }));
                }}
              >
                <option value="">Chọn tỉnh/thành</option>
                {provinces.map((p) => <option key={p} value={p}>{p}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Phường/xã" required error={errors.ward}>
            {({ id, describedBy, invalid }) => (
              <Select id={id} aria-describedby={describedBy} invalid={invalid} value={draft.ward} disabled={busy || !draft.province} onChange={(e) => set("ward", e.target.value)}>
                <option value="">{draft.province ? "Chọn phường/xã" : "Chọn tỉnh/thành trước"}</option>
                {wardOptions.map((w) => <option key={w} value={w}>{w}</option>)}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Số nhà, tên đường" required hint="Địa chỉ 2 cấp: tỉnh/thành và phường/xã (không còn quận/huyện từ 7/2025)." error={errors.streetLine}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} aria-describedby={describedBy} invalid={invalid} autoComplete="address-line1" placeholder="VD: 12 Lý Thường Kiệt" value={draft.streetLine} disabled={busy} onChange={(e) => set("streetLine", e.target.value)} />
          )}
        </Field>
        <Check label="Đặt làm địa chỉ mặc định" checked={draft.isDefault} disabled={busy} onChange={(e) => set("isDefault", e.target.checked)} />
        <div className="row">
          <Button type="submit" loading={busy}>Lưu địa chỉ</Button>
          <Button variant="ghost" disabled={busy} onClick={cancelForm}>Hủy</Button>
        </div>
      </form>

      <Modal
        open={!!toDelete}
        onClose={closeDelete}
        title="Xóa địa chỉ này?"
        footer={
          <>
            <Button variant="danger" loading={remove.isPending} onClick={() => toDelete && remove.mutate(toDelete.id)}>Xóa địa chỉ</Button>
            <Button variant="secondary" disabled={remove.isPending} onClick={closeDelete}>Giữ lại</Button>
          </>
        }
      >
        {toDelete && (
          <div className="stack-sm">
            <p>
              {toDelete.recipientName} · {toDelete.phone}
              <br />
              {addressText(toDelete)}
            </p>
            <p className="t-secondary">Đơn đã đặt với địa chỉ này không bị ảnh hưởng.</p>
            {remove.error != null && <InlineError error={remove.error} />}
          </div>
        )}
      </Modal>
    </div>
  );
}
