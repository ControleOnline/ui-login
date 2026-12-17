const {jest} = require('@jest/globals')

const {beforeEach, describe, expect, it} = global

jest.mock('@controleonline/ui-common/src/api', () => ({
  api: {
    fetch: jest.fn(),
  },
}))

const {api} = require('@controleonline/ui-common/src/api')
const actions = require('../../../store/modules/auth/actions')
const types = require('../../../store/modules/auth/mutation_types')

const createStorage = initialEntries => {
  const store = new Map(Object.entries(initialEntries || {}))

  return {
    getItem: jest.fn(key => (store.has(key) ? store.get(key) : null)),
    removeItem: jest.fn(key => store.delete(key)),
    setItem: jest.fn((key, value) => store.set(key, String(value))),
    clear: jest.fn(() => store.clear()),
  }
}

describe('auth restoreSession', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('clears only the invalid session and keeps other local data', async () => {
    const session = {
      id: 9,
      people: 15,
      api_key: 'expired-token',
      active: 1,
    }

    global.localStorage = createStorage({
      device: JSON.stringify({id: 'device-1'}),
      session: JSON.stringify(session),
    })

    api.fetch.mockRejectedValueOnce({message: 'Access denied', status: 401, code: 401})

    const commit = jest.fn()

    await actions.restoreSession({commit})

    expect(api.fetch).toHaveBeenCalledWith('people/15', {})
    expect(global.localStorage.removeItem).toHaveBeenCalledWith('session')
    expect(global.localStorage.getItem('device')).toBe(
      JSON.stringify({id: 'device-1'}),
    )
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_USER, null)
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_IS_LOGGED, false)
    expect(commit).toHaveBeenLastCalledWith(
      types.LOGIN_SET_SESSION_CHECKED,
      true,
    )
  })

  it.each([
    ['network failure', new TypeError('Failed to fetch')],
    ['deploy in progress', {message: 'Service Unavailable', status: 503, code: 503}],
  ])('keeps the stored session on a %s', async (_name, error) => {
    const session = {id: 9, people: 15, api_key: 'valid-token', active: 1}
    global.localStorage = createStorage({session: JSON.stringify(session)})
    api.fetch.mockRejectedValueOnce(error)
    const commit = jest.fn()

    expect(await actions.restoreSession({commit})).toEqual(session)
    expect(global.localStorage.removeItem).not.toHaveBeenCalled()
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_IS_LOGGED, true)
    expect(commit).toHaveBeenLastCalledWith(types.LOGIN_SET_SESSION_CHECKED, true)
  })

  it('keeps the interface choices and drops the account data on logout', () => {
    global.localStorage = createStorage({
      session: '{"id":9}', config: '{}', device: '{}', 'admin-app-type': 'MANAGER', 'app-type': 'MANAGER',
    })

    actions.logOut({commit: jest.fn()})

    expect(global.localStorage.getItem('admin-app-type')).toBe('MANAGER')
    expect(global.localStorage.getItem('app-type')).toBe('MANAGER')
    for (const key of ['session', 'config', 'device']) expect(global.localStorage.getItem(key)).toBeNull()
  })

  it('never wipes a session started while the push token was being removed', async () => {
    let release
    const pending = new Promise(resolve => {release = resolve})
    global.clearManagerPushTokenOnLogout = () => pending
    global.localStorage = createStorage({session: '{"id":9}'})

    actions.logOut({commit: jest.fn()})
    actions.logIn({commit: jest.fn()}, {id: 10, active: 1})
    release()
    await pending
    await Promise.resolve()
    delete global.clearManagerPushTokenOnLogout

    expect(JSON.parse(global.localStorage.getItem('session')).id).toBe(10)
  })

  it('restores the session only after validation succeeds', async () => {
    const session = {
      id: 7,
      people: 21,
      api_key: 'valid-token',
      active: 1,
    }

    global.localStorage = createStorage({
      session: JSON.stringify(session),
    })

    api.fetch.mockResolvedValueOnce({response: {data: {active: true}}})

    const commit = jest.fn()

    const restored = await actions.restoreSession({commit})

    expect(restored).toEqual(session)
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_USER, session)
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_IS_LOGGED, true)
    expect(commit).toHaveBeenLastCalledWith(
      types.LOGIN_SET_SESSION_CHECKED,
      true,
    )
  })

  it('restores the session using people details endpoint', async () => {
    const session = {
      id: 8,
      people: 33,
      api_key: 'valid-token',
      active: 1,
    }

    global.localStorage = createStorage({
      session: JSON.stringify(session),
    })

    api.fetch.mockResolvedValueOnce({id: 33, enable: true})

    const commit = jest.fn()

    const restored = await actions.restoreSession({commit})

    expect(restored).toEqual(session)
    expect(api.fetch).toHaveBeenCalledTimes(1)
    expect(api.fetch).toHaveBeenCalledWith('people/33', {})
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_USER, session)
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_IS_LOGGED, true)
  })

  it('creates accounts through the public create-account endpoint', async () => {
    api.fetch.mockResolvedValueOnce({
      success: true,
      message: 'Cadastro criado com sucesso.',
    })

    const commit = jest.fn()
    const payload = {
      people: {
        email: 'owner@example.com',
      },
    }

    const response = await actions.signUp({commit}, payload)

    expect(api.fetch).toHaveBeenCalledWith('create-account', {
      method: 'POST',
      body: payload,
    })
    expect(response).toEqual({
      success: true,
      message: 'Cadastro criado com sucesso.',
    })
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_ERROR, '')
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_ISLOADING)
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_ISLOADING, false)
  })
})

describe('auth dSignIn', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.localStorage = {
      getItem: jest.fn(),
      setItem: jest.fn(),
      removeItem: jest.fn(),
      clear: jest.fn(),
    }
  })

  it('posts access_token to oauth/discord/return and logs the user in', async () => {
    const user = {
      id: 11,
      people: 22,
      api_key: 'discord-key',
      active: 1,
    }

    api.fetch.mockResolvedValueOnce({
      response: {
        data: user,
        success: true,
      },
    })

    const commit = jest.fn()
    const result = await actions.dSignIn({commit}, {access_token: 'tok-discord'})

    expect(api.fetch).toHaveBeenCalledWith('oauth/discord/return', {
      method: 'POST',
      params: {access_token: 'tok-discord'},
    })
    expect(result).toEqual(user)
    expect(global.localStorage.setItem).toHaveBeenCalledWith(
      'session',
      JSON.stringify(user),
    )
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_USER, user)
    expect(commit).toHaveBeenCalledWith(types.LOGIN_SET_IS_LOGGED, true)
  })
})
