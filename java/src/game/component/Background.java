package org.pixelepidemy.game.component;

import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import org.pixelepidemy.R;
import org.pixelepidemy.game.util.ContextHolder;

/* JADX INFO: loaded from: classes.dex */
public class Background {
    public void drawSelf(Canvas pCanvas) {
        int width = ContextHolder.getDisplayWidth();
        int height = ContextHolder.getDisplayHeight();
        Drawable myDrawable = ContextHolder.getContext().getResources().getDrawable(R.drawable.background);
        myDrawable.setBounds(0, 0, width, height);
        myDrawable.draw(pCanvas);
    }
}
