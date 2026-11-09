package org.pixelepidemy.game.component.subcomponent;

/* JADX INFO: loaded from: classes.dex */
public class TileColor {
    private int alpha;
    private int blue;
    private int green;
    private int red;

    public TileColor(int pAlpha, int pRed, int pGreen, int pBlue) {
        this.alpha = pAlpha;
        this.red = pRed;
        this.green = pGreen;
        this.blue = pBlue;
    }

    public int getAlpha() {
        return this.alpha;
    }

    public void setAlpha(int alpha) {
        this.alpha = alpha;
    }

    public int getRed() {
        return this.red;
    }

    public void setRed(int red) {
        this.red = red;
    }

    public int getGreen() {
        return this.green;
    }

    public void setGreen(int green) {
        this.green = green;
    }

    public int getBlue() {
        return this.blue;
    }

    public void setBlue(int blue) {
        this.blue = blue;
    }
}
