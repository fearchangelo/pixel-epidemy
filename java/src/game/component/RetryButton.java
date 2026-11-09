package org.pixelepidemy.game.component;

import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import org.pixelepidemy.R;
import org.pixelepidemy.game.util.BRect;
import org.pixelepidemy.game.util.ContextHolder;

/* JADX INFO: loaded from: classes.dex */
public class RetryButton {
    private BRect absoluteBoundingRectangle;

    public RetryButton() {
        int displayWidth = ContextHolder.getDisplayWidth();
        int displayHeight = ContextHolder.getDisplayHeight();
        this.absoluteBoundingRectangle = new BRect((int) (((double) displayWidth) / 1.2d), ((int) (((double) displayHeight) / 1.29d)) - ((int) (((double) ContextHolder.getDisplayHeight()) / 22.85714d)), (int) (((double) displayWidth) / 9.6d), displayHeight / 16);
    }

    public void drawSelf(Canvas pCanvas) {
        Drawable myDrawable = ContextHolder.getContext().getResources().getDrawable(R.drawable.button_retry);
        myDrawable.setBounds(this.absoluteBoundingRectangle.toRect());
        myDrawable.setAlpha(180);
        myDrawable.draw(pCanvas);
    }

    public BRect getAbsoluteBoundingRectangle() {
        return this.absoluteBoundingRectangle;
    }

    public void setAbsoluteBoundingRectangle(BRect absoluteBoundingRectangle) {
        this.absoluteBoundingRectangle = absoluteBoundingRectangle;
    }
}
