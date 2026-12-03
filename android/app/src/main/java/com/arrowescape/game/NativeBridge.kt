package com.arrowescape.game

import android.app.Activity
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject

/**
 * JavaScript Bridge exposed to the Arrow Escape web engine as `window.ArrowEscapeNative`.
 * All callbacks use safely serialized JSON payloads and validate callback IDs.
 */
class NativeBridge(
    private val activity: Activity,
    private val webView: WebView,
    private val adMobManager: AdMobManager,
    private val playBillingManager: PlayBillingManager
) {
    private fun isSafeCallbackId(cbId: String): Boolean {
        return Regex("^[a-zA-Z0-9_]{3,64}$").matches(cbId)
    }

    private fun invokeJsCallback(callbackId: String, payload: JSONObject) {
        if (!isSafeCallbackId(callbackId)) return
        val json = payload.toString()
        activity.runOnUiThread {
            webView.evaluateJavascript(
                "window.__arrowEscapeNativeCallbacks && window.__arrowEscapeNativeCallbacks['$callbackId'] && window.__arrowEscapeNativeCallbacks['$callbackId']($json);",
                null
            )
        }
    }

    @JavascriptInterface
    fun isNativeAndroid(): Boolean = true

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun showBanner(visible: Boolean) {
        adMobManager.setBannerVisible(visible)
    }

    @JavascriptInterface
    fun showInterstitial(callbackId: String) {
        adMobManager.showInterstitial { shown ->
            val payload = JSONObject().put("shown", shown)
            invokeJsCallback(callbackId, payload)
        }
    }

    @JavascriptInterface
    fun showRewarded(placement: String, callbackId: String) {
        adMobManager.showRewarded(placement) { granted, status, message, token ->
            val payload = JSONObject()
                .put("granted", granted)
                .put("status", status)
                .put("message", message)
            if (token != null) {
                payload.put("adProofToken", token)
            }
            invokeJsCallback(callbackId, payload)
        }
    }

    @JavascriptInterface
    fun launchPlayPurchase(productId: String, uid: String, callbackId: String) {
        playBillingManager.launchPurchase(productId) { ok, token, orderId, state, message ->
            val payload = JSONObject()
                .put("ok", ok)
                .put("purchaseState", state)
                .put("message", message)
            if (token != null) payload.put("purchaseToken", token)
            if (orderId != null) payload.put("orderId", orderId)
            invokeJsCallback(callbackId, payload)
        }
    }

    @JavascriptInterface
    fun restorePlayPurchases(uid: String, callbackId: String) {
        playBillingManager.restorePurchases { tokens ->
            val arr = JSONArray()
            tokens.forEach { arr.put(it) }
            val payload = JSONObject().put("tokens", arr)
            invokeJsCallback(callbackId, payload)
        }
    }
}
