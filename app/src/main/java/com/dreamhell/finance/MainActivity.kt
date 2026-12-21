package com.dreamhell.finance

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.File
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * Cáscara nativa de Finance Mobile (misma base que Amire). La interfaz vive en assets/ y nunca
 * carga nada de internet. Los datos se guardan cifrados (AES-GCM, clave en el Android Keystore).
 */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var pendingImg = ""
    @Volatile private var codeMode = false
    private val dataFile by lazy { File(filesDir, "finance.enc") }
    private val lockPrefs by lazy { getSharedPreferences("finance_lock", Context.MODE_PRIVATE) }
    private var pausedAt = 0L
    private var pendingPassword: String? = null
    private var printView: WebView? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        applySecureFlag()
        // Anti-manipulación: si el APK fue repackado y firmado con otra clave, no se abre.
        if (!BuildConfig.DEBUG && EXPECTED_SIG.isNotEmpty() && !signatureOk()) { showTampered(); return }
        web = WebView(this)
        setContentView(web)
        // Algunos modelos dibujan la app debajo de la barra de estado, de la barra de gestos o del teclado.
        // Si el sistema entrega esos márgenes, la pantalla se corre para no quedar tapada; si no, no cambia nada.
        if (android.os.Build.VERSION.SDK_INT >= 30) web.setOnApplyWindowInsetsListener { v, insets ->
            val b = insets.getInsets(android.view.WindowInsets.Type.systemBars() or android.view.WindowInsets.Type.displayCutout() or android.view.WindowInsets.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom)
            insets
        }
        web.settings.javaScriptEnabled = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false
        // La letra grande del sistema desordenaba las pantallas; el tamaño se elige dentro de la app.
        web.settings.textZoom = 100
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
                !request.url.toString().startsWith("file:///android_asset/")
        }
        web.addJavascriptInterface(Bridge(), "FinanceNative")
        web.loadUrl("file:///android_asset/index.html")
    }

    override fun onPause() { super.onPause(); pausedAt = SystemClock.elapsedRealtime() }

    override fun onResume() {
        super.onResume()
        if (!this::web.isInitialized) return
        if (pausedAt != 0L && hasPin() && SystemClock.elapsedRealtime() - pausedAt > 60_000)
            web.evaluateJavascript("window.financeLock&&window.financeLock()", null)
        web.evaluateJavascript("window.financeResume&&window.financeResume()", null)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (!this::web.isInitialized) { finish(); return }
        web.evaluateJavascript("window.financeBack?window.financeBack():false") { handled ->
            if (handled != "true") finish()
        }
    }

    private fun signatureOk(): Boolean = runCatching {
        val sigs = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            packageManager.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo?.apkContentsSigners
        } else {
            @Suppress("DEPRECATION")
            packageManager.getPackageInfo(packageName, PackageManager.GET_SIGNATURES).signatures
        } ?: return@runCatching false
        val md = java.security.MessageDigest.getInstance("SHA-256")
        sigs.any { hex(md.digest(it.toByteArray())).equals(EXPECTED_SIG, true) }
    }.getOrDefault(false)

    private fun showTampered() {
        setContentView(android.widget.TextView(this).apply {
            text = "Esta copia de Finance Mobile no es original y no puede abrirse.\n\nInstálala solo desde quien te la entregó."
            textSize = 18f
            setPadding(70, 220, 70, 70)
        })
    }

    private fun hasPin() = lockPrefs.contains("hash")

    private fun applySecureFlag() {
        if (hasPin()) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }

    private fun hex(bytes: ByteArray) = bytes.joinToString("") { "%02x".format(it) }
    private fun unhex(s: String) = ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }

    private fun pinHash(pin: String, salt: ByteArray): String {
        val spec = PBEKeySpec(pin.toCharArray(), salt, 60_000, 256)
        return hex(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded)
    }

    private fun dataKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256).build()
        )
        return generator.generateKey()
    }

    inner class Bridge {
        @JavascriptInterface
        @Synchronized
        fun load(): String = runCatching {
            if (!dataFile.isFile) return ""
            val bytes = dataFile.readBytes()
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, dataKey(), GCMParameterSpec(128, bytes, 0, 12))
            String(cipher.doFinal(bytes, 12, bytes.size - 12), Charsets.UTF_8)
        }.getOrDefault("")

        @JavascriptInterface
        @Synchronized
        fun save(json: String) {
            runCatching {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.ENCRYPT_MODE, dataKey())
                // Escritura atómica: un corte de energía no deja el archivo a medias.
                val tmp = File(filesDir, "finance.enc.tmp")
                tmp.writeBytes(cipher.iv + cipher.doFinal(json.toByteArray(Charsets.UTF_8)))
                if (!tmp.renameTo(dataFile)) { dataFile.writeBytes(tmp.readBytes()); tmp.delete() }
            }
        }

        @JavascriptInterface
        fun dial(number: String) {
            val clean = number.filter { it.isDigit() || it == '+' }
            if (clean.isEmpty()) return
            runOnUiThread { runCatching { startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$clean"))) } }
        }

        @JavascriptInterface
        fun share(text: String) {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            runOnUiThread { runCatching { startActivity(Intent.createChooser(send, "Compartir")) } }
        }

        /** Solo abre WhatsApp con el mensaje listo; la persona decide si lo envía. */
        @JavascriptInterface
        fun open(url: String) {
            if (!url.startsWith("https://wa.me/")) return
            runOnUiThread { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } }
        }

        @JavascriptInterface
        fun copy(text: String) {
            runOnUiThread {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                cm.setPrimaryClip(android.content.ClipData.newPlainText("Finance", text))
            }
        }

        @JavascriptInterface
        fun hasPin(): Boolean = this@MainActivity.hasPin()

        @JavascriptInterface
        fun setPin(pin: String) {
            if (pin.length < 4 || !pin.all { it.isDigit() }) return
            val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
            lockPrefs.edit().putString("salt", hex(salt)).putString("hash", pinHash(pin, salt)).apply()
            runOnUiThread { applySecureFlag() }
        }

        @JavascriptInterface
        fun checkPin(pin: String): Boolean {
            val salt = lockPrefs.getString("salt", null) ?: return false
            return pinHash(pin, unhex(salt)) == lockPrefs.getString("hash", null)
        }

        @JavascriptInterface
        fun clearPin() {
            lockPrefs.edit().clear().apply()
            runOnUiThread { applySecureFlag() }
        }

        /** Código de recuperación del PIN: se muestra una sola vez y solo se guarda su huella. */
        @JavascriptInterface
        fun newRecovery(): String {
            val rnd = SecureRandom()
            val code = (1..12).map { RECOVERY_ALPHABET[rnd.nextInt(RECOVERY_ALPHABET.length)] }.joinToString("")
            val salt = ByteArray(16).also { rnd.nextBytes(it) }
            lockPrefs.edit().putString("rsalt", hex(salt)).putString("rhash", pinHash(code, salt)).apply()
            return code.chunked(4).joinToString("-")
        }

        @JavascriptInterface
        fun resetPin(code: String, pin: String): Boolean {
            val salt = lockPrefs.getString("rsalt", null) ?: return false
            val clean = code.uppercase().filter { it in RECOVERY_ALPHABET }
            if (clean.length != 12 || pin.length < 4 || !pin.all { it.isDigit() }) return false
            if (pinHash(clean, unhex(salt)) != lockPrefs.getString("rhash", null)) return false
            lockPrefs.edit().remove("rsalt").remove("rhash").apply()
            setPin(pin)
            return true
        }

        private fun answerNorm(a: String) = java.text.Normalizer.normalize(a.lowercase(), java.text.Normalizer.Form.NFD).filter { it.isLetterOrDigit() }

        /** Recuperación elegida por la persona: una pregunta secreta. Solo se guarda la huella de la respuesta. */
        @JavascriptInterface
        fun setRecoveryAnswer(question: String, answer: String): Boolean {
            val a = answerNorm(answer)
            if (a.length < 3 || question.isBlank() || !this@MainActivity.hasPin()) return false
            val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
            lockPrefs.edit().putString("qtext", question.take(120)).putString("qsalt", hex(salt)).putString("qhash", pinHash(a, salt)).remove("qfail").remove("qwait").apply()
            return true
        }

        @JavascriptInterface
        fun recoveryQuestion(): String = lockPrefs.getString("qtext", "") ?: ""

        /** Minutos que faltan para volver a intentar tras 5 respuestas malas. */
        @JavascriptInterface
        fun recoveryWait(): Int {
            val left = lockPrefs.getLong("qwait", 0L) - System.currentTimeMillis()
            return if (left > 0) ((left + 59_999) / 60_000).toInt() else 0
        }

        @JavascriptInterface
        fun resetPinAnswer(answer: String, pin: String): Boolean {
            val salt = lockPrefs.getString("qsalt", null) ?: return false
            if (recoveryWait() > 0 || pin.length < 4 || !pin.all { it.isDigit() }) return false
            if (pinHash(answerNorm(answer), unhex(salt)) != lockPrefs.getString("qhash", null)) {
                val fails = lockPrefs.getInt("qfail", 0) + 1
                val e = lockPrefs.edit().putInt("qfail", fails)
                if (fails >= 5) e.putInt("qfail", 0).putLong("qwait", System.currentTimeMillis() + 15 * 60_000L)
                e.apply()
                return false
            }
            lockPrefs.edit().remove("qfail").remove("qwait").apply()
            setPin(pin)
            return true
        }

        @JavascriptInterface
        fun lic(): String = License.statusJson(this@MainActivity)

        @JavascriptInterface
        fun activate(text: String): String = License.activate(this@MainActivity, text)

        @JavascriptInterface
        fun issue(request: String, plan: String, mods: String, giro: String): String = License.issueJson(this@MainActivity, request, plan, mods, giro)

        /** Agenda de avisos de los próximos días; se muestra cada mañana aunque la app esté cerrada. */
        @JavascriptInterface
        fun setAlerts(json: String) {
            Alerts.store(this@MainActivity, json)
            Alerts.schedule(this@MainActivity)
            if (json.length > 2 && Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) runOnUiThread { requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 1) }
        }

        /** Carta o logo: elegir la imagen de la galería; queda guardada dentro de la app. */
        @JavascriptInterface
        fun pickImage(kind: String) {
            if (kind !in Images.KINDS) return
            pendingImg = kind
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
            runOnUiThread { runCatching { startActivityForResult(intent, REQ_IMG) }.onFailure { imgDone(kind, false) } }
        }

        @JavascriptInterface
        fun imgData(kind: String): String = Images.data(this@MainActivity, kind)

        @JavascriptInterface
        fun imgDel(kind: String) = Images.delete(this@MainActivity, kind)

        /** Abre WhatsApp con la imagen y el texto listos; la persona elige a quién y lo envía. */
        @JavascriptInterface
        fun shareImage(kind: String, text: String) {
            if (kind !in Images.KINDS || !Images.file(this@MainActivity, kind).exists()) return
            val uri = Uri.parse("content://$packageName.photo/$kind")
            fun send(pkg: String?) = Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_TEXT, text)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                .also { it.clipData = android.content.ClipData.newRawUri(kind, uri); if (pkg != null) it.setPackage(pkg) }
            runOnUiThread {
                for (p in listOf("com.whatsapp", "com.whatsapp.w4b")) if (runCatching { startActivity(send(p)) }.isSuccess) return@runOnUiThread
                runCatching { startActivity(Intent.createChooser(send(null), "Enviar").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }
            }
        }

        /** Código de barras: toma una foto del código y devuelve el número a la interfaz. */
        @JavascriptInterface
        fun scanCode() { codeMode = true; scan("camera") }

        /** Lector OCR: toma una foto (o elige una imagen) y devuelve sus renglones a la interfaz. */
        @JavascriptInterface
        fun scan(source: String) {
            val intent = if (source == "camera") {
                val uri = Uri.parse("content://$packageName.photo/ocr")
                Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE).putExtra(android.provider.MediaStore.EXTRA_OUTPUT, uri)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    .also { it.clipData = android.content.ClipData.newRawUri("ocr", uri) }
            } else Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
            runOnUiThread { runCatching { startActivityForResult(intent, if (source == "camera") REQ_PHOTO else REQ_PICK) }.onFailure { ocrDone(null) } }
        }

        /** Recibo imprimible: abre la impresión de Android (impresora o "Guardar como PDF"). */
        /** Impresora de tirilla: lista de aparatos Bluetooth emparejados (pide el permiso la primera vez). */
        @JavascriptInterface
        fun btList(): String {
            if (!Printer.granted(this@MainActivity)) {
                runOnUiThread { requestPermissions(arrayOf(android.Manifest.permission.BLUETOOTH_CONNECT), 2) }
                return "{\"perm\":true}"
            }
            return Printer.list(this@MainActivity)
        }

        /** Imprime en segundo plano y avisa a la pantalla con window.financeBt(ok, mensaje). */
        @JavascriptInterface
        fun btPrint(address: String, text: String, cols: Int) {
            Thread {
                val err = if (!Printer.granted(this@MainActivity)) "Falta el permiso de Bluetooth: elige la impresora en Ajustes."
                    else Printer.print(this@MainActivity, address, text, cols)
                runOnUiThread { web.evaluateJavascript("window.financeBt(" + (err == null) + "," + org.json.JSONObject.quote(err ?: "") + ")", null) }
            }.start()
        }

        @JavascriptInterface
        fun print(html: String, title: String) {
            runOnUiThread {
                runCatching {
                    val w = WebView(this@MainActivity)
                    w.settings.javaScriptEnabled = false
                    w.webViewClient = object : WebViewClient() {
                        override fun onPageFinished(view: WebView, url: String?) {
                            val pm = getSystemService(Context.PRINT_SERVICE) as android.print.PrintManager
                            pm.print(title, view.createPrintDocumentAdapter(title), android.print.PrintAttributes.Builder().build())
                            printView = null
                        }
                    }
                    printView = w
                    w.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
                }
            }
        }

        /** La barra de estado toma el color del tema elegido. */
        @JavascriptInterface
        fun bar(hex: String, darkIcons: Boolean) {
            runOnUiThread { runCatching {
                window.statusBarColor = android.graphics.Color.parseColor(hex)
                window.navigationBarColor = android.graphics.Color.parseColor(hex)
                @Suppress("DEPRECATION")
                window.decorView.systemUiVisibility = if (darkIcons) android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR else 0
            } }
        }

        // ----- Carpeta «Finance» del teléfono -----
        @JavascriptInterface
        fun inboxState(): String = if (Inbox.granted(this@MainActivity)) "ok" else "need"

        @JavascriptInterface
        fun inboxAsk() {
            runOnUiThread {
                if (android.os.Build.VERSION.SDK_INT >= 30) {
                    runCatching { startActivity(Intent(android.provider.Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, android.net.Uri.parse("package:$packageName"))) }
                        .onFailure { runCatching { startActivity(Intent(android.provider.Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION)) } }
                } else requestPermissions(arrayOf(android.Manifest.permission.WRITE_EXTERNAL_STORAGE), 3)
            }
        }

        @JavascriptInterface
        fun inboxList(): String = Inbox.list(this@MainActivity)

        @JavascriptInterface
        fun inboxOpen(name: String) {
            Thread {
                val bytes = Inbox.read(this@MainActivity, name)
                sheetDone(name, bytes?.let { android.util.Base64.encodeToString(it, android.util.Base64.NO_WRAP) })
            }.start()
        }

        @JavascriptInterface
        fun inboxDone(name: String) = Inbox.done(this@MainActivity, name)

        @JavascriptInterface
        fun inboxDir(): String = Inbox.DIR

        /** Reporte del vendedor: un archivo CSV que se abre en Excel. La persona elige a quién enviarlo. */
        @JavascriptInterface
        fun shareFile(name: String, content: String, text: String) {
            val safe = name.replace(Regex("[^A-Za-z0-9_.\\- ]"), "_").take(80)
            if (!safe.endsWith(".csv") || content.length > 3_000_000) return
            val dir = java.io.File(cacheDir, "reportes").apply { mkdirs() }
            dir.listFiles()?.forEach { it.delete() }
            java.io.File(dir, safe).writeBytes(byteArrayOf(0xEF.toByte(), 0xBB.toByte(), 0xBF.toByte()) + content.toByteArray())
            val uri = Uri.parse("content://$packageName.photo/rep/" + Uri.encode(safe))
            val send = Intent(Intent.ACTION_SEND).setType("text/csv").putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_TEXT, text)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).also { it.clipData = android.content.ClipData.newRawUri(safe, uri) }
            runOnUiThread { runCatching { startActivity(Intent.createChooser(send, "Enviar reporte").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) } }
        }

        @JavascriptInterface
        fun inboxFind(): String = Inbox.find(this@MainActivity)

        @JavascriptInterface
        fun inboxOpenPath(rel: String) {
            Thread {
                val bytes = Inbox.readPath(this@MainActivity, rel)
                sheetDone(rel.substringAfterLast('/'), bytes?.let { android.util.Base64.encodeToString(it, android.util.Base64.NO_WRAP) })
            }.start()
        }

        /** Abre el selector de archivos para traer un Excel (.xlsx) o CSV; el contenido se entrega a la interfaz. */
        @JavascriptInterface
        fun pickSheet() {
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel", "text/csv", "text/comma-separated-values", "text/plain"))
            runOnUiThread { runCatching { startActivityForResult(intent, REQ_SHEET) }.onFailure { sheetDone("", null) } }
        }

        // ----- Copia cifrada con contraseña: el selector de Android deja guardarla en Drive -----
        @JavascriptInterface
        fun exportBackup(password: String) {
            if (password.length < 6) return
            pendingPassword = password
            val name = "Finance_copia_" + java.time.LocalDate.now() + ".dhfinance"
            val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, name)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
            runOnUiThread { runCatching { startActivityForResult(intent, REQ_EXPORT) }.onFailure { backupDone("export", false) } }
        }

        /** Copia automática: vuelve a escribir, sin preguntar, el mismo archivo que el usuario eligió la última vez. */
        @JavascriptInterface
        fun autoBackup(password: String) {
            val saved = getSharedPreferences("finance", MODE_PRIVATE).getString("bkUri", null)
            if (saved == null || password.length < 6) { autoDone(false); return }
            Thread { autoDone(runCatching { writeBackup(android.net.Uri.parse(saved), password) }.isSuccess) }.start()
        }

        @JavascriptInterface
        fun importBackup(password: String) {
            pendingPassword = password
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            runOnUiThread { runCatching { startActivityForResult(intent, REQ_IMPORT) }.onFailure { backupDone("import", false) } }
        }

        // ----- Actualizaciones por internet (igual que Amire): solo para bajar la app, nunca envía datos -----
        /** La edición Cliente se actualiza sola; la Técnico nunca se entrega, así que no busca versiones. */
        @JavascriptInterface
        fun canUpdate(): Boolean = BuildConfig.FLAVOR == "cliente"

        @JavascriptInterface
        fun verName(): String = BuildConfig.VERSION_NAME

        @JavascriptInterface
        fun checkUpdate() { Updater.check { res -> toWeb("window.financeUpdate(" + jsStr(res) + ")") } }

        /** Descargas del APK por versión (solo Técnico, para seguimiento). */
        @JavascriptInterface
        fun updateStats() { Updater.stats { res -> toWeb("window.financeStats(" + jsStr(res) + ")") } }

        @JavascriptInterface
        fun doUpdate(url: String, sha256: String) {
            Updater.install(this@MainActivity, url, sha256) { st -> toWeb("window.financeUpdateState(" + jsStr(st) + ")") }
        }

        // ----- Enlace EN VIVO con Finance PC por la red local (sin nube) -----
        // El PC es el servidor; el teléfono (este método) es el cliente. La petición HTTP se hace
        // AQUÍ, en nativo, para esquivar los límites del WebView (CORS y tráfico en claro a una IP LAN).
        // La clave del QR es la contraseña del contenedor DHFINBK1: todo se cifra/descifra en memoria.

        /** Verifica el emparejamiento: GET http://ip:puerto/ping?k=clave. Responde por window.financeLan. */
        @JavascriptInterface
        fun lanPing(reqId: String, base: String, keyHex: String) {
            Thread {
                val res = runCatching {
                    val conn = (java.net.URL(base.trimEnd('/') + "/ping?k=" + keyHex).openConnection() as java.net.HttpURLConnection).apply {
                        connectTimeout = 4000; readTimeout = 6000; requestMethod = "GET"
                    }
                    val code = conn.responseCode
                    val body = (if (code in 200..299) conn.inputStream else conn.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
                    conn.disconnect()
                    org.json.JSONObject().put("code", code).put("body", body).toString()
                }.getOrElse { org.json.JSONObject().put("code", 0).put("err", it.message ?: "sin red").toString() }
                lanDone(reqId, res)
            }.start()
        }

        /** Intercambio de dos vías: cifra el paquete del teléfono, lo envía por POST /sync y descifra la
         *  respuesta del PC. Entrega a la interfaz {ok, data(JSON en claro)} o {ok:false, err}. */
        @JavascriptInterface
        fun lanSync(reqId: String, base: String, keyHex: String, plainJson: String) {
            Thread {
                val res = runCatching {
                    val payload = syncPack(plainJson, keyHex)
                    val conn = (java.net.URL(base.trimEnd('/') + "/sync").openConnection() as java.net.HttpURLConnection).apply {
                        connectTimeout = 5000; readTimeout = 25000; requestMethod = "POST"; doOutput = true
                        setRequestProperty("x-dh-key", keyHex)
                        setRequestProperty("content-type", "application/octet-stream")
                    }
                    conn.outputStream.use { it.write(payload) }
                    val code = conn.responseCode
                    if (code !in 200..299) {
                        val e = conn.errorStream?.bufferedReader()?.use { it.readText() } ?: ""
                        conn.disconnect(); throw RuntimeException(if (code == 401) "clave" else "HTTP $code $e")
                    }
                    val reply = conn.inputStream.use { it.readBytes() }
                    conn.disconnect()
                    org.json.JSONObject().put("ok", true).put("data", syncUnpack(reply, keyHex)).toString()
                }.getOrElse { org.json.JSONObject().put("ok", false).put("err", it.message ?: "error").toString() }
                lanDone(reqId, res)
            }.start()
        }
    }

    private fun lanDone(reqId: String, json: String) {
        runOnUiThread { if (this::web.isInitialized) web.evaluateJavascript("window.financeLan&&window.financeLan(" + org.json.JSONObject.quote(reqId) + "," + org.json.JSONObject.quote(json) + ")", null) }
    }

    /** Contenedor DHFINBK1 (igual que la copia .dhfinance): MAGIC(8)+salt(16)+iv(12)+AES-256-GCM(tag al final). */
    private fun syncPack(json: String, password: String): ByteArray {
        val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, backupKey(password, salt))
        return MAGIC + salt + cipher.iv + cipher.doFinal(json.toByteArray(Charsets.UTF_8))
    }

    private fun syncUnpack(bytes: ByteArray, password: String): String {
        require(bytes.size >= 40 && bytes.copyOfRange(0, 8).contentEquals(MAGIC))
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, backupKey(password, bytes.copyOfRange(8, 24)), GCMParameterSpec(128, bytes, 24, 12))
        return String(cipher.doFinal(bytes, 36, bytes.size - 36), Charsets.UTF_8)
    }

    private fun toWeb(js: String) { runOnUiThread { if (this::web.isInitialized) web.evaluateJavascript(js, null) } }

    private fun jsStr(s: String): String =
        "'" + s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", "\\n").replace("\r", "") + "'"

    private fun imgDone(kind: String, ok: Boolean) { runOnUiThread { web.evaluateJavascript("window.financeImg(" + org.json.JSONObject.quote(kind) + "," + ok + ")", null) } }

    private fun ocrDone(text: String?) {
        val arg = if (text == null) "null" else org.json.JSONObject.quote(text)
        runOnUiThread { web.evaluateJavascript("window.financeOcr&&window.financeOcr($arg)", null) }
    }

    private fun sheetDone(name: String, b64: String?) {
        val arg = if (b64 == null) "null" else "'$b64'"
        runOnUiThread { web.evaluateJavascript("window.financeFile&&window.financeFile(${org.json.JSONObject.quote(name)},$arg)", null) }
    }

    private fun backupDone(kind: String, ok: Boolean) {
        pendingPassword = null
        runOnUiThread { web.evaluateJavascript("window.financeBackup&&window.financeBackup('$kind',$ok)", null) }
    }

    private fun autoDone(ok: Boolean) {
        runOnUiThread { web.evaluateJavascript("window.financeBackup&&window.financeBackup('auto',$ok)", null) }
    }

    private fun writeBackup(uri: android.net.Uri, password: String) {
        val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, backupKey(password, salt))
        // La copia lleva también la carta en imagen y el logo, para no tener que elegirlos otra vez en otro teléfono.
        val raw = Bridge().load()
        val full = runCatching {
            val o = org.json.JSONObject(raw); val im = org.json.JSONObject()
            for (k in Images.KINDS) { val f = Images.file(this, k); if (f.exists()) im.put(k, android.util.Base64.encodeToString(f.readBytes(), android.util.Base64.NO_WRAP)) }
            o.put("_img", im); o.toString()
        }.getOrDefault(raw)
        val body = cipher.doFinal(full.toByteArray(Charsets.UTF_8))
        contentResolver.openOutputStream(uri, "wt")!!.use { it.write(MAGIC + salt + cipher.iv + body) }
    }

    private fun backupKey(password: String, salt: ByteArray) = SecretKeySpec(
        SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
            .generateSecret(PBEKeySpec(password.toCharArray(), salt, 150_000, 256)).encoded, "AES")

    /** Formato: "DHFINBK1" + sal(16) + iv(12) + datos cifrados con AES-256-GCM. */
    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_IMG) {
            val u = data?.data; val kind = pendingImg
            if (resultCode != RESULT_OK || u == null) return
            Thread { imgDone(kind, Images.save(this, kind, u)) }.start()
            return
        }
        if (requestCode == REQ_PHOTO || requestCode == REQ_PICK) {
            if (codeMode) {
                codeMode = false
                if (resultCode == RESULT_OK) Thread { Ocr.barcode(this) { c -> runOnUiThread { web.evaluateJavascript("window.financeCode&&window.financeCode(" + (if (c == null) "null" else org.json.JSONObject.quote(c)) + ")", null) } } }.start()
                return
            }
            if (resultCode == RESULT_OK) Ocr.read(this, if (requestCode == REQ_PICK) data?.data else null) { ocrDone(it) }
            return
        }
        if (requestCode == REQ_SHEET) {
            val u = data?.data
            if (resultCode != RESULT_OK || u == null) return
            Thread {
                runCatching {
                    var name = "archivo"
                    contentResolver.query(u, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) name = c.getString(0) ?: name }
                    val bytes = contentResolver.openInputStream(u)!!.use { it.readBytes() }
                    require(bytes.size <= 6_000_000)
                    sheetDone(name, android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP))
                }.onFailure { sheetDone("", null) }
            }.start()
            return
        }
        if (requestCode != REQ_EXPORT && requestCode != REQ_IMPORT) return
        val kind = if (requestCode == REQ_EXPORT) "export" else "import"
        val uri = data?.data
        val password = pendingPassword
        if (resultCode != RESULT_OK || uri == null || password == null) { pendingPassword = null; return }
        val ok = runCatching {
            if (requestCode == REQ_EXPORT) {
                writeBackup(uri, password)
                runCatching { contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION) }
                getSharedPreferences("finance", MODE_PRIVATE).edit().putString("bkUri", uri.toString()).apply()
            } else {
                val bytes = contentResolver.openInputStream(uri)!!.use { it.readBytes() }
                require(bytes.size in 40..40_000_000 && bytes.copyOfRange(0, 8).contentEquals(MAGIC))
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, backupKey(password, bytes.copyOfRange(8, 24)), GCMParameterSpec(128, bytes, 24, 12))
                val json = String(cipher.doFinal(bytes, 36, bytes.size - 36), Charsets.UTF_8)
                val o = org.json.JSONObject(json)
                val im = o.optJSONObject("_img"); o.remove("_img")
                if (im != null) for (k in Images.KINDS) {
                    val f = Images.file(this, k)
                    if (im.has(k)) f.writeBytes(android.util.Base64.decode(im.getString(k), android.util.Base64.NO_WRAP)) else f.delete()
                }
                Bridge().save(o.toString())
            }
        }.isSuccess
        backupDone(kind, ok)
    }

    private companion object {
        const val REQ_EXPORT = 41
        const val REQ_IMPORT = 42
        const val REQ_PHOTO = 43
        const val REQ_PICK = 44
        const val REQ_SHEET = 45
        const val REQ_IMG = 46
        val MAGIC = "DHFINBK1".toByteArray()
        const val RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
        const val KEY_ALIAS = "finance_data"
        // Huella SHA-256 del certificado oficial. Vacía hasta crear la clave de firma de Finance.
        const val EXPECTED_SIG = "899DCB26E7C1FC66113BC594241B1B3D4DF8FCA13AA2C90165C9C56C8AF6207B"
    }
}
