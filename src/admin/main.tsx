// Entry của trang quản trị (/admin). Nạp bởi admin.html — website không tải file này.

import { toast } from '../features/toast/store.ts';
import { interceptLinks } from '../lib/router.ts';
import { AdminApp } from './app.tsx';

window.addEventListener('error', (event: any) => {
  toast('Có lỗi xảy ra: ' + (event.message || 'không xác định'), 'err');
});

// Link trong /admin chuyển trang không tải lại; link ra website tải trang bình thường.
interceptLinks((path) => path === '/admin' || path.startsWith('/admin/'));

const container = document.getElementById('root');
if (container) ReactDOM.createRoot(container).render(<AdminApp />);
