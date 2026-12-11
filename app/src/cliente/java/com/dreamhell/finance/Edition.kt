package com.dreamhell.finance

import android.content.Context

/** Edición Cliente: no contiene la clave del emisor y no puede generar licencias. */
internal object Edition {
    @Suppress("UNUSED_PARAMETER")
    fun issue(context: Context, installationId: String, plan: String, mods: String, giro: String): String = ""
}
