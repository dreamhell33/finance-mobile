package com.dreamhell.finance

import android.annotation.SuppressLint
import android.content.Context
import android.provider.Settings
import java.security.KeyFactory
import java.security.MessageDigest
import java.security.PrivateKey
import java.security.PublicKey
import java.security.SecureRandom
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.Base64
import org.json.JSONObject

/**
 * Licencias sin conexión, mismo esquema que LEVIATHAN: un código firmado (ECDSA P-256) atado a
 * este teléfono. El APK Cliente solo trae la clave pública; la privada vive en la edición Técnico.
 */
internal object License {
    private const val HEADER = "DHF1"
    private const val PRODUCT = "finance"
    private const val PREFS = "finance_license"
    private val hex32 = Regex("[0-9a-f]{32}")
    private val tokenRx = Regex("""DHF1\.[A-Za-z0-9_\-]{20,900}\.[A-Za-z0-9_\-]{20,200}""")
    private val requestRx = Regex("""\b([0-9a-f]{32})\b""")
    private val enc = Base64.getUrlEncoder().withoutPadding()
    private val dec = Base64.getUrlDecoder()

    /** Módulos licenciables: cada uno necesita su propia licencia. */
    val MODS = linkedMapOf("N" to "Negocio", "P" to "Préstamos", "NP" to "Negocio y Préstamos")
    /** Tipo de negocio que la licencia deja fijo en la edición Cliente. Vacío = el cliente elige. */
    val GIROS = setOf("comidas", "restaurante", "cafeteria", "carretilla", "tienda", "licoreria")
    val PLANS = linkedMapOf("TRIAL_7D" to "Prueba 7 días", "MONTH_1" to "1 mes", "MONTH_6" to "6 meses", "YEAR_1" to "1 año")

    private fun expires(plan: String, start: LocalDate): LocalDate? = when (plan) {
        "TRIAL_7D" -> start.plusDays(7)
        "MONTH_1" -> start.plusMonths(1)
        "MONTH_6" -> start.plusMonths(6)
        "YEAR_1" -> start.plusYears(1)
        else -> null
    }

    private fun hex(bytes: ByteArray) = bytes.joinToString("") { "%02x".format(it.toInt() and 255) }
    private fun sha256(value: String) = hex(MessageDigest.getInstance("SHA-256").digest(value.toByteArray()))
    private fun issuerId(key: PublicKey) = hex(MessageDigest.getInstance("SHA-256").digest(key.encoded)).take(16)

    private fun issuers(context: Context): List<PublicKey> = runCatching {
        context.assets.open("license_issuers.txt").bufferedReader().readLines().map(String::trim)
            .filter { it.isNotEmpty() && !it.startsWith("#") }.take(4).mapNotNull {
                runCatching { KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(Base64.getDecoder().decode(it))) }.getOrNull()
            }
    }.getOrDefault(emptyList())

    /** Código del teléfono: sale del ANDROID_ID, así reinstalar conserva la licencia y copiarla a otro equipo no sirve. */
    @SuppressLint("HardwareIds")
    private fun softId(context: Context): String {
        val aid = runCatching { Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID) }.getOrNull()
        if (!aid.isNullOrBlank()) return sha256("finance-install|com.dreamhell.finance|$aid").take(32)
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.getString("id", null)?.takeIf { hex32.matches(it) }?.let { return it }
        return hex(ByteArray(16).also { SecureRandom().nextBytes(it) }).also { prefs.edit().putString("id", it).commit() }
    }

    @Volatile private var hard: String? = null

    /** Identificador de fábrica (Widevine): no cambia al borrar datos, reinstalar ni formatear el teléfono. */
    private fun hardId(): String? {
        hard?.let { return it.ifEmpty { null } }
        val v = runCatching {
            val drm = android.media.MediaDrm(java.util.UUID.fromString("edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"))
            try { drm.getPropertyByteArray(android.media.MediaDrm.PROPERTY_DEVICE_UNIQUE_ID) }
            finally { if (android.os.Build.VERSION.SDK_INT >= 28) drm.close() else @Suppress("DEPRECATION") drm.release() }
        }.getOrNull()?.takeIf { it.size >= 8 }?.let { sha256("finance-hw|" + hex(it)).take(32) } ?: ""
        hard = v
        return v.ifEmpty { null }
    }

    /** Código del teléfono: el de fábrica si existe; si no, el de Android. */
    fun installationId(context: Context): String = hardId() ?: softId(context)
    private fun ids(context: Context) = listOfNotNull(hardId(), softId(context))

    fun issue(context: Context, installationId: String, plan: String, mods: String, giro: String, key: PrivateKey): String {
        if (mods !in MODS || (giro.isNotEmpty() && (giro !in GIROS || "N" !in mods))) return ""
        val today = LocalDate.now(ZoneOffset.UTC)
        val until = expires(plan, today) ?: return ""
        val issuer = issuers(context).firstOrNull() ?: return ""
        if (!hex32.matches(installationId)) return ""
        val licId = hex(ByteArray(8).also { SecureRandom().nextBytes(it) })
        val payload = listOf(HEADER, PRODUCT, licId, installationId, plan, today.toString(), until.toString(), issuerId(issuer), mods).let { if (giro.isEmpty()) it else it + giro }
            .joinToString("|").toByteArray()
        val signature = Signature.getInstance("SHA256withECDSA").apply { initSign(key); update(payload) }.sign()
        return "$HEADER.${enc.encodeToString(payload)}.${enc.encodeToString(signature)}"
    }

    private class Check(val kind: String, val detail: String, val plan: String = "", val until: LocalDate? = null, val mods: String = "", val giro: String = "")

    private fun verify(context: Context, token: String, today: LocalDate): Check {
        val bad = Check("invalid", "El código de licencia no es válido.")
        val parts = token.trim().split('.')
        if (token.length > 1200 || parts.size != 3 || parts[0] != HEADER) return bad
        val payload = runCatching { dec.decode(parts[1]) }.getOrNull() ?: return bad
        val signature = runCatching { dec.decode(parts[2]) }.getOrNull() ?: return bad
        val f = String(payload).split('|')
        if (f.size !in 9..10 || (f.size == 10 && f[9] !in GIROS) || f[8] !in MODS || f[0] != HEADER || f[1] != PRODUCT) return bad
        val issued = runCatching { LocalDate.parse(f[5]) }.getOrNull() ?: return bad
        val until = runCatching { LocalDate.parse(f[6]) }.getOrNull() ?: return bad
        if (expires(f[4], issued) != until) return bad
        val issuer = issuers(context).firstOrNull { issuerId(it) == f[7] }
            ?: return Check("invalid", "Esta licencia no fue emitida por DREAMHELL.")
        val ok = runCatching {
            Signature.getInstance("SHA256withECDSA").apply { initVerify(issuer); update(payload) }.verify(signature)
        }.getOrDefault(false)
        if (!ok) return Check("invalid", "La firma de la licencia no es válida.")
        if (f[3] !in ids(context)) return Check("wrong", "Esta licencia es de otro teléfono. Pide una para este equipo.")
        return when {
            today.isBefore(issued.minusDays(1)) -> Check("clock", "Revisa la fecha y la hora del teléfono.")
            !today.isBefore(until) -> Check("expired", "Tu licencia venció.", f[4], until, f[8], f.getOrElse(9) { "" })
            else -> Check("active", "Licencia vigente.", f[4], until, f[8], f.getOrElse(9) { "" })
        }
    }

    private fun tokens(context: Context) =
        (context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("tokens", "") ?: "").split('\n').filter { it.isNotBlank() }

    /** Estado de cada módulo (N negocio, P préstamos). */
    private fun states(context: Context): Map<String, Check> {
        if (BuildConfig.IS_TECHNICIAN) return Check("active", "Edición Técnico: acceso completo.").let { mapOf("N" to it, "P" to it) }
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val today = LocalDate.now(ZoneOffset.UTC)
        val maxDay = prefs.getLong("max_day", Long.MIN_VALUE)
        // Atrasar el reloj del teléfono no alarga la licencia.
        if (maxDay != Long.MIN_VALUE && today.toEpochDay() < maxDay - 1)
            return Check("clock", "La fecha del teléfono retrocedió. Corrige la fecha y la hora.").let { mapOf("N" to it, "P" to it) }
        if (today.toEpochDay() > maxDay) prefs.edit().putLong("max_day", today.toEpochDay()).apply()
        val checks = tokens(context).map { verify(context, it, today) }
        return listOf("N", "P").associateWith { m ->
            val mine = checks.filter { m in it.mods }
            mine.filter { it.kind == "active" }.maxByOrNull { it.until!! } ?: mine.firstOrNull { it.kind == "expired" }
                ?: Check("none", "Para usar ${MODS[m]} pide tu prueba de 7 días o tu licencia. Envía el código de este teléfono.")
        }
    }

    fun statusJson(context: Context): String {
        val st = states(context)
        val today = LocalDate.now(ZoneOffset.UTC).toEpochDay()
        fun j(s: Check) = JSONObject().put("active", s.kind == "active").put("kind", s.kind).put("detail", s.detail)
            .put("trial", s.plan == "TRIAL_7D").put("days", s.until?.let { it.toEpochDay() - today } ?: JSONObject.NULL)
            .put("plan", PLANS[s.plan] ?: "").put("until", s.until?.minusDays(1)?.toString() ?: "").put("giro", s.giro)
        val best = st.values.firstOrNull { it.kind == "active" } ?: st.values.first()
        return j(best).put("tech", BuildConfig.IS_TECHNICIAN).put("id", installationId(context))
            .put("mods", JSONObject().put("N", j(st.getValue("N"))).put("P", j(st.getValue("P")))).toString()
    }

    fun activate(context: Context, text: String): String {
        // WhatsApp u otro teclado puede partir el código con saltos de línea o espacios al pegarlo.
        val token = tokenRx.find(text.replace(Regex("\\s+"), ""))?.value
        val result = when {
            BuildConfig.IS_TECHNICIAN -> Check("invalid", "La edición Técnico no necesita licencia.")
            token == null -> Check("invalid", "No encontré una licencia de Finance Mobile en ese texto.")
            else -> verify(context, token, LocalDate.now(ZoneOffset.UTC))
        }
        val ok = result.kind == "active"
        if (ok) context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("tokens", (listOf(token!!) + tokens(context).filter { it != token }).take(6).joinToString("\n")).commit()
        return JSONObject().put("ok", ok).put("msg", if (ok) "Licencia activada: ${MODS[result.mods]}." else result.detail).toString()
    }

    /** Solo Técnico: devuelve {token, plan, mods, until} o {error}. */
    fun issueJson(context: Context, requestText: String, plan: String, mods: String, giro: String): String {
        val id = requestRx.find(requestText.lowercase())?.groupValues?.get(1)
            ?: return JSONObject().put("error", "No encontré el código del teléfono (32 letras y números).").toString()
        val token = Edition.issue(context, id, plan, mods, giro)
        if (token.isEmpty()) return JSONObject().put("error", "No se pudo generar la licencia.").toString()
        val until = expires(plan, LocalDate.now(ZoneOffset.UTC))!!.minusDays(1)
        return JSONObject().put("token", token).put("plan", PLANS[plan]).put("mods", MODS[mods]).put("until", until.toString()).toString()
    }
}
