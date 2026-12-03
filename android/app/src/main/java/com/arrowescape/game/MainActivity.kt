package com.arrowescape.game

import android.annotation.SuppressLint
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.android.gms.ads.MobileAds

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var offlineOverlay: LinearLayout
    private lateinit var bannerContainer: FrameLayout
    private lateinit var adMobManager: AdMobManager
    private lateinit var playBillingManager: PlayBillingManager

    private val allowedHost: String by lazy {
        Uri.parse(BuildConfig.GAME_URL).host ?: "arrow-escape-3133.ai.studio"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        enableImmersiveMode()

        webView = findViewById(R.id.gameWebView)
        offlineOverlay = findViewById(R.id.offlineOverlay)
        bannerContainer = findViewById(R.id.adBannerContainer)
        val retryButton: Button = findViewById(R.id.retryButton)

        // Initialize Google Mobile Ads SDK & register WebView per official WebView API for Ads guide
        MobileAds.initialize(this) {}
        adMobManager = AdMobManager(this, bannerContainer)
        playBillingManager = PlayBillingManager(this)

        configureWebView()
        MobileAds.registerWebView(webView)

        retryButton.setOnClickListener {
            if (isNetworkAvailable()) {
                offlineOverlay.visibility = View.GONE
                webView.loadUrl(BuildConfig.GAME_URL)
            }
        }

        // Delegate Android Back navigation cleanly to the game first
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){ return window.__arrowEscapeLifecycle && window.__arrowEscapeLifecycle.onAndroidBack ? window.__arrowEscapeLifecycle.onAndroidBack() : false; })();"
                ) { result ->
                    val handled = result == "true"
                    if (!handled) {
                        if (webView.canGoBack()) {
                            webView.goBack()
                        } else {
                            finish()
                        }
                    }
                }
            }
        })

        if (isNetworkAvailable()) {
            webView.loadUrl(BuildConfig.GAME_URL)
        } else {
            offlineOverlay.visibility = View.VISIBLE
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW

        val nativeBridge = NativeBridge(
            activity = this,
            webView = webView,
            adMobManager = adMobManager,
            playBillingManager = playBillingManager
        )
        webView.addJavascriptInterface(nativeBridge, "ArrowEscapeNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return true
                // Keep navigation strictly within Arrow Escape origin or Firebase Auth domains
                val host = uri.host ?: return true
                return !(host == allowedHost ||
                    host.endsWith(".firebaseapp.com") ||
                    host.endsWith(".google.com") ||
                    host.endsWith(".googleapis.com"))
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    offlineOverlay.visibility = View.VISIBLE
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                if (isNetworkAvailable()) {
                    offlineOverlay.visibility = View.GONE
                }
            }
        }
    }

    private fun enableImmersiveMode() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.hide(WindowInsetsCompat.Type.statusBars())
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    private fun isNetworkAvailable(): Boolean {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    override fun onPause() {
        super.onPause()
        webView.evaluateJavascript(
            "window.__arrowEscapeLifecycle && window.__arrowEscapeLifecycle.onPause && window.__arrowEscapeLifecycle.onPause();",
            null
        )
        adMobManager.onPause()
        webView.onPause()
    }

    override fun onResume() {
        super.onResume()
        enableImmersiveMode()
        webView.onResume()
        adMobManager.onResume()
        webView.evaluateJavascript(
            "window.__arrowEscapeLifecycle && window.__arrowEscapeLifecycle.onResume && window.__arrowEscapeLifecycle.onResume();",
            null
        )
    }

    override fun onDestroy() {
        adMobManager.onDestroy()
        playBillingManager.endConnection()
        webView.destroy()
        super.onDestroy()
    }
}
