export type Control = 'stick' | 'look' | 'fire' | 'run' | 'jump' | 'slide' |
  'aim' | 'crouch' | 'interact' | 'reload' | 'emp' | 'shield';

interface Commands {
  stick: {x: number; z: number};
  run: boolean;
  jump: boolean;
  slide: boolean;
  fire: boolean;
  aim: boolean;
  crouch: boolean;
}

type Contact = {control: Control; x: number; y: number; radius: number};
type Look = (dx: number, dy: number, sensitivity: number, combat: boolean) => void;

// A contact keeps its original role until release, even across other hit
// targets. Read the joystick bounds only once, before moving the knob.
export class TouchInput {
  private contacts = new Map<number, Contact>();
  private owners = new Set<Control>();
  private extended = false;
  private listeners = new Set<() => void>();

  constructor(private command: Commands, private look: Look) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private notify() { for (const listener of this.listeners) listener(); }
  held(control: Control) { return this.owners.has(control); }

  begin(id: number, control: Control, x: number, y: number, radius = 0) {
    if (this.contacts.has(id) || this.held(control) || (control === 'stick' && !(radius > 0))) return false;
    this.contacts.set(id, {control, x, y, radius});
    this.owners.add(control);
    if (control === 'fire' || control === 'run' || control === 'jump' || control === 'slide') {
      this.command[control] = true;
    }
    this.notify();
    return true;
  }

  move(id: number, x: number, y: number, sensitivity: number, combat: boolean) {
    const point = this.contacts.get(id);
    if (!point) return;
    const dx = x - point.x, dy = y - point.y;
    if (point.control === 'stick') {
      const distance = Math.hypot(dx, dy);
      const fraction = distance / point.radius;
      // Radial dead zone, then a continuous ramp to the walking speed limit.
      const gain = fraction <= .1 ? 0 : Math.min(1, (fraction - .1) / .9) / distance;
      this.command.stick.x = dx * gain;
      this.command.stick.z = dy * gain;
      // Drag past the rim to free the action thumb. Hysteresis prevents
      // alternating between walking and sprinting at the boundary.
      const sprint = fraction >= (this.extended ? 1.28 : 1.65);
      if (sprint !== this.extended) {
        this.extended = sprint;
        this.command.run = sprint || this.held('run');
        this.notify();
      }
    } else if (point.control === 'look' || point.control === 'fire') {
      // A dedicated look finger wins. Keep the trigger's baseline current
      // so lifting the look finger cannot introduce a jump in yaw.
      if (point.control === 'look' || !this.held('look')) this.look(dx, dy, sensitivity, combat);
      point.x = x;
      point.y = y;
    }
  }

  end(id: number, cancelled = false) {
    const point = this.contacts.get(id);
    if (!point) return;
    const {control} = point;
    this.contacts.delete(id);
    this.owners.delete(control);
    if (control === 'stick') {
      this.command.stick.x = this.command.stick.z = 0;
      this.extended = false;
    }
    if (control === 'run' || control === 'stick') this.command.run = this.extended || this.held('run');
    if (control === 'fire') this.command.fire = false;
    if (cancelled && (control === 'jump' || control === 'slide')) this.command[control] = false;
    this.notify();
    return control;
  }

  toggleCrouch() {
    this.command.crouch = !this.command.crouch;
    this.notify();
  }

  reset() {
    const dirty = this.contacts.size || this.command.crouch || this.command.aim;
    this.contacts.clear();
    this.owners.clear();
    this.extended = false;
    this.command.stick.x = this.command.stick.z = 0;
    this.command.run = this.command.fire = this.command.jump = this.command.slide = false;
    this.command.crouch = this.command.aim = false;
    if (dirty) this.notify();
  }
}
