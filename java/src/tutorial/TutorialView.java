package org.pixelepidemy.tutorial;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.AttributeSet;
import android.view.View;
import java.util.concurrent.TimeUnit;
import org.pixelepidemy.R;
import org.pixelepidemy.game.enums.EnumTutorialPages;
import org.pixelepidemy.game.util.ContextHolder;

/* JADX INFO: loaded from: classes.dex */
public class TutorialView extends View {
    private EnumTutorialPages currentTutorialPage;
    GameLoop gameLoop;

    private class GameLoop extends Thread {
        private volatile boolean running;

        private GameLoop() {
            this.running = true;
        }

        /* synthetic */ GameLoop(TutorialView tutorialView, GameLoop gameLoop) {
            this();
        }

        @Override // java.lang.Thread, java.lang.Runnable
        public void run() {
            while (this.running) {
                try {
                    TimeUnit.MILLISECONDS.sleep(1L);
                    TutorialView.this.postInvalidate();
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

    public TutorialView(Context context, AttributeSet attrs) {
        super(context, attrs);
        this.gameLoop = new GameLoop(this, null);
        this.gameLoop.run();
        this.currentTutorialPage = EnumTutorialPages.TUTORIAL_PAGE_1;
        ContextHolder.setContext(context);
    }

    @Override // android.view.View
    public void onDraw(Canvas canvas) {
        Drawable myDrawable = null;
        if (EnumTutorialPages.TUTORIAL_PAGE_1.equals(this.currentTutorialPage)) {
            myDrawable = getContext().getResources().getDrawable(R.drawable.tutorial_1);
        } else if (EnumTutorialPages.TUTORIAL_PAGE_2.equals(this.currentTutorialPage)) {
            myDrawable = getContext().getResources().getDrawable(R.drawable.tutorial_2);
        } else if (EnumTutorialPages.TUTORIAL_PAGE_3.equals(this.currentTutorialPage)) {
            myDrawable = getContext().getResources().getDrawable(R.drawable.tutorial_3);
        }
        if (myDrawable != null) {
            myDrawable.setBounds(0, 0, ContextHolder.getDisplayWidth(), ContextHolder.getDisplayHeight());
            myDrawable.draw(canvas);
        }
        this.gameLoop.start();
    }

    public boolean clickHasFinishedTutorial(int touchedX, int touchedY) {
        if (EnumTutorialPages.TUTORIAL_PAGE_1.equals(this.currentTutorialPage)) {
            setCurrentTutorialPage(EnumTutorialPages.TUTORIAL_PAGE_2);
        } else if (EnumTutorialPages.TUTORIAL_PAGE_2.equals(this.currentTutorialPage)) {
            setCurrentTutorialPage(EnumTutorialPages.TUTORIAL_PAGE_3);
        } else if (EnumTutorialPages.TUTORIAL_PAGE_3.equals(this.currentTutorialPage)) {
            return true;
        }
        return false;
    }

    public EnumTutorialPages getCurrentTutorialPage() {
        return this.currentTutorialPage;
    }

    public void setCurrentTutorialPage(EnumTutorialPages currentTutorialPage) {
        this.currentTutorialPage = currentTutorialPage;
    }
}
