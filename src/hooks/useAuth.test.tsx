// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { updateUser, getSession, onAuthStateChange } = vi.hoisted(() => ({
  updateUser: vi.fn(),
  getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
  onAuthStateChange: vi.fn().mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  }),
}))

vi.mock('@/lib/supabase', () => ({
  createClient: () => ({
    auth: { updateUser, getSession, onAuthStateChange },
    from: () => ({ select: () => ({ eq: () => ({ single: vi.fn() }) }) }),
  }),
}))

import { useAuth } from './useAuth'

let root: Root
let container: HTMLDivElement
beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

function TestComponent({ onResult }: { onResult: (res: { error: any } | null) => void }) {
  const { updatePassword } = useAuth()
  return createElement('button', {
    onClick: async () => {
      const result = await updatePassword('newPassword123')
      onResult(result)
    },
  }, 'Update')
}

describe('useAuth — updatePassword (gap ONE ID fermé)', () => {
  it('appelle updateUser avec le mot de passe fourni et retourne {error: null} si succès', async () => {
    updateUser.mockResolvedValueOnce({ error: null })
    let result: any = null
    await act(async () => {
      root.render(createElement(TestComponent, { onResult: (r) => { result = r } }))
    })
    const btn = container.querySelector('button')
    if (!btn) throw new Error('Missing button')
    await act(async () => { btn.click() })
    expect(updateUser).toHaveBeenCalledWith({ password: 'newPassword123' })
    expect(result).toEqual({ error: null })
  })

  it('retourne {error: <objet>} quand la session de récupération a expiré', async () => {
    const errorObj = { message: 'Auth session missing' }
    updateUser.mockResolvedValueOnce({ error: errorObj })
    let result: any = null
    await act(async () => {
      root.render(createElement(TestComponent, { onResult: (r) => { result = r } }))
    })
    const btn = container.querySelector('button')
    if (!btn) throw new Error('Missing button')
    await act(async () => { btn.click() })
    expect(result).toEqual({ error: errorObj })
  })
})
