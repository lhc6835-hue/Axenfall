// Talking to the others in a co-op fight: one line at a time, over a game that keeps going. Enter opens and
// sends it; on a phone a button beside the pause key does. What is said is drawn by the HUD.
import { sfx } from '../engine/audio';
import { ROOM_SAY_MAX } from '../net/talk';
import { ic } from './icons';
import { el } from './ui';

/** what there is no time to type */
const QUICK = ['모여 주세요', '도와주세요', '보스부터!', '피하세요!', '고마워요', '나이스!'];

export class TeamChat {
  private box: HTMLElement | null = null;

  /** ready: is there anyone to talk to right now */
  constructor(private ready: () => boolean, private say: (x: string) => void, private opened: () => void) {
    addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.repeat || e.isComposing || this.box || !ready()) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, button')) return;
      e.preventDefault();
      this.open(true);
    });
    // anything outside it goes back to the fight
    addEventListener('pointerdown', (e) => {
      const t = e.target as HTMLElement;
      if (this.box && !this.box.contains(t) && t.id !== 't-chat') this.close();
    }, true);
  }

  toggle() {
    if (this.box) this.close();
    else if (this.ready()) this.open(false);
  }
  /** the fight is over, or everyone has gone */
  tick() {
    if (this.box && !this.ready()) this.close();
  }

  private open(type: boolean) {
    const b = el('div', 'tchat');
    b.innerHTML = `<div class="tq">${QUICK.map((q) => `<button type="button">${q}</button>`).join('')}</div>
      <form><input maxlength="${ROOM_SAY_MAX}" placeholder="동료에게 보낼 말" aria-label="동료에게 보낼 말" autocomplete="off" enterkeyhint="send"><button type="submit" aria-label="보내기">${ic('go')}</button></form>`;
    const f = b.querySelector('form')!, inp = f.querySelector('input')!;
    const send = (x: string) => {
      this.close();
      if (!x) return;
      sfx.cue('ui_tap');
      this.say(x);
    };
    // the buttons do not take the keyboard away from the line
    b.addEventListener('pointerdown', (e) => {
      if (e.target !== inp) e.preventDefault();
    });
    b.querySelector<HTMLElement>('.tq')!.onclick = (e) => {
      const q = (e.target as HTMLElement).closest('button');
      if (q) send(q.textContent!);
    };
    f.onsubmit = (e) => {
      e.preventDefault();
      send(inp.value.trim());
    };
    // what is typed here is not for the game or the windows behind
    b.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' && !e.isComposing) this.close();
    });
    document.body.appendChild(b);
    this.box = b;
    this.opened();
    if (type) inp.focus();
  }
  close() {
    this.box?.remove();
    this.box = null;
  }
}
