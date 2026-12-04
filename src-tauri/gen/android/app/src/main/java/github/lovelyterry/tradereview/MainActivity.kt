package github.lovelyterry.tradereview

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject
import kotlin.math.roundToInt

class MainActivity : TauriActivity() {
  private var webViewRef: WebView? = null
  @Volatile private var safeTopDp: Int = 0
  @Volatile private var safeBottomDp: Int = 0
  @Volatile private var pendingCsvJson: String? = null

  private inner class InsetsBridge {
    @JavascriptInterface
    fun top(): Int = safeTopDp

    @JavascriptInterface
    fun bottom(): Int = safeBottomDp
  }

  private inner class CsvBridge {
    @JavascriptInterface
    fun consumePending(): String? {
      val payload = pendingCsvJson
      pendingCsvJson = null
      return payload
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    handleIncomingIntent(intent)

    val rootView = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(rootView) { _, windowInsets ->
      val insets = windowInsets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      val density = resources.displayMetrics.density.coerceAtLeast(1f)
      safeTopDp = (insets.top / density).roundToInt()
      safeBottomDp = (insets.bottom / density).roundToInt()
      injectSafeAreaCss()
      windowInsets
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    handleIncomingIntent(intent)
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webViewRef = webView
    webView.settings.setSupportZoom(false)
    webView.settings.builtInZoomControls = false
    webView.settings.displayZoomControls = false
    webView.addJavascriptInterface(InsetsBridge(), "__ANDROID_INSETS__")
    webView.addJavascriptInterface(CsvBridge(), "__ANDROID_CSV__")
    ViewCompat.requestApplyInsets(webView)
    webView.postDelayed({ injectSafeAreaCss() }, 300)
    webView.postDelayed({ injectSafeAreaCss() }, 1000)
    dispatchPendingCsvIfReady()
  }

  private fun handleIncomingIntent(intent: Intent?) {
    if (intent == null) return
    val uri: Uri? = when (intent.action) {
      Intent.ACTION_VIEW -> intent.data
      Intent.ACTION_SEND -> {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
        } else {
          @Suppress("DEPRECATION")
          intent.getParcelableExtra(Intent.EXTRA_STREAM)
        }
      }
      else -> null
    }
    if (uri == null) return

    try {
      val content = contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use {
        it.readText()
      }?.removePrefix("\uFEFF") ?: return
      if (content.isBlank()) return

      val name = resolveDisplayName(uri)
      pendingCsvJson = JSONObject()
        .put("name", name)
        .put("content", content)
        .toString()

      dispatchPendingCsvIfReady()
    } catch (_: Exception) {
      // Ignore unreadable or non-text URIs
    }
  }

  private fun resolveDisplayName(uri: Uri): String {
    try {
      contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) {
          val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          if (idx >= 0) {
            val n = cursor.getString(idx)
            if (!n.isNullOrBlank()) return n
          }
        }
      }
    } catch (_: Exception) {
      // Fallback to path segment
    }
    return uri.lastPathSegment?.substringAfterLast('/')?.ifBlank { null } ?: "import.csv"
  }

  private fun dispatchPendingCsvIfReady() {
    val wv = webViewRef ?: return
    val json = pendingCsvJson ?: return
    val js = """
      (function() {
        if (!window.__ANDROID_CSV_READY__) return false;
        var payload = $json;
        window.dispatchEvent(new CustomEvent('android-open-csv', { detail: payload }));
        return true;
      })();
    """.trimIndent()
    wv.post {
      wv.evaluateJavascript(js) { result ->
        if (result == "true") {
          pendingCsvJson = null
        }
      }
    }
  }

  private fun injectSafeAreaCss() {
    val wv = webViewRef ?: return
    val js = """
      (function() {
        var r = document.documentElement;
        if (!r) return;
        r.style.setProperty('--safe-area-top', '${safeTopDp}px');
        r.style.setProperty('--safe-area-bottom', '${safeBottomDp}px');
      })();
    """.trimIndent()
    wv.post { wv.evaluateJavascript(js, null) }
  }
}
