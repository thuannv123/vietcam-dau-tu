// Nhân viên tự đổi mật khẩu của mình. Đổi xong, các thiết bị khác bị đăng xuất.
import { Modal } from '../features/admin/ui.tsx';
import { toast } from '../features/toast/store.ts';
import { errorMessage } from '../lib/api.ts';
import { changePassword } from '../services/auth.ts';

export function ChangePassword({ onClose }: { onClose: () => void }) {
  const [form, setForm] = React.useState({ current: '', next: '', again: '' });
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const submit = async (event: any) => {
    event.preventDefault();
    if (busy) return;
    if (!form.current || !form.next) return setError('Vui lòng nhập đủ mật khẩu hiện tại và mật khẩu mới.');
    if (form.next !== form.again) return setError('Hai lần nhập mật khẩu mới chưa giống nhau.');
    setBusy(true);
    setError('');
    try {
      await changePassword(form.current, form.next);
      toast('Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.');
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const field = (key: 'current' | 'next' | 'again', label: string, autoComplete: string) => (
    <div className="field"><label htmlFor={'pw-' + key}>{label}</label>
      <input className="input" id={'pw-' + key} type="password" autoComplete={autoComplete} maxLength={72} value={form[key]} onChange={(e: any) => setForm((f) => ({ ...f, [key]: e.target.value }))} /></div>
  );

  return (
    <Modal title="Đổi mật khẩu" size="sm" onClose={onClose} footer={<>
      <button className="btn btn-ghost" type="button" onClick={onClose}>Huỷ</button>
      <button className="btn" type="submit" form="pw-form" disabled={busy}>{busy ? 'Đang lưu…' : 'Đổi mật khẩu'}</button>
    </>}>
      <form id="pw-form" style={{ display: 'grid', gap: 14 }} onSubmit={submit} noValidate>
        {error ? <div className="adm-login-error" role="alert">{error}</div> : null}
        {field('current', 'Mật khẩu hiện tại', 'current-password')}
        {field('next', 'Mật khẩu mới (từ 8 ký tự)', 'new-password')}
        {field('again', 'Nhập lại mật khẩu mới', 'new-password')}
      </form>
    </Modal>
  );
}
