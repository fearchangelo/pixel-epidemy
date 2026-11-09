package org.pixelepidemy.game.component.subcomponent;

import org.pixelepidemy.game.enums.EnumTileColors;
import org.pixelepidemy.game.util.BRect;

/* JADX INFO: loaded from: classes.dex */
public class ColorButton {
    private BRect boundingRectangle;
    private EnumTileColors color;

    public ColorButton(EnumTileColors pColor, BRect pBoundingRectangle) {
        this.color = pColor;
        this.boundingRectangle = pBoundingRectangle;
    }

    public EnumTileColors getColor() {
        return this.color;
    }

    public void setColor(EnumTileColors color) {
        this.color = color;
    }

    public BRect getBoundingRectangle() {
        return this.boundingRectangle;
    }

    public void setBoundingRectangle(BRect boundingRectangle) {
        this.boundingRectangle = boundingRectangle;
    }
}
