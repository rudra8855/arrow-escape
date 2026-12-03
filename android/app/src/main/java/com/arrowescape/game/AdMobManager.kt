package com.arrowescape.game

import android.app.Activity
import android.view.View
import android.widget.FrameLayout
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback

/**
 * Manages AdMob Banner, Interstitial, and Rewarded Ads.
 * Uses official Google Test Ad Unit IDs in debug builds and BuildConfig release IDs in production.
 * Never fabricates reward callbacks when ads are unavailable or dismissed early.
 */
class AdMobManager(
    private val activity: Activity,
    private val bannerContainer: FrameLayout
) {
    private var bannerAdView: AdView? = null
    private var interstitialAd: InterstitialAd? = null
    private var rewardedAd: RewardedAd? = null

    init {
        preloadInterstitial()
        preloadRewarded()
    }

    fun setBannerVisible(visible: Boolean) {
        activity.runOnUiThread {
            if (!visible || BuildConfig.ADMOB_BANNER_UNIT_ID.isBlank()) {
                bannerContainer.visibility = View.GONE
                return@runOnUiThread
            }
            if (bannerAdView == null) {
                val adView = AdView(activity)
                adView.adUnitId = BuildConfig.ADMOB_BANNER_UNIT_ID
                adView.setAdSize(AdSize.BANNER)
                bannerContainer.removeAllViews()
                bannerContainer.addView(adView)
                adView.loadAd(AdRequest.Builder().build())
                bannerAdView = adView
            }
            bannerContainer.visibility = View.VISIBLE
        }
    }

    private fun preloadInterstitial() {
        val unitId = BuildConfig.ADMOB_INTERSTITIAL_UNIT_ID
        if (unitId.isBlank()) return
        InterstitialAd.load(
            activity,
            unitId,
            AdRequest.Builder().build(),
            object : InterstitialAdLoadCallback() {
                override fun onAdLoaded(ad: InterstitialAd) {
                    interstitialAd = ad
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    interstitialAd = null
                }
            }
        )
    }

    fun showInterstitial(onComplete: (Boolean) -> Unit) {
        activity.runOnUiThread {
            val ad = interstitialAd
            if (ad == null) {
                preloadInterstitial()
                onComplete(false)
                return@runOnUiThread
            }

            ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                override fun onAdDismissedFullScreenContent() {
                    interstitialAd = null
                    preloadInterstitial()
                    onComplete(true)
                }

                override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                    interstitialAd = null
                    preloadInterstitial()
                    onComplete(false)
                }
            }
            ad.show(activity)
        }
    }

    private fun preloadRewarded() {
        val unitId = BuildConfig.ADMOB_REWARDED_UNIT_ID
        if (unitId.isBlank()) return
        RewardedAd.load(
            activity,
            unitId,
            AdRequest.Builder().build(),
            object : RewardedAdLoadCallback() {
                override fun onAdLoaded(ad: RewardedAd) {
                    rewardedAd = ad
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    rewardedAd = null
                }
            }
        )
    }

    fun showRewarded(
        placement: String,
        onResult: (granted: Boolean, status: String, message: String, token: String?) -> Unit
    ) {
        activity.runOnUiThread {
            val ad = rewardedAd
            if (ad == null) {
                preloadRewarded()
                onResult(
                    false,
                    "unavailable",
                    "No rewarded video is ready right now. You can continue playing.",
                    null
                )
                return@runOnUiThread
            }

            var earned = false
            ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                override fun onAdDismissedFullScreenContent() {
                    rewardedAd = null
                    preloadRewarded()
                    if (earned) {
                        onResult(
                            true,
                            "rewarded",
                            "Reward earned!",
                            "admob_${placement}_${System.currentTimeMillis()}"
                        )
                    } else {
                        onResult(
                            false,
                            "dismissed",
                            "Ad closed before completion. No reward granted.",
                            null
                        )
                    }
                }

                override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                    rewardedAd = null
                    preloadRewarded()
                    onResult(false, "unavailable", "Unable to show ad right now.", null)
                }
            }

            ad.show(activity) {
                // Only set earned = true inside official OnUserEarnedRewardListener
                earned = true
            }
        }
    }

    fun onPause() {
        bannerAdView?.pause()
    }

    fun onResume() {
        bannerAdView?.resume()
    }

    fun onDestroy() {
        bannerAdView?.destroy()
        bannerAdView = null
    }
}
