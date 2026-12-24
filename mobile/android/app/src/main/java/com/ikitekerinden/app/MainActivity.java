package com.ikitekerinden.app;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Sayfa içindeki çerçeveler (ödeme ekranı, bankanın 3D Secure sayfası) uygulamada kalsın.
        // Capacitor bunları varsayılan olarak dış tarayıcıya gönderir; iPhone'da bu sorun yoktur.
        final String siteHost = Uri.parse(bridge.getServerUrl()).getHost();
        bridge.setWebViewClient(
            new BridgeWebViewClient(bridge) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    Uri url = request.getUrl();
                    if (!request.isForMainFrame() && "https".equals(url.getScheme()) && !siteHost.equals(url.getHost())) {
                        return false;
                    }
                    return super.shouldOverrideUrlLoading(view, request);
                }
            }
        );
    }
}
