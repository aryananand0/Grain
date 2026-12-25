import { expect, test } from 'vitest'
import { cutShort } from '../../src/media/video'

test('an export that lost most of its frames is caught, a normal one is not', () => {
  expect(cutShort(0.25, 2)).toBe(true)
  expect(cutShort(50, 60)).toBe(true)
  expect(cutShort(1.9, 2)).toBe(false)
  expect(cutShort(58, 60)).toBe(false)
  expect(cutShort(undefined, 60)).toBe(false) // a recorded WebM carries no length
  expect(cutShort(5, NaN)).toBe(false)
})
