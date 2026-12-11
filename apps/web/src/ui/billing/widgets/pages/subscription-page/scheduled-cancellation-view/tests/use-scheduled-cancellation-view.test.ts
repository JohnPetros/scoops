import { act, renderHook } from '@testing-library/react'
import { ConflictError, ServiceUnavailableError } from '@scoops/core/shared/domain/errors'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ASAAS_UNAVAILABLE_RESUME_MESSAGE,
  SUBSCRIPTION_CHANGE_IN_PROGRESS_MESSAGE,
} from '@/ui/billing/constants/billing-copy'
import { useResumeSubscriptionAction } from '@/ui/billing/hooks/use-resume-subscription-action'

import {
  type UseScheduledCancellationViewParams,
  useScheduledCancellationView,
} from '../use-scheduled-cancellation-view'

vi.mock('@/ui/billing/hooks/use-resume-subscription-action', () => ({
  useResumeSubscriptionAction: vi.fn(),
}))

const useResumeSubscriptionActionMock = vi.mocked(useResumeSubscriptionAction)
const resumeSubscriptionMock = vi.fn()
const onAccessEndFocusedMock = vi.fn()
const onResumeConflictMock = vi.fn()
const onResumedMock = vi.fn()

function mockResumeAction(
  overrides: Partial<ReturnType<typeof useResumeSubscriptionAction>> = {},
) {
  useResumeSubscriptionActionMock.mockReturnValue({
    resumeSubscription: resumeSubscriptionMock,
    resumeSubscriptionError: null,
    isResumingSubscription: false,
    resetResumeSubscription: vi.fn(),
    ...overrides,
  })
}

function renderView(overrides: Partial<UseScheduledCancellationViewParams> = {}) {
  return renderHook(
    (params: UseScheduledCancellationViewParams) => useScheduledCancellationView(params),
    {
      initialProps: {
        accessEndDate: '15 de julho de 2026',
        shouldFocusAccessEnd: false,
        onAccessEndFocused: onAccessEndFocusedMock,
        onResumeConflict: onResumeConflictMock,
        onResumed: onResumedMock,
        ...overrides,
      },
    },
  )
}

describe('useScheduledCancellationView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resumeSubscriptionMock.mockResolvedValue({ status: 'active' })
    mockResumeAction()
  })

  it('starts idle and leaves the focus where it is', () => {
    const { result } = renderView()

    expect(result.current.alertMessage).toBe('')
    expect(result.current.isResuming).toBe(false)
    expect(onAccessEndFocusedMock).not.toHaveBeenCalled()
  })

  it('focuses the access end heading when the page asks for it', () => {
    const { result, rerender } = renderView()
    const heading = document.createElement('h3')
    heading.tabIndex = -1
    document.body.append(heading)
    result.current.accessEndHeadingRef.current = heading

    rerender({
      accessEndDate: '15 de julho de 2026',
      shouldFocusAccessEnd: true,
      onAccessEndFocused: onAccessEndFocusedMock,
      onResumeConflict: onResumeConflictMock,
      onResumed: onResumedMock,
    })

    expect(document.activeElement).toBe(heading)
    expect(onAccessEndFocusedMock).toHaveBeenCalledOnce()
    heading.remove()
  })

  it('announces the kept renewal after the subscription is resumed', async () => {
    const { result } = renderView()

    await act(() => result.current.handleResume())

    expect(resumeSubscriptionMock).toHaveBeenCalledOnce()
    expect(onResumedMock).toHaveBeenCalledWith(
      'Assinatura mantida. A renovação de 15 de julho de 2026 volta a valer.',
    )
  })

  it('sends no second request while one is pending', async () => {
    mockResumeAction({ isResumingSubscription: true })
    const { result } = renderView()

    await act(() => result.current.handleResume())

    expect(result.current.isResuming).toBe(true)
    expect(resumeSubscriptionMock).not.toHaveBeenCalled()
  })

  it('announces nothing when the request fails', async () => {
    resumeSubscriptionMock.mockRejectedValue(new ServiceUnavailableError('offline'))
    const { result } = renderView()

    await act(() => result.current.handleResume())

    expect(onResumedMock).not.toHaveBeenCalled()
    expect(onResumeConflictMock).not.toHaveBeenCalled()
  })

  it('tells the page about a conflict, whose summary read replaces the view', async () => {
    resumeSubscriptionMock.mockRejectedValue(new ConflictError('already ended'))
    const { result } = renderView()

    await act(() => result.current.handleResume())

    expect(onResumeConflictMock).toHaveBeenCalledOnce()
    expect(onResumedMock).not.toHaveBeenCalled()
  })

  it('explains an unavailable provider and allows another try', async () => {
    mockResumeAction({ resumeSubscriptionError: new ServiceUnavailableError('offline') })
    const { result } = renderView()

    await act(() => result.current.handleResume())

    expect(result.current.alertMessage).toBe(ASAAS_UNAVAILABLE_RESUME_MESSAGE)
    expect(result.current.isResuming).toBe(false)
    expect(resumeSubscriptionMock).toHaveBeenCalledOnce()
  })

  it('shows no message for a conflict, which the next summary read resolves', () => {
    mockResumeAction({ resumeSubscriptionError: new ConflictError('already ended') })

    const { result } = renderView()

    expect(result.current.alertMessage).toBe('')
  })

  it('explains another change still running and leaves the focus where it is', async () => {
    const error = new ConflictError(
      'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.',
    )
    resumeSubscriptionMock.mockRejectedValue(error)
    mockResumeAction({ resumeSubscriptionError: error })
    const { result } = renderView()

    await act(() => result.current.handleResume())

    expect(result.current.alertMessage).toBe(SUBSCRIPTION_CHANGE_IN_PROGRESS_MESSAGE)
    expect(result.current.isResuming).toBe(false)
    expect(onResumeConflictMock).not.toHaveBeenCalled()
    expect(onResumedMock).not.toHaveBeenCalled()
  })
})
