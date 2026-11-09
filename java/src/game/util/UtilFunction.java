package org.pixelepidemy.game.util;

/* JADX INFO: loaded from: classes.dex */
public class UtilFunction {
    public static int randomInt(int pMaxInt) {
        return (int) (Math.random() * ((double) pMaxInt));
    }

    public static int randomInt(int pMinInt, int pMaxInt) {
        return randomInt(pMaxInt - pMinInt) + pMinInt;
    }
}
