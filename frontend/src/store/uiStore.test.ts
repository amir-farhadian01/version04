import { expect, it } from 'vitest'
import { useUiStore } from './uiStore'

const load = async (saved: object) => {
  localStorage.setItem('neighborly-ui', JSON.stringify(saved))
  await useUiStore.persist.rehydrate()
  return useUiStore.getState().theme
}

it('drops the old dark default, which nobody chose, and keeps a real choice', async () => {
  expect(await load({ state: { theme: 'dark' }, version: 0 })).toBe('system')
  expect(await load({ state: { theme: 'dark' }, version: 1 })).toBe('dark')
})
