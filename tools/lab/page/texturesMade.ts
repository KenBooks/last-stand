// The textures the page's WebGPU devices make and let go, counted with their texels (`GPUDevice.createTexture` and
// `GPUTexture.destroy` wrapped while watched): a target made again at each size of a dragged window is a texture
// made, which no pass's timestamps see, and one never let go stays on the GPU (`lab resize --drag --frames`, #1236).

/** a running count of the textures made and let go, with their texels (width by height by layers) */
export interface MadeCount {
  textures: number;
  texels: number;
  destroyed: number;
  texelsDestroyed: number;
}

/** The texels `size` covers. */
function texelsOf(size: GPUExtent3D): number {
  const extent = size as GPUExtent3DDict & number[];
  const width = extent.width ?? extent[0] ?? 1;
  const height = extent.height ?? extent[1] ?? 1;
  const layers = extent.depthOrArrayLayers ?? extent[2] ?? 1;
  return width * height * layers;
}

/** A texture's name for the lines: its label, size and format. */
function nameOf(descriptor: GPUTextureDescriptor): string {
  const extent = descriptor.size as GPUExtent3DDict & number[];
  const width = extent.width ?? extent[0] ?? 1;
  const height = extent.height ?? extent[1] ?? 1;
  return `${descriptor.label || 'unlabelled'} ${width}x${height} ${descriptor.format}`;
}

/** The textures made and let go from `watch` till `stop`, and those made and still held, by name. */
export class TexturesMade {
  private readonly made: MadeCount = { textures: 0, texels: 0, destroyed: 0, texelsDestroyed: 0 };
  /** each texture made while watched and not let go, by its name (`nameOf`) */
  private readonly held = new Map<GPUTexture, string>();
  private own: GPUDevice['createTexture'] | null = null;
  private ownDestroy: GPUTexture['destroy'] | null = null;

  /** Counting begins; with `keep`, a canary's, every texture let go is kept instead, uncounted, as a texture dropped
   *  by wgpu's web backend was (nothing destroys it till the page's garbage collector finds it). */
  watch(keep = false): void {
    if (this.own || typeof GPUDevice === 'undefined') return;
    this.watchMade();
    this.watchDestroyed(keep);
  }

  /** Counting ends: the calls put back. */
  stop(): void {
    if (this.own) GPUDevice.prototype.createTexture = this.own;
    if (this.ownDestroy) GPUTexture.prototype.destroy = this.ownDestroy;
    this.own = null;
    this.ownDestroy = null;
    this.held.clear();
  }

  /** The count so far. */
  now(): MadeCount {
    return { ...this.made };
  }

  /** The textures made since `watch` and still held, `most` names of them with how many share each (a label
   *  alone, its size apart: a target made again at each size is one kind), the most first. */
  stillHeld(most: number): string[] {
    const counts = new Map<string, number>();
    for (const name of this.held.values()) {
      const kind = name.replace(/ \d+x\d+ /, ' ');
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
    const sorted = [...counts].sort((a, b) => b[1] - a[1]).slice(0, most);
    return sorted.map(([kind, count]) => `${count} × ${kind}`);
  }

  /** The held textures forgotten (the count goes on). */
  forgetHeld(): void {
    this.held.clear();
  }

  /** `createTexture` wrapped to count each texture made. */
  private watchMade(): void {
    const own = GPUDevice.prototype.createTexture;
    this.own = own;
    const made = this.made;
    const held = this.held;
    GPUDevice.prototype.createTexture = function counted(this: GPUDevice, descriptor: GPUTextureDescriptor) {
      made.textures++;
      made.texels += texelsOf(descriptor.size);
      const texture = own.call(this, descriptor);
      held.set(texture, nameOf(descriptor));
      return texture;
    };
  }

  /** `destroy` wrapped to count each texture let go, or, with `keep`, to keep it. */
  private watchDestroyed(keep: boolean): void {
    const ownDestroy = GPUTexture.prototype.destroy;
    this.ownDestroy = ownDestroy;
    const made = this.made;
    const held = this.held;
    GPUTexture.prototype.destroy = function counted(this: GPUTexture) {
      if (keep) return undefined;
      held.delete(this);
      made.destroyed++;
      made.texelsDestroyed += this.width * this.height * this.depthOrArrayLayers;
      return ownDestroy.call(this);
    };
  }
}
