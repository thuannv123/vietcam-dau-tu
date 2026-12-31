// Phân hệ Website đầu tư: dự án, đối tác hiển thị công khai và danh sách nhà đầu tư để lại thông tin.
// Nội dung nhập ở đây là để ĐĂNG RA NGOÀI, tách hẳn Hồ sơ tài sản nội bộ ở trang quản trị web gạo.

import { DatePicker, todayIso } from '../../components/date-picker.tsx';
import { Icon } from '../../components/icon.tsx';
import { LoadingRow } from '../../components/loading-row.tsx';
import { PageError } from '../../components/page-error.tsx';
import { useLoad } from '../../hooks/use-load.ts';
import { errorMessage } from '../../lib/api.ts';
import { BRAND } from '../../lib/brand.ts';
import { formatDate } from '../../lib/format.ts';
import { navigate } from '../../lib/router.ts';
import { compressImage } from '../../lib/image-compress.ts';
import { canWrite } from '../../admin/perms.ts';
import { uploadImage } from '../../services/admin.ts';
import {
  CATEGORY_LABELS, DOC_GROUP_LABELS, INVESTOR_LABELS, LEAD_LABELS, PHASE_LABELS, deleteInvest, fetchInvestAdmin, reorderInvest, saveInvest, saveInvestSettings, updateLead,
  type InvestAdmin, type InvestDoc, type InvestKind, type InvestLead, type InvestNews, type InvestPartner, type InvestProject, type InvestSettings, type Pair,
} from '../../services/invest.ts';
import { toast } from '../toast/store.ts';
import { Chip, EmptyRow, ExportBar, Kpi, Modal, VisibilitySwitch, confirmDialog } from './ui.tsx';

const LEAD_TONES: Record<string, string> = { new: 'amber', contacted: 'blue', meeting: 'green', closed: 'grey' };
type Section = 'home' | 'leads' | 'settings' | InvestKind;
const PATHS: Record<Section, string> = { home: '/admin', leads: '/admin/nha-dau-tu', projects: '/admin/du-an', docs: '/admin/giay-to', partners: '/admin/doi-tac', news: '/admin/tin-tuc', settings: '/admin/noi-dung-trang' };
const SUBS: Record<Section, string> = {
  home: 'Tình hình website và những việc cần làm.',
  leads: 'Người gửi thông tin từ form “Liên hệ đầu tư” trên website. Bấm vào từng người để xem và cập nhật trạng thái.',
  projects: 'Các dự án đang làm, đã làm và đang mời hợp tác. Chỉ dự án “Đang hiện” mới có trên website.',
  docs: 'Bản scan giấy phép, giấy xác nhận đối tác, phiếu kiểm nghiệm, hồ sơ dự án. Không đăng sổ đất, giá trị tài sản hay hồ sơ ngân hàng.',
  partners: 'Các đơn vị đang hợp tác với Việt Cam.',
  news: 'Bài viết ở trang Tin tức, bài mới nhất nằm trên cùng.',
  settings: 'Tiêu đề, ảnh lớn đầu trang và thông tin liên hệ hiện trên website.',
};
const ADD: Record<InvestKind, { label: string; hint: string; icon: string; empty: string }> = {
  projects: { label: 'Thêm dự án', hint: 'Tên, địa điểm, ảnh, tiến độ', icon: 'building-2', empty: 'Chưa có dự án nào' },
  docs: { label: 'Thêm giấy tờ', hint: 'Tải ảnh scan giấy phép, xác nhận', icon: 'file-plus', empty: 'Chưa có giấy tờ nào' },
  partners: { label: 'Thêm đối tác', hint: 'Tên, logo, nội dung hợp tác', icon: 'handshake', empty: 'Chưa có đối tác nào' },
  news: { label: 'Viết bài mới', hint: 'Tin tức, hoạt động của công ty', icon: 'newspaper', empty: 'Chưa có bài viết nào' },
};
const KINDS = Object.keys(ADD) as InvestKind[];

/** Những phần còn thiếu của một mục, hiện ngay trong danh sách và ở Tổng quan. */
function missingOf(kind: InvestKind, x: any): string[] {
  const list = kind === 'projects' ? [!x.summary && 'mô tả', !x.location && 'địa điểm', !x.cover && 'ảnh', !x.facts.length && 'thông số']
    : kind === 'docs' ? [!x.pages.length && 'ảnh scan'] : kind === 'partners' ? [!x.logo && 'logo'] : [!x.summary && 'mô tả', !x.body && 'nội dung'];
  return list.filter(Boolean) as string[];
}

const KIND_LABELS: Record<InvestKind, [string, string]> = { projects: ['Dự án', 'Giai đoạn'], docs: ['Giấy tờ', 'Nhóm'], partners: ['Đối tác', 'Lĩnh vực'], news: ['Bài viết', 'Ngày đăng'] };

const LEAD_COLUMNS = [
  { key: 'createdAt', label: 'Gửi lúc' }, { key: 'name', label: 'Họ tên' }, { key: 'phone', label: 'Điện thoại' }, { key: 'email', label: 'Email' },
  { key: 'company', label: 'Công ty, tổ chức' }, { key: 'type', label: 'Loại nhà đầu tư' }, { key: 'project', label: 'Dự án quan tâm' },
  { key: 'message', label: 'Nội dung' }, { key: 'status', label: 'Trạng thái' }, { key: 'note', label: 'Ghi chú' },
];
const leadRow = (l: InvestLead) => ({
  createdAt: formatDate(l.createdAt, true), name: l.name, phone: l.phone, email: l.email, company: l.company, type: INVESTOR_LABELS[l.investorType],
  project: l.projectTitle, message: l.message, status: LEAD_LABELS[l.status], note: l.note,
});

/** Ảnh dự án thu về JPEG tối đa 1920px (Vercel giới hạn dung lượng gửi lên). Logo giữ nguyên để không mất nền trong suốt. */
async function sendImage(file: File, keep = false): Promise<string> {
  if (keep) return (await uploadImage(file)).url;
  const blob = await (await fetch(await compressImage(file, 1920, 0.84))).blob();
  return (await uploadImage(new File([blob], 'anh.jpg', { type: 'image/jpeg' }))).url;
}

function ImageButton({ label, multiple, keep, onDone }: { label: string; multiple?: boolean; keep?: boolean; onDone: (urls: string[]) => void }) {
  const [busy, setBusy] = React.useState('');
  const [over, setOver] = React.useState(false);
  const send = async (picked: File[]) => {
    const files = multiple ? picked : picked.slice(0, 1);
    for (let i = 0; i < files.length; i += 1) {
      setBusy('Đang tải ' + (i + 1) + '/' + files.length + '…');
      if (!/^image\/(jpeg|png|webp)$/.test(files[i].type)) { toast(files[i].name + ': chỉ nhận ảnh JPG, PNG, WEBP', 'err'); continue; }
      try { onDone([await sendImage(files[i], keep)]); } catch (e) { toast(files[i].name + ': ' + errorMessage(e), 'err'); }
    }
    setBusy('');
  };
  const drop = (event: any) => { event.preventDefault(); setOver(false); if (!busy) send(Array.from(event.dataTransfer.files || []) as File[]); };
  return (
    <label className={'iva-drop' + (busy ? ' off' : '') + (over ? ' over' : '')} onDragOver={(e: any) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
      <Icon name="upload" size={20} />
      <b>{busy || label}</b><small>Bấm để chọn hoặc kéo ảnh vào đây</small>
      <input type="file" aria-label={label} accept="image/jpeg,image/png,image/webp" multiple={multiple} disabled={!!busy} onChange={(event: any) => { const files = Array.from(event.target.files || []) as File[]; event.target.value = ''; send(files); }} />
    </label>
  );
}

/** Một phần của form, có số thứ tự để người nhập biết đang ở đâu. */
function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children?: any }) {
  return (
    <section className="iva-step">
      <header><i>{n}</i><div><h4>{title}</h4>{hint ? <p>{hint}</p> : null}</div></header>
      <div className="iva-step-body">{children}</div>
    </section>
  );
}
const Must = () => <span className="iva-must" title="Bắt buộc"> *</span>;

function PairRows({ title, labels, rows, max, onChange }: { title: string; labels: [string, string]; rows: Pair[]; max: number; onChange: (rows: Pair[]) => void }) {
  const edit = (i: number, key: keyof Pair, value: string) => onChange(rows.map((r, n) => (n === i ? { ...r, [key]: value } : r)));
  return (
    <div className="field">
      <label>{title}</label>
      {rows.map((row, i) => (
        <div className="iva-pair" key={i}>
          <input className="input" aria-label={labels[0]} placeholder={labels[0]} value={row.label} onChange={(e: any) => edit(i, 'label', e.target.value)} />
          <input className="input" aria-label={labels[1]} placeholder={labels[1]} value={row.value} onChange={(e: any) => edit(i, 'value', e.target.value)} />
          <button className="btn btn-ghost btn-sm" type="button" aria-label={'Xoá dòng ' + (i + 1)} onClick={() => onChange(rows.filter((_, n) => n !== i))}><Icon name="x" size={15} /></button>
        </div>
      ))}
      {rows.length < max ? <div><button className="btn btn-ghost btn-sm" type="button" onClick={() => onChange([...rows, { label: '', value: '' }])}><Icon name="plus" size={15} /> Thêm dòng</button></div> : null}
    </div>
  );
}

function useSave(kind: InvestKind, item: { id: string } | null, onSaved: () => void) {
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const save = async (body: any, published: boolean) => {
    setSaving(true);
    setError('');
    try {
      await saveInvest(kind, item ? item.id : '', { ...body, published });
      toast(published ? 'Đã lưu, đang hiện trên website' : 'Đã lưu bản nháp', 'ok');
      onSaved();
    } catch (e) { setError(errorMessage(e)); setSaving(false); }
  };
  return { saving, error, save };
}

/** Mục đang hiện: một nút lưu. Mục mới hoặc bản nháp: chọn lưu nháp hay đăng luôn. */
function EditorFoot({ live, error, saving, onClose, onSave }: { live: boolean; error: string; saving: boolean; onClose: () => void; onSave: (published: boolean) => void }) {
  return (
    <>
      {error ? <span className="form-error as-foot-error" role="alert">{error}</span> : null}
      <button className="btn btn-ghost" type="button" onClick={onClose}>Huỷ</button>
      {live ? null : <button className="btn btn-ghost" type="button" id="iva-draft" disabled={saving} onClick={() => onSave(false)}><Icon name="file-pen" size={16} /> Lưu nháp</button>}
      <button className="btn" type="button" id="iva-save" disabled={saving} onClick={() => onSave(true)}>{saving ? 'Đang lưu…' : live ? 'Lưu thay đổi' : <><Icon name="globe" size={16} /> Đăng lên website</>}</button>
    </>
  );
}

function ProjectForm({ item, onClose, onSaved }: { item: InvestProject | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = React.useState<any>(() => item || {
    title: '', category: '', phase: 'planning', location: '', summary: '', body: '', cover: '', gallery: [], facts: [], milestones: [], progress: null, calling: false, offer: '', published: false,
  });
  const { saving, error, save } = useSave('projects', item, onSaved);
  const put = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }));
  const text = (key: string) => ({ id: 'iva-' + key, value: form[key] ?? '', onChange: (e: any) => put(key, e.target.value) });
  return (
    <Modal title={item ? 'Sửa: ' + item.title : 'Thêm dự án'} size="lg" onClose={onClose} footer={<EditorFoot live={!!(item && item.published)} error={error} saving={saving} onClose={onClose} onSave={(live) => save(form, live)} />}>
      <p className="iva-warn"><Icon name="globe" size={16} /> Nội dung này sẽ hiện công khai. Không nhập số giấy chứng nhận đất, giá trị tài sản nội bộ hay thông tin cá nhân.</p>
      <Step n={1} title="Thông tin chính" hint="Chỉ cần tên và lĩnh vực là lưu nháp được, phần còn lại bổ sung sau.">
      <div className="field"><label htmlFor="iva-title">Tên dự án<Must /></label><input className="input" maxLength={140} {...text('title')} /></div>
      <div className="grid-2">
        <div className="field"><label htmlFor="iva-category">Lĩnh vực<Must /></label>
          <select className="select" {...text('category')}><option value="">Chọn lĩnh vực</option>{Object.entries(CATEGORY_LABELS).map(([k, l]) => <option value={k} key={k}>{l}</option>)}</select>
        </div>
        <div className="field"><label htmlFor="iva-phase">Giai đoạn</label>
          <select className="select" {...text('phase')}>{Object.entries(PHASE_LABELS).map(([k, l]) => <option value={k} key={k}>{l}</option>)}</select>
        </div>
        <div className="field"><label htmlFor="iva-location">Địa điểm</label><input className="input" maxLength={200} {...text('location')} /></div>
      </div>
      <div className="field"><label htmlFor="iva-summary">Mô tả ngắn (cần có để đăng)</label><textarea className="textarea" rows={2} maxLength={320} {...text('summary')} /></div>
      <div className="field"><label htmlFor="iva-body">Nội dung chi tiết</label><textarea className="textarea" rows={7} maxLength={12000} {...text('body')} />
        <span className="hint">Mỗi dòng là một đoạn. Bắt đầu bằng “## ” để làm tiêu đề, “- ” để làm gạch đầu dòng.</span></div>
      </Step>
      <Step n={2} title="Hình ảnh" hint="Nên dùng ảnh chụp thật, khổ ngang.">
      <div className="field"><label>Ảnh đại diện</label>
        <div className="iva-imgs">
          {form.cover ? <Thumb src={form.cover} onRemove={() => put('cover', '')} /> : null}
          <ImageButton label={form.cover ? 'Đổi ảnh' : 'Tải ảnh lên'} onDone={([url]) => put('cover', url)} />
        </div>
      </div>
      <div className="field"><label>Ảnh khác của dự án (tối đa 12)</label>
        <div className="iva-imgs">
          {form.gallery.map((src: string) => <Thumb src={src} key={src} onRemove={() => put('gallery', form.gallery.filter((x: string) => x !== src))} />)}
          {form.gallery.length < 12 ? <ImageButton label="Thêm ảnh" multiple onDone={(urls) => setForm((f: any) => ({ ...f, gallery: [...f.gallery, ...urls].slice(0, 12) }))} /> : null}
        </div>
      </div>
      </Step>
      <Step n={3} title="Thông số và tiến độ" hint="Không bắt buộc. Phần nào để trống thì website không hiện.">
      <PairRows title="Thông số dự án" labels={['Tên (VD: Quy mô)', 'Giá trị']} rows={form.facts} max={12} onChange={(rows) => put('facts', rows)} />
      <PairRows title="Các mốc thực hiện" labels={['Thời gian (VD: Quý 2/2027)', 'Nội dung']} rows={form.milestones} max={20} onChange={(rows) => put('milestones', rows)} />
      <div className="field iva-short"><label htmlFor="iva-progress">Tiến độ chung (%)</label><input className="input" type="number" min={0} max={100} {...text('progress')} /></div>
      </Step>
      <Step n={4} title="Mời hợp tác đầu tư">
      <div className="field vis-field"><div><b>Đang mời hợp tác đầu tư</b><div className="tiny muted">Hiện nhãn và nội dung mời hợp tác trên trang dự án.</div></div>
        <VisibilitySwitch id="iva-calling" checked={!!form.calling} text={form.calling ? 'Đang mời' : 'Không mời'} label="Đang mời hợp tác đầu tư" onChange={(v) => put('calling', v)} /></div>
      {form.calling ? <div className="field"><label htmlFor="iva-offer">Nội dung mời hợp tác</label><textarea className="textarea" rows={4} maxLength={4000} {...text('offer')} />
        <span className="hint">Nên ghi hình thức hợp tác và điều Việt Cam cần. Không ghi cam kết lợi nhuận.</span></div> : null}
      </Step>
    </Modal>
  );
}

function Thumb({ src, onRemove }: { src: string; onRemove: () => void }) {
  return <span className="iva-thumb"><img src={src} alt="" /><button type="button" aria-label="Bỏ ảnh" onClick={onRemove}><Icon name="x" size={14} /></button></span>;
}

function PartnerForm({ item, onClose, onSaved }: { item: InvestPartner | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = React.useState<any>(() => item || { name: '', field: '', role: '', logo: '', link: '', published: false });
  const { saving, error, save } = useSave('partners', item, onSaved);
  const put = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }));
  const text = (key: string) => ({ id: 'iva-' + key, value: form[key], onChange: (e: any) => put(key, e.target.value) });
  return (
    <Modal title={item ? 'Sửa: ' + item.name : 'Thêm đối tác'} onClose={onClose} footer={<EditorFoot live={!!(item && item.published)} error={error} saving={saving} onClose={onClose} onSave={(live) => save(form, live)} />}>
      <p className="iva-warn"><Icon name="info" size={16} /> Chỉ đăng đơn vị đã có thoả thuận hợp tác và đồng ý cho dùng tên, logo.</p>
      <div className="grid-2">
        <div className="field"><label htmlFor="iva-name">Tên đơn vị<Must /></label><input className="input" maxLength={120} {...text('name')} /></div>
        <div className="field"><label htmlFor="iva-field">Lĩnh vực</label><input className="input" maxLength={80} {...text('field')} /></div>
      </div>
      <div className="field"><label htmlFor="iva-role">Hợp tác với Việt Cam về việc gì</label><textarea className="textarea" rows={2} maxLength={300} {...text('role')} /></div>
      <div className="field"><label htmlFor="iva-link">Link tìm hiểu thêm (không bắt buộc)</label><input className="input" maxLength={300} placeholder="https://" {...text('link')} /></div>
      <div className="field"><label>Logo (không bắt buộc)</label><div className="iva-imgs">
        {form.logo ? <Thumb src={form.logo} onRemove={() => put('logo', '')} /> : null}
        <ImageButton keep label={form.logo ? 'Đổi logo' : 'Tải logo lên'} onDone={([url]) => put('logo', url)} /></div></div>
    </Modal>
  );
}

function DocForm({ item, projectId, projects, partners, onClose, onSaved }: { item: InvestDoc | null; projectId: string; projects: InvestProject[]; partners: InvestPartner[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = React.useState<any>(() => item || { title: '', kind: '', category: projectId ? 'project' : '', issuer: '', issuedOn: '', summary: '', pages: [], partnerId: '', projectId, published: false });
  const { saving, error, save } = useSave('docs', item, onSaved);
  const put = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }));
  const text = (key: string) => ({ id: 'iva-' + key, value: form[key], onChange: (e: any) => put(key, e.target.value) });
  return (
    <Modal title={item ? 'Sửa: ' + item.title : 'Thêm giấy tờ'} size="lg" onClose={onClose} footer={<EditorFoot live={!!(item && item.published)} error={error} saving={saving} onClose={onClose} onSave={(live) => save(form, live)} />}>
      <p className="iva-warn"><Icon name="globe" size={16} /> Bản scan sẽ hiện công khai. Hãy che số căn cước, chữ ký hoặc thông tin cá nhân trước khi tải lên. Không đăng sổ đất và hồ sơ ngân hàng ở đây.</p>
      <Step n={1} title="Ảnh scan" hint="Mỗi trang giấy một ảnh JPG hoặc PNG, tải theo đúng thứ tự trang.">
      <div className="field"><label>{'Các trang (' + form.pages.length + '/20)'}</label>
        <div className="iva-imgs doc">
          {form.pages.map((src: string) => <Thumb src={src} key={src} onRemove={() => put('pages', form.pages.filter((x: string) => x !== src))} />)}
          {form.pages.length < 20 ? <ImageButton label="Thêm trang" multiple onDone={(urls) => setForm((f: any) => ({ ...f, pages: [...f.pages, ...urls].slice(0, 20) }))} /> : null}
        </div></div>
      </Step>
      <Step n={2} title="Thông tin giấy tờ">
      <div className="field"><label htmlFor="iva-title">Tên hiển thị<Must /></label><input className="input" maxLength={160} {...text('title')} /></div>
      <div className="grid-2">
        <div className="field"><label htmlFor="iva-kind">Loại giấy</label><input className="input" maxLength={120} placeholder="VD: Giấy chứng nhận" {...text('kind')} /></div>
        <div className="field"><label htmlFor="iva-category">Nhóm<Must /></label>
          <select className="select" {...text('category')}><option value="">Chọn nhóm</option>{Object.entries(DOC_GROUP_LABELS).map(([k, l]) => <option value={k} key={k}>{l}</option>)}</select></div>
        <div className="field"><label htmlFor="iva-issuer">Nơi cấp, số hiệu</label><input className="input" maxLength={240} {...text('issuer')} /></div>
        <div className="field"><label htmlFor="iva-issuedOn">Ngày cấp</label><DatePicker id="iva-issuedOn" value={form.issuedOn} max={todayIso()} onChange={(v: string) => put('issuedOn', v)} /></div>
      </div>
      <div className="field"><label htmlFor="iva-summary">Nội dung chính</label><textarea className="textarea" rows={3} maxLength={600} {...text('summary')} /></div>
      </Step>
      <Step n={3} title="Hiện thêm ở đâu" hint="Giấy tờ luôn có ở trang Giấy tờ. Gắn thêm để hiện cả ở trang dự án hoặc đối tác.">
      <div className="grid-2">
        <div className="field"><label htmlFor="iva-projectId">Thuộc dự án</label>
          <select className="select" {...text('projectId')}><option value="">Không gắn</option>{projects.map((p) => <option value={p.id} key={p.id}>{p.title}</option>)}</select></div>
        <div className="field"><label htmlFor="iva-partnerId">Thuộc đối tác</label>
          <select className="select" {...text('partnerId')}><option value="">Không gắn</option>{partners.map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}</select></div>
      </div>
      </Step>
    </Modal>
  );
}

function NewsForm({ item, onClose, onSaved }: { item: InvestNews | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = React.useState<any>(() => item || { title: '', summary: '', body: '', cover: '', postedOn: todayIso(), published: false });
  const { saving, error, save } = useSave('news', item, onSaved);
  const put = (key: string, value: any) => setForm((f: any) => ({ ...f, [key]: value }));
  const text = (key: string) => ({ id: 'iva-' + key, value: form[key], onChange: (e: any) => put(key, e.target.value) });
  return (
    <Modal title={item ? 'Sửa: ' + item.title : 'Viết bài mới'} size="lg" onClose={onClose} footer={<EditorFoot live={!!(item && item.published)} error={error} saving={saving} onClose={onClose} onSave={(live) => save(form, live)} />}>
      <div className="field"><label htmlFor="iva-title">Tiêu đề<Must /></label><input className="input" maxLength={160} {...text('title')} /></div>
      <div className="field"><label htmlFor="iva-postedOn">Ngày đăng</label><DatePicker id="iva-postedOn" value={form.postedOn} max={todayIso()} onChange={(v: string) => put('postedOn', v)} /></div>
      <div className="field"><label htmlFor="iva-summary">Mô tả ngắn</label><textarea className="textarea" rows={2} maxLength={320} {...text('summary')} /></div>
      <div className="field"><label htmlFor="iva-body">Nội dung</label><textarea className="textarea" rows={12} maxLength={20000} {...text('body')} />
        <span className="hint">Mỗi dòng là một đoạn. Bắt đầu bằng “## ” để làm tiêu đề, “- ” để làm gạch đầu dòng.</span></div>
      <div className="field"><label>Ảnh bài viết</label><div className="iva-imgs">
        {form.cover ? <Thumb src={form.cover} onRemove={() => put('cover', '')} /> : null}
        <ImageButton label={form.cover ? 'Đổi ảnh' : 'Tải ảnh lên'} onDone={([url]) => put('cover', url)} /></div></div>
    </Modal>
  );
}

/** Tổng quan: nút thêm nhanh, số liệu, việc cần làm (suy ra từ dữ liệu đang có) và nhà đầu tư mới gửi. */
function Overview({ data, writable }: { data: InvestAdmin; writable: boolean }) {
  const todo: { key: string; tag: string; text: string; href: string }[] = [];
  const fresh = data.leads.filter((l) => l.status === 'new');
  for (const kind of KINDS) {
    for (const x of data[kind] as any[]) {
      const missing = missingOf(kind, x);
      if (!missing.length && x.published) continue;
      todo.push({ key: x.id, tag: KIND_LABELS[kind][0], text: (x.title || x.name) + (missing.length ? ': thiếu ' + missing.join(', ') : ': bản nháp, chưa đăng'), href: PATHS[kind] + (writable ? '?sua=' + x.id : '') });
    }
  }
  const stat = (kind: InvestKind, label: string) => {
    const list = data[kind] as { published?: boolean }[];
    const live = list.filter((x) => x.published).length;
    return <a className="iva-stat" href={PATHS[kind]} key={kind}><Kpi label={label} value={live} sub={list.length > live ? 'đang hiện · ' + (list.length - live) + ' bản nháp' : 'đang hiện trên website'} icon={ADD[kind].icon} /></a>;
  };
  return (
    <>
      {writable ? <section><h2 className="iva-h">Thêm mới</h2><div className="iva-quick">
        {KINDS.map((kind) => <a key={kind} href={PATHS[kind] + '?them=1'} data-quick={kind}><i><Icon name={ADD[kind].icon} size={22} /></i><span><b>{ADD[kind].label}</b><small>{ADD[kind].hint}</small></span><Icon name="plus" size={18} /></a>)}
      </div></section> : null}
      <section><h2 className="iva-h">Đang có</h2><div className="iva-kpis">
        <a className="iva-stat" href={PATHS.leads}><Kpi label="Nhà đầu tư mới" value={fresh.length} sub={'Tổng ' + data.leads.length + ' người đã gửi'} icon="inbox" tone={fresh.length ? 'accent' : 'plain'} /></a>
        {stat('projects', 'Dự án')}{stat('docs', 'Giấy tờ')}{stat('partners', 'Đối tác')}{stat('news', 'Tin tức')}
      </div></section>
      <div className="iva-two">
        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Cần bổ sung ({todo.length})</h2></div>
          {todo.length ? <ul className="iva-todo">{todo.map((t) => <li key={t.key}><a href={t.href}><Chip tone="grey">{t.tag}</Chip><span>{t.text}</span><Icon name="chevron-right" size={16} /></a></li>)}</ul>
            : <p className="adm-panel-body tiny muted">Mọi mục đã đủ thông tin và đang hiện.</p>}
        </section>
        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Nhà đầu tư gửi gần đây</h2><a className="iva-more" href={PATHS.leads}>Xem tất cả</a></div>
          {data.leads.length ? <ul className="iva-todo">{data.leads.slice(0, 6).map((l) => <li key={l.id}><a href={PATHS.leads + '?sua=' + l.id}><Chip tone={LEAD_TONES[l.status]}>{LEAD_LABELS[l.status]}</Chip><span><b>{l.name}</b> · {l.phone}</span><small>{formatDate(l.createdAt)}</small></a></li>)}</ul>
            : <p className="adm-panel-body tiny muted">Chưa có ai gửi thông tin.</p>}
        </section>
      </div>
    </>
  );
}

function SettingsForm({ settings, writable, onSaved }: { settings: InvestSettings; writable: boolean; onSaved: () => void }) {
  const [form, setForm] = React.useState<InvestSettings>(settings);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const text = (key: keyof InvestSettings) => ({ id: 'iva-' + key, disabled: !writable, value: form[key] || '', onChange: (e: any) => setForm((f) => ({ ...f, [key]: e.target.value })) });
  const save = async (event: any) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try { await saveInvestSettings(form); toast('Đã lưu nội dung trang', 'ok'); onSaved(); } catch (e) { setError(errorMessage(e)); }
    setSaving(false);
  };
  return (
    <form className="adm-panel" onSubmit={save}><div className="adm-panel-body stack">
      <p className="tiny muted">Ô nào để trống thì website dùng nội dung mặc định. Tên công ty, mã số thuế và địa chỉ lấy theo thông tin doanh nghiệp chung của hệ thống.</p>
      <div className="field"><label htmlFor="iva-headline">Tiêu đề lớn đầu trang</label><input className="input" maxLength={90} placeholder="Đầu tư cùng Việt Cam" {...text('headline')} /></div>
      <div className="field"><label htmlFor="iva-intro">Đoạn giới thiệu dưới tiêu đề</label><textarea className="textarea" rows={3} maxLength={320} {...text('intro')} /></div>
      <div className="field"><label>Ảnh lớn đầu trang</label>
        <p className="tiny muted">Nên dùng ảnh chụp thật, khổ ngang, rộng từ 1920px. Để trống thì website dùng ảnh TP. Hồ Chí Minh.</p>
        {form.heroImage ? <Thumb src={form.heroImage} onRemove={() => { if (writable) setForm((f) => ({ ...f, heroImage: '' })); }} /> : null}
        {writable ? <div><ImageButton label={form.heroImage ? 'Đổi ảnh' : 'Tải ảnh lên'} onDone={([url]) => setForm((f) => ({ ...f, heroImage: url }))} /></div> : null}
      </div>
      <div className="field"><label htmlFor="iva-about">Lời giới thiệu công ty (trang chủ và trang Giới thiệu)</label><textarea className="textarea" rows={3} maxLength={1200} {...text('about')} /></div>
      <div className="grid-2">
        <div className="field"><label htmlFor="iva-phone">Số điện thoại nhận tư vấn đầu tư</label><input className="input" maxLength={20} placeholder={BRAND.hotline} {...text('phone')} /></div>
        <div className="field"><label htmlFor="iva-email">Email</label><input className="input" maxLength={160} placeholder={BRAND.email} {...text('email')} /></div>
        <div className="field"><label htmlFor="iva-workHours">Giờ làm việc</label><input className="input" maxLength={80} placeholder={BRAND.workHours} {...text('workHours')} /></div>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {writable ? <div><button className="btn" type="submit" id="iva-settings-save" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu nội dung'}</button></div> : null}
    </div></form>
  );
}

function LeadForm({ lead, writable, onClose, onSaved }: { lead: InvestLead; writable: boolean; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = React.useState(lead.status);
  const [note, setNote] = React.useState(lead.note);
  const [saving, setSaving] = React.useState(false);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setSaving(true);
    try { await work(); toast(done, 'ok'); onSaved(); } catch (e) { toast(errorMessage(e), 'err'); setSaving(false); }
  };
  const remove = async () => {
    if (await confirmDialog({ title: 'Xoá thông tin của ' + lead.name + '?', message: 'Không khôi phục được.', confirmLabel: 'Xoá', tone: 'danger' })) run(() => deleteInvest('leads', lead.id), 'Đã xoá');
  };
  const rows = [['Điện thoại', lead.phone], ['Email', lead.email], ['Công ty, tổ chức', lead.company], ['Loại nhà đầu tư', INVESTOR_LABELS[lead.investorType]], ['Dự án quan tâm', lead.projectTitle || 'Muốn được tư vấn'], ['Gửi lúc', formatDate(lead.createdAt, true)], ['Người cập nhật', lead.updatedBy]].filter((r) => r[1]);
  return (
    <Modal title={lead.name} onClose={onClose} footer={writable ? <>
      <button className="btn btn-ghost" type="button" disabled={saving} onClick={remove}><Icon name="trash-2" size={15} /> Xoá</button>
      <button className="btn" type="button" id="iva-save" disabled={saving} onClick={() => run(() => updateLead(lead.id, { status, note }), 'Đã lưu')}>Lưu</button>
    </> : undefined}>
      <dl className="as-info">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}{lead.message ? <div className="wide"><dt>Nội dung muốn trao đổi</dt><dd>{lead.message}</dd></div> : null}</dl>
      <div className="field"><label htmlFor="iva-status">Trạng thái</label>
        <select className="select" id="iva-status" value={status} disabled={!writable} onChange={(e: any) => setStatus(e.target.value)}>{Object.entries(LEAD_LABELS).map(([k, l]) => <option value={k} key={k}>{l}</option>)}</select></div>
      <div className="field"><label htmlFor="iva-note">Ghi chú nội bộ</label><textarea className="textarea" id="iva-note" rows={3} maxLength={2000} value={note} disabled={!writable} onChange={(e: any) => setNote(e.target.value)} /></div>
    </Modal>
  );
}

const CELL: Record<InvestKind, (x: any, data: InvestAdmin) => any> = {
  projects: (x) => <>{PHASE_LABELS[x.phase]}{x.progress === null ? '' : ' · ' + x.progress + '%'} {x.calling ? <Chip tone="amber">Mời hợp tác</Chip> : null}</>,
  docs: (x) => DOC_GROUP_LABELS[x.category],
  partners: (x) => x.field || '—',
  news: (x) => x.postedOn.split('-').reverse().join('/'),
};
function subOf(kind: InvestKind, x: any, data: InvestAdmin): string {
  if (kind === 'projects') return [CATEGORY_LABELS[x.category], x.location].filter(Boolean).join(' · ');
  if (kind === 'news') return x.summary;
  if (kind === 'partners') return x.role;
  const project = data.projects.find((p) => p.id === x.projectId);
  const partner = data.partners.find((p) => p.id === x.partnerId);
  return [x.kind, x.pages.length + ' trang', project && 'Dự án: ' + project.title, partner && 'Đối tác: ' + partner.name].filter(Boolean).join(' · ');
}
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

function ItemTable({ kind, data, writable, onAdd, onEdit, onChanged }: { kind: InvestKind; data: InvestAdmin; writable: boolean; onAdd: () => void; onEdit: (item: any) => void; onChanged: () => void }) {
  const items = data[kind] as any[];
  const [find, setFind] = React.useState('');
  const [show, setShow] = React.useState('all');
  const live = items.filter((x) => x.published).length;
  const shown = items.filter((x) => (show === 'all' || !!x.published === (show === 'live')) && plain((x.title || x.name) + ' ' + subOf(kind, x, data)).includes(plain(find.trim())));
  const canSort = kind !== 'news' && shown.length === items.length && items.length > 1;
  const [busy, setBusy] = React.useState(false);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await work(); toast(done, 'ok'); } catch (e) { toast(errorMessage(e), 'err'); }
    setBusy(false);
    onChanged();
  };
  const move = (i: number, step: number) => {
    const ids = items.map((x) => x.id);
    [ids[i], ids[i + step]] = [ids[i + step], ids[i]];
    run(() => reorderInvest(kind, ids), 'Đã đổi thứ tự');
  };
  const remove = async (item: any) => {
    if (await confirmDialog({ title: 'Xoá "' + (item.title || item.name) + '"?', message: 'Không khôi phục được. Muốn tạm ẩn thì tắt công tắc hiển thị.', confirmLabel: 'Xoá', tone: 'danger' })) run(() => deleteInvest(kind, item.id), 'Đã xoá');
  };
  if (!items.length) return (
    <div className="adm-panel iva-empty"><Icon name={ADD[kind].icon} size={34} /><h3>{ADD[kind].empty}</h3><p>{ADD[kind].hint}</p>
      {writable ? <button className="btn" type="button" onClick={onAdd}><Icon name="plus" size={17} /> {ADD[kind].label}</button> : null}</div>
  );
  return (
    <div className="adm-panel">
      <div className="iva-filter">
        <div className="adm-tabs">{[['all', 'Tất cả', items.length], ['live', 'Đang hiện', live], ['draft', 'Bản nháp', items.length - live]].map(([key, label, n]) =>
          <button type="button" key={key} aria-pressed={show === key} className={show === key ? 'active' : undefined} onClick={() => setShow(String(key))}>{label} ({n})</button>)}</div>
        <input className="input" type="search" id="iva-find" aria-label="Tìm trong danh sách" placeholder="Tìm theo tên…" value={find} onChange={(e: any) => setFind(e.target.value)} />
      </div>
      <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>{KIND_LABELS[kind][0]}</th><th>{KIND_LABELS[kind][1]}</th><th>Trên website</th>{writable ? <th>Thao tác</th> : null}</tr></thead>
      <tbody>
        {shown.map((item) => {
          const name = item.title || item.name;
          const image = kind === 'docs' ? item.pages[0] : kind === 'partners' ? item.logo : item.cover;
          const missing = missingOf(kind, item);
          const i = items.indexOf(item);
          const docs = kind === 'projects' ? data.docs.filter((d) => d.projectId === item.id).length : 0;
          return (
            <tr key={item.id} data-item={item.id}>
              <td><div className="iva-name">
                <span className={'iva-pic ' + kind}>{image ? <img src={image} alt="" loading="lazy" /> : <Icon name={ADD[kind].icon} size={20} />}</span>
                <div>{writable ? <button type="button" className="iva-link" onClick={() => onEdit(item)}>{name}</button> : <b>{name}</b>}
                  <div className="tiny muted iva-sub">{subOf(kind, item, data)}</div>
                  {missing.length ? <div className="iva-miss">Còn thiếu: {missing.join(', ')}</div> : null}
                  {kind === 'projects' && (docs || writable) ? <div className="iva-docs">{docs ? <span>{docs} giấy tờ</span> : null}{writable ? <a href={PATHS.docs + '?them=1&du-an=' + item.id}><Icon name="plus" size={13} /> Thêm giấy tờ cho dự án</a> : null}</div> : null}
                </div></div></td>
              <td>{CELL[kind](item, data)}</td>
              <td>{writable ? <VisibilitySwitch checked={!!item.published} text={item.published ? 'Đang hiện' : 'Bản nháp'} busy={busy} onChange={(v) => run(() => saveInvest(kind, item.id, { ...item, published: v }), v ? 'Đã đăng lên website' : 'Đã ẩn khỏi website')} /> : <Chip tone={item.published ? 'green' : 'grey'}>{item.published ? 'Đang hiện' : 'Bản nháp'}</Chip>}</td>
              {writable ? <td><div className="iva-act">
                <button className="btn btn-ghost btn-sm" type="button" data-edit={item.id} onClick={() => onEdit(item)}><Icon name="square-pen" size={14} /> Sửa</button>
                {canSort ? <><button className="btn btn-ghost btn-sm" type="button" title="Đưa lên trên" aria-label={'Đưa ' + name + ' lên trên'} disabled={busy || i === 0} onClick={() => move(i, -1)}><Icon name="arrow-up" size={14} /></button>
                <button className="btn btn-ghost btn-sm" type="button" title="Đưa xuống dưới" aria-label={'Đưa ' + name + ' xuống dưới'} disabled={busy || i === items.length - 1} onClick={() => move(i, 1)}><Icon name="arrow-down" size={14} /></button></> : null}
                <button className="btn btn-ghost btn-sm" type="button" title="Xoá" aria-label={'Xoá ' + name} disabled={busy} onClick={() => remove(item)}><Icon name="trash-2" size={14} /></button>
              </div></td> : null}
            </tr>
          );
        })}
        {!shown.length ? <EmptyRow colSpan={writable ? 4 : 3} text="Không có mục nào khớp." /> : null}
      </tbody>
    </table></div></div>
  );
}

function LeadTable({ leads, onOpen }: { leads: InvestLead[]; onOpen: (lead: InvestLead) => void }) {
  const [show, setShow] = React.useState('all');
  const shown = leads.filter((l) => show === 'all' || l.status === show);
  if (!leads.length) return <div className="adm-panel iva-empty"><Icon name="inbox" size={34} /><h3>Chưa có nhà đầu tư nào gửi thông tin</h3><p>Khi có người gửi form trên website, tên và số điện thoại sẽ hiện ở đây.</p></div>;
  return (
    <div className="adm-panel">
      <div className="iva-filter"><div className="adm-tabs">{[['all', 'Tất cả'], ...Object.entries(LEAD_LABELS)].map(([key, label]) =>
        <button type="button" key={key} aria-pressed={show === key} className={show === key ? 'active' : undefined} onClick={() => setShow(key)}>{label} ({key === 'all' ? leads.length : leads.filter((l) => l.status === key).length})</button>)}</div></div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Người liên hệ</th><th>Loại</th><th>Dự án quan tâm</th><th>Gửi lúc</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
        <tbody>
          {shown.map((l) => (
            <tr key={l.id}>
              <td><button type="button" className="iva-link" onClick={() => onOpen(l)}>{l.name}</button><div className="tiny muted">{[l.phone, l.company].filter(Boolean).join(' · ')}</div></td>
              <td>{INVESTOR_LABELS[l.investorType]}</td><td>{l.projectTitle || 'Muốn được tư vấn'}</td><td>{formatDate(l.createdAt, true)}</td>
              <td><Chip tone={LEAD_TONES[l.status]}>{LEAD_LABELS[l.status]}</Chip></td>
              <td><div className="iva-act"><a className="btn btn-ghost btn-sm" href={'tel:' + l.phone.replace(/[^\d+]/g, '')}><Icon name="phone" size={14} /> Gọi</a><button className="btn btn-ghost btn-sm" type="button" onClick={() => onOpen(l)}>Xem</button></div></td>
            </tr>
          ))}
          {!shown.length ? <EmptyRow colSpan={6} text="Không có ai ở trạng thái này." /> : null}
        </tbody>
      </table></div>
    </div>
  );
}

export function InvestModule({ section: rawSection, query, onFresh }: { section: string; query: Record<string, string>; onFresh: (count: number) => void }) {
  const section = rawSection as Section;
  const writable = canWrite('dau-tu');
  const kind = KINDS.find((k) => k === section);
  // undefined: chưa mở form · null: thêm mới · có giá trị: sửa mục đó
  const [editing, setEditing] = React.useState<any>(writable && kind && query.them ? null : undefined);
  const { data, error, reload } = useLoad<InvestAdmin>(fetchInvestAdmin, []);
  React.useEffect(() => {
    if (!data) return;
    onFresh(data.leads.filter((l) => l.status === 'new').length);
    if (query.sua && (section === 'leads' || (kind && writable))) {
      const found = (data[section as InvestKind | 'leads'] as any[]).find((x) => x.id === query.sua);
      if (found && editing === undefined) setEditing(found);
    }
  }, [data]);
  if (error) return <PageError message={error} />;
  if (!data) return <LoadingRow text="Đang tải…" />;
  // Mở bằng link (?them, ?sua): đóng form thì bỏ tham số, để tải lại trang không mở form lần nữa.
  const close = () => { if (query.them || query.sua) navigate(PATHS[section], { replace: true }); else setEditing(undefined); };
  const saved = () => { close(); reload(); };
  const formProps = { item: editing || null, onClose: close, onSaved: saved };
  const isOpen = editing !== undefined;
  return (
    <div className="stack">
      <div className="iva-head">
        <p>{SUBS[section]}</p>
        {writable && kind ? <button className="btn iva-add" type="button" id="iva-add" onClick={() => setEditing(null)}><Icon name="plus" size={18} /> {ADD[kind].label}</button> : null}
        {section === 'leads' ? <div className="adm-toolbar"><ExportBar filename="nha-dau-tu" title="Nhà đầu tư quan tâm" columns={LEAD_COLUMNS} items={data.leads} mapRow={leadRow} /></div> : null}
      </div>
      {section === 'home' ? <Overview data={data} writable={writable} /> : null}
      {section === 'settings' ? <SettingsForm settings={data.settings} writable={writable} onSaved={reload} /> : null}
      {section === 'leads' ? <LeadTable leads={data.leads} onOpen={setEditing} /> : null}
      {kind ? <ItemTable kind={kind} data={data} writable={writable} onAdd={() => setEditing(null)} onEdit={setEditing} onChanged={reload} /> : null}
      {isOpen && section === 'projects' ? <ProjectForm {...formProps} /> : null}
      {isOpen && section === 'docs' ? <DocForm {...formProps} projectId={data.projects.some((p) => p.id === query['du-an']) ? query['du-an'] : ''} projects={data.projects} partners={data.partners} /> : null}
      {isOpen && section === 'partners' ? <PartnerForm {...formProps} /> : null}
      {isOpen && section === 'news' ? <NewsForm {...formProps} /> : null}
      {editing && section === 'leads' ? <LeadForm lead={editing} writable={writable} onClose={close} onSaved={saved} /> : null}
    </div>
  );
}
