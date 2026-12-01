// A pose script compiled to a program (`ops.ts`), for the engine to run on a crowd and the script's interpreter
// (`run.ts`) to run on one body. A kind's pose is written as text in its own model's file, close to how the script
// posed it by hand, and compiled once a text (`compilePose`, cached). Bulwark knows no kind: the program names its
// joints by the indices of `nodes`, its inputs by slots (`PoseNames.inputs`), and its outputs by `outputs`.
//
// Statements, one a line or split by `;`:
//   let up = ramp(k, 0, h - 0.16)          a local (0 at the start of each run)
//   keep yaw = yaw + (aim - yaw) * 0.1     a number the body keeps from frame to frame (0 as it's made)
//   spine.rx += 0.35                        a joint's channel set, or moved by += -= *= (rx ry rz, px py pz, sx sy sz)
//   wingL.turn = (0.2, -0.9 + s, 0.3)      its angles set at once (`rotation.set`), `place` its place, `size` its size
//   chest.size = 1 + sin(t * 1.5) * 0.015  (one value: `setScalar`)
//   out crystal = 1.3 + sin(t * 2.4)       an output the game reads back
//   if (action == attack) { ... } else if (...) { ... } else { ... }
//   legsUpdate(dt, phase, dead)            the leg IK takes the legs over (weight and lean after, 1 by default)
//   legsReset()
// Expressions are JavaScript's, its evaluation order kept so a program's numbers are the hand-written pose's: numbers,
// inputs, locals, `PI`, constants, a joint's channel (`spine.rx`), + - * / ** (unary -), < <= > >= ==, && || (of
// comparisons), `c ? a : b`, and sin, cos, exp, abs, min, max, pow, atan2(y, x), hypot, either (`a ?? b`, an unset
// input NaN), ramp, pulse (`rig.ts`'s), bodyPhase(phase[, side]), thighForward(side), hipsTurn() (the leg IK's).
import { lex, type Token } from './lexer';
import { BODY_SIDE, CHANNELS, OP, OP_NUMBERS, type ChannelName } from './ops';

/** What a script's names mean: its input slots in order, and named constants (an action's number). */
export interface PoseNames {
  inputs: readonly string[];
  constants: Readonly<Record<string, number>>;
}

/** A compiled pose: its instructions on the wire, the joints and outputs they name by index, whether it walks. */
export interface CompiledPose {
  numbers: Float64Array;
  nodes: readonly string[];
  outputs: readonly string[];
  /** how many numbers each body keeps from run to run */
  kept: number;
  walks: boolean;
}

const LEG_OPS: readonly number[] = [OP.legsUpdate, OP.legsReset, OP.legsBodyPhase, OP.legsThighForward, OP.legsHipsTurn];

/** Compiles one script: a token at a time, each expression's instructions pushing its value. */
class Compiler {
  private readonly tokens: Token[];
  private at = 0;
  private readonly ops: number[] = [];
  private readonly locals = new Map<string, number>();
  private readonly kept = new Map<string, number>();
  private readonly free: number[] = [];
  private slots = 0;
  private readonly nodes: string[] = [];
  private readonly outputs: string[] = [];

  constructor(text: string, private readonly names: PoseNames) {
    this.tokens = lex(text);
    // (a kept number is read before the line that keeps it, on its first run 0: every one is known from the start)
    this.tokens.forEach((token, i) => {
      const name = this.tokens[i + 1];
      if (token.text === 'keep' && name?.kind === 'name' && !this.kept.has(name.text)) {
        this.kept.set(name.text, this.kept.size);
      }
    });
  }

  compile(): CompiledPose {
    while (this.peek().kind !== 'end') this.statement();
    const numbers = Float64Array.from(this.ops);
    const walks = this.codes().some((code) => LEG_OPS.includes(code));
    return { numbers, nodes: this.nodes, outputs: this.outputs, kept: this.kept.size, walks };
  }

  private codes(): number[] {
    const codes: number[] = [];
    for (let i = 0; i < this.ops.length; i += OP_NUMBERS) codes.push(this.ops[i]);
    return codes;
  }

  // ---- words

  private peek(ahead = 0): Token {
    return this.tokens[Math.min(this.at + ahead, this.tokens.length - 1)];
  }

  private next(): Token {
    const token = this.peek();
    this.at++;
    return token;
  }

  private is(text: string): boolean {
    const token = this.peek();
    return token.kind !== 'number' && token.text === text;
  }

  private take(text: string): void {
    const token = this.next();
    if (token.text !== text || token.kind === 'number') this.fail(token, `'${text}' expected`);
  }

  private name(): string {
    const token = this.next();
    if (token.kind !== 'name') this.fail(token, 'a name expected');
    return token.text;
  }

  private fail(token: Token, why: string): never {
    throw new Error(`pose script, line ${token.line}, at '${token.text}': ${why}`);
  }

  // ---- instructions

  private emit(code: number, a = 0, b = 0): number {
    this.ops.push(code, a, b);
    return this.ops.length / OP_NUMBERS - 1;
  }

  /** The next instruction's index, where a jump lands. */
  private here(): number {
    return this.ops.length / OP_NUMBERS;
  }

  private land(jump: number): void {
    this.ops[jump * OP_NUMBERS + 1] = this.here();
  }

  private slotOf(local: string): number {
    let slot = this.locals.get(local);
    if (slot === undefined) {
      slot = this.slots++;
      this.locals.set(local, slot);
    }
    return slot;
  }

  private temp(): number {
    return this.free.pop() ?? this.slots++;
  }

  private release(...temps: number[]): void {
    this.free.push(...temps);
  }

  private nodeOf(name: string): number {
    let index = this.nodes.indexOf(name);
    if (index < 0) index = this.nodes.push(name) - 1;
    return index;
  }

  // ---- statements

  private statement(): void {
    if (this.is(';')) {
      this.next();
      return;
    }
    const first = this.peek();
    if (first.kind !== 'name') this.fail(first, 'a statement expected');
    if (first.text === 'let') return this.letStatement();
    if (first.text === 'keep') return this.keepStatement();
    if (first.text === 'if') return this.ifStatement();
    if (first.text === 'out') return this.outStatement();
    if (first.text === 'legsUpdate') return this.legsUpdate();
    if (first.text === 'legsReset') {
      this.next();
      this.take('(');
      this.take(')');
      this.emit(OP.legsReset);
      return;
    }
    this.jointStatement();
  }

  private letStatement(): void {
    this.take('let');
    const local = this.name();
    this.take('=');
    this.expression();
    this.emit(OP.setLocal, this.slotOf(local));
  }

  private keepStatement(): void {
    this.take('keep');
    const name = this.name();
    this.take('=');
    if (!this.kept.has(name)) this.kept.set(name, this.kept.size);
    this.expression();
    this.emit(OP.setKept, this.kept.get(name));
  }

  private outStatement(): void {
    this.take('out');
    const output = this.name();
    this.take('=');
    this.expression();
    let index = this.outputs.indexOf(output);
    if (index < 0) index = this.outputs.push(output) - 1;
    this.emit(OP.output, index);
  }

  private legsUpdate(): void {
    this.take('legsUpdate');
    const count = this.arguments();
    if (count < 3 || count > 5) this.fail(this.peek(), 'legsUpdate takes dt, phase, dead[, weight[, lean]]');
    for (let given = count; given < 5; given++) this.emit(OP.const, 1);
    this.emit(OP.legsUpdate);
  }

  private block(): void {
    this.take('{');
    while (!this.is('}')) {
      if (this.peek().kind === 'end') this.fail(this.peek(), "'}' expected");
      this.statement();
    }
    this.take('}');
  }

  private ifStatement(): void {
    this.take('if');
    this.take('(');
    this.expression();
    this.take(')');
    const toElse = this.emit(OP.jumpIfZero);
    this.block();
    const back = this.at;
    while (this.is(';')) this.next();
    if (!this.is('else')) {
      this.at = back;
      this.land(toElse);
      return;
    }
    this.take('else');
    const toEnd = this.emit(OP.jump);
    this.land(toElse);
    if (this.is('if')) this.ifStatement();
    else this.block();
    this.land(toEnd);
  }

  private jointStatement(): void {
    const node = this.nodeOf(this.name());
    this.take('.');
    const member = this.next();
    const which = CHANNELS.indexOf(member.text as ChannelName);
    if (which >= 0) return this.channelStatement(node, which);
    const first = { turn: 0, place: 3, size: 6 }[member.text];
    if (first === undefined) this.fail(member, 'a channel, turn, place or size expected');
    this.take('=');
    this.threeAtOnce(node, first);
  }

  private channelStatement(node: number, channel: number): void {
    const how = this.next().text;
    const moved = { '+=': OP.add, '-=': OP.sub, '*=': OP.mul }[how];
    if (how !== '=' && moved === undefined) this.fail(this.peek(-1), "'=', '+=', '-=' or '*=' expected");
    if (moved !== undefined) this.emit(OP.get, node, channel);
    this.expression();
    if (moved !== undefined) this.emit(moved);
    this.emit(OP.set, node, channel);
  }

  /** `(a, b, c)` or one value for all three, each worked out before any is written (`rotation.set`, `setScalar`). */
  private threeAtOnce(node: number, first: number): void {
    const temps: number[] = [];
    if (this.is('(') && this.tupleAhead()) {
      this.take('(');
      for (let i = 0; i < 3; i++) {
        if (i) this.take(',');
        this.expression();
        temps.push(this.temp());
        this.emit(OP.setLocal, temps[i]);
      }
      this.take(')');
    } else {
      this.expression();
      temps.push(this.temp());
      this.emit(OP.setLocal, temps[0]);
      temps.push(temps[0], temps[0]);
    }
    for (let i = 0; i < 3; i++) {
      this.emit(OP.local, temps[i]);
      this.emit(OP.set, node, first + i);
    }
    this.release(...new Set(temps));
  }

  /** Whether the `(` here opens three values (a comma at its own depth before it closes). */
  private tupleAhead(): boolean {
    let depth = 0;
    for (let i = this.at; i < this.tokens.length; i++) {
      const text = this.tokens[i].text;
      if (text === '(') depth++;
      else if (text === ')' && --depth === 0) return false;
      else if (text === ',' && depth === 1) return true;
    }
    return false;
  }

  // ---- expressions, by JavaScript's precedence

  private expression(): void {
    this.logicalOr();
    if (!this.is('?')) return;
    this.next();
    const toOther = this.emit(OP.jumpIfZero);
    this.expression();
    this.take(':');
    const toEnd = this.emit(OP.jump);
    this.land(toOther);
    this.expression();
    this.land(toEnd);
  }

  private logicalOr(): void {
    this.logicalAnd();
    while (this.is('||')) {
      this.next();
      this.logicalAnd();
      this.emit(OP.max);
    }
  }

  private logicalAnd(): void {
    this.comparison();
    while (this.is('&&')) {
      this.next();
      this.comparison();
      this.emit(OP.min);
    }
  }

  private comparison(): void {
    this.additive();
    const code = { '<': OP.less, '<=': OP.lessOrEqual, '>': OP.greater, '>=': OP.greaterOrEqual, '==': OP.equal }[
      this.peek().text
    ];
    if (code === undefined || this.peek().kind !== 'mark') return;
    this.next();
    this.additive();
    this.emit(code);
  }

  private additive(): void {
    this.multiplicative();
    while (this.is('+') || this.is('-')) {
      const code = this.next().text === '+' ? OP.add : OP.sub;
      this.multiplicative();
      this.emit(code);
    }
  }

  private multiplicative(): void {
    this.unary();
    while (this.is('*') || this.is('/')) {
      const code = this.next().text === '*' ? OP.mul : OP.div;
      this.unary();
      this.emit(code);
    }
  }

  private unary(): void {
    if (!this.is('-')) return this.power();
    this.next();
    // (a literal's minus is its own: `-0.7` is the number, as JavaScript reads it)
    const token = this.peek();
    if (token.kind === 'number' && this.peek(1).text !== '**') {
      this.next();
      this.emit(OP.const, -token.value);
      return;
    }
    this.unary();
    this.emit(OP.neg);
  }

  private power(): void {
    this.primary();
    if (!this.is('**')) return;
    this.next();
    this.unary();
    this.emit(OP.pow);
  }

  private primary(): void {
    const token = this.next();
    if (token.kind === 'number') {
      this.emit(OP.const, token.value);
      return;
    }
    if (token.text === '(') {
      this.expression();
      this.take(')');
      return;
    }
    if (token.kind !== 'name') this.fail(token, 'a value expected');
    if (this.is('(')) return this.call(token);
    if (this.is('.')) {
      this.next();
      const channel = CHANNELS.indexOf(this.next().text as ChannelName);
      if (channel < 0) this.fail(this.peek(-1), 'a channel expected');
      this.emit(OP.get, this.nodeOf(token.text), channel);
      return;
    }
    if (token.text === 'PI') {
      this.emit(OP.const, Math.PI);
      return;
    }
    const input = this.names.inputs.indexOf(token.text);
    if (input >= 0) {
      this.emit(OP.input, input);
      return;
    }
    const local = this.locals.get(token.text);
    if (local !== undefined) {
      this.emit(OP.local, local);
      return;
    }
    const kept = this.kept.get(token.text);
    if (kept !== undefined) {
      this.emit(OP.kept, kept);
      return;
    }
    const constant = this.names.constants[token.text];
    if (constant === undefined) this.fail(token, 'no input, local or constant of that name');
    this.emit(OP.const, constant);
  }

  /** The arguments of a call, each pushed in turn: how many. */
  private arguments(): number {
    this.take('(');
    let count = 0;
    while (!this.is(')')) {
      if (count) this.take(',');
      this.expression();
      count++;
    }
    this.take(')');
    return count;
  }

  /** A number written as itself (a side), not worked out. */
  private literal(): number {
    const token = this.next();
    if (token.kind !== 'number') this.fail(token, 'a number expected');
    return token.value;
  }

  private call(fn: Token): void {
    const simple: Record<string, [number, number]> = {
      sin: [1, OP.sin], cos: [1, OP.cos], exp: [1, OP.exp], abs: [1, OP.abs],
      min: [2, OP.min], max: [2, OP.max], pow: [2, OP.pow], either: [2, OP.orIfNaN],
      atan2: [2, OP.atan2], hypot: [2, OP.hypot],
    };
    const known = simple[fn.text];
    if (known) {
      if (this.arguments() !== known[0]) this.fail(fn, `${fn.text} takes ${known[0]}`);
      this.emit(known[1]);
      return;
    }
    if (fn.text === 'ramp' || fn.text === 'pulse') return this.shareCall(fn);
    if (fn.text === 'bodyPhase') {
      this.take('(');
      this.expression();
      let side = BODY_SIDE;
      if (this.is(',')) {
        this.next();
        side = this.literal();
      }
      this.take(')');
      this.emit(OP.legsBodyPhase, side);
      return;
    }
    if (fn.text === 'thighForward') {
      this.take('(');
      const side = this.literal();
      this.take(')');
      this.emit(OP.legsThighForward, side);
      return;
    }
    if (fn.text === 'hipsTurn') {
      this.take('(');
      this.take(')');
      this.emit(OP.legsHipsTurn);
      return;
    }
    this.fail(fn, 'no function of that name');
  }

  /** `ramp(t, a, b)` and `pulse(t, a, b)` as `rig.ts` has them, each argument worked out once. */
  private shareCall(fn: Token): void {
    this.take('(');
    const [t, a, b] = [this.temp(), this.temp(), this.temp()];
    for (const [i, slot] of [t, a, b].entries()) {
      if (i) this.take(',');
      this.expression();
      this.emit(OP.setLocal, slot);
    }
    this.take(')');
    // (t - a) / (b - a)
    const share = (): void => {
      this.emit(OP.local, t);
      this.emit(OP.local, a);
      this.emit(OP.sub);
      this.emit(OP.local, b);
      this.emit(OP.local, a);
      this.emit(OP.sub);
      this.emit(OP.div);
    };
    if (fn.text === 'ramp') {
      // Math.min(1, Math.max(0, share))
      this.emit(OP.const, 1);
      this.emit(OP.const, 0);
      share();
      this.emit(OP.max);
      this.emit(OP.min);
    } else {
      // t <= a || t >= b ? 0 : Math.sin(share * Math.PI)
      this.emit(OP.local, t);
      this.emit(OP.local, a);
      this.emit(OP.lessOrEqual);
      this.emit(OP.local, t);
      this.emit(OP.local, b);
      this.emit(OP.greaterOrEqual);
      this.emit(OP.max);
      const toSine = this.emit(OP.jumpIfZero);
      this.emit(OP.const, 0);
      const toEnd = this.emit(OP.jump);
      this.land(toSine);
      share();
      this.emit(OP.const, Math.PI);
      this.emit(OP.mul);
      this.emit(OP.sin);
      this.land(toEnd);
    }
    this.release(t, a, b);
  }
}

const compiled = new Map<string, CompiledPose>();

/** `text` compiled with these names, once a text (a kind's bodies share their script). */
export function compilePose(text: string, names: PoseNames): CompiledPose {
  const key = `${names.inputs.join(',')}|${JSON.stringify(names.constants)}|${text}`;
  let pose = compiled.get(key);
  if (!pose) {
    pose = new Compiler(text, names).compile();
    compiled.set(key, pose);
  }
  return pose;
}
