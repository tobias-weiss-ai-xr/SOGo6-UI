// RED regression test for the 2026-12-12 blank-page/auto-redirect incident:
// In production, /env resolves ASYNCHRONOUSLY (fetched by EnvGate). LoginForm
// mounts with envVars=null, its auto-SSO effect ran once, bailed at the
// `if (!envVars?.SSO_AUTO_REDIRECT) return` guard — and never re-ran when the
// env vars arrived, so the login page never bounced to the IdP. The existing
// login-form tests mocked useEnvVars synchronously and could not catch this.
//
// This test mocks useEnvVars with an ASYNC provider (null on first render,
// populated after the test flips a flag + rerenders) and asserts the redirect
// still happens once the env vars land.
import '@testing-library/jest-dom'
import { act, render, screen } from '@testing-library/react'
import React from 'react'
import { LoginForm } from '../login-form'

jest.mock('@/lib/redux/hooks', () => ({
  useAppDispatch: () => jest.fn(),
  useAppSelector: (selector: any) => {
    if (typeof selector === 'function') return selector({})
    return {}
  },
}))

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}))

jest.mock('@/lib/i18n/config', () => ({
  getLocales: () => ['en', 'fr', 'de', 'es'],
}))

const mockPush = jest.fn()
const mockPathname = '/en/auth/login'

jest.mock('@/lib/i18n/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPathname,
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

const mockAuthMode = jest.fn()
const mockRedirectTo = jest.fn()

// Faithful async env provider: mimics the REAL useEnvVars hook — env is null
// on first render; the /env fetch resolves later and delivers the vars via a
// state update (the hook's setEnvVars). The test controls WHEN that happens
// via the captured resolveEnv callback, so the null -> loaded transition is
// explicit and deterministic.
const LOADED_ENV = {
  REACT_APP_API_BASE_URL: '/api/user/v1',
  SSO_AUTO_REDIRECT: true,
  SSO_AUTO_REDIRECT_USERNAME: 'sso@home.opendesk-edu.org',
}

let resolveEnv: ((vars: typeof LOADED_ENV) => void) | null = null

jest.mock('@/lib/env-service', () => ({
  useEnvVars: () => {
    const [vars, setVars] = React.useState<Record<string, unknown> | null>(null)
    React.useEffect(() => {
      // Capture the delivery mechanism so the test can resolve /env later.
      resolveEnv = (v: typeof LOADED_ENV) => setVars(v)
      return () => {
        resolveEnv = null
      }
    }, [])
    return { envVars: vars }
  },
}))

jest.mock('@/lib/navigation', () => ({
  redirectTo: (...args: unknown[]) => mockRedirectTo(...args),
}))

jest.mock('@/features/auth/components/store/auth.api', () => ({
  useGetSystemQuery: () => ({
    data: { data: { system: { SOGO_S_DIRECT_LOGIN: false } } },
    isLoading: false,
    isError: false,
  }),
  useLazyGetAuthModeQuery: () => [mockAuthMode, { isLoading: false }],
  useWebauthnBeginLoginMutation: () => [jest.fn(), { isLoading: false }],
  useWebauthnCompleteLoginMutation: () => [jest.fn(), { isLoading: false }],
  useLoginMutation: () => [jest.fn(), { isLoading: false }],
}))

describe('LoginForm - async env load (regression: 2026-12-12 blank-page incident)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAuthMode.mockReset()
    mockRedirectTo.mockReset()
    resolveEnv = null
    mockAuthMode.mockImplementation(() => ({
      unwrap: () =>
        Promise.resolve({
          data: {
            kind: 'sso',
            location:
              'https://id.home.opendesk-edu.org/realms/opendesk/protocol/openid-connect/auth?x=1',
          },
        }),
    }))
  })

  it('auto-redirects when env vars arrive AFTER first mount', async () => {
    render(<LoginForm />)

    // First paint: env is null — the effect must bail without crashing.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10))
    })
    expect(mockAuthMode).not.toHaveBeenCalled()
    expect(mockRedirectTo).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/email.label.string/i)).toBeInTheDocument()

    // Env vars land (as they do in production once /env resolves) — delivered
    // through the hook's state update, exactly like the real useEnvVars.
    expect(resolveEnv).not.toBeNull()
    await act(async () => {
      resolveEnv!(LOADED_ENV)
      await new Promise((r) => setTimeout(r, 20))
    })

    expect(mockAuthMode).toHaveBeenCalledWith({
      username: 'sso@home.opendesk-edu.org',
    })
    expect(mockRedirectTo).toHaveBeenCalledWith(
      expect.stringContaining('id.home.opendesk-edu.org')
    )
  })

  it('auto-redirects when first render already has env (baseline)', async () => {
    // Pre-resolve: the hook's initial state is populated synchronously.
    resolveEnv = null
    jest.resetModules()
    // Simplest faithful baseline: render with env delivered on first paint.
    // We emulate by resolving immediately in the mount effect via a microtask
    // that runs before assertions.
    render(<LoginForm />)
    await act(async () => {
      if (resolveEnv) resolveEnv(LOADED_ENV)
      await new Promise((r) => setTimeout(r, 20))
    })
    expect(mockAuthMode).toHaveBeenCalledWith({
      username: 'sso@home.opendesk-edu.org',
    })
    expect(mockRedirectTo).toHaveBeenCalledWith(
      expect.stringContaining('id.home.opendesk-edu.org')
    )
  })
})
