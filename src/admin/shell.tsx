// Khung trang quản trị — sidebar các phân hệ (lọc theo quyền của chức vụ) + topbar. Mỗi phân hệ có đường dẫn riêng
// (/admin, /admin/nhan-vien…) để deep-link được.
// Nội dung từng phân hệ nằm ở src/features/admin/*.

import { Icon } from '../components/icon.tsx';
import { BrandMark } from '../components/brand-logo.tsx';
import { UserAvatar } from '../components/avatar.tsx';
import { logout } from '../features/auth/store.ts';
import { BRAND } from '../lib/brand.ts';
import { navigate } from '../lib/router.ts';
import { ChangePassword } from './change-password.tsx';
import { NotificationBell } from './notifications.tsx';
import { AuditModule } from '../features/admin/audit.tsx';
import { InvestModule } from '../features/admin/invest.tsx';
import { RolesModule } from '../features/admin/roles.tsx';
import { StaffModule } from '../features/admin/staff.tsx';
import { getSession } from '../features/auth/store.ts';
import { canRead, permissionOf } from './perms.ts';
import type { PublicUser } from '../types/index.ts';

interface ModuleDef {
  key: string;
  /** Khoá quyền (server/lib/roles.js). Các mục nội dung website dùng chung quyền 'dau-tu'. */
  perm: string;
  label: string;
  icon: string;
  group: string;
  render: (query: Record<string, string>, onFresh: (count: number) => void) => any;
}

const site = (key: string, section: string, label: string, icon: string, group: string): ModuleDef => ({
  key, perm: 'dau-tu', label, icon, group, render: (query, onFresh) => <InvestModule section={section} query={query} onFresh={onFresh} />,
});

const MODULES: ModuleDef[] = [
  site('tong-quan', 'home', 'Tổng quan', 'layout-dashboard', 'Quản lý'),
  site('nha-dau-tu', 'leads', 'Nhà đầu tư quan tâm', 'inbox', 'Quản lý'),
  site('du-an', 'projects', 'Dự án', 'building-2', 'Nội dung website'),
  site('giay-to', 'docs', 'Giấy tờ', 'file-check', 'Nội dung website'),
  site('doi-tac', 'partners', 'Đối tác', 'handshake', 'Nội dung website'),
  site('tin-tuc', 'news', 'Tin tức', 'newspaper', 'Nội dung website'),
  site('noi-dung-trang', 'settings', 'Trang chủ & liên hệ', 'panels-top-left', 'Nội dung website'),
  { key: 'nhan-vien', perm: 'nhan-vien', label: 'Nhân viên', icon: 'users-round', group: 'Hệ thống', render: () => <StaffModule /> },
  { key: 'phan-quyen', perm: 'phan-quyen', label: 'Vai trò & phân quyền', icon: 'key-round', group: 'Hệ thống', render: () => <RolesModule /> },
  { key: 'nhat-ky', perm: 'nhat-ky', label: 'Nhật ký thao tác', icon: 'scroll-text', group: 'Hệ thống', render: () => <AuditModule /> },
];
const HOME_KEY = 'tong-quan';
const GROUPS = ['Quản lý', 'Nội dung website', 'Hệ thống'];
const TAB_KEYS = ['tong-quan', 'du-an', 'giay-to'];

/** Số nhà đầu tư mới, giữ qua các lần đổi mục (khung được dựng lại mỗi lần điều hướng). */
let freshLeads = 0;

export function moduleHref(key: string): string {
  return key === HOME_KEY ? '/admin' : '/admin/' + key;
}

export function isModuleKey(key: string): boolean {
  return MODULES.some((module) => module.key === key);
}

interface ShellProps {
  moduleKey: string;
  query: Record<string, string>;
  user: PublicUser | null;
}

/** Vị trí cuộn của menu trái — giữ qua các lần đổi phân hệ (khung được dựng lại mỗi lần điều hướng). */
let navScrollTop = 0;

/**
 * Trên điện thoại, bảng dữ liệu hiện thành từng thẻ: mỗi ô cần biết tên cột của nó.
 * Gắn data-label = tiêu đề cột cho mọi ô (kể cả dòng thêm sau khi tải thêm / lọc). Bảng có class tbl-keep giữ dạng bảng.
 */
function labelTableCells(root: HTMLElement) {
  root.querySelectorAll('table.tbl:not(.tbl-keep)').forEach((table: any) => {
    const headRow = table.querySelector(':scope > thead > tr:last-child');
    if (!headRow) return;
    const heads = Array.from(headRow.children).map((th: any) => (th.textContent || '').trim());
    table.querySelectorAll(':scope > tbody > tr').forEach((tr: any) => {
      let index = 0;
      for (const td of Array.from(tr.children) as any[]) {
        const span = td.colSpan || 1;
        const label = span > 1 ? '' : heads[index] || '';
        if (td.getAttribute('data-label') !== label) td.setAttribute('data-label', label);
        index += span;
      }
    });
  });
}

export function AdminShell({ moduleKey, query, user }: ShellProps) {
  // Chỉ hiện phân hệ mà chức vụ được xem. Mở thẳng link của phân hệ không có quyền → báo rõ.
  const visible = MODULES.filter((module) => canRead(module.perm));
  const requestedKey = isModuleKey(moduleKey) ? moduleKey : HOME_KEY;
  const requested = MODULES.find((module) => module.key === requestedKey) as ModuleDef;
  const allowed = canRead(requested.perm);
  const current = allowed ? requested : visible[0] || MODULES[0];
  const currentKey = current.key;
  const readOnly = allowed && permissionOf(current.perm) === 'r';
  const roleLabel = getSession().roleLabel || '';
  const navRef = React.useRef<HTMLDivElement | null>(null);
  const bodyRef = React.useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [passwordOpen, setPasswordOpen] = React.useState(false);
  const [fresh, setFresh] = React.useState(freshLeads);
  const onFresh = (count: number) => { freshLeads = count; setFresh(count); };

  // Ngăn kéo menu (điện thoại): đóng khi đổi phân hệ, bấm Esc; khoá cuộn trang phía sau khi đang mở.
  React.useEffect(() => { setMenuOpen(false); }, [currentKey]);
  React.useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('adm-lock');
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('adm-lock'); };
  }, [menuOpen]);

  // Gắn tên cột cho các ô bảng (dạng thẻ trên điện thoại), theo dõi cả các dòng được vẽ thêm.
  React.useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    let frame = 0;
    const run = () => { frame = 0; labelTableCells(body); };
    run();
    const observer = new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(run); });
    observer.observe(body, { childList: true, subtree: true });
    return () => { observer.disconnect(); if (frame) cancelAnimationFrame(frame); };
  }, [currentKey]);

  const main = visible.filter((module) => TAB_KEYS.includes(module.key));
  const tabs = main.length ? main : visible.slice(0, 3);
  const tabActive = tabs.some((module) => module.key === currentKey);

  // Khôi phục vị trí cuộn menu, rồi chỉ cuộn thêm nếu mục đang chọn bị khuất.
  React.useLayoutEffect(() => {
    const wrap = navRef.current;
    if (!wrap) return;
    wrap.scrollTop = navScrollTop;
    const active = wrap.querySelector('a.active') as HTMLElement | null;
    if (active) {
      const top = active.offsetTop - wrap.offsetTop;
      if (top < wrap.scrollTop || top + active.offsetHeight > wrap.scrollTop + wrap.clientHeight) {
        wrap.scrollTop = Math.max(0, top - wrap.clientHeight / 2);
        navScrollTop = wrap.scrollTop;
      }
    }
  }, [currentKey]);

  const onLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className={'adm-shell' + (menuOpen ? ' menu-open' : '')}>
      <aside className="adm-side" id="adm-side" aria-label="Menu quản trị">
        <div className="adm-brand">
          <BrandMark size={30} tile />
          <div>
            <b>{BRAND.name}</b>
            <span>Admin console</span>
          </div>
          <button type="button" className="adm-side-close" aria-label="Đóng menu" onClick={() => setMenuOpen(false)}>
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="adm-nav-wrap" ref={navRef} onScroll={(event: any) => { navScrollTop = event.currentTarget.scrollTop; }}>
          {GROUPS.map((group) => {
            const items = visible.filter((module) => module.group === group);
            if (!items.length) return null;
            return (
              <React.Fragment key={group}>
                <div className="adm-nav-label">{group}</div>
                <nav className="adm-nav">
                  {items.map((module) => (
                    <a
                      key={module.key}
                      id={'nav-' + module.key}
                      href={moduleHref(module.key)}
                      className={module.key === currentKey ? 'active' : undefined}
                    >
                      <Icon name={module.icon} size={17} />
                      <span>{module.label}</span>
                      {module.key === 'nha-dau-tu' && fresh ? <em className="adm-nav-badge" title={fresh + ' người mới, chưa liên hệ'}>{fresh}</em> : null}
                    </a>
                  ))}
                </nav>
              </React.Fragment>
            );
          })}
        </div>

        <div className="adm-side-foot">
          <a href="/" target="_blank" rel="noopener">
            <Icon name="external-link" size={15} /> Xem website
          </a>
          <button type="button" id="admin-password" onClick={() => { setMenuOpen(false); setPasswordOpen(true); }}>
            <Icon name="key-round" size={15} /> Đổi mật khẩu
          </button>
          <button type="button" id="admin-logout" onClick={onLogout}>
            <Icon name="log-out" size={15} /> Đăng xuất
          </button>
        </div>
      </aside>
      <div className="adm-scrim" aria-hidden="true" onClick={() => setMenuOpen(false)} />

      <div className="adm-main">
        <header className="adm-top">
          <div className="adm-top-title">
            <button
              type="button"
              className="adm-menu-btn"
              id="adm-menu-btn"
              aria-label="Mở menu"
              aria-controls="adm-side"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Icon name="menu" size={20} />
            </button>
            <div>
            <h1>{current.label}</h1>
            <div className="crumb">
              {current.group}
            </div>
            </div>
          </div>
          <div className="adm-toolbar">
            <a className="btn btn-ghost btn-sm adm-top-store" href="/" target="_blank" rel="noopener">
              <Icon name="external-link" size={14} /> Xem website
            </a>
            <NotificationBell />
            {user ? (
              <span className="adm-me" id="adm-me">
                <UserAvatar name={user.name} />
                <span><b>{user.name}</b><small>{roleLabel || 'Quản trị'}</small></span>
              </span>
            ) : null}
          </div>
        </header>

        <div className={'adm-body' + (readOnly ? ' adm-ro' : '')} id={'view-' + current.key} ref={bodyRef}>
          {!allowed ? (
            <div className="adm-readonly" role="alert" id="adm-denied">
              <Icon name="lock" size={14} /> Tài khoản của bạn không có quyền truy cập mục này. Đang hiển thị “{current.label}”.
            </div>
          ) : readOnly ? (
            <div className="adm-readonly" id="adm-readonly">
              <Icon name="eye" size={14} /> Chế độ chỉ xem — chức vụ của bạn không được thay đổi dữ liệu ở mục này.
            </div>
          ) : null}
          {!visible.length ? (
            <p>Tài khoản chưa được cấp quyền nào. Vui lòng liên hệ quản trị viên.</p>
          ) : (
            current.render(query, onFresh)
          )}
        </div>
      </div>
      {passwordOpen ? <ChangePassword onClose={() => setPasswordOpen(false)} /> : null}
      {tabs.length ? (
        <nav className="adm-tabbar" aria-label="Mục chính">
          {tabs.map((module) => (
            <a key={module.key} href={moduleHref(module.key)} className={module.key === currentKey ? 'active' : undefined}>
              <Icon name={module.icon} size={20} />
              <span>{module.label}</span>
            </a>
          ))}
          <button type="button" className={!tabActive ? 'active' : undefined} onClick={() => setMenuOpen(true)} aria-controls="adm-side" aria-expanded={menuOpen}>
            <Icon name="menu" size={20} />
            <span>{!tabActive ? current.label : 'Menu'}</span>
          </button>
        </nav>
      ) : null}
    </div>
  );
}
