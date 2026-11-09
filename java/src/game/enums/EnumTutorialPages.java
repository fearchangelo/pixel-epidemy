package org.pixelepidemy.game.enums;

/* JADX INFO: loaded from: classes.dex */
public enum EnumTutorialPages {
    TUTORIAL_PAGE_1(1),
    TUTORIAL_PAGE_2(2),
    TUTORIAL_PAGE_3(3);

    private int id;

    /* JADX INFO: renamed from: values, reason: to resolve conflict with enum method */
    public static EnumTutorialPages[] valuesCustom() {
        EnumTutorialPages[] enumTutorialPagesArrValuesCustom = values();
        int length = enumTutorialPagesArrValuesCustom.length;
        EnumTutorialPages[] enumTutorialPagesArr = new EnumTutorialPages[length];
        System.arraycopy(enumTutorialPagesArrValuesCustom, 0, enumTutorialPagesArr, 0, length);
        return enumTutorialPagesArr;
    }

    EnumTutorialPages(int pId) {
        this.id = pId;
    }

    public int getId() {
        return this.id;
    }

    public void setId(int id) {
        this.id = id;
    }
}
