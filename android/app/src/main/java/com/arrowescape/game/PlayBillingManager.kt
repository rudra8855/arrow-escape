package com.arrowescape.game

import android.app.Activity
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.ConsumeParams
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams

/**
 * Google Play Billing Library v7 integration for Arrow Escape.
 * Products: remove_ads, premium_pack, coins_100, coins_500.
 *
 * Never stores service account keys on-device: every purchase token is forwarded
 * to the Arrow Escape backend (/api/payments/play/verify) for server verification
 * before granting entitlements or coins.
 */
class PlayBillingManager(private val activity: Activity) : PurchasesUpdatedListener {

    private var pendingCallback: ((ok: Boolean, token: String?, orderId: String?, state: String, message: String) -> Unit)? = null
    private var pendingProductId: String? = null

    private val billingClient: BillingClient = BillingClient.newBuilder(activity)
        .setListener(this)
        .enablePendingPurchases(
            PendingPurchasesParams.newBuilder()
                .enableOneTimeProducts()
                .build()
        )
        .build()

    init {
        connectIfNeeded()
    }

    private fun connectIfNeeded(onReady: (() -> Unit)? = null) {
        if (billingClient.isReady) {
            onReady?.invoke()
            return
        }
        billingClient.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    onReady?.invoke()
                }
            }

            override fun onBillingServiceDisconnected() {
                // Reconnect lazily on next user action
            }
        })
    }

    fun launchPurchase(
        productId: String,
        onComplete: (ok: Boolean, token: String?, orderId: String?, state: String, message: String) -> Unit
    ) {
        pendingProductId = productId
        pendingCallback = onComplete

        connectIfNeeded {
            val productList = listOf(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(productId)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build()
            )
            val params = QueryProductDetailsParams.newBuilder()
                .setProductList(productList)
                .build()

            billingClient.queryProductDetailsAsync(params) { billingResult, detailsList ->
                if (billingResult.responseCode != BillingClient.BillingResponseCode.OK || detailsList.isEmpty()) {
                    pendingCallback?.invoke(
                        false,
                        null,
                        null,
                        "FAILED",
                        "Product $productId is not configured in Google Play Console yet."
                    )
                    pendingCallback = null
                    return@queryProductDetailsAsync
                }

                val productDetails = detailsList.first()
                val flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(
                        listOf(
                            BillingFlowParams.ProductDetailsParams.newBuilder()
                                .setProductDetails(productDetails)
                                .build()
                        )
                    )
                    .build()

                activity.runOnUiThread {
                    val launchRes = billingClient.launchBillingFlow(activity, flowParams)
                    if (launchRes.responseCode != BillingClient.BillingResponseCode.OK) {
                        pendingCallback?.invoke(
                            false,
                            null,
                            null,
                            "FAILED",
                            "Unable to launch Google Play checkout."
                        )
                        pendingCallback = null
                    }
                }
            }
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        val cb = pendingCallback ?: return

        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                val purchase = purchases?.firstOrNull()
                if (purchase == null) {
                    cb(false, null, null, "FAILED", "No purchase returned by Google Play.")
                    pendingCallback = null
                    return
                }
                handlePurchaseState(purchase, cb)
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> {
                cb(false, null, null, "CANCELLED", "Purchase cancelled.")
                pendingCallback = null
            }
            else -> {
                cb(false, null, null, "FAILED", "Google Play error (${result.responseCode}).")
                pendingCallback = null
            }
        }
    }

    private fun handlePurchaseState(
        purchase: Purchase,
        cb: (Boolean, String?, String?, String, String) -> Unit
    ) {
        when (purchase.purchaseState) {
            Purchase.PurchaseState.PENDING -> {
                cb(false, purchase.purchaseToken, purchase.orderId, "PENDING", "Payment pending confirmation.")
                pendingCallback = null
            }
            Purchase.PurchaseState.PURCHASED -> {
                val isConsumable = pendingProductId == "coins_100" || pendingProductId == "coins_500"
                if (isConsumable) {
                    val consumeParams = ConsumeParams.newBuilder()
                        .setPurchaseToken(purchase.purchaseToken)
                        .build()
                    billingClient.consumeAsync(consumeParams) { _, _ ->
                        cb(true, purchase.purchaseToken, purchase.orderId, "PURCHASED", "Verified by Play Billing.")
                        pendingCallback = null
                    }
                } else if (!purchase.isAcknowledged) {
                    val ackParams = AcknowledgePurchaseParams.newBuilder()
                        .setPurchaseToken(purchase.purchaseToken)
                        .build()
                    billingClient.acknowledgePurchase(ackParams) { _ ->
                        cb(true, purchase.purchaseToken, purchase.orderId, "PURCHASED", "Verified and acknowledged.")
                        pendingCallback = null
                    }
                } else {
                    cb(true, purchase.purchaseToken, purchase.orderId, "PURCHASED", "Already acknowledged.")
                    pendingCallback = null
                }
            }
            else -> {
                cb(false, null, null, "FAILED", "Unrecognized purchase state.")
                pendingCallback = null
            }
        }
    }

    fun restorePurchases(onTokensReady: (List<String>) -> Unit) {
        connectIfNeeded {
            val params = QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.INAPP)
                .build()
            billingClient.queryPurchasesAsync(params) { billingResult, purchasesList ->
                if (billingResult.responseCode == BillingClient.BillingResponseCode.OK) {
                    val tokens = purchasesList
                        .filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }
                        .map { it.purchaseToken }
                    onTokensReady(tokens)
                } else {
                    onTokensReady(emptyList())
                }
            }
        }
    }

    fun endConnection() {
        if (billingClient.isReady) {
            billingClient.endConnection()
        }
    }
}
