package org.pixelepidemy.game.component.subcomponent;

import android.support.v4.view.MotionEventCompat;
import org.pixelepidemy.game.enums.EnumTileColors;

/* JADX INFO: loaded from: classes.dex */
public class BoardTile {
    public static Long msToOpaque = new Long(800);
    private boolean alreadyUpdated;
    private int col;
    private long msSinceChangedColor;
    private EnumTileColors oldTileColor;
    private int row;
    private EnumTileColors tileColor;

    public BoardTile() {
    }

    public BoardTile(int pRow, int pCol, EnumTileColors pTileColor) {
        this.row = pRow;
        this.col = pCol;
        this.tileColor = pTileColor;
        this.oldTileColor = pTileColor;
        this.msSinceChangedColor = 20000L;
        this.alreadyUpdated = false;
    }

    public void update(long msElapsed) {
        this.msSinceChangedColor += msElapsed;
    }

    public int getTransparency() {
        if (this.msSinceChangedColor >= msToOpaque.longValue()) {
            return MotionEventCompat.ACTION_MASK;
        }
        Long currentMs = new Long(this.msSinceChangedColor);
        return (currentMs.intValue() * MotionEventCompat.ACTION_MASK) / msToOpaque.intValue();
    }

    public int getRow() {
        return this.row;
    }

    public void setRow(int row) {
        this.row = row;
    }

    public int getCol() {
        return this.col;
    }

    public void setCol(int col) {
        this.col = col;
    }

    public EnumTileColors getTileColor() {
        return this.tileColor;
    }

    public void setTileColor(EnumTileColors tileColor) {
        this.oldTileColor = this.tileColor;
        this.tileColor = tileColor;
    }

    public boolean isAlreadyUpdated() {
        return this.alreadyUpdated;
    }

    public void setAlreadyUpdated(boolean alreadyUpdated) {
        this.alreadyUpdated = alreadyUpdated;
    }

    public EnumTileColors getOldTileColor() {
        return this.oldTileColor;
    }

    public void setOldTileColor(EnumTileColors oldTileColor) {
        this.oldTileColor = oldTileColor;
    }

    public long getMsSinceChangedColor() {
        return this.msSinceChangedColor;
    }

    public void setMsSinceChangedColor(long msSinceChangedColor) {
        this.msSinceChangedColor = msSinceChangedColor;
    }
}
