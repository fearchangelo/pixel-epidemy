package org.pixelepidemy.game.enums;

/* JADX INFO: loaded from: classes.dex */
public enum EnumGameModes {
    QUICK_PLAY(1),
    PUZZLE_MODE(2);

    public static final String parameterKey = "gameMode";
    private int id;

    /* JADX INFO: renamed from: values, reason: to resolve conflict with enum method */
    public static EnumGameModes[] valuesCustom() {
        EnumGameModes[] enumGameModesArrValuesCustom = values();
        int length = enumGameModesArrValuesCustom.length;
        EnumGameModes[] enumGameModesArr = new EnumGameModes[length];
        System.arraycopy(enumGameModesArrValuesCustom, 0, enumGameModesArr, 0, length);
        return enumGameModesArr;
    }

    EnumGameModes(int pId) {
        this.id = pId;
    }

    public int getId() {
        return this.id;
    }

    public void setId(int id) {
        this.id = id;
    }
}
