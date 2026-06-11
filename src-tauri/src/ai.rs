use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use std::path::Path;

pub const DEFAULT_GEMINI_MODEL: &str = "gemini-2.5-flash";

const FALLBACK_MODELS: &[&str] = &[
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash-lite",
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite-preview",
];

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ScannedLineItem {
    pub item_name: String,
    pub original_item_name: String,
    pub amount: f64,
    pub category: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ScanResult {
    pub vendor: String,
    pub date: String,
    pub currency: String,
    pub payment_method: String,
    pub source_language: String,
    pub items: Vec<ScannedLineItem>,
}

fn mime_for_path(path: &Path) -> Option<&'static str> {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .as_deref()
    {
        Some("jpg" | "jpeg") => Some("image/jpeg"),
        Some("png") => Some("image/png"),
        Some("webp") => Some("image/webp"),
        Some("gif") => Some("image/gif"),
        Some("pdf") => Some("application/pdf"),
        _ => None,
    }
}

fn model_chain(preferred: &str) -> Vec<String> {
    let preferred = preferred.trim();
    let env_model = std::env::var("GEMINI_MODEL").unwrap_or_default();
    let primary = if preferred.is_empty() {
        if env_model.trim().is_empty() {
            DEFAULT_GEMINI_MODEL.to_string()
        } else {
            env_model.trim().to_string()
        }
    } else {
        preferred.to_string()
    };

    let mut chain = vec![primary];
    for model in FALLBACK_MODELS {
        if !chain.iter().any(|m| m == model) {
            chain.push((*model).to_string());
        }
    }
    chain
}

fn is_quota_or_rate_error(status: reqwest::StatusCode, message: &str) -> bool {
    let lower = message.to_lowercase();
    status.as_u16() == 429
        || lower.contains("quota")
        || lower.contains("rate limit")
        || lower.contains("resource exhausted")
        || lower.contains("limit: 0")
}

fn is_retryable_server_error(status: reqwest::StatusCode, message: &str) -> bool {
    status.as_u16() == 503 || message.to_lowercase().contains("overloaded")
}

pub async fn scan_receipt_file(
    path: &str,
    api_key: &str,
    preferred_model: &str,
) -> Result<ScanResult, String> {
    let api_key = api_key.trim();
    if api_key.is_empty() {
        return Err(
            "Gemini API key is missing. Add it in Settings to scan receipts.".to_string(),
        );
    }

    let file_path = Path::new(path);
    let mime = mime_for_path(file_path)
        .ok_or_else(|| "Unsupported file type. Use JPG, PNG, WEBP, or PDF.".to_string())?;

    let bytes = std::fs::read(file_path).map_err(|e| e.to_string())?;
    if bytes.is_empty() {
        return Err("The selected file is empty.".to_string());
    }

    let encoded = STANDARD.encode(bytes);
    let models = model_chain(preferred_model);
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(120))
        .build()
        .map_err(|e| e.to_string())?;

    let mut failures: Vec<String> = Vec::new();

    for model in models {
        match try_scan_with_model(&client, api_key, &model, mime, &encoded).await {
            Ok(result) => return Ok(result),
            Err(err) => {
                let retryable = err.retryable;
                failures.push(format!("{model}: {}", err.message));
                if !retryable {
                    return Err(err.message);
                }
            }
        }
    }

    Err(format!(
        "All Gemini models are unavailable right now (quota or rate limit).\n\n\
         Tried: {}\n\n\
         Fix: open Google AI Studio, check your API key billing/quota, or wait a minute and retry.\n\
         In Settings, set AI model to gemini-2.5-flash-lite if your free tier is tight.",
        failures.join("; ")
    ))
}

struct ModelError {
    message: String,
    retryable: bool,
}

async fn try_scan_with_model(
    client: &reqwest::Client,
    api_key: &str,
    model: &str,
    mime: &str,
    encoded: &str,
) -> Result<ScanResult, ModelError> {
    let prompt = r#"You are a receipt accounting assistant for athletes.

Analyze the attached receipt (any language, any country). Extract EVERY individual line item purchased — not just the receipt total.

Return JSON:
- vendor: shop name (English if possible)
- date: YYYY-MM-DD
- currency: 3-letter ISO code
- payment_method: Cash, Card, Bank Transfer, Grant, Sponsor, or Other
- source_language: detected language name
- items: array of EACH purchased line with:
  - item_name: English description of the product/service
  - original_item_name: original language text for that line
  - amount: price for that line only (number)
  - category: travel, equipment, medical, nutrition, grant, sponsor, or other

Rules:
- List every visible line item separately (food items, products, fees, etc.)
- If only a total is visible with no line breakdown, create one item named after the purchase
- Do not skip small items
- amounts must be numbers"#;

    let body = serde_json::json!({
        "contents": [{
            "parts": [
                { "text": prompt },
                {
                    "inline_data": {
                        "mime_type": mime,
                        "data": encoded
                    }
                }
            ]
        }],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.1
        }
    });

    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent?key={}",
        model, api_key
    );

    let response = client
        .post(&url)
        .json(&body)
        .send()
        .await
        .map_err(|e| ModelError {
            message: format!("Network error calling Gemini: {e}"),
            retryable: false,
        })?;

    let status = response.status();
    let payload: serde_json::Value = response.json().await.map_err(|e| ModelError {
        message: format!("Invalid response from Gemini: {e}"),
        retryable: false,
    })?;

    if !status.is_success() {
        let message = payload["error"]["message"]
            .as_str()
            .unwrap_or("Unknown Gemini API error");
        let retryable = is_quota_or_rate_error(status, message)
            || is_retryable_server_error(status, message);
        return Err(ModelError {
            message: format!("Gemini ({model}): {message}"),
            retryable,
        });
    }

    let text = payload["candidates"][0]["content"]["parts"][0]["text"]
        .as_str()
        .ok_or_else(|| ModelError {
            message: format!("Gemini ({model}) returned no content. Try a clearer photo."),
            retryable: false,
        })?;

    let mut result: ScanResult = serde_json::from_str(text).map_err(|e| ModelError {
        message: format!("Could not parse AI response from {model}: {e}"),
        retryable: false,
    })?;

    result.vendor = result.vendor.trim().to_string();
    result.payment_method = normalize_payment_method(&result.payment_method);
    result.currency = result.currency.to_uppercase();
    if result.date.len() > 10 {
        result.date = result.date.chars().take(10).collect();
    }

    for item in &mut result.items {
        item.item_name = item.item_name.trim().to_string();
        item.original_item_name = item.original_item_name.trim().to_string();
        item.category = normalize_category(&item.category);
    }

    if result.items.is_empty() {
        return Err(ModelError {
            message: format!("Gemini ({model}) found no line items on this receipt."),
            retryable: false,
        });
    }

    Ok(result)
}

fn normalize_category(value: &str) -> String {
    match value.trim().to_lowercase().as_str() {
        "travel" => "travel",
        "equipment" => "equipment",
        "medical" => "medical",
        "nutrition" => "nutrition",
        "grant" => "grant",
        "sponsor" => "sponsor",
        _ => "other",
    }
    .to_string()
}

fn normalize_payment_method(value: &str) -> String {
    let lower = value.trim().to_lowercase();
    if lower.contains("cash") {
        "Cash".to_string()
    } else if lower.contains("card") || lower.contains("visa") || lower.contains("master") {
        "Card".to_string()
    } else if lower.contains("bank") || lower.contains("transfer") {
        "Bank Transfer".to_string()
    } else if lower.contains("grant") {
        "Grant".to_string()
    } else if lower.contains("sponsor") {
        "Sponsor".to_string()
    } else {
        "Other".to_string()
    }
}
