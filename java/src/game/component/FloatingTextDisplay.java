package org.pixelepidemy.game.component;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.support.v4.view.MotionEventCompat;
import org.pixelepidemy.R;
import org.pixelepidemy.game.util.ContextHolder;
import org.pixelepidemy.game.util.FontHolder;

/* JADX INFO: loaded from: classes.dex */
public class FloatingTextDisplay {
    private boolean exitScreenAfterCentered;
    private long msSinceReachedMiddle;
    final int displayWidth = ContextHolder.getDisplayWidth();
    final int displayHeight = ContextHolder.getDisplayHeight();
    private String textContent = "";
    private float coordX = 0.0f;
    private float coordY = 0.0f;
    private float speedX = 0.0f;
    private float speedY = 0.0f;
    private float accelX = 0.0f;
    private float accelY = 0.0f;
    private Paint myPaint = new Paint();

    public void setDefaultParameters() {
        this.textContent = "TEST!!!";
        this.coordX = 0.0f;
        this.coordY = 30.0f;
        this.speedX = 2.0f;
        this.speedY = 0.0f;
        this.accelX = 1.0f;
        this.accelY = 0.0f;
    }

    public void setParametersStageName() {
        this.coordX = 0 - ((int) (((double) this.displayWidth) / 1.6d));
        this.coordY = (int) (((double) this.displayHeight) / 26.66d);
        this.speedX = (int) (((double) this.displayWidth) / 2.4d);
        this.speedY = 0.0f;
        this.accelX = (this.displayWidth / 96) * (-1);
        this.accelY = 0.0f;
        this.msSinceReachedMiddle = 0L;
        int textSize = ContextHolder.getContext().getResources().getDimensionPixelSize(R.dimen.font_size_small);
        this.myPaint.setTextSize(textSize);
        this.myPaint.setTextScaleX(1.5f);
        this.myPaint.setTypeface(FontHolder.getInstance().getMolotFont());
        this.myPaint.setARGB(MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, 242, 0);
        this.myPaint.setAntiAlias(true);
        this.myPaint.setShadowLayer(5.0f, 1.0f, 1.0f, -16777216);
        this.exitScreenAfterCentered = false;
    }

    public void setParametersWonLost() {
        this.coordX = 0 - ((int) (((double) this.displayWidth) / 1.2d));
        this.coordY = this.displayHeight / 4;
        this.speedX = (int) (((double) this.displayWidth) / 2.4d);
        this.speedY = 0.0f;
        this.accelX = (this.displayWidth / 96) * (-1);
        this.accelY = 0.0f;
        this.msSinceReachedMiddle = 0L;
        int textSize = ContextHolder.getContext().getResources().getDimensionPixelSize(R.dimen.font_size_big);
        this.myPaint.setTextSize(textSize);
        this.myPaint.setTextScaleX(1.5f);
        this.myPaint.setTypeface(FontHolder.getInstance().getMolotFont());
        this.myPaint.setARGB(MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, 242, 0);
        this.myPaint.setAntiAlias(true);
        this.myPaint.setShadowLayer(20.0f, 5.0f, 5.0f, -16777216);
        this.exitScreenAfterCentered = false;
    }

    public void setParametersTouchToContinue() {
        this.coordX = 0 - ((int) (((double) this.displayWidth) / 1.2d));
        this.coordY = (int) (((double) this.displayHeight) / 2.66d);
        this.speedX = (int) (((double) this.displayWidth) / 2.4d);
        this.speedY = 0.0f;
        this.accelX = (this.displayWidth / 96) * (-1);
        this.accelY = 0.0f;
        this.msSinceReachedMiddle = 0L;
        int textSize = ContextHolder.getContext().getResources().getDimensionPixelSize(R.dimen.font_size_small);
        this.myPaint.setTextSize(textSize);
        this.myPaint.setTextScaleX(1.5f);
        this.myPaint.setTypeface(FontHolder.getInstance().getMolotFont());
        this.myPaint.setARGB(MotionEventCompat.ACTION_MASK, MotionEventCompat.ACTION_MASK, 242, 0);
        this.myPaint.setAntiAlias(true);
        this.myPaint.setShadowLayer(15.0f, 2.5f, 2.5f, -16777216);
        this.exitScreenAfterCentered = false;
    }

    public void update(long pMsSinceLastUpdate) {
        float timeMultiplier = pMsSinceLastUpdate / 1000.0f;
        this.speedX += this.accelX * timeMultiplier;
        this.speedY += this.accelY * timeMultiplier;
        this.coordX += this.speedX * timeMultiplier;
        this.coordY += this.speedY * timeMultiplier;
        if (this.coordX >= (this.displayWidth / 2) - (this.myPaint.measureText(this.textContent) / 2.0f)) {
            this.msSinceReachedMiddle += pMsSinceLastUpdate;
            this.coordX = (this.displayWidth / 2) - (this.myPaint.measureText(this.textContent) / 2.0f);
            if (this.msSinceReachedMiddle < 2000) {
                this.speedX = 0.0f;
                this.accelX = 0.0f;
            } else if (this.exitScreenAfterCentered) {
                this.speedX = 100.0f;
                this.accelX = 50.0f;
            }
        }
    }

    public void drawSelf(Canvas pCanvas) {
        pCanvas.drawText(this.textContent, this.coordX, this.coordY, this.myPaint);
    }

    public String getTextContent() {
        return this.textContent;
    }

    public void setTextContent(String textContent) {
        this.textContent = textContent;
    }

    public float getCoordX() {
        return this.coordX;
    }

    public void setCoordX(float coordX) {
        this.coordX = coordX;
    }

    public float getCoordY() {
        return this.coordY;
    }

    public void setCoordY(float coordY) {
        this.coordY = coordY;
    }

    public float getSpeedX() {
        return this.speedX;
    }

    public void setSpeedX(float speedX) {
        this.speedX = speedX;
    }

    public float getSpeedY() {
        return this.speedY;
    }

    public void setSpeedY(float speedY) {
        this.speedY = speedY;
    }

    public float getAccelX() {
        return this.accelX;
    }

    public void setAccelX(float accelX) {
        this.accelX = accelX;
    }

    public float getAccelY() {
        return this.accelY;
    }

    public void setAccelY(float accelY) {
        this.accelY = accelY;
    }

    public Paint getMyPaint() {
        return this.myPaint;
    }

    public void setMyPaint(Paint myPaint) {
        this.myPaint = myPaint;
    }
}
