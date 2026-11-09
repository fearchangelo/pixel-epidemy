package org.pixelepidemy.game.enums;

import android.support.v4.view.MotionEventCompat;
import java.util.ArrayList;
import org.pixelepidemy.R;
import org.pixelepidemy.game.component.subcomponent.TileColor;

/* JADX INFO: loaded from: classes.dex */
public enum EnumTileColors {
    RED("RED", new TileColor(MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, 0, 0), R.drawable.pix_vermelho),
    YELLOW("YELLOW", new TileColor(MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, 0), R.drawable.pix_amarelo),
    GREEN("GREEN", new TileColor(MotionEventCompat.ACTION_MASK, 0, MotionEventCompat.ACTION_MASK, 0), R.drawable.pix_verde),
    BLUE("BLUE", new TileColor(MotionEventCompat.ACTION_MASK, 0, 0, MotionEventCompat.ACTION_MASK), R.drawable.pix_azul),
    BLACK("BLACK", new TileColor(MotionEventCompat.ACTION_MASK, 0, 0, 0), R.drawable.pix_preto),
    WHITE("WHITE", new TileColor(MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK), R.drawable.pix_branco);

    private int idTileColor;
    private TileColor tileColor;
    private String tileColorCode;

    /* JADX INFO: renamed from: values, reason: to resolve conflict with enum method */
    public static EnumTileColors[] valuesCustom() {
        EnumTileColors[] enumTileColorsArrValuesCustom = values();
        int length = enumTileColorsArrValuesCustom.length;
        EnumTileColors[] enumTileColorsArr = new EnumTileColors[length];
        System.arraycopy(enumTileColorsArrValuesCustom, 0, enumTileColorsArr, 0, length);
        return enumTileColorsArr;
    }

    EnumTileColors(String pTileColorCode, TileColor pTileColor, int pIdTileColor) {
        this.tileColorCode = pTileColorCode;
        this.tileColor = pTileColor;
        this.idTileColor = pIdTileColor;
    }

    public String getTileColorCode() {
        return this.tileColorCode;
    }

    public void setTileColorCode(String tileColorCode) {
        this.tileColorCode = tileColorCode;
    }

    public TileColor getTileColor() {
        return this.tileColor;
    }

    public void setTileColor(TileColor tileColor) {
        this.tileColor = tileColor;
    }

    public int getIdTileColor() {
        return this.idTileColor;
    }

    public void setIdTileColor(int idTileColor) {
        this.idTileColor = idTileColor;
    }

    public static ArrayList<TileColor> getAllTileColors() {
        ArrayList<TileColor> returnList = new ArrayList<>();
        for (EnumTileColors currTileColor : valuesCustom()) {
            returnList.add(currTileColor.getTileColor());
        }
        return returnList;
    }

    public static ArrayList<EnumTileColors> getAll() {
        ArrayList<EnumTileColors> returnList = new ArrayList<>();
        for (EnumTileColors currTileColor : valuesCustom()) {
            returnList.add(currTileColor);
        }
        return returnList;
    }
}
