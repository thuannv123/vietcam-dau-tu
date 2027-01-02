// Database: tạo bảng và nạp nội dung ban đầu. Chạy tự động ở yêu cầu đầu tiên, mỗi migration chỉ chạy một lần.
// Đổi cấu trúc: THÊM một mục mới vào cuối MIGRATIONS, không sửa mục đã chạy trên production.
import { ensurePlatformTables } from '../platform/services.js';
import { CUSTOMER_ROLES, MODULE_KEYS, ROLE_LABELS, STAFF_ROLES, permissionsFor } from './roles.js';
import { SEED, SEED_CAN_THO, SEED_MIC } from './seed.js';

let _migratePromise = null;

const NOW = 'CAST(EXTRACT(EPOCH FROM now()) AS INTEGER)';
const literal = (value) => (value === null || value === undefined ? 'NULL' : typeof value === 'number' ? String(value) : "'" + String(value).replace(/'/g, "''") + "'");

const MIGRATIONS = [
  { id: 1, sql: accountsSql() },
  { id: 2, sql: investSql() },
  { id: 3, sql: seedSql(SEED_MIC) },
  { id: 4, sql: seedSql(SEED_CAN_THO) },
];

function accountsSql() {
  const roles = [...STAFF_ROLES, ...CUSTOMER_ROLES].map((key, i) => `(${literal(key)}, ${literal(ROLE_LABELS[key])}, '${STAFF_ROLES.includes(key) ? 'staff' : 'customer'}', 1, ${i})`);
  const perms = STAFF_ROLES.flatMap((key) => MODULE_KEYS.filter((m) => permissionsFor(key)[m]).map((m) => `(${literal(key)}, ${literal(m)}, '${permissionsFor(key)[m]}')`));
  return `CREATE TABLE IF NOT EXISTS app_users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL DEFAULT 'customer',
      status TEXT NOT NULL DEFAULT 'active',
      failed_logins INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0,
      last_login_at INTEGER,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
      audience TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      last_used_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      revoked_at INTEGER,
      revoked_reason TEXT,
      ip TEXT,
      user_agent TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id, revoked_at);
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES user_sessions(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      used_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_refresh_session ON refresh_tokens(session_id);
    CREATE TABLE IF NOT EXISTS roles (
      key TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('staff', 'customer')),
      description TEXT,
      is_system INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 100,
      created_at INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS role_permissions (
      role_key TEXT NOT NULL REFERENCES roles(key) ON DELETE CASCADE,
      module_key TEXT NOT NULL,
      level TEXT NOT NULL CHECK (level IN ('r', 'w')),
      PRIMARY KEY (role_key, module_key)
    );
    CREATE TABLE IF NOT EXISTS user_roles (
      user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
      role_key TEXT NOT NULL REFERENCES roles(key) ON DELETE RESTRICT,
      granted_by TEXT,
      granted_at INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, role_key)
    );
    CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role_key);
    INSERT INTO roles (key, label, kind, is_system, sort_order) VALUES ${roles.join(', ')} ON CONFLICT (key) DO NOTHING;
    INSERT INTO role_permissions (role_key, module_key, level) VALUES ${perms.join(', ')} ON CONFLICT DO NOTHING;
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_email TEXT,
      actor_role TEXT,
      module TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT,
      summary TEXT NOT NULL,
      detail TEXT,
      ip TEXT,
      status INTEGER NOT NULL DEFAULT 200,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs (actor_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_module ON audit_logs (module, created_at DESC);
    CREATE OR REPLACE FUNCTION audit_logs_readonly() RETURNS trigger AS $fn$
      BEGIN RAISE EXCEPTION 'audit_logs là nhật ký chỉ-thêm, không được sửa hoặc xoá'; END
    $fn$ LANGUAGE plpgsql;
    DROP TRIGGER IF EXISTS audit_logs_no_change ON audit_logs;
    CREATE TRIGGER audit_logs_no_change BEFORE UPDATE OR DELETE ON audit_logs
      FOR EACH ROW EXECUTE FUNCTION audit_logs_readonly();
    CREATE TABLE IF NOT EXISTS admin_notifications (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        module TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT,
        link TEXT,
        ref TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_admin_notif_created ON admin_notifications (created_at DESC);
      CREATE TABLE IF NOT EXISTS admin_notification_state (
        user_id TEXT PRIMARY KEY,
        seen_at INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );`;
}

/** Nội dung có sẵn, mỗi dòng một câu INSERT. Đã có id đó thì giữ nguyên bản đang có. */
function seedSql(seed) {
  return Object.entries(seed).flatMap(([kind, items]) => items.map((item) => `INSERT INTO invest_${kind} (${Object.keys(item).join(', ')}, created_at, updated_at) VALUES (${Object.values(item).map(literal).join(', ')}, ${NOW}, ${NOW}) ON CONFLICT DO NOTHING;`)).join('\n');
}

function investSql() {
  return `CREATE TABLE IF NOT EXISTS invest_projects (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        phase TEXT NOT NULL,
        location TEXT, summary TEXT, body TEXT, cover TEXT,
        gallery TEXT NOT NULL DEFAULT '[]',
        facts TEXT NOT NULL DEFAULT '[]',
        milestones TEXT NOT NULL DEFAULT '[]',
        progress INTEGER CHECK (progress BETWEEN 0 AND 100),
        calling INTEGER NOT NULL DEFAULT 0,
        offer TEXT,
        published INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS invest_partners (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        field TEXT, role TEXT, logo TEXT, link TEXT,
        published INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS invest_leads (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT, company TEXT,
        investor_type TEXT NOT NULL,
        project_id TEXT, project_title TEXT,
        message TEXT,
        status TEXT NOT NULL DEFAULT 'new',
        note TEXT, updated_by TEXT,
        consent_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS invest_docs (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        kind TEXT, category TEXT NOT NULL, issuer TEXT, issued_on TEXT, summary TEXT,
        pages TEXT NOT NULL DEFAULT '[]',
        partner_id TEXT, project_id TEXT,
        published INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS invest_news (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        summary TEXT, body TEXT, cover TEXT,
        posted_on TEXT NOT NULL,
        published INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_invest_leads_created ON invest_leads(created_at DESC);
      CREATE TABLE IF NOT EXISTS invest_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_by TEXT, updated_at INTEGER NOT NULL);
      ${seedSql(SEED)}`;
}

export async function migrate(env) {
  // Các yêu cầu đến cùng lúc khi vừa khởi động dùng chung một lần chạy.
  if (!_migratePromise) {
    _migratePromise = runMigrations(env).catch((error) => {
      _migratePromise = null;
      throw error;
    });
  }
  return _migratePromise;
}

async function runMigrations(env) {
  // Chốt an toàn: web gạo có bảng trùng tên (_migrations, app_users, roles…). Dán nhầm DATABASE_URL của web gạo thì dừng.
  const shop = await env.DB.prepare("SELECT 1 AS x FROM pg_tables WHERE schemaname = current_schema() AND tablename = 'products'").first();
  if (shop) throw new Error('DATABASE_URL đang trỏ vào dữ liệu của web gạo. Dùng tài khoản web_dautu, xem README.');

  await env.DB.exec(
    'CREATE TABLE IF NOT EXISTS _migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)',
  );
  const { results } = await env.DB.prepare('SELECT version FROM _migrations').all();
  const done = new Set((results || []).map((r) => Number(r.version)));

  if (env._sql && MIGRATIONS.some((m) => !done.has(m.id))) await ensurePlatformTables(env._sql);

  for (const migration of MIGRATIONS) {
    if (done.has(migration.id)) continue;
    try {
      await env.DB.exec(migration.sql);
    } catch (e) {
      const msg = String((e && e.message) || '');
      if (!/already exists|duplicate column name|UNIQUE constraint failed/i.test(msg)) throw e;
    }
    await env.DB.prepare('INSERT INTO _migrations (version, applied_at) VALUES (?,?) ON CONFLICT (version) DO NOTHING')
      .bind(migration.id, Math.floor(Date.now() / 1000))
      .run();
  }

  // Chỉ xét schema của website này (current_schema): dùng chung project với web gạo thì không chạm bảng của web gạo.
  // Supabase mở mọi bảng trong schema public qua REST API (khoá publishable là công khai).
  // Bật Row Level Security không kèm policy = chặn toàn bộ truy cập qua REST; server vẫn đọc/ghi
  // bình thường vì kết nối bằng role chủ bảng (bỏ qua RLS). Chạy mỗi lần khởi động: chỉ một câu,
  // và tự bao cả bảng do migration mới tạo ra.
  await env.DB.exec(`DO $$
    DECLARE t record;
    BEGIN
      FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND NOT rowsecurity LOOP
        EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY', current_schema(), t.tablename);
      END LOOP;
    END $$`);
}
