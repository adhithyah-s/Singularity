export function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// A fresh realization on normal loads, with an optional reproducible preview.
export function sceneSeed(search:string,fallback?:number) {
  const value=new URLSearchParams(search).get('seed')
  if(value && /^\d{1,10}$/.test(value) && Number(value)<=0xffffffff) return Number(value)
  return fallback??crypto.getRandomValues(new Uint32Array(1))[0]
}
