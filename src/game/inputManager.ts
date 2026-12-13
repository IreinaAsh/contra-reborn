import type { GameMode, PlayerInput } from './types';

export type TouchButton =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'shoot'
  | 'swap'
  | 'melee'
  | 'dodge'
  | 'grapple'
  | 'useItem';

export class InputManager {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private touchState: Partial<Record<TouchButton, boolean>> = {};
  private touchEdges = new Set<'jump' | 'shoot' | 'swap' | 'melee' | 'dodge' | 'grapple' | 'useItem'>();

  public attach(): () => void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (this.shouldIgnoreTarget(e.target)) return;
      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      if (!this.held.has(code)) {
        this.justPressed.add(code);
      }
      this.held.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.held.delete(e.code);
    };

    const onClear = () => {
      this.clearAll();
    };

    const onVisibility = () => {
      if (document.hidden) {
        this.clearAll();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onClear);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onClear);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }

  private shouldIgnoreTarget(target: EventTarget | null): boolean {
    if (!target || !(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
  }

  public clearAll(): void {
    this.held.clear();
    this.justPressed.clear();
    this.touchState = {};
    this.touchEdges.clear();
  }

  public setTouchButton(btn: TouchButton, down: boolean): void {
    if (btn === 'swap' || btn === 'dodge' || btn === 'grapple' || btn === 'useItem') {
      if (down) this.touchEdges.add(btn);
      return;
    }
    const prev = Boolean(this.touchState[btn]);
    this.touchState[btn] = down;
    if (down && !prev && (btn === 'jump' || btn === 'shoot' || btn === 'melee')) {
      this.touchEdges.add(btn);
    }
  }

  private anyHeld(codes: string[]): boolean {
    return codes.some((c) => this.held.has(c));
  }

  private anyEdge(codes: string[]): boolean {
    return codes.some((c) => this.justPressed.has(c));
  }

  public sampleInputs(mode: GameMode): [PlayerInput, PlayerInput] {
    const soloOrOnline = mode === 'solo' || mode === 'online2p';

    const p1LeftKeys = soloOrOnline ? ['KeyA', 'ArrowLeft'] : ['KeyA'];
    const p1RightKeys = soloOrOnline ? ['KeyD', 'ArrowRight'] : ['KeyD'];
    const p1UpKeys = soloOrOnline ? ['KeyW', 'ArrowUp'] : ['KeyW'];
    const p1DownKeys = soloOrOnline ? ['KeyS', 'ArrowDown'] : ['KeyS'];
    const p1JumpKeys = soloOrOnline ? ['KeyK', 'Space', 'KeyX'] : ['KeyK', 'Space'];
    const p1ShootKeys = soloOrOnline ? ['KeyJ', 'KeyF', 'KeyZ'] : ['KeyJ', 'KeyF'];
    const p1SwapKeys = ['KeyQ'];
    const p1MeleeKeys = soloOrOnline ? ['KeyU', 'KeyL', 'KeyH'] : ['KeyU', 'KeyH'];
    const p1DodgeKeys = soloOrOnline ? ['ShiftLeft', 'KeyI'] : ['ShiftLeft', 'KeyI'];
    const p1GrappleKeys = soloOrOnline ? ['KeyE', 'KeyG', 'KeyO'] : ['KeyE', 'KeyG'];
    const p1UseItemKeys = soloOrOnline ? ['KeyC', 'KeyV', 'Digit1'] : ['KeyC', 'Digit1'];

    const p1: PlayerInput = {
      left: this.anyHeld(p1LeftKeys) || Boolean(this.touchState.left),
      right: this.anyHeld(p1RightKeys) || Boolean(this.touchState.right),
      up: this.anyHeld(p1UpKeys) || Boolean(this.touchState.up),
      down: this.anyHeld(p1DownKeys) || Boolean(this.touchState.down),
      jump: this.anyHeld(p1JumpKeys) || Boolean(this.touchState.jump),
      jumpJustPressed: this.anyEdge(p1JumpKeys) || this.touchEdges.has('jump'),
      shoot: this.anyHeld(p1ShootKeys) || Boolean(this.touchState.shoot),
      shootJustPressed: this.anyEdge(p1ShootKeys) || this.touchEdges.has('shoot'),
      swapJustPressed: this.anyEdge(p1SwapKeys) || this.touchEdges.has('swap'),
      melee: this.anyHeld(p1MeleeKeys) || Boolean(this.touchState.melee),
      meleeJustPressed: this.anyEdge(p1MeleeKeys) || this.touchEdges.has('melee'),
      dodgeJustPressed: this.anyEdge(p1DodgeKeys) || this.touchEdges.has('dodge'),
      grappleJustPressed: this.anyEdge(p1GrappleKeys) || this.touchEdges.has('grapple'),
      useItemJustPressed: this.anyEdge(p1UseItemKeys) || this.touchEdges.has('useItem'),
    };

    const p2: PlayerInput = {
      left: this.anyHeld(['ArrowLeft']),
      right: this.anyHeld(['ArrowRight']),
      up: this.anyHeld(['ArrowUp']),
      down: this.anyHeld(['ArrowDown']),
      jump: this.anyHeld(['Numpad2', 'KeyM', 'Slash']),
      jumpJustPressed: this.anyEdge(['Numpad2', 'KeyM', 'Slash']),
      shoot: this.anyHeld(['Numpad1', 'KeyN', 'Period']),
      shootJustPressed: this.anyEdge(['Numpad1', 'KeyN', 'Period']),
      swapJustPressed: this.anyEdge(['Numpad3', 'Comma', 'ShiftRight']),
      melee: this.anyHeld(['Numpad4', 'KeyB', 'Semicolon']),
      meleeJustPressed: this.anyEdge(['Numpad4', 'KeyB', 'Semicolon']),
      dodgeJustPressed: this.anyEdge(['Numpad0', 'KeyV', 'Quote']),
      grappleJustPressed: this.anyEdge(['Numpad5', 'Backslash', 'BracketRight']),
      useItemJustPressed: this.anyEdge(['Numpad6', 'BracketLeft']),
    };

    this.justPressed.clear();
    this.touchEdges.clear();

    return [p1, p2];
  }
}
