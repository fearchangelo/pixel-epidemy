package org.pixelepidemy.splash;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.drawable.Drawable;
import android.support.v4.view.MotionEventCompat;
import android.util.AttributeSet;
import android.view.View;
import java.util.concurrent.TimeUnit;
import org.pixelepidemy.R;
import org.pixelepidemy.game.util.ContextHolder;

/* JADX INFO: loaded from: classes.dex */
public class SplashScreenView extends View {
    GameLoop gameLoop;
    private long msSinceLastUpdate;
    private long msSinceStartedSplash;

    private class GameLoop extends Thread {
        private volatile boolean running;

        private GameLoop() {
            this.running = true;
        }

        /* synthetic */ GameLoop(SplashScreenView splashScreenView, GameLoop gameLoop) {
            this();
        }

        @Override // java.lang.Thread, java.lang.Runnable
        public void run() {
            while (this.running) {
                try {
                    TimeUnit.MILLISECONDS.sleep(1L);
                    SplashScreenView.this.postInvalidate();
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
    }

    public SplashScreenView(Context context, AttributeSet attrs) {
        super(context, attrs);
        this.gameLoop = new GameLoop(this, null);
        this.gameLoop.run();
        this.msSinceLastUpdate = System.currentTimeMillis();
        this.msSinceStartedSplash = 0L;
        ContextHolder.setContext(context);
    }

    @Override // android.view.View
    public void onDraw(Canvas canvas) {
        Drawable myDrawable;
        int fadeAlpha;
        long msElapsed = System.currentTimeMillis() - this.msSinceLastUpdate;
        this.msSinceLastUpdate = System.currentTimeMillis();
        this.msSinceStartedSplash += msElapsed;
        if (this.msSinceStartedSplash < 3000) {
            myDrawable = getContext().getResources().getDrawable(R.drawable.splash);
        } else {
            myDrawable = getContext().getResources().getDrawable(R.drawable.title);
        }
        myDrawable.setAlpha(MotionEventCompat.ACTION_MASK);
        myDrawable.setBounds(0, 0, ContextHolder.getDisplayWidth(), ContextHolder.getDisplayHeight());
        myDrawable.draw(canvas);
        int msLongAsInt = (int) this.msSinceStartedSplash;
        if (this.msSinceStartedSplash < 500) {
            fadeAlpha = 255 - ((msLongAsInt * MotionEventCompat.ACTION_MASK) / 500);
        } else if (this.msSinceStartedSplash > 2500 && this.msSinceStartedSplash < 3000) {
            fadeAlpha = ((msLongAsInt - 2500) * MotionEventCompat.ACTION_MASK) / 500;
        } else if (this.msSinceStartedSplash > 3000 && this.msSinceStartedSplash < 3500) {
            fadeAlpha = 255 - (((msLongAsInt - 3000) * MotionEventCompat.ACTION_MASK) / 500);
        } else {
            fadeAlpha = 0;
        }
        if (fadeAlpha < 0) {
            fadeAlpha = 0;
        } else if (fadeAlpha > 255) {
            fadeAlpha = MotionEventCompat.ACTION_MASK;
        }
        Paint currPaint = new Paint();
        currPaint.setARGB(fadeAlpha, 0, 0, 0);
        canvas.drawRect(0.0f, 0.0f, ContextHolder.getDisplayWidth(), ContextHolder.getDisplayHeight(), currPaint);
        this.gameLoop.start();
    }
}
