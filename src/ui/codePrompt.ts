/**
 * A small HTML form over the canvas for typing a room code. The game itself is all canvas,
 * but typing (and phone keyboards) needs a real input.
 */
import { normalizeRoomCode, ROOM_CODE_LENGTH } from '../game/race';

export function promptRoomCode(): Promise<string | null> {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'prompt';
    overlay.innerHTML = `
      <form class="prompt-card" novalidate>
        <label for="room-code">Room code</label>
        <input id="room-code" name="code" maxlength="${ROOM_CODE_LENGTH}" autocomplete="off" autocapitalize="characters"
               spellcheck="false" inputmode="text" placeholder="KQZT" aria-describedby="room-code-help" />
        <p id="room-code-help">4 letters, from the host's invite.</p>
        <div class="prompt-actions">
          <button type="button" data-cancel>Cancel</button>
          <button type="submit">Join</button>
        </div>
      </form>`;
    document.body.append(overlay);
    const form = overlay.querySelector('form')!;
    const input = overlay.querySelector('input')!;
    const help = overlay.querySelector('p')!;
    const finish = (value: string | null) => {
      overlay.remove();
      resolve(value);
    };
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const code = normalizeRoomCode(input.value);
      if (code) finish(code);
      else {
        help.textContent = 'Codes are 4 letters with no vowels, like KQZT.';
        help.classList.add('error');
        input.focus();
      }
    });
    overlay.querySelector('[data-cancel]')!.addEventListener('click', () => finish(null));
    overlay.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') finish(null);
    });
    overlay.addEventListener('pointerdown', (event) => {
      if (event.target === overlay) finish(null);
    });
    input.focus();
  });
}
