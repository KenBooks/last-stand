// The engine's scene pipelines kept by what they are, so one asked for again is the one made. Bulwark drops
// pipelines it has made and asks for them again: a change of samples (High's 4 to Low's 1, and back) makes each
// place met again (`remake_pipelines`), and with it drops every see-through layer's pipelines and the other making's
// set the plain levels' switch made aside (`plainSet.ts`), which nothing makes again until a layer's next draw. In the
// village, switched to Low with see-through layers in view, 6 of the plain making's were compiled at a draw, each the
// same to the last field as one made a switch before (`lab village --only portalReturn,grassOnLow`).
// A pipeline holds nothing but what its descriptor says, so the one made serves again; the kept ones are each a
// pipeline the engine made once, a few hundred at most.

/** each device's pipelines kept, by their descriptors' keys (`keyOf`) */
const kept = new WeakMap<object, Map<string, object>>();

/** a number for each object a descriptor names (its modules, its layout), by which keys tell them apart */
const objectIds = new WeakMap<object, number>();
let lastId = 0;

/** Whether `value` is one of the GPU's objects (a module, a layout), not a plain part of the descriptor. */
function gpuObject(value: unknown): value is object {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype !== Object.prototype && prototype !== null;
}

/** A GPU object as a key names it: by its own number, the same for the same object. */
function idOf(object: object): string {
  let id = objectIds.get(object);
  if (id === undefined) {
    id = ++lastId;
    objectIds.set(object, id);
  }
  return `#${id}`;
}

/** What a descriptor asks for, as a key: every field, and each GPU object it names by its number. */
export function keyOf(descriptor: object): string {
  return JSON.stringify(descriptor, (_, value: unknown) => (gpuObject(value) ? idOf(value) : value));
}

/** The pipeline `device` made for `descriptor` before, or the one `make` makes now, kept for the next ask. */
export function keptPipeline(device: object, descriptor: object, make: () => object): object {
  let ofDevice = kept.get(device);
  if (!ofDevice) {
    ofDevice = new Map();
    kept.set(device, ofDevice);
  }
  const key = keyOf(descriptor);
  const made = ofDevice.get(key);
  if (made) return made;
  const pipeline = make();
  ofDevice.set(key, pipeline);
  return pipeline;
}
