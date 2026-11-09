package org.pixelepidemy.game.component;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.os.CountDownTimer;
import android.support.v4.view.MotionEventCompat;
import java.text.DecimalFormat;
import org.pixelepidemy.R;
import org.pixelepidemy.game.enums.EnumGameStates;
import org.pixelepidemy.game.enums.EnumStages;
import org.pixelepidemy.game.util.ContextHolder;
import org.pixelepidemy.game.util.FontHolder;
import org.pixelepidemy.game.util.GameStateHolder;

/* JADX INFO: loaded from: classes.dex */
public class MyCountdownTimer extends CountDownTimer {
    private EnumStages stageWhenTimerStarted;
    private boolean timeIsUp;
    private String timerDisplayString;

    public MyCountdownTimer(long millisInFuture, long countDownInterval) {
        super(millisInFuture, countDownInterval);
        Float floatToDisplay = new Float(millisInFuture);
        String stringToDisplay = new DecimalFormat("00.0").format(Float.valueOf(floatToDisplay.floatValue() / 1000.0f));
        this.timerDisplayString = "Time Left: " + stringToDisplay;
        this.timeIsUp = false;
        this.stageWhenTimerStarted = GameStateHolder.getInstance().getCurrentStage();
    }

    @Override // android.os.CountDownTimer
    public void onFinish() {
        this.timerDisplayString = "Time Left: 00.0";
        this.timeIsUp = true;
        if (GameStateHolder.getInstance().getGameState().equals(EnumGameStates.GAME_RUNNING)) {
            if (GameStateHolder.getInstance().getCurrentStage().equals(this.stageWhenTimerStarted)) {
                GameStateHolder.getInstance().setGameState(EnumGameStates.GAME_LOST);
            } else {
                System.out.println("Bug caught!");
            }
        }
    }

    @Override // android.os.CountDownTimer
    public void onTick(long millisUntilFinished) {
        Float floatToDisplay = new Float(millisUntilFinished);
        String stringToDisplay = new DecimalFormat("00.0").format(Float.valueOf(floatToDisplay.floatValue() / 1000.0f));
        this.timerDisplayString = "Time Left: " + stringToDisplay;
    }

    public void drawSelf(Canvas pCanvas) {
        Paint currentBrush = new Paint();
        int textSize = ContextHolder.getContext().getResources().getDimensionPixelSize(R.dimen.font_size_small);
        currentBrush.setTextSize(textSize);
        currentBrush.setTextScaleX(1.5f);
        currentBrush.setTypeface(FontHolder.getInstance().getMolotFont());
        currentBrush.setARGB(MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, 242, 0);
        currentBrush.setAntiAlias(true);
        currentBrush.setShadowLayer(5.0f, 1.0f, 1.0f, -16777216);
        pCanvas.drawText(this.timerDisplayString, ContextHolder.getDisplayWidth() / 6, ((int) (((double) ContextHolder.getDisplayHeight()) / 1.15d)) - (ContextHolder.getDisplayHeight() / 16), currentBrush);
    }

    public String getTimerDisplayString() {
        return this.timerDisplayString;
    }

    public void setTimerDisplayString(String timerDisplayString) {
        this.timerDisplayString = timerDisplayString;
    }

    public boolean isTimeIsUp() {
        return this.timeIsUp;
    }

    public void setTimeIsUp(boolean timeIsUp) {
        this.timeIsUp = timeIsUp;
    }
}
