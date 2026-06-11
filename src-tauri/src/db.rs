use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LineItem {
    pub id: i64,
    pub scan_id: i64,
    pub date: String,
    pub vendor: String,
    pub item_name: String,
    pub original_item_name: String,
    pub amount: f64,
    pub currency: String,
    pub category: String,
    pub payment_method: String,
    pub source_language: String,
    pub image_path: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct LineItemInput {
    pub date: String,
    pub vendor: String,
    pub item_name: String,
    pub original_item_name: Option<String>,
    pub amount: f64,
    pub currency: String,
    pub category: String,
    pub payment_method: String,
    pub source_language: Option<String>,
    pub image_path: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ScanSaveInput {
    pub scan_id: Option<i64>,
    pub date: String,
    pub vendor: String,
    pub currency: String,
    pub payment_method: String,
    pub source_language: Option<String>,
    pub image_path: Option<String>,
    pub items: Vec<LineItemInput>,
}

#[derive(Debug, Deserialize, Clone, Default)]
pub struct ItemFilters {
    pub search: Option<String>,
    pub category: Option<String>,
    pub vendor: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct Summary {
    pub total_count: i64,
    pub totals_by_currency: Vec<CurrencyTotal>,
    pub totals_by_category: Vec<CategoryTotal>,
    pub totals_by_vendor: Vec<VendorTotal>,
}

#[derive(Debug, Serialize)]
pub struct CurrencyTotal {
    pub currency: String,
    pub total: f64,
}

#[derive(Debug, Serialize)]
pub struct CategoryTotal {
    pub category: String,
    pub currency: String,
    pub total: f64,
}

#[derive(Debug, Serialize)]
pub struct VendorTotal {
    pub vendor: String,
    pub currency: String,
    pub total: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Settings {
    pub default_currency: String,
    pub gemini_api_key: String,
    pub gemini_model: String,
    pub theme: String,
}

fn row_to_line_item(row: &rusqlite::Row<'_>) -> rusqlite::Result<LineItem> {
    Ok(LineItem {
        id: row.get(0)?,
        scan_id: row.get(1)?,
        date: row.get(2)?,
        vendor: row.get(3)?,
        item_name: row.get(4)?,
        original_item_name: row.get(5)?,
        amount: row.get(6)?,
        currency: row.get(7)?,
        category: row.get(8)?,
        payment_method: row.get(9)?,
        source_language: row.get(10)?,
        image_path: row.get(11)?,
        created_at: row.get(12)?,
    })
}

fn setting(conn: &Connection, key: &str, default: &str) -> String {
    conn.query_row(
        "SELECT value FROM settings WHERE key = ?1",
        params![key],
        |row| row.get(0),
    )
    .unwrap_or_else(|_| default.to_string())
}

fn ensure_column(conn: &Connection, table: &str, column: &str, definition: &str) {
    let exists: bool = conn
        .prepare(&format!("PRAGMA table_info({table})"))
        .and_then(|mut stmt| {
            let mut names = stmt.query_map([], |row| row.get::<_, String>(1))?;
            while let Some(row) = names.next() {
                if row? == column {
                    return Ok(true);
                }
            }
            Ok(false)
        })
        .unwrap_or(false);

    if !exists {
        let _ = conn.execute(
            &format!("ALTER TABLE {table} ADD COLUMN {column} {definition}"),
            [],
        );
    }
}

fn migrate_legacy_receipts(conn: &Connection) -> rusqlite::Result<()> {
    let legacy_exists: bool = conn
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='receipts'")?
        .exists([])?;

    if !legacy_exists {
        return Ok(());
    }

    let item_count: i64 =
        conn.query_row("SELECT COUNT(*) FROM line_items", [], |r| r.get(0))?;
    if item_count > 0 {
        return Ok(());
    }

    conn.execute_batch(
        "INSERT INTO line_items (
            scan_id, date, vendor, item_name, original_item_name, amount, currency,
            category, payment_method, source_language, image_path, created_at
        )
        SELECT
            id, date, vendor,
            CASE WHEN notes != '' THEN notes ELSE vendor END,
            original_text, amount, currency, category, payment_method,
            source_language, image_path, created_at
        FROM receipts;",
    )?;
    Ok(())
}

pub fn init_db(data_dir: &PathBuf) -> Result<Connection, rusqlite::Error> {
    std::fs::create_dir_all(data_dir.join("attachments")).ok();
    let conn = Connection::open(data_dir.join("receipts.db"))?;

    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS receipt_scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            vendor TEXT NOT NULL DEFAULT '',
            currency TEXT NOT NULL DEFAULT 'EUR',
            payment_method TEXT NOT NULL DEFAULT '',
            source_language TEXT NOT NULL DEFAULT '',
            image_path TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS line_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scan_id INTEGER NOT NULL DEFAULT 0,
            date TEXT NOT NULL,
            vendor TEXT NOT NULL DEFAULT '',
            item_name TEXT NOT NULL DEFAULT '',
            original_item_name TEXT NOT NULL DEFAULT '',
            amount REAL NOT NULL DEFAULT 0,
            currency TEXT NOT NULL DEFAULT 'EUR',
            category TEXT NOT NULL DEFAULT 'other',
            payment_method TEXT NOT NULL DEFAULT '',
            source_language TEXT NOT NULL DEFAULT '',
            image_path TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS receipts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            vendor TEXT NOT NULL DEFAULT '',
            amount REAL NOT NULL DEFAULT 0,
            currency TEXT NOT NULL DEFAULT 'EUR',
            category TEXT NOT NULL DEFAULT 'other',
            payment_method TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            image_path TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );",
    )?;

    ensure_column(&conn, "receipts", "original_text", "TEXT NOT NULL DEFAULT ''");
    ensure_column(&conn, "receipts", "source_language", "TEXT NOT NULL DEFAULT ''");

    conn.execute_batch(
        "INSERT OR IGNORE INTO settings (key, value) VALUES ('default_currency', 'EUR');
         INSERT OR IGNORE INTO settings (key, value) VALUES ('gemini_api_key', '');
         INSERT OR IGNORE INTO settings (key, value) VALUES ('gemini_model', 'gemini-2.5-flash');
         INSERT OR IGNORE INTO settings (key, value) VALUES ('theme', 'dark');",
    )?;

    if let Ok(env_key) = std::env::var("GEMINI_API_KEY") {
        if !env_key.trim().is_empty() && setting(&conn, "gemini_api_key", "").is_empty() {
            let _ = conn.execute(
                "INSERT INTO settings (key, value) VALUES ('gemini_api_key', ?1)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                params![env_key.trim()],
            );
        }
    }

    migrate_legacy_receipts(&conn)?;

    Ok(conn)
}

fn build_filter_sql(filters: &ItemFilters) -> (String, Vec<String>) {
    let mut sql = String::from(" WHERE 1=1");
    let mut binds: Vec<String> = Vec::new();

    if let Some(s) = filters.search.as_ref().filter(|v| !v.trim().is_empty()) {
        let idx = binds.len() + 1;
        sql.push_str(&format!(
            " AND (item_name LIKE ?{idx} OR vendor LIKE ?{idx} OR original_item_name LIKE ?{idx} OR payment_method LIKE ?{idx})"
        ));
        binds.push(format!("%{}%", s.trim()));
    }
    if let Some(c) = filters
        .category
        .as_ref()
        .filter(|v| !v.trim().is_empty() && *v != "all")
    {
        let idx = binds.len() + 1;
        sql.push_str(&format!(" AND category = ?{idx}"));
        binds.push(c.clone());
    }
    if let Some(v) = filters
        .vendor
        .as_ref()
        .filter(|v| !v.trim().is_empty() && *v != "all")
    {
        let idx = binds.len() + 1;
        sql.push_str(&format!(" AND vendor = ?{idx}"));
        binds.push(v.clone());
    }
    if let Some(d) = filters.date_from.as_ref().filter(|v| !v.trim().is_empty()) {
        let idx = binds.len() + 1;
        sql.push_str(&format!(" AND date >= ?{idx}"));
        binds.push(d.clone());
    }
    if let Some(d) = filters.date_to.as_ref().filter(|v| !v.trim().is_empty()) {
        let idx = binds.len() + 1;
        sql.push_str(&format!(" AND date <= ?{idx}"));
        binds.push(d.clone());
    }

    (sql, binds)
}

fn bind_params(binds: &[String]) -> Vec<&dyn rusqlite::ToSql> {
    binds
        .iter()
        .map(|s| s as &dyn rusqlite::ToSql)
        .collect()
}

pub fn list_line_items(conn: &Connection, filters: &ItemFilters) -> Result<Vec<LineItem>, rusqlite::Error> {
    let (filter_sql, binds) = build_filter_sql(filters);
    let sql = format!(
        "SELECT id, scan_id, date, vendor, item_name, original_item_name, amount, currency,
                category, payment_method, source_language, image_path, created_at
         FROM line_items{filter_sql} ORDER BY date DESC, id DESC"
    );
    let mut stmt = conn.prepare(&sql)?;
    let params = bind_params(&binds);
    let rows = stmt.query_map(params.as_slice(), row_to_line_item)?;
    rows.collect()
}

pub fn list_vendors(conn: &Connection) -> Result<Vec<String>, rusqlite::Error> {
    let mut stmt = conn.prepare(
        "SELECT DISTINCT vendor FROM line_items WHERE vendor != '' ORDER BY vendor COLLATE NOCASE",
    )?;
    let rows = stmt.query_map([], |row| row.get(0))?;
    rows.collect()
}

pub fn get_line_item(conn: &Connection, id: i64) -> Result<Option<LineItem>, rusqlite::Error> {
    conn.query_row(
        "SELECT id, scan_id, date, vendor, item_name, original_item_name, amount, currency,
                category, payment_method, source_language, image_path, created_at
         FROM line_items WHERE id = ?1",
        params![id],
        row_to_line_item,
    )
    .optional()
}

pub fn save_scan_items(conn: &Connection, input: &ScanSaveInput) -> Result<Vec<LineItem>, rusqlite::Error> {
    let scan_id = if let Some(id) = input.scan_id {
        id
    } else {
        conn.execute(
            "INSERT INTO receipt_scans (date, vendor, currency, payment_method, source_language, image_path)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                input.date,
                input.vendor,
                input.currency,
                input.payment_method,
                input.source_language.as_deref().unwrap_or(""),
                input.image_path,
            ],
        )?;
        conn.last_insert_rowid()
    };

    let mut saved = Vec::new();
    for item in &input.items {
        conn.execute(
            "INSERT INTO line_items (
                scan_id, date, vendor, item_name, original_item_name, amount, currency,
                category, payment_method, source_language, image_path
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            params![
                scan_id,
                item.date,
                item.vendor,
                item.item_name,
                item.original_item_name.as_deref().unwrap_or(""),
                item.amount,
                item.currency,
                item.category,
                item.payment_method,
                item.source_language.as_deref().unwrap_or(""),
                item.image_path.as_ref().or(input.image_path.as_ref()),
            ],
        )?;
        let id = conn.last_insert_rowid();
        if let Some(row) = get_line_item(conn, id)? {
            saved.push(row);
        }
    }
    Ok(saved)
}

pub fn update_line_item(
    conn: &Connection,
    id: i64,
    input: &LineItemInput,
) -> Result<LineItem, rusqlite::Error> {
    conn.execute(
        "UPDATE line_items SET date=?1, vendor=?2, item_name=?3, original_item_name=?4,
         amount=?5, currency=?6, category=?7, payment_method=?8, source_language=?9, image_path=?10
         WHERE id=?11",
        params![
            input.date,
            input.vendor,
            input.item_name,
            input.original_item_name.as_deref().unwrap_or(""),
            input.amount,
            input.currency,
            input.category,
            input.payment_method,
            input.source_language.as_deref().unwrap_or(""),
            input.image_path,
            id,
        ],
    )?;
    get_line_item(conn, id)?.ok_or(rusqlite::Error::QueryReturnedNoRows)
}

pub fn delete_line_item(conn: &Connection, id: i64) -> Result<(), rusqlite::Error> {
    conn.execute("DELETE FROM line_items WHERE id = ?1", params![id])?;
    Ok(())
}

#[derive(Debug, Serialize)]
pub struct ReceiptScanSummary {
    pub scan_id: i64,
    pub date: String,
    pub vendor: String,
    pub currency: String,
    pub item_count: i64,
    pub total_amount: f64,
    pub created_at: String,
}

pub fn list_scans(conn: &Connection) -> Result<Vec<ReceiptScanSummary>, rusqlite::Error> {
    let mut stmt = conn.prepare(
        "SELECT scan_id,
                MIN(date) as date,
                MIN(vendor) as vendor,
                MIN(currency) as currency,
                COUNT(*) as item_count,
                ROUND(SUM(amount), 2) as total_amount,
                MAX(created_at) as created_at
         FROM line_items
         GROUP BY scan_id
         ORDER BY created_at DESC",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(ReceiptScanSummary {
            scan_id: row.get(0)?,
            date: row.get(1)?,
            vendor: row.get(2)?,
            currency: row.get(3)?,
            item_count: row.get(4)?,
            total_amount: row.get(5)?,
            created_at: row.get(6)?,
        })
    })?;
    rows.collect()
}

pub fn delete_scan(conn: &Connection, scan_id: i64) -> Result<i64, rusqlite::Error> {
    let deleted = conn.execute("DELETE FROM line_items WHERE scan_id = ?1", params![scan_id])?;
    let _ = conn.execute("DELETE FROM receipt_scans WHERE id = ?1", params![scan_id]);
    Ok(deleted as i64)
}

pub fn get_summary(conn: &Connection, filters: &ItemFilters) -> Result<Summary, rusqlite::Error> {
    let (filter_sql, binds) = build_filter_sql(filters);
    let params = bind_params(&binds);

    let count_sql = format!("SELECT COUNT(*) FROM line_items{filter_sql}");
    let mut count_stmt = conn.prepare(&count_sql)?;
    let total_count: i64 = count_stmt.query_row(params.as_slice(), |row| row.get(0))?;

    let currency_sql = format!(
        "SELECT currency, ROUND(SUM(amount), 2) FROM line_items{filter_sql} GROUP BY currency ORDER BY currency"
    );
    let mut currency_stmt = conn.prepare(&currency_sql)?;
    let totals_by_currency = currency_stmt
        .query_map(params.as_slice(), |row| {
            Ok(CurrencyTotal {
                currency: row.get(0)?,
                total: row.get(1)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let category_sql = format!(
        "SELECT category, currency, ROUND(SUM(amount), 2)
         FROM line_items{filter_sql} GROUP BY category, currency ORDER BY category, currency"
    );
    let mut category_stmt = conn.prepare(&category_sql)?;
    let totals_by_category = category_stmt
        .query_map(params.as_slice(), |row| {
            Ok(CategoryTotal {
                category: row.get(0)?,
                currency: row.get(1)?,
                total: row.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let vendor_sql = format!(
        "SELECT vendor, currency, ROUND(SUM(amount), 2)
         FROM line_items{filter_sql} GROUP BY vendor, currency ORDER BY vendor, currency"
    );
    let mut vendor_stmt = conn.prepare(&vendor_sql)?;
    let totals_by_vendor = vendor_stmt
        .query_map(params.as_slice(), |row| {
            Ok(VendorTotal {
                vendor: row.get(0)?,
                currency: row.get(1)?,
                total: row.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(Summary {
        total_count,
        totals_by_currency,
        totals_by_category,
        totals_by_vendor,
    })
}

pub fn get_settings(conn: &Connection) -> Result<Settings, rusqlite::Error> {
    let mut gemini_model = setting(conn, "gemini_model", "gemini-2.5-flash");
    if gemini_model == "gemini-2.0-flash" {
        gemini_model = "gemini-2.5-flash".to_string();
        let _ = conn.execute(
            "INSERT INTO settings (key, value) VALUES ('gemini_model', 'gemini-2.5-flash')
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            [],
        );
    }
    Ok(Settings {
        default_currency: setting(conn, "default_currency", "EUR"),
        gemini_api_key: setting(conn, "gemini_api_key", ""),
        gemini_model,
        theme: setting(conn, "theme", "dark"),
    })
}

pub fn update_settings(conn: &Connection, settings: &Settings) -> Result<Settings, rusqlite::Error> {
    let model = if settings.gemini_model.trim().is_empty()
        || settings.gemini_model == "gemini-2.0-flash"
    {
        "gemini-2.5-flash"
    } else {
        settings.gemini_model.trim()
    };
    for (key, value) in [
        ("default_currency", settings.default_currency.as_str()),
        ("gemini_api_key", settings.gemini_api_key.as_str()),
        ("gemini_model", model),
        ("theme", settings.theme.as_str()),
    ] {
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )?;
    }
    get_settings(conn)
}

pub fn export_csv(conn: &Connection, filters: &ItemFilters) -> Result<String, rusqlite::Error> {
    let items = list_line_items(conn, filters)?;
    let mut csv = String::from(
        "id,scan_id,date,shop,item_english,item_original,amount,currency,category,payment_method,language,created_at\n",
    );
    for item in items {
        csv.push_str(&format!(
            "{},{},{},{},{},{},{},{},{},{},{},{}\n",
            item.id,
            item.scan_id,
            escape_csv(&item.date),
            escape_csv(&item.vendor),
            escape_csv(&item.item_name),
            escape_csv(&item.original_item_name),
            item.amount,
            escape_csv(&item.currency),
            escape_csv(&item.category),
            escape_csv(&item.payment_method),
            escape_csv(&item.source_language),
            escape_csv(&item.created_at),
        ));
    }
    Ok(csv)
}

fn escape_csv(value: &str) -> String {
    if value.contains(',') || value.contains('"') || value.contains('\n') {
        format!("\"{}\"", value.replace('"', "\"\""))
    } else {
        value.to_string()
    }
}
