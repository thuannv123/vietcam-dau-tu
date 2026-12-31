// Entry website Việt Cam Đầu Tư. Nạp bởi invest.html (server/invest-page.js chọn trang theo tên miền).
import { interceptLinks } from '../lib/router.ts';
import { InvestApp } from './app.tsx';

interceptLinks((path) => path !== '/admin' && !path.startsWith('/admin/'));

const container = document.getElementById('root');
if (container) ReactDOM.createRoot(container).render(<InvestApp />);
