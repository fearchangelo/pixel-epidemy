package org.pixelepidemy.splash;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.CountDownTimer;
import org.pixelepidemy.R;
import org.pixelepidemy.menu.MenuActivity;

/* JADX INFO: loaded from: classes.dex */
public class SplashScreenActivity extends Activity {
    @Override // android.app.Activity
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.splash);
        SplashTimeCounter myTimeCounter = new SplashTimeCounter(6000L, 1000L);
        myTimeCounter.start();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public void changeToMenu() throws Throwable {
        Intent menuIntent = new Intent(this, (Class<?>) MenuActivity.class);
        startActivity(menuIntent);
        try {
            finish();
        } catch (Exception e) {
        }
    }

    public class SplashTimeCounter extends CountDownTimer {
        public SplashTimeCounter(long millisInFuture, long countDownInterval) {
            super(millisInFuture, countDownInterval);
        }

        @Override // android.os.CountDownTimer
        public void onFinish() {
            try {
                SplashScreenActivity.this.changeToMenu();
            } catch (Throwable th) {
            }
        }

        @Override // android.os.CountDownTimer
        public void onTick(long millisUntilFinished) {
        }
    }
}
