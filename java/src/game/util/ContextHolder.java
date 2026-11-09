package org.pixelepidemy.game.util;

import android.content.Context;
import android.view.Display;
import android.view.WindowManager;

/* JADX INFO: loaded from: classes.dex */
public class ContextHolder {
    private static Context mContext;

    public static Context getContext() {
        return mContext;
    }

    public static void setContext(Context mContext2) {
        mContext = mContext2;
    }

    public static int getDisplayWidth() {
        if (mContext == null) {
            return 0;
        }
        Display display = ((WindowManager) mContext.getSystemService("window")).getDefaultDisplay();
        return display.getWidth();
    }

    public static int getDisplayHeight() {
        if (mContext == null) {
            return 0;
        }
        Display display = ((WindowManager) mContext.getSystemService("window")).getDefaultDisplay();
        return display.getHeight();
    }
}
