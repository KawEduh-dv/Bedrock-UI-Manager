package __APPLICATION_ID__

import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
    }

    override fun onWebViewCreate(webView: WebView) {
        super.onWebViewCreate(webView)
        val imeType = WindowInsetsCompat.Type.ime()
        val parentLocation = IntArray(2)
        ViewCompat.setOnApplyWindowInsetsListener(webView) { view, insets ->
            val container = view.parent as? ViewGroup
            val layout = view.layoutParams as? ViewGroup.MarginLayoutParams
            if (container == null || layout == null) {
                return@setOnApplyWindowInsetsListener ViewCompat.onApplyWindowInsets(view, insets)
            }

            container.getLocationInWindow(parentLocation)
            val parentBottom = parentLocation[1] + container.height
            val gapBelowParent = (view.rootView.height - parentBottom).coerceAtLeast(0)
            val keyboardOverlap = (insets.getInsets(imeType).bottom - gapBelowParent).coerceAtLeast(0)
            if (layout.bottomMargin != keyboardOverlap) {
                layout.bottomMargin = keyboardOverlap
                view.layoutParams = layout
            }

            // The WebView now ends above the IME, including on versions that do not resize their visual viewport.
            val remainingInsets = WindowInsetsCompat.Builder(insets)
                .setInsets(imeType, Insets.NONE)
                .setVisible(imeType, false)
                .build()
            ViewCompat.onApplyWindowInsets(view, remainingInsets)
        }
    }
}
