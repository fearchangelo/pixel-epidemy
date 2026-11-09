package org.pixelepidemy.game.util;

import android.graphics.Rect;

/* JADX INFO: loaded from: classes.dex */
public class BRect {
    private int maxX;
    private int maxY;
    private int minX;
    private int minY;

    public BRect(int pStartingX, int pStartingY, int pWidth, int pHeight) {
        this.minX = pStartingX;
        this.maxX = pStartingX + pWidth;
        this.minY = pStartingY;
        this.maxY = pStartingY + pHeight;
    }

    public int getWidth() {
        return this.maxX - this.minX;
    }

    public int getHeight() {
        return this.maxY - this.minY;
    }

    public int getMinX() {
        return this.minX;
    }

    public void setMinX(int minX) {
        this.minX = minX;
    }

    public int getMaxX() {
        return this.maxX;
    }

    public void setMaxX(int maxX) {
        this.maxX = maxX;
    }

    public int getMinY() {
        return this.minY;
    }

    public void setMinY(int minY) {
        this.minY = minY;
    }

    public int getMaxY() {
        return this.maxY;
    }

    public void setMaxY(int maxY) {
        this.maxY = maxY;
    }

    public boolean isPointInside(int pPointX, int pPointY) {
        return pPointX >= this.minX && pPointX <= this.maxX && pPointY >= this.minY && pPointY <= this.maxY;
    }

    public Rect toRect() {
        return new Rect(this.minX, this.minY, this.maxX, this.maxY);
    }
}
