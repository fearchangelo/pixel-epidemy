package org.pixelepidemy.game.component;

import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.support.v4.view.MotionEventCompat;
import java.util.ArrayList;
import java.util.Collection;
import org.pixelepidemy.R;
import org.pixelepidemy.game.component.subcomponent.BoardTile;
import org.pixelepidemy.game.enums.EnumStages;
import org.pixelepidemy.game.enums.EnumTileColors;
import org.pixelepidemy.game.util.ContextHolder;
import org.pixelepidemy.game.util.UtilFunction;

/* JADX INFO: loaded from: classes.dex */
public class Board {
    private static final int defaultHeight = 10;
    private static final int defaultMaxNumberTilesToBlur = 120;
    private static final int defaultMinNumberTilesToBlur = 80;
    private static final int defaultWidth = 10;
    private ArrayList<EnumTileColors> colors;
    private Collection<BoardTile> elements;
    private int height;
    private int numberPixelsAffected;
    private int width;
    private static int displayWidth = ContextHolder.getDisplayWidth();
    private static int displayHeight = ContextHolder.getDisplayHeight();
    private static final int startingX = displayWidth / 24;
    private static final int startingY = displayHeight / 40;
    private static final int borderWidth = (int) (((double) displayWidth) / 10.66666d);
    private static final int borderHeight = (int) (((double) displayHeight) / 17.77777d);
    private static final int tileWidth = (int) (((double) displayWidth) / 13.71428d);
    private static final int tileHeight = (int) (((double) displayHeight) / 22.85714d);

    public Board() {
        this(10, 10);
    }

    public Board(int pWidth, int pHeight) {
        this.width = pWidth;
        this.height = pHeight;
        this.elements = new ArrayList();
        this.colors = EnumTileColors.getAll();
        this.numberPixelsAffected = 0;
        randomizeBoardTiles();
        blurBoardTiles(UtilFunction.randomInt(defaultMinNumberTilesToBlur, defaultMaxNumberTilesToBlur));
    }

    public Board(EnumStages pStage) {
        EnumTileColors[][] tileColorArray = pStage.getTileColorsArray();
        this.width = pStage.getWidth().intValue();
        this.height = pStage.getHeight().intValue();
        this.elements = new ArrayList();
        this.colors = EnumTileColors.getAll();
        if (this.width != 0 && this.height != 0) {
            for (int row = 0; row < this.width; row++) {
                for (int col = 0; col < this.height; col++) {
                    BoardTile currBoardTile = new BoardTile(row, col, tileColorArray[col][row]);
                    this.elements.add(currBoardTile);
                }
            }
        } else {
            this.width = 10;
            this.height = 10;
            randomizeBoardTiles();
            blurBoardTiles(UtilFunction.randomInt(defaultMinNumberTilesToBlur, defaultMaxNumberTilesToBlur));
        }
        this.numberPixelsAffected = 0;
    }

    public boolean areAllBoardTilesSameColor() {
        BoardTile sampleTile = (BoardTile) ((ArrayList) this.elements).get(0);
        EnumTileColors sampleTileColor = sampleTile.getTileColor();
        for (BoardTile currentTile : this.elements) {
            if (!currentTile.getTileColor().equals(sampleTileColor)) {
                return false;
            }
        }
        return true;
    }

    public EnumTileColors randomTileColor() {
        int qtyColors = this.colors.size();
        return this.colors.get(UtilFunction.randomInt(qtyColors));
    }

    public void randomizeBoardTiles() {
        for (int row = 0; row < this.width; row++) {
            for (int col = 0; col < this.height; col++) {
                this.elements.add(new BoardTile(row, col, randomTileColor()));
            }
        }
    }

    public void blurBoardTiles(int qtyTilesToBlur) {
        for (int i = 0; i < qtyTilesToBlur; i++) {
            int randomRow = UtilFunction.randomInt(this.width);
            int randomCol = UtilFunction.randomInt(this.height);
            EnumTileColors currentTileColor = getBoardTileByRowCol(randomRow, randomCol).getTileColor();
            double randomNeighbourTile = Math.random();
            int rowToChange = randomRow;
            int colToChange = randomCol;
            if (randomNeighbourTile < 0.125d) {
                rowToChange++;
            } else if (randomNeighbourTile < 0.25d) {
                rowToChange--;
            } else if (randomNeighbourTile < 0.375d) {
                colToChange++;
            } else if (randomNeighbourTile < 0.5d) {
                colToChange--;
            } else if (randomNeighbourTile < 0.625d) {
                rowToChange++;
                colToChange++;
            } else if (randomNeighbourTile < 0.75d) {
                rowToChange--;
                colToChange++;
            } else if (randomNeighbourTile < 0.875d) {
                rowToChange++;
                colToChange--;
            } else {
                rowToChange--;
                colToChange--;
            }
            if (isValidCoordinate(rowToChange, colToChange)) {
                getBoardTileByRowCol(randomRow, randomCol).setTileColor(currentTileColor);
            }
        }
    }

    private void setAllElementsNotYetUpdated() {
        for (BoardTile currentBoardTile : this.elements) {
            currentBoardTile.setAlreadyUpdated(false);
        }
    }

    private BoardTile getBoardTileByRowCol(int pRow, int pCol) {
        for (BoardTile currentBoardTile : this.elements) {
            if (currentBoardTile.getRow() == pRow && currentBoardTile.getCol() == pCol) {
                return currentBoardTile;
            }
        }
        return null;
    }

    private boolean isValidCoordinate(int pRow, int pCol) {
        return pRow >= 0 && pCol >= 0 && pRow < this.width && pCol < this.height;
    }

    private int paintTile(int pRow, int pCol, EnumTileColors oldColor, EnumTileColors newColor) {
        if (isValidCoordinate(pRow, pCol)) {
            BoardTile currTile = getBoardTileByRowCol(pRow, pCol);
            if (!currTile.isAlreadyUpdated()) {
                currTile.setAlreadyUpdated(true);
                if (currTile.getTileColor().equals(oldColor) && !currTile.getTileColor().equals(newColor)) {
                    currTile.setTileColor(newColor);
                    currTile.setMsSinceChangedColor(0L);
                    return paintTile(pRow, pCol - 1, oldColor, newColor) + 1 + paintTile(pRow, pCol + 1, oldColor, newColor) + paintTile(pRow - 1, pCol, oldColor, newColor) + paintTile(pRow + 1, pCol, oldColor, newColor);
                }
            }
        }
        return 0;
    }

    public boolean makePlay(int pTouchedX, int pTouchedY, EnumTileColors pTileColor) {
        if (pTouchedX < startingX + borderWidth || pTouchedY < startingY + borderHeight) {
            return false;
        }
        int affectedTileRow = ((pTouchedX - startingX) - borderWidth) / tileWidth;
        int affectedTileCol = ((pTouchedY - startingY) - borderHeight) / tileHeight;
        if (!isValidCoordinate(affectedTileRow, affectedTileCol)) {
            return false;
        }
        setAllElementsNotYetUpdated();
        BoardTile affectedTile = getBoardTileByRowCol(affectedTileRow, affectedTileCol);
        this.numberPixelsAffected = paintTile(affectedTileRow, affectedTileCol, affectedTile.getTileColor(), pTileColor);
        return this.numberPixelsAffected > 0;
    }

    private void drawBoardTile(Canvas pCanvas, int pRow, int pCol, EnumTileColors pColor, int pAlpha) {
        int resourceToDrawID = pColor.getIdTileColor();
        Drawable myDrawable = ContextHolder.getContext().getResources().getDrawable(resourceToDrawID);
        int drawRow = startingX + borderWidth + (tileWidth * pRow);
        int drawCol = startingY + borderHeight + (tileHeight * pCol);
        int drawWidth = tileWidth;
        int drawHeight = tileHeight;
        myDrawable.setAlpha(pAlpha);
        myDrawable.setBounds(drawRow, drawCol, drawRow + drawWidth, drawCol + drawHeight);
        myDrawable.draw(pCanvas);
    }

    public void drawSelf(Canvas pCanvas) {
        Drawable myDrawable = ContextHolder.getContext().getResources().getDrawable(R.drawable.frame);
        myDrawable.setBounds(displayWidth / 24, displayHeight / 40, (int) (((double) displayWidth) / 1.04347d), (int) (((double) displayHeight) / 1.73913d));
        myDrawable.draw(pCanvas);
        for (BoardTile currTile : this.elements) {
            drawBoardTile(pCanvas, currTile.getRow(), currTile.getCol(), currTile.getOldTileColor(), MotionEventCompat.ACTION_MASK);
        }
        for (BoardTile currTile2 : this.elements) {
            drawBoardTile(pCanvas, currTile2.getRow(), currTile2.getCol(), currTile2.getTileColor(), currTile2.getTransparency());
        }
    }

    public void update(long pMsElapsed) {
        for (BoardTile currTile : this.elements) {
            currTile.update(pMsElapsed);
        }
    }

    public int getWidth() {
        return this.width;
    }

    public void setWidth(int width) {
        this.width = width;
    }

    public int getHeight() {
        return this.height;
    }

    public void setHeight(int height) {
        this.height = height;
    }

    public Collection<BoardTile> getElements() {
        return this.elements;
    }

    public void setElements(Collection<BoardTile> elements) {
        this.elements = elements;
    }
}
