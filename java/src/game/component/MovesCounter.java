package org.pixelepidemy.game.component;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.support.v4.view.MotionEventCompat;
import org.pixelepidemy.R;
import org.pixelepidemy.game.util.ContextHolder;
import org.pixelepidemy.game.util.FontHolder;

/* JADX INFO: loaded from: classes.dex */
public class MovesCounter {
    private int playsLeft;

    public MovesCounter(int pNumberPlaysLeft) {
        this.playsLeft = pNumberPlaysLeft;
    }

    public void drawSelf(Canvas pCanvas) {
        Paint currentBrush = new Paint();
        int textSize = ContextHolder.getContext().getResources().getDimensionPixelSize(R.dimen.font_size_small);
        currentBrush.setTextSize(textSize);
        currentBrush.setTextScaleX(1.5f);
        currentBrush.setTypeface(FontHolder.getInstance().getMolotFont());
        currentBrush.setARGB(MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, 242, 0);
        currentBrush.setAntiAlias(true);
        currentBrush.setShadowLayer(5.0f, 1.0f, 1.0f, -16777216);
        String textToDraw = "Plays Left: " + this.playsLeft;
        pCanvas.drawText(textToDraw, (int) (((double) ContextHolder.getDisplayWidth()) / 6.15d), ((int) (((double) ContextHolder.getDisplayHeight()) / 1.25d)) - ((int) (((double) ContextHolder.getDisplayHeight()) / 22.85714d)), currentBrush);
    }

    public void decrementPlaysLeft() {
        if (this.playsLeft > 0) {
            this.playsLeft--;
        }
    }

    public int getPlaysLeft() {
        return this.playsLeft;
    }

    public void setPlaysLeft(int playsLeft) {
        this.playsLeft = playsLeft;
    }
}
