package app.beltquest

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.WindowInsets
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import java.io.IOException

/** Shows the Belt Quest web game, bundled inside the APK, and adds Android sharing. */
class MainActivity : Activity() {
    private lateinit var web: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this).apply { setBackgroundColor(Color.parseColor("#120D2B")) }
        val frame = FrameLayout(this)
        frame.addView(web)
        // Keep clear of the status bar, navigation bar and keyboard.
        frame.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime() or WindowInsets.Type.displayCutout())
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                WindowInsets.CONSUMED
            } else insets
        }
        setContentView(frame)

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
        }
        web.addJavascriptInterface(Host(), "AndroidHost")
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                if (request.url.host == HOST) bundled(request.url.path.orEmpty().removePrefix("/")) else null

            // Nothing but the game itself is ever opened inside the app.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.url.host != HOST
        }
        web.loadUrl("https://$HOST/index.html")
    }

    private fun bundled(path: String): WebResourceResponse {
        val type = when (path.substringAfterLast('.')) {
            "html" -> "text/html"
            "css" -> "text/css"
            "js" -> "text/javascript"
            else -> "text/plain"
        }
        return try {
            WebResourceResponse(type, "utf-8", assets.open(path))
        } catch (e: IOException) {
            WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), null)
        }
    }

    /** Called from the page. */
    private inner class Host {
        @JavascriptInterface
        fun share(text: String) {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            runOnUiThread { startActivity(Intent.createChooser(send, "Share result")) }
        }

        /** Days on which the widget's question was answered. */
        @JavascriptInterface
        fun widgetDays(): String = DailyWidget.prefs(this@MainActivity).getStringSet("days", emptySet()).orEmpty().joinToString(",")

        /** Days played in the game, merged with the widget's, for the streak widget. */
        @JavascriptInterface
        fun syncDays(days: String) {
            val prefs = DailyWidget.prefs(this@MainActivity)
            val all = prefs.getStringSet("days", emptySet()).orEmpty() + days.split(",").filter { it.isNotBlank() }
            prefs.edit().putStringSet("days", all.sorted().takeLast(400).toSet()).apply()
            StreakWidget.draw(this@MainActivity)
        }
    }

    override fun onResume() {
        super.onResume()
        web.evaluateJavascript("window.appResume && window.appResume()", null)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("window.appBack ? window.appBack() : false") { handled ->
            if (handled != "true") moveTaskToBack(true)
        }
    }

    private companion object {
        const val HOST = "appassets.androidplatform.net"
    }
}
