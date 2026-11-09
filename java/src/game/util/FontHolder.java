package org.pixelepidemy.game.util;

import android.graphics.Typeface;

/* JADX INFO: loaded from: classes.dex */
public class FontHolder {
    private static Typeface molotFont;
    private static FontHolder myInstance;

    private FontHolder() {
        molotFont = Typeface.createFromAsset(ContextHolder.getContext().getAssets(), "fonts/Molot.otf");
    }

    public static FontHolder getInstance() {
        if (myInstance == null) {
            myInstance = new FontHolder();
        }
        return myInstance;
    }

    public Typeface getMolotFont() {
        return molotFont;
    }
}
