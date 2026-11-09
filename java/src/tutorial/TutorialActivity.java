package org.pixelepidemy.tutorial;

import android.app.Activity;
import android.os.Bundle;
import android.view.MotionEvent;
import org.pixelepidemy.R;

/* JADX INFO: loaded from: classes.dex */
public class TutorialActivity extends Activity {
    @Override // android.app.Activity
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.tutorial);
    }

    @Override // android.app.Activity
    public boolean onTouchEvent(MotionEvent event) {
        if (event.getAction() == 1) {
            TutorialView tutorialView = (TutorialView) findViewById(R.id.TutorialView);
            int touchedX = (int) event.getX();
            int touchedY = (int) event.getY();
            if (tutorialView.clickHasFinishedTutorial(touchedX, touchedY)) {
                finish();
            }
        }
        return true;
    }
}
