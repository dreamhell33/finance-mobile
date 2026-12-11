package com.dreamhell.finance

import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.content.pm.Signature
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import org.json.JSONArray
import org.json.JSONObject

/**
 * Actualizador de Finance Mobile (misma base que Amire). Descarga el version.json público (GitHub) y,
 * si hay una versión más nueva, baja el APK, comprueba su huella SHA-256 y —sobre todo— que esté firmado
 * con la MISMA clave que la copia instalada. Internet se usa SOLO para esto: nunca se envían datos del
 * usuario. Las cuentas del negocio siguen guardándose cifradas solo en el teléfono.
 */
object Updater {
    private const val MANIFEST = "https://raw.githubusercontent.com/dreamhell33/finance-mobile/main/version.json"
    private const val RELEASES = "https://api.github.com/repos/dreamhell33/finance-mobile/releases"
    private val main = Handler(Looper.getMainLooper())

    /** Entrega el JSON del manifiesto si hay versión nueva; "" si ya está al día; "ERR" si falló. */
    fun check(cb: (String) -> Unit) {
        Thread {
            val r = runCatching {
                val o = JSONObject(fetch(MANIFEST))
                if (o.getInt("versionCode") > BuildConfig.VERSION_CODE) o.toString() else ""
            }.getOrDefault("ERR")
            cb(r)
        }.start()
    }

    /** Estadísticas de descargas (solo Técnico): suma download_count de los APK por release. */
    fun stats(cb: (String) -> Unit) {
        Thread {
            val r = runCatching {
                val arr = JSONArray(fetch(RELEASES))
                var total = 0
                val items = JSONArray()
                for (i in 0 until arr.length()) {
                    val rel = arr.getJSONObject(i)
                    val assets = rel.optJSONArray("assets") ?: JSONArray()
                    var n = 0
                    for (j in 0 until assets.length()) {
                        val a = assets.getJSONObject(j)
                        if (a.optString("name").endsWith(".apk")) n += a.optInt("download_count")
                    }
                    total += n
                    items.put(
                        JSONObject()
                            .put("v", rel.optString("tag_name"))
                            .put("name", rel.optString("name"))
                            .put("n", n)
                            .put("date", rel.optString("published_at").take(10))
                    )
                }
                JSONObject().put("total", total).put("items", items).toString()
            }.getOrDefault("ERR")
            cb(r)
        }.start()
    }

    /** Descarga, verifica (hash + firma) e inicia la instalación. Informa el estado por cb. */
    fun install(ctx: Context, url: String, sha256: String, cb: (String) -> Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ctx.packageManager.canRequestPackageInstalls()) {
            runCatching {
                ctx.startActivity(
                    Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.packageName))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            }
            cb("need_permission")
            return
        }
        Thread {
            val st = runCatching {
                cb("downloading")
                val f = PhotoProvider.updateFile(ctx)
                download(url, f)
                cb("verifying")
                when {
                    !fileSha256(f).equals(sha256, true) -> "error_hash"
                    !signatureMatches(ctx, f) -> "error_sign"
                    else -> "ok"
                }
            }.getOrDefault("error_net")
            if (st == "ok") { cb("installing"); main.post { launchInstall(ctx) } } else cb(st)
        }.start()
    }

    private fun fetch(url: String): String {
        val c = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 15000; readTimeout = 15000; instanceFollowRedirects = true
            setRequestProperty("User-Agent", "Finance")
        }
        try { return c.inputStream.use { it.readBytes().toString(Charsets.UTF_8) } } finally { c.disconnect() }
    }

    private fun download(url: String, out: File) {
        val c = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 20000; readTimeout = 40000; instanceFollowRedirects = true
            setRequestProperty("User-Agent", "Finance")
        }
        try {
            require(c.responseCode in 200..299) { "http " + c.responseCode }
            c.inputStream.use { ins -> out.outputStream().use { ins.copyTo(it) } }
        } finally { c.disconnect() }
    }

    private fun fileSha256(f: File): String {
        val md = MessageDigest.getInstance("SHA-256")
        f.inputStream().use { ins ->
            val buf = ByteArray(8192); var n = ins.read(buf)
            while (n >= 0) { md.update(buf, 0, n); n = ins.read(buf) }
        }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    /** El APK descargado debe tener NUESTRO paquete y estar firmado con la MISMA clave que la copia instalada. */
    @Suppress("DEPRECATION")
    private fun signatureMatches(ctx: Context, apk: File): Boolean = runCatching {
        val pm = ctx.packageManager
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
            PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES
        val arch = pm.getPackageArchiveInfo(apk.absolutePath, flags) ?: return@runCatching false
        if (arch.packageName != ctx.packageName) return@runCatching false
        val own = certHashes(sigsOf(pm.getPackageInfo(ctx.packageName, flags)))
        val new = certHashes(sigsOf(arch))
        own.isNotEmpty() && new.isNotEmpty() && own.any { new.contains(it) }
    }.getOrDefault(false)

    @Suppress("DEPRECATION")
    private fun sigsOf(info: PackageInfo): Array<Signature> =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
            info.signingInfo?.apkContentsSigners ?: emptyArray()
        else info.signatures ?: emptyArray()

    private fun certHashes(sigs: Array<Signature>): List<String> {
        val md = MessageDigest.getInstance("SHA-256")
        return sigs.map { md.digest(it.toByteArray()).joinToString("") { b -> "%02x".format(b) } }
    }

    private fun launchInstall(ctx: Context) {
        runCatching {
            val uri = Uri.parse("content://" + ctx.packageName + ".photo/update")
            ctx.startActivity(
                Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }
    }
}
