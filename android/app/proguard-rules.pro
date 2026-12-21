# Keep JavaScript/WebView callbacks and AndroidX classes safe under R8
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class in.vignanai.app.** { *; }
