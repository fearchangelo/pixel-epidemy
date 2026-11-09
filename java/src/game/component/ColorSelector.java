package org.pixelepidemy.game.component;

import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.support.v4.view.MotionEventCompat;
import java.util.ArrayList;
import org.pixelepidemy.R;
import org.pixelepidemy.game.component.subcomponent.ColorButton;
import org.pixelepidemy.game.enums.EnumTileColors;
import org.pixelepidemy.game.util.BRect;
import org.pixelepidemy.game.util.ContextHolder;

/* JADX INFO: loaded from: classes.dex */
public class ColorSelector {
    private BRect absoluteBoundingRectangle;
    private ArrayList<ColorButton> colorButtons;
    private EnumTileColors selectedColor;
    private static int displayWidth = ContextHolder.getDisplayWidth();
    private static int displayHeight = ContextHolder.getDisplayHeight();
    private static final int colorSelectorBeginX = (int) (((double) displayWidth) / 7.38d);
    private static final int colorSelectorBeginY = (int) (((double) displayHeight) / 1.6d);
    private static final int colorSelectorWidth = (int) (((double) displayWidth) / 1.37d);
    private static final int colorSelectorHeight = (int) (((double) displayHeight) / 13.33d);

    public ColorSelector() {
        this(new BRect(colorSelectorBeginX, colorSelectorBeginY, colorSelectorWidth, colorSelectorHeight));
    }

    public ColorSelector(BRect pAbsoluteBoundingRectangle) {
        this.absoluteBoundingRectangle = pAbsoluteBoundingRectangle;
        this.selectedColor = EnumTileColors.RED;
        int numberColors = EnumTileColors.getAllTileColors().size();
        int buttonWidth = this.absoluteBoundingRectangle.getWidth() / numberColors;
        int buttonHeight = this.absoluteBoundingRectangle.getHeight();
        int currentX = 0;
        this.colorButtons = new ArrayList<>();
        for (EnumTileColors currentColor : EnumTileColors.getAll()) {
            BRect newButtonBoundingRectangle = new BRect(currentX, 0, buttonWidth, buttonHeight);
            ColorButton newButton = new ColorButton(currentColor, newButtonBoundingRectangle);
            currentX += buttonWidth;
            this.colorButtons.add(newButton);
        }
    }

    public EnumTileColors fetchColorByXY(int pX, int pY) {
        for (ColorButton currButton : this.colorButtons) {
            if (currButton.getBoundingRectangle().isPointInside(pX, pY)) {
                return currButton.getColor();
            }
        }
        return null;
    }

    public void drawSelf(Canvas pCanvas) {
        Drawable panelDrawable = ContextHolder.getContext().getResources().getDrawable(R.drawable.panel);
        panelDrawable.setBounds(displayWidth / 24, (int) (((double) displayHeight) / 1.66d), (int) (((double) displayWidth) / 1.04d), (int) (((double) displayHeight) / 1.11d));
        panelDrawable.draw(pCanvas);
        for (ColorButton currButton : this.colorButtons) {
            int beginX = this.absoluteBoundingRectangle.getMinX();
            int beginY = this.absoluteBoundingRectangle.getMinY();
            int resourceToDrawID = currButton.getColor().getIdTileColor();
            Drawable myDrawable = ContextHolder.getContext().getResources().getDrawable(resourceToDrawID);
            myDrawable.setAlpha(MotionEventCompat.ACTION_MASK);
            myDrawable.setBounds(currButton.getBoundingRectangle().getMinX() + beginX, currButton.getBoundingRectangle().getMinY() + beginY, currButton.getBoundingRectangle().getMaxX() + beginX, currButton.getBoundingRectangle().getMaxY() + beginY);
            myDrawable.draw(pCanvas);
        }
        for (ColorButton currButton2 : this.colorButtons) {
            if (currButton2.getColor().equals(this.selectedColor)) {
                int selectedColorBorderWidth = displayWidth / 96;
                int selectedColorBorderHeight = displayWidth / 160;
                int beginX2 = this.absoluteBoundingRectangle.getMinX() - selectedColorBorderWidth;
                int beginY2 = this.absoluteBoundingRectangle.getMinY() - selectedColorBorderHeight;
                Drawable myDrawable2 = ContextHolder.getContext().getResources().getDrawable(R.drawable.selected);
                myDrawable2.setBounds(currButton2.getBoundingRectangle().getMinX() + beginX2, currButton2.getBoundingRectangle().getMinY() + beginY2, currButton2.getBoundingRectangle().getMaxX() + beginX2 + (selectedColorBorderWidth * 2), currButton2.getBoundingRectangle().getMaxY() + beginY2 + (selectedColorBorderHeight * 2));
                myDrawable2.draw(pCanvas);
            }
        }
    }

    public void makeChange(int pX, int pY) {
        int relativeX = pX - getAbsoluteBoundingRectangle().getMinX();
        int relativeY = pY - getAbsoluteBoundingRectangle().getMinY();
        EnumTileColors changedColor = fetchColorByXY(relativeX, relativeY);
        if (changedColor != null) {
            this.selectedColor = changedColor;
        }
    }

    public BRect getAbsoluteBoundingRectangle() {
        return this.absoluteBoundingRectangle;
    }

    public void setAbsoluteBoundingRectangle(BRect absoluteBoundingRectangle) {
        this.absoluteBoundingRectangle = absoluteBoundingRectangle;
    }

    public EnumTileColors getSelectedColor() {
        return this.selectedColor;
    }

    public void setSelectedColor(EnumTileColors selectedColor) {
        this.selectedColor = selectedColor;
    }

    public ArrayList<ColorButton> getColorButtons() {
        return this.colorButtons;
    }

    public void setColorButtons(ArrayList<ColorButton> colorButtons) {
        this.colorButtons = colorButtons;
    }
}
