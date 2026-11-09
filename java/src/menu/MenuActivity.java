package org.pixelepidemy.menu;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import org.pixelepidemy.R;
import org.pixelepidemy.game.GameMainActivity;
import org.pixelepidemy.game.enums.EnumGameModes;
import org.pixelepidemy.game.util.GameStateHolder;
import org.pixelepidemy.tutorial.TutorialActivity;

/* JADX INFO: loaded from: classes.dex */
public class MenuActivity extends Activity {
    @Override // android.app.Activity
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.menu);
        Button quickPlayButton = (Button) findViewById(R.id.QuickPlay);
        quickPlayButton.setOnClickListener(new View.OnClickListener() { // from class: org.pixelepidemy.menu.MenuActivity.1
            @Override // android.view.View.OnClickListener
            public void onClick(View v) {
                GameStateHolder.getInstance().setCurrentGameMode(EnumGameModes.QUICK_PLAY);
                Intent startGameIntent = new Intent(MenuActivity.this, (Class<?>) GameMainActivity.class);
                MenuActivity.this.startActivity(startGameIntent);
            }
        });
        Button puzzleModeButton = (Button) findViewById(R.id.Puzzle);
        puzzleModeButton.setOnClickListener(new View.OnClickListener() { // from class: org.pixelepidemy.menu.MenuActivity.2
            @Override // android.view.View.OnClickListener
            public void onClick(View v) {
                GameStateHolder.getInstance().setCurrentGameMode(EnumGameModes.PUZZLE_MODE);
                Intent startGameIntent = new Intent(MenuActivity.this, (Class<?>) GameMainActivity.class);
                MenuActivity.this.startActivity(startGameIntent);
            }
        });
        Button tutorialButton = (Button) findViewById(R.id.Tutorial);
        tutorialButton.setOnClickListener(new View.OnClickListener() { // from class: org.pixelepidemy.menu.MenuActivity.3
            @Override // android.view.View.OnClickListener
            public void onClick(View v) {
                Intent startTutorialIntent = new Intent(MenuActivity.this, (Class<?>) TutorialActivity.class);
                MenuActivity.this.startActivity(startTutorialIntent);
            }
        });
        Button quitButton = (Button) findViewById(R.id.Quit);
        quitButton.setOnClickListener(new View.OnClickListener() { // from class: org.pixelepidemy.menu.MenuActivity.4
            @Override // android.view.View.OnClickListener
            public void onClick(View v) {
                MenuActivity.this.finish();
            }
        });
    }
}
