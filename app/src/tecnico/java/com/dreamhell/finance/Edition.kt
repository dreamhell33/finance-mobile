package com.dreamhell.finance

import android.content.Context
import java.security.KeyFactory
import java.security.spec.PKCS8EncodedKeySpec
import java.util.Base64

/** Edición Técnico: lleva la clave privada del emisor. Este APK nunca se entrega a clientes. */
internal object Edition {
    fun issue(context: Context, installationId: String, plan: String, mods: String, giro: String): String = runCatching {
        val raw = context.assets.open("issuer_private.txt").bufferedReader().readText().trim()
        val key = KeyFactory.getInstance("EC").generatePrivate(PKCS8EncodedKeySpec(Base64.getDecoder().decode(raw)))
        License.issue(context, installationId, plan, mods, giro, key)
    }.getOrDefault("")
}
