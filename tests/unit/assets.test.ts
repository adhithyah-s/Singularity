import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

test('local model and WASM match the configured version', () => {
  const model = readFileSync('public/models/hand_landmarker.task')
  expect(createHash('sha256').update(model).digest('hex'))
    .toBe('fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1')
  for (const suffix of ['js', 'wasm']) {
    const name = 'vision_wasm_module_internal.' + suffix
    expect(readFileSync('public/mediapipe/wasm/' + name)
      .equals(readFileSync('node_modules/@mediapipe/tasks-vision/wasm/' + name))).toBe(true)
  }
})
