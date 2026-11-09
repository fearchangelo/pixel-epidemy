package org.pixelepidemy.game.util;

import org.pixelepidemy.game.enums.EnumGameModes;
import org.pixelepidemy.game.enums.EnumGameStates;
import org.pixelepidemy.game.enums.EnumStages;

/* JADX INFO: loaded from: classes.dex */
public class GameStateHolder {
    private static GameStateHolder myInstance;
    private EnumGameModes currentGameMode;
    private EnumStages currentStage;
    private EnumGameStates gameState = EnumGameStates.SPLASH_SCREEN;

    private GameStateHolder() {
    }

    public static GameStateHolder getInstance() {
        if (myInstance == null) {
            myInstance = new GameStateHolder();
        }
        return myInstance;
    }

    public EnumGameStates getGameState() {
        return this.gameState;
    }

    public void setGameState(EnumGameStates pGameState) {
        this.gameState = pGameState;
    }

    public EnumStages getCurrentStage() {
        return this.currentStage;
    }

    public void setCurrentStage(EnumStages currentStage) {
        this.currentStage = currentStage;
    }

    public EnumGameModes getCurrentGameMode() {
        return this.currentGameMode;
    }

    public void setCurrentGameMode(EnumGameModes currentGameMode) {
        this.currentGameMode = currentGameMode;
    }
}
