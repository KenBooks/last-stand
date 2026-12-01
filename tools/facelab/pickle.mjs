// Face harness: the face model's pickles (3DDFA_V2's BFM files, protocols 2 to 4) read as numbers, never unpickled.
//
// A pickle is a program for Python's unpickler: run as one it can call anything it names. This reader runs none of it:
// it steps through the opcodes that build dicts, tuples, numbers, strings and bytes, and of the globals it accepts only
// the three numpy uses to rebuild an array (`_reconstruct`, `ndarray`, `dtype`), each read here as data. Any other
// opcode or global stops it with an error naming it.
//
//   readPickle(bytes) -> the value: a plain object for a dict, an array for a tuple or list, a NumpyArray for an array

/** An array as numpy pickled it, in C order (row-major) whatever order it was stored in. */
export class NumpyArray {
  /**
   * @param {number[]} shape its dimensions
   * @param {string} dtype numpy's type code without its byte order (`f4`, `f8`, `i4`, `i8`...)
   * @param {Float32Array | Float64Array | Int32Array | BigInt64Array | Uint8Array} data its values in C order
   */
  constructor(shape, dtype, data) {
    this.shape = shape;
    this.dtype = dtype;
    this.data = data;
  }
}

// the globals an array's pickle names, numpy's old module names and its 2.0 ones
const RECONSTRUCT = new Set(['numpy.core.multiarray._reconstruct', 'numpy._core.multiarray._reconstruct']);
const NDARRAY = 'numpy.ndarray';
const DTYPE = 'numpy.dtype';

/** A marker on the stack (the MARK opcode). */
const MARK = Symbol('mark');

/** A global's stand-in: only its name, called by REDUCE below. */
class Global {
  /** @param {string} name the module and name, dotted */
  constructor(name) {
    this.name = name;
  }
}

/** An array being rebuilt: `_reconstruct` makes it empty, BUILD gives it its state. */
class PendingArray {
  shape = [];
  dtype = null;
  fortran = false;
  bytes = null;
}

/** A dtype being rebuilt: its code, then BUILD gives its byte order. */
class PendingDtype {
  /** @param {string} code numpy's type code, such as `f4` */
  constructor(code) {
    this.code = code;
    this.order = '<';
  }
}

/** The typed array a dtype's bytes are read as. */
const TYPED = {
  f4: Float32Array,
  f8: Float64Array,
  i4: Int32Array,
  i8: BigInt64Array,
  u1: Uint8Array,
};

/**
 * The value a pickle builds, read without running it.
 * @param {Uint8Array} bytes the pickle file
 * @returns {unknown}
 */
export function readPickle(bytes) {
  const reader = new OpReader(bytes);
  const stack = [];
  const memo = new Map();
  for (;;) {
    const op = reader.byte();
    if (op === 0x2e) return finish(stack.pop()); // STOP
    step(op, reader, stack, memo);
  }
}

/** The bytes of a pickle, read in order. */
class OpReader {
  /** @param {Uint8Array} bytes */
  constructor(bytes) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.at = 0;
  }

  /** the next byte */
  byte() {
    if (this.at >= this.bytes.length) throw new Error('pickle: ended before its STOP');
    return this.bytes[this.at++];
  }

  /** the next `count` bytes, little-endian unsigned */
  uint(count) {
    let value = 0;
    for (let i = 0; i < count; i++) value += this.byte() * 2 ** (8 * i);
    return value;
  }

  /** the next 4 bytes as a signed integer */
  int32() {
    const value = this.view.getInt32(this.at, true);
    this.at += 4;
    return value;
  }

  /** the next `count` bytes, as a copy */
  take(count) {
    if (this.at + count > this.bytes.length) throw new Error('pickle: a string runs past its end');
    const out = this.bytes.slice(this.at, this.at + count);
    this.at += count;
    return out;
  }

  /** the text up to the next newline */
  line() {
    const end = this.bytes.indexOf(10, this.at);
    if (end < 0) throw new Error('pickle: a line runs past its end');
    const text = new TextDecoder('latin1').decode(this.bytes.subarray(this.at, end));
    this.at = end + 1;
    return text;
  }
}

/** The items above the topmost mark, the mark taken off too. */
function popToMark(stack) {
  const at = stack.lastIndexOf(MARK);
  if (at < 0) throw new Error('pickle: no mark');
  return stack.splice(at).slice(1);
}

/** bytes as UTF-8 text */
const utf8 = (data) => new TextDecoder().decode(data);

/**
 * The opcodes an array's pickle uses, each its name and its work on the reader, the stack and the memo (a value
 * pushed when it returns one). Any other opcode is refused.
 * @type {Record<number, [string, (reader: OpReader, stack: unknown[], memo: Map<number, unknown>) => unknown]>}
 */
const OPCODES = {
  0x80: ['PROTO', (reader) => void reader.byte()],
  0x95: ['FRAME', (reader) => void reader.uint(8)],
  0x7d: ['EMPTY_DICT', () => ({})],
  0x5d: ['EMPTY_LIST', () => []],
  0x29: ['EMPTY_TUPLE', () => []],
  0x28: ['MARK', () => MARK],
  0x4e: ['NONE', () => null],
  0x88: ['NEWTRUE', () => true],
  0x89: ['NEWFALSE', () => false],
  0x4b: ['BININT1', (reader) => reader.byte()],
  0x4d: ['BININT2', (reader) => reader.uint(2)],
  0x4a: ['BININT', (reader) => reader.int32()],
  0x47: ['BINFLOAT', (reader) => readDouble(reader)],
  0x58: ['BINUNICODE', (reader) => utf8(reader.take(reader.uint(4)))],
  0x8c: ['SHORT_BINUNICODE', (reader) => utf8(reader.take(reader.byte()))],
  0x43: ['SHORT_BINBYTES', (reader) => reader.take(reader.byte())],
  0x42: ['BINBYTES', (reader) => reader.take(reader.uint(4))],
  0x8e: ['BINBYTES8', (reader) => reader.take(reader.uint(8))],
  // (Python 2's str: bytes)
  0x55: ['SHORT_BINSTRING', (reader) => reader.take(reader.byte())],
  0x54: ['BINSTRING', (reader) => reader.take(reader.uint(4))],
  0x71: ['BINPUT', (reader, stack, memo) => void memo.set(reader.byte(), stack.at(-1))],
  0x72: ['LONG_BINPUT', (reader, stack, memo) => void memo.set(reader.uint(4), stack.at(-1))],
  0x94: ['MEMOIZE', (reader, stack, memo) => void memo.set(memo.size, stack.at(-1))],
  0x68: ['BINGET', (reader, stack, memo) => fromMemo(memo, reader.byte())],
  0x6a: ['LONG_BINGET', (reader, stack, memo) => fromMemo(memo, reader.uint(4))],
  0x85: ['TUPLE1', (reader, stack) => stack.splice(-1)],
  0x86: ['TUPLE2', (reader, stack) => stack.splice(-2)],
  0x87: ['TUPLE3', (reader, stack) => stack.splice(-3)],
  0x74: ['TUPLE', (reader, stack) => popToMark(stack)],
  0x6c: ['LIST', (reader, stack) => popToMark(stack)],
  0x65: ['APPENDS', (reader, stack) => appendItems(stack, popToMark(stack))],
  0x61: ['APPEND', (reader, stack) => appendItems(stack, [stack.pop()])],
  0x73: ['SETITEM', (reader, stack) => setItem(stack)],
  0x75: ['SETITEMS', (reader, stack) => setItems(stack)],
  0x63: ['GLOBAL', (reader) => acceptGlobal(`${reader.line()}.${reader.line()}`)],
  0x93: ['STACK_GLOBAL', (reader, stack) => acceptGlobal(stack.splice(-2).join('.'))],
  0x52: ['REDUCE', (reader, stack) => reduce(...stack.splice(-2))],
  0x62: ['BUILD', (reader, stack) => buildTop(stack)],
};

/**
 * One opcode's work on the stack and memo.
 * @param {number} op
 * @param {OpReader} reader
 * @param {unknown[]} stack
 * @param {Map<number, unknown>} memo
 */
function step(op, reader, stack, memo) {
  const entry = OPCODES[op];
  if (!entry) {
    const where = `opcode 0x${op.toString(16)} at byte ${reader.at - 1}`;
    throw new Error(`pickle: ${where} is not one an array's data uses`);
  }
  const value = entry[1](reader, stack, memo);
  if (value !== undefined) stack.push(value);
}

/** APPEND, APPENDS: items onto the list under them */
function appendItems(stack, items) {
  stack.at(-1).push(...items);
}

/** SETITEM: a key and value into the dict under them */
function setItem(stack) {
  const [key, value] = stack.splice(-2);
  stack.at(-1)[key] = value;
}

/** BUILD: the state on top given to the array or dtype under it */
function buildTop(stack) {
  const state = stack.pop();
  build(stack.at(-1), state);
}

/** a memo entry, which must have been stored */
function fromMemo(memo, key) {
  if (!memo.has(key)) throw new Error(`pickle: memo ${key} read before it was stored`);
  return memo.get(key);
}

/** the next 8 bytes as a big-endian double (BINFLOAT) */
function readDouble(reader) {
  const value = reader.view.getFloat64(reader.at, false);
  reader.at += 8;
  return value;
}

/** SETITEMS: the pairs above the mark into the dict under it */
function setItems(stack) {
  const items = popToMark(stack);
  const dict = stack.at(-1);
  for (let i = 0; i < items.length; i += 2) dict[items[i]] = items[i + 1];
}

/** a global the pickle names: only numpy's array rebuilders */
function acceptGlobal(name) {
  if (RECONSTRUCT.has(name) || name === NDARRAY || name === DTYPE) return new Global(name);
  throw new Error(`pickle: refuses the global ${name} (only numpy's array rebuilders are read)`);
}

/** REDUCE: `_reconstruct(ndarray, ...)` starts an array, `dtype(code, ...)` a dtype; nothing else is called */
function reduce(callable, args) {
  if (!(callable instanceof Global)) throw new Error('pickle: REDUCE of something not a global');
  if (RECONSTRUCT.has(callable.name)) {
    const ofArray = args[0] instanceof Global && args[0].name === NDARRAY;
    if (!ofArray) throw new Error('pickle: _reconstruct of a non-array');
    return new PendingArray();
  }
  if (callable.name === DTYPE) return new PendingDtype(String(args[0]));
  throw new Error(`pickle: refuses to call ${callable.name}`);
}

/** BUILD: an array's state (version, shape, dtype, Fortran order, bytes) or a dtype's (its byte order) */
function build(target, state) {
  if (target instanceof PendingDtype) {
    target.order = state[1];
    return;
  }
  if (!(target instanceof PendingArray)) throw new Error('pickle: BUILD of something not an array or a dtype');
  const [, shape, dtype, fortran, bytes] = state;
  const whole = dtype instanceof PendingDtype && bytes instanceof Uint8Array;
  if (!whole) throw new Error('pickle: an array with no data');
  target.shape = shape;
  target.dtype = dtype;
  target.fortran = fortran;
  target.bytes = bytes;
}

/** the value with every rebuilt array made a NumpyArray */
function finish(value) {
  if (value instanceof PendingArray) return toArray(value);
  if (Array.isArray(value)) return value.map(finish);
  if (value && typeof value === 'object' && !(value instanceof Uint8Array)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, finish(item)]));
  }
  return value;
}

/** a rebuilt array's bytes as typed values in C order */
function toArray(pending) {
  const { code, order } = pending.dtype;
  const Typed = TYPED[code];
  if (!Typed) throw new Error(`pickle: an array of ${code}, not a type read here`);
  if (order === '>') throw new Error('pickle: a big-endian array');
  const count = pending.shape.reduce((product, size) => product * size, 1);
  const bytes = pending.bytes;
  if (bytes.length !== count * Typed.BYTES_PER_ELEMENT) throw new Error('pickle: an array whose bytes miss its shape');
  const stored = new Typed(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const data = pending.fortran ? fortranToC(stored, pending.shape) : stored;
  return new NumpyArray(pending.shape, code, data);
}

/** values stored in Fortran order (the first index fastest) laid out in C order (the last fastest) */
function fortranToC(stored, shape) {
  const out = new stored.constructor(stored.length);
  const rank = shape.length;
  const index = new Array(rank).fill(0);
  for (let f = 0; f < stored.length; f++) {
    let c = 0;
    for (let k = 0; k < rank; k++) c = c * shape[k] + index[k];
    out[c] = stored[f];
    for (let k = 0; k < rank; k++) {
      index[k]++;
      if (index[k] < shape[k]) break;
      index[k] = 0;
    }
  }
  return out;
}
