/**
 * Minimal ports of the two RNGs yabplot relies on:
 *
 *  - numpy RandomState(seed).rand()  -> MT19937 init_genrand + rk_double
 *    (used by utils.generate_distinct_colors via np.random.seed)
 *  - random.Random(seed).shuffle()   -> CPython MT19937 init_by_array,
 *    _randbelow -> getrandbits, Fisher-Yates in reversed(range(1,n))
 *    (used by plot_subcortical cmap mode: random.Random(seed).shuffle)
 */

const N = 624;
const M = 397;
const MATRIX_A = 0x9908b0df;
const UPPER_MASK = 0x80000000;
const LOWER_MASK = 0x7fffffff;

class MT19937 {
  private mt = new Uint32Array(N);
  private mti = N + 1;

  initGenrand(seed: number): void {
    this.mt[0] = seed >>> 0;
    for (let i = 1; i < N; i++) {
      const prev = this.mt[i - 1]!;
      this.mt[i] = (Math.imul(prev ^ (prev >>> 30), 0x6c078965) + i) >>> 0;
    }
    this.mti = N;
  }

  initByArray(key: number[]): void {
    this.initGenrand(19650218);
    let i = 1;
    let j = 0;
    let k = Math.max(N, key.length);
    for (; k > 0; k--) {
      const prev = this.mt[i - 1]!;
      this.mt[i] =
        (this.mt[i]! ^ Math.imul(prev ^ (prev >>> 30), 1664525)) +
        (key[j]! >>> 0) +
        j;
      this.mt[i] = this.mt[i]! >>> 0;
      i++;
      j++;
      if (i >= N) {
        this.mt[0] = this.mt[N - 1]!;
        i = 1;
      }
      if (j >= key.length) j = 0;
    }
    for (k = N - 1; k > 0; k--) {
      const prev = this.mt[i - 1]!;
      this.mt[i] =
        (this.mt[i]! ^ Math.imul(prev ^ (prev >>> 30), 0x5d588b65)) - i;
      this.mt[i] = this.mt[i]! >>> 0;
      i++;
      if (i >= N) {
        this.mt[0] = this.mt[N - 1]!;
        i = 1;
      }
    }
    this.mt[0] = 0x80000000;
    this.mti = N;
  }

  genrandInt32(): number {
    const mag01 = [0x0, MATRIX_A];
    if (this.mti >= N) {
      let kk = 0;
      for (; kk < N - M; kk++) {
        const y = (this.mt[kk]! & UPPER_MASK) | (this.mt[kk + 1]! & LOWER_MASK);
        this.mt[kk] = this.mt[kk + M]! ^ (y >>> 1) ^ mag01[y & 1]!;
      }
      for (; kk < N - 1; kk++) {
        const y = (this.mt[kk]! & UPPER_MASK) | (this.mt[kk + 1]! & LOWER_MASK);
        this.mt[kk] = this.mt[kk + (M - N)]! ^ (y >>> 1) ^ mag01[y & 1]!;
      }
      const y = (this.mt[N - 1]! & UPPER_MASK) | (this.mt[0]! & LOWER_MASK);
      this.mt[N - 1] = this.mt[M - 1]! ^ (y >>> 1) ^ mag01[y & 1]!;
      this.mti = 0;
    }
    let y = this.mt[this.mti++]!;
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    y ^= y >>> 18;
    return y >>> 0;
  }

  /**
   * CPython getrandbits(k): each 32-bit word comes from genrand_int32,
   * packed most-significant-word first; a partial top word is right-shifted.
   * Accurate for k <= 53 (covers every use here); larger k lose low bits.
   */
  getrandbits(k: number): number {
    if (k <= 0) return 0;
    if (k <= 32) {
      const w = this.genrandInt32() >>> 0;
      return k === 32 ? w : w >>> (32 - k);
    }
    const words = Math.ceil(k / 32);
    let r = 0n;
    for (let i = 0; i < words; i++) {
      r = (r << 32n) | BigInt(this.genrandInt32() >>> 0);
    }
    const rem = k % 32;
    if (rem) r >>= BigInt(32 - rem);
    return Number(r);
  }
}

/** numpy legacy RandomState(seed).rand() for an integer seed (rk_double). */
export function npRandomStateRand(seed: number): number {
  const mt = new MT19937();
  mt.initGenrand(seed >>> 0);
  const a = mt.genrandInt32() >>> 5;
  const b = mt.genrandInt32() >>> 6;
  return (a * 67108864.0 + b) / 9007199254740992.0;
}

/** CPython random.Random(seed) for a non-negative integer seed. */
export class PythonRandom {
  private mt: MT19937;

  constructor(seed: number) {
    // CPython seed(int): key = little-endian 32-bit chunks of abs(seed)
    let a = Math.abs(Math.trunc(seed));
    const key: number[] = [];
    do {
      key.push(a % 0x100000000);
      a = Math.floor(a / 0x100000000);
    } while (a > 0);
    this.mt = new MT19937();
    this.mt.initByArray(key);
  }

  private randbelow(n: number): number {
    if (n <= 1) return 0;
    const k = 32 - Math.clz32(n); // bit_length(n)
    let r = this.mt.getrandbits(k);
    while (r >= n) r = this.mt.getrandbits(k);
    return r;
  }

  /** In-place Fisher-Yates exactly like random.Random.shuffle. */
  shuffle<T>(arr: T[]): void {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.randbelow(i + 1);
      const t = arr[i]!;
      arr[i] = arr[j]!;
      arr[j] = t;
    }
  }
}
