pub mod market;
pub mod quotes;
pub mod screener;

use std::future::Future;
use std::time::Duration;
use rust_decimal::prelude::ToPrimitive;
use yfinance_rs::{
    CacheEndpoint, Decimal, Money, NonNegativeDecimal, Price, PriceAmount, QuantityAmount,
    Ratio, RetryConfig, YfClient,
};

/// 零堆分配数值转换 trait，替代 `val.to_string().parse::<f64>()`
pub trait ToF64 {
    fn to_f64_fast(&self) -> Option<f64>;
}

impl ToF64 for Decimal {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        ToPrimitive::to_f64(self)
    }
}

impl ToF64 for Money {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        ToPrimitive::to_f64(&self.amount())
    }
}

impl ToF64 for Price {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        ToPrimitive::to_f64(&self.amount())
    }
}

impl ToF64 for PriceAmount {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        ToPrimitive::to_f64(self.as_decimal())
    }
}

impl ToF64 for QuantityAmount {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        ToPrimitive::to_f64(self.as_decimal())
    }
}

impl ToF64 for NonNegativeDecimal {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        ToPrimitive::to_f64(self.as_decimal())
    }
}

impl ToF64 for Ratio {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        ToPrimitive::to_f64(self.as_decimal())
    }
}

impl ToF64 for f64 {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        if self.is_finite() { Some(*self) } else { None }
    }
}

impl ToF64 for f32 {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        let v = f64::from(*self);
        if v.is_finite() { Some(v) } else { None }
    }
}

impl ToF64 for i64 {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        Some(*self as f64)
    }
}

impl ToF64 for u64 {
    #[inline]
    fn to_f64_fast(&self) -> Option<f64> {
        Some(*self as f64)
    }
}

#[inline]
pub fn to_f64<T: ToF64 + ?Sized>(val: &T) -> Option<f64> {
    val.to_f64_fast()
}

/// 为并行子请求提供统一 8 秒超时保护，避免单个次要接口拖死整组 tokio::join!
pub async fn with_timeout<T, E, F>(fut: F) -> Option<T>
where
    F: Future<Output = Result<T, E>>,
{
    tokio::time::timeout(Duration::from_secs(8), fut)
        .await
        .ok()
        .and_then(|r| r.ok())
}

/// 构建带内存响应缓存与合理重试上限的共享 YfClient，避免重复拉取与 429 长时间阻塞
pub fn build_yf_client() -> YfClient {
    let retry_cfg = RetryConfig {
        max_retries: 2,
        ..RetryConfig::default()
    };

    #[cfg_attr(not(target_os = "android"), allow(unused_mut))]
    let mut builder = YfClient::builder()
        .timeout(Duration::from_secs(15))
        .retry_config(retry_cfg)
        .cache_ttl_for(CacheEndpoint::Quote, Duration::from_secs(10))
        .cache_ttl_for(CacheEndpoint::Chart, Duration::from_secs(60))
        .cache_ttl_for(CacheEndpoint::Options, Duration::from_secs(45))
        .cache_ttl_for(CacheEndpoint::QuoteSummary, Duration::from_secs(300))
        .cache_ttl_for(CacheEndpoint::Fundamentals, Duration::from_secs(600));

    // Android 端 rustls-native-certs 无法可靠加载系统 CA，强制仅使用内置 webpki-roots
    #[cfg(target_os = "android")]
    if let Ok(http_client) = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .connect_timeout(Duration::from_secs(10))
        .tls_built_in_webpki_certs(true)
        .tls_built_in_native_certs(false)
        .build()
    {
        builder = builder.custom_client(http_client);
    }

    builder.build().unwrap_or_else(|_| YfClient::default())
}
