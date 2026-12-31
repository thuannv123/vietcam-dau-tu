import { initials } from '../lib/format.ts';

/** Chữ cái đầu tên người đang đăng nhập. */
export function UserAvatar({ name, size = 34 }: { name: string; size?: number }) {
  return <span className="u-avatar u-avatar-txt" style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }} aria-hidden="true">{initials(name)}</span>;
}
