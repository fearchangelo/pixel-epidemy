package org.pixelepidemy.game;

import android.content.Context;
import android.graphics.Canvas;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;
import java.util.concurrent.TimeUnit;
import org.pixelepidemy.game.component.Background;
import org.pixelepidemy.game.component.Board;
import org.pixelepidemy.game.component.ColorSelector;
import org.pixelepidemy.game.component.FloatingTextDisplay;
import org.pixelepidemy.game.component.MovesCounter;
import org.pixelepidemy.game.component.MyCountdownTimer;
import org.pixelepidemy.game.component.RetryButton;
import org.pixelepidemy.game.enums.EnumGameModes;
import org.pixelepidemy.game.enums.EnumGameStates;
import org.pixelepidemy.game.enums.EnumStages;
import org.pixelepidemy.game.util.ContextHolder;
import org.pixelepidemy.game.util.GameStateHolder;

/* JADX INFO: loaded from: classes.dex */
public class GameMainView extends View {
    private Background background;
    private ColorSelector colorSelector;
    private MyCountdownTimer countdownTimer;
    private FloatingTextDisplay floatingTextDisplay;
    private FloatingTextDisplay floatingTextDisplayWonLost;
    private FloatingTextDisplay floatingTextTouchToContinue;
    private Board gameBoard;
    GameLoop gameLoop;
    private MovesCounter movesCounter;
    private long msSinceFinishedGame;
    private long msSinceLastUpdate;
    private RetryButton retryButton;

    private class GameLoop extends Thread {
        private volatile boolean running;

        private GameLoop() {
            this.running = true;
        }

        /* synthetic */ GameLoop(GameMainView gameMainView, GameLoop gameLoop) {
            this();
        }

        @Override // java.lang.Thread, java.lang.Runnable
        public void run() {
            while (this.running) {
                try {
                    TimeUnit.MILLISECONDS.sleep(1L);
                    GameMainView.this.postInvalidate();
                    pause();
                } catch (InterruptedException e) {
                    this.running = false;
                }
            }
        }

        public void pause() {
            this.running = false;
        }

        @Override // java.lang.Thread
        public void start() {
            this.running = true;
            run();
        }

        public void safeStop() {
            this.running = false;
            interrupt();
        }
    }

    public void unload() {
        this.gameLoop.safeStop();
        this.countdownTimer.cancel();
    }

    public GameMainView(Context context, AttributeSet attrs) {
        super(context, attrs);
        if (GameStateHolder.getInstance().getCurrentGameMode().equals(EnumGameModes.PUZZLE_MODE)) {
            GameStateHolder.getInstance().setCurrentStage(EnumStages.STAGE_1);
        } else if (GameStateHolder.getInstance().getCurrentGameMode().equals(EnumGameModes.QUICK_PLAY)) {
            GameStateHolder.getInstance().setCurrentStage(EnumStages.STAGE_RANDOM);
        }
        initComponents();
    }

    public void initComponents() {
        ContextHolder.setContext(getContext());
        this.gameLoop = new GameLoop(this, null);
        this.gameLoop.run();
        EnumStages currentStage = GameStateHolder.getInstance().getCurrentStage();
        this.background = new Background();
        this.gameBoard = new Board(currentStage);
        this.colorSelector = new ColorSelector();
        this.retryButton = new RetryButton();
        this.floatingTextDisplay = new FloatingTextDisplay();
        this.floatingTextDisplay.setTextContent(GameStateHolder.getInstance().getCurrentStage().getStageName());
        this.floatingTextDisplay.setParametersStageName();
        this.floatingTextDisplayWonLost = null;
        this.floatingTextTouchToContinue = null;
        this.countdownTimer = new MyCountdownTimer(90000L, 100L);
        this.countdownTimer.start();
        this.movesCounter = new MovesCounter(currentStage.getNumberOfPlays().intValue());
        this.msSinceLastUpdate = System.currentTimeMillis();
        this.msSinceFinishedGame = 0L;
        GameStateHolder.getInstance().setGameState(EnumGameStates.GAME_RUNNING);
    }

    public void checkGameStateChangeAfterPlay() {
        if (this.gameBoard.areAllBoardTilesSameColor()) {
            GameStateHolder.getInstance().setGameState(EnumGameStates.GAME_WON);
            GameStateHolder.getInstance().setCurrentStage(EnumStages.getNextStage(GameStateHolder.getInstance().getCurrentStage()));
        } else if (this.movesCounter.getPlaysLeft() == 0) {
            GameStateHolder.getInstance().setGameState(EnumGameStates.GAME_LOST);
        }
    }

    @Override // android.view.View
    public boolean onTouchEvent(MotionEvent event) {
        if (event.getAction() == 1) {
            int touchedX = (int) event.getX();
            int touchedY = (int) event.getY();
            if (GameStateHolder.getInstance().getGameState().equals(EnumGameStates.GAME_WON)) {
                if (this.msSinceFinishedGame > 2000) {
                    this.countdownTimer.cancel();
                    initComponents();
                }
            } else if (GameStateHolder.getInstance().getGameState().equals(EnumGameStates.GAME_LOST)) {
                if (this.msSinceFinishedGame > 2000) {
                    this.countdownTimer.cancel();
                    initComponents();
                }
            } else if (this.retryButton.getAbsoluteBoundingRectangle().isPointInside(touchedX, touchedY)) {
                this.countdownTimer.cancel();
                initComponents();
            } else if (this.colorSelector.getAbsoluteBoundingRectangle().isPointInside(touchedX, touchedY)) {
                this.colorSelector.makeChange(touchedX, touchedY);
            } else if (this.gameBoard.makePlay(touchedX, touchedY, this.colorSelector.getSelectedColor())) {
                this.movesCounter.decrementPlaysLeft();
                checkGameStateChangeAfterPlay();
            }
        }
        invalidate();
        return true;
    }

    @Override // android.view.View
    public void onDraw(Canvas canvas) {
        long msElapsed = System.currentTimeMillis() - this.msSinceLastUpdate;
        this.msSinceLastUpdate = System.currentTimeMillis();
        if (this.background != null) {
            this.background.drawSelf(canvas);
        }
        if (this.gameBoard != null) {
            this.gameBoard.update(msElapsed);
            this.gameBoard.drawSelf(canvas);
        }
        if (this.colorSelector != null) {
            this.colorSelector.drawSelf(canvas);
        }
        if (this.countdownTimer != null) {
            this.countdownTimer.drawSelf(canvas);
        }
        if (this.movesCounter != null) {
            this.movesCounter.drawSelf(canvas);
        }
        if (this.retryButton != null) {
            this.retryButton.drawSelf(canvas);
        }
        if (this.floatingTextDisplay != null) {
            this.floatingTextDisplay.update(msElapsed);
            this.floatingTextDisplay.drawSelf(canvas);
        }
        if (GameStateHolder.getInstance().getGameState().equals(EnumGameStates.GAME_WON) || GameStateHolder.getInstance().getGameState().equals(EnumGameStates.GAME_LOST)) {
            this.msSinceFinishedGame += msElapsed;
            this.countdownTimer.cancel();
            if (this.floatingTextDisplayWonLost == null) {
                this.floatingTextDisplayWonLost = new FloatingTextDisplay();
                this.floatingTextDisplayWonLost.setParametersWonLost();
                if (GameStateHolder.getInstance().getGameState().equals(EnumGameStates.GAME_WON)) {
                    this.floatingTextDisplayWonLost.setTextContent("You won!");
                } else {
                    this.floatingTextDisplayWonLost.setTextContent("You lost!");
                }
            } else {
                this.floatingTextDisplayWonLost.update(msElapsed);
            }
            if (this.floatingTextDisplayWonLost != null) {
                this.floatingTextDisplayWonLost.drawSelf(canvas);
            }
            if (this.msSinceFinishedGame > 2000) {
                if (this.floatingTextTouchToContinue == null) {
                    this.floatingTextTouchToContinue = new FloatingTextDisplay();
                    this.floatingTextTouchToContinue.setParametersTouchToContinue();
                    if (GameStateHolder.getInstance().getGameState().equals(EnumGameStates.GAME_WON)) {
                        this.floatingTextTouchToContinue.setTextContent("Touch to continue!");
                    } else {
                        this.floatingTextTouchToContinue.setTextContent("Touch to try again!");
                    }
                } else {
                    this.floatingTextTouchToContinue.update(msElapsed);
                }
            }
            if (this.floatingTextTouchToContinue != null) {
                this.floatingTextTouchToContinue.drawSelf(canvas);
            }
        }
        this.gameLoop.start();
    }
}
