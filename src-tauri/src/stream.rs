use serde::Serialize;
use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::Mutex;
use tokio::task::JoinHandle;
use yfinance_rs::{StreamBuilder, StreamHandle, YfClient};

struct ActiveStream {
    handle: StreamHandle,
    forward_task: JoinHandle<()>,
}

pub struct QuoteStreamState {
    active: Arc<Mutex<Option<ActiveStream>>>,
}

impl Default for QuoteStreamState {
    fn default() -> Self {
        Self {
            active: Arc::new(Mutex::new(None)),
        }
    }
}

use crate::core::to_f64;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamQuotePayload {
    pub symbol: String,
    pub price: f64,
    pub ts: i64,
    pub volume: Option<u64>,
}

/// Start real-time WebSocket quote streaming for the given symbols.
/// Buffers ticks per symbol and flushes in batches every 250ms to prevent IPC flooding.
#[tauri::command]
pub async fn start_quote_stream(
    app: AppHandle,
    client: State<'_, YfClient>,
    state: State<'_, QuoteStreamState>,
    symbols: Vec<String>,
) -> Result<(), String> {
    let mut seen = std::collections::HashSet::new();
    let mut clean_syms: Vec<String> = symbols
        .into_iter()
        .map(|s| s.trim().to_uppercase())
        .filter(|s| !s.is_empty() && seen.insert(s.clone()))
        .collect();
    clean_syms.truncate(200);

    // Hold lifecycle lock across stop + start to avoid concurrent duplicate streams
    let mut guard = state.active.lock().await;
    if let Some(old) = guard.take() {
        old.forward_task.abort();
        old.handle.stop().await;
    }

    if clean_syms.is_empty() {
        return Ok(());
    }

    let (handle, mut rx) = StreamBuilder::new(client.inner())
        .symbols(clean_syms)
        .start()
        .await
        .map_err(|e| format!("启动实时行情流失败: {e}"))?;

    let forward_task = tokio::spawn(async move {
        let mut pending: HashMap<String, StreamQuotePayload> = HashMap::new();
        let mut flush_tick = tokio::time::interval(Duration::from_millis(250));
        flush_tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);

        loop {
            tokio::select! {
                maybe_update = rx.recv() => {
                    let Some(update) = maybe_update else {
                        if !pending.is_empty() {
                            let batch: Vec<StreamQuotePayload> = pending.drain().map(|(_, v)| v).collect();
                            let _ = app.emit("quote-stream-batch", batch);
                        }
                        break;
                    };
                    let Some(price) = update.price.as_ref().and_then(to_f64) else {
                        continue;
                    };
                    let symbol = update.instrument.symbol.to_string();
                    let payload = StreamQuotePayload {
                        symbol: symbol.clone(),
                        price,
                        ts: update.ts.timestamp_millis(),
                        volume: update.volume.as_ref().and_then(|v| v.to_string().parse::<u64>().ok()),
                    };
                    pending.insert(symbol, payload);
                }
                _ = flush_tick.tick() => {
                    if !pending.is_empty() {
                        let batch: Vec<StreamQuotePayload> = pending.drain().map(|(_, v)| v).collect();
                        let _ = app.emit("quote-stream-batch", batch);
                    }
                }
            }
        }
    });

    *guard = Some(ActiveStream {
        handle,
        forward_task,
    });

    Ok(())
}

/// Stop active real-time WebSocket quote streaming.
#[tauri::command]
pub async fn stop_quote_stream(state: State<'_, QuoteStreamState>) -> Result<(), String> {
    let mut guard = state.active.lock().await;
    if let Some(active) = guard.take() {
        active.forward_task.abort();
        active.handle.stop().await;
    }
    Ok(())
}
