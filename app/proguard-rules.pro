-keepattributes JavascriptInterface
-keep class com.dreamhell.finance.MainActivity$Bridge { *; }
-keepclassmembers class com.dreamhell.finance.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.dreamhell.finance.License { *; }
-keep class com.dreamhell.finance.PhotoProvider { *; }
