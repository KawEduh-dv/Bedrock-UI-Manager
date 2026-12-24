package __APPLICATION_ID__

import android.app.Activity
import android.content.Intent
import android.util.Base64
import androidx.activity.result.ActivityResult
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class ExportPaletteArgs {
    lateinit var format: String
    lateinit var data: String
}

@TauriPlugin
class PaletteExportPlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun exportPalette(invoke: Invoke) {
        val args = invoke.parseArgs(ExportPaletteArgs::class.java)
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = when (args.format) {
                "json" -> "application/json"
                "png" -> "image/png"
                else -> "application/octet-stream"
            }
            putExtra(Intent.EXTRA_TITLE, "bedrock-ui-manager-palette.${args.format}")
        }
        try {
            startActivityForResult(invoke, intent, "exportResult")
        } catch (error: Exception) {
            invoke.reject("O Android não abriu o seletor de destino.", error)
        }
    }

    @ActivityCallback
    fun exportResult(invoke: Invoke, result: ActivityResult) {
        val target = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || target == null) {
            invoke.resolve(JSObject().put("saved", false))
            return
        }
        try {
            val args = invoke.parseArgs(ExportPaletteArgs::class.java)
            val stream = activity.contentResolver.openOutputStream(target, "wt")
                ?: throw IllegalStateException("Sem acesso ao destino.")
            stream.use { it.write(Base64.decode(args.data, Base64.DEFAULT)) }
            invoke.resolve(JSObject().put("saved", true))
        } catch (error: Exception) {
            invoke.reject("Não foi possível gravar a paleta no destino escolhido.", error)
        }
    }
}
