package org.pixelepidemy.game;

import android.app.Activity;
import android.os.Bundle;
import com.google.ads.AdView;
import org.pixelepidemy.R;

/* JADX INFO: loaded from: classes.dex */
public class GameMainActivity extends Activity {
    private AdView adView;

    @Override // android.app.Activity
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.main);
    }

    @Override // android.app.Activity
    public void onDestroy() {
        if (this.adView != null) {
            this.adView.destroy();
        }
        super.onDestroy();
    }
}
