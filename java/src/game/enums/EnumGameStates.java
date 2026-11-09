package org.pixelepidemy.game.enums;

import java.util.ArrayList;

/* JADX INFO: loaded from: classes.dex */
public enum EnumGameStates {
    SPLASH_SCREEN("Splash Screen"),
    MAIN_MENU("Main Menu"),
    GAME_NOT_STARTED("Game Not Started"),
    GAME_RUNNING("Game Running"),
    GAME_WON("Game Won"),
    GAME_LOST("Game Lost");

    private String stateDescription;

    /* JADX INFO: renamed from: values, reason: to resolve conflict with enum method */
    public static EnumGameStates[] valuesCustom() {
        EnumGameStates[] enumGameStatesArrValuesCustom = values();
        int length = enumGameStatesArrValuesCustom.length;
        EnumGameStates[] enumGameStatesArr = new EnumGameStates[length];
        System.arraycopy(enumGameStatesArrValuesCustom, 0, enumGameStatesArr, 0, length);
        return enumGameStatesArr;
    }

    EnumGameStates(String pStateDescription) {
        this.stateDescription = pStateDescription;
    }

    public static ArrayList<EnumGameStates> getAll() {
        ArrayList<EnumGameStates> returnList = new ArrayList<>();
        for (EnumGameStates currGameState : valuesCustom()) {
            returnList.add(currGameState);
        }
        return returnList;
    }

    public String getStateDescription() {
        return this.stateDescription;
    }

    public void setStateDescription(String stateDescription) {
        this.stateDescription = stateDescription;
    }
}
