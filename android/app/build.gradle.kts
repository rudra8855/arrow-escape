plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.arrowescape.game"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.arrowescape.game"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        buildConfigField("String", "GAME_URL", "\"https://arrow-escape-3133.ai.studio\"")
        // Official Google Mobile Ads Test App ID for development.
        // Replace with your production AdMob App ID via gradle.properties before Play Store release.
        manifestPlaceholders["ADMOB_APP_ID"] =
            (project.findProperty("ARROW_ESCAPE_ADMOB_APP_ID") as String?)
                ?: "ca-app-pub-3940256099942544~3347511713"
    }

    buildTypes {
        debug {
            // Official Google AdMob TEST ad unit IDs — never serve live ads in debug builds!
            buildConfigField("String", "ADMOB_BANNER_UNIT_ID", "\"ca-app-pub-3940256099942544/6300978111\"")
            buildConfigField("String", "ADMOB_INTERSTITIAL_UNIT_ID", "\"ca-app-pub-3940256099942544/1033173712\"")
            buildConfigField("String", "ADMOB_REWARDED_UNIT_ID", "\"ca-app-pub-3940256099942544/5224354917\"")
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            // Production unit IDs injected via ~/.gradle/gradle.properties or CI secrets (never hardcoded)
            val bannerId = (project.findProperty("ARROW_ESCAPE_BANNER_ID") as String?) ?: ""
            val interId = (project.findProperty("ARROW_ESCAPE_INTERSTITIAL_ID") as String?) ?: ""
            val rewardId = (project.findProperty("ARROW_ESCAPE_REWARDED_ID") as String?) ?: ""
            buildConfigField("String", "ADMOB_BANNER_UNIT_ID", "\"$bannerId\"")
            buildConfigField("String", "ADMOB_INTERSTITIAL_UNIT_ID", "\"$interId\"")
            buildConfigField("String", "ADMOB_REWARDED_UNIT_ID", "\"$rewardId\"")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.webkit:webkit:1.12.1")

    // Google Mobile Ads SDK (AdMob + WebView API for Ads)
    implementation("com.google.android.gms:play-services-ads:23.6.0")

    // Google Play Billing Library v7
    implementation("com.android.billingclient:billing-ktx:7.1.1")
}
