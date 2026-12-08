import axios from 'axios'

import { HTTP_STATUS_CODE } from '@scoops/core/shared/constants'
import type { RestClient } from '@scoops/core/shared/interfaces'

import { getRouteModule, ROUTES } from '@/constants/routes'
import { sanitizeReturnTo } from '@/middlewares/sanitize-return-to'
import { request } from '@/rest/axios/utils'

const REST_REQUEST_TIMEOUT_MS = 15_000

type AxiosRestClientOptions = {
  withCredentials?: boolean
}

export const AxiosRestClient = (
  baseUrl?: string,
  { withCredentials = true }: AxiosRestClientOptions = {},
): RestClient => {
  const client = axios.create({
    baseURL: baseUrl,
    timeout: REST_REQUEST_TIMEOUT_MS,
    withCredentials,
  })

  client.interceptors.response.use(undefined, (error: unknown) => {
    const isPaymentRequired =
      axios.isAxiosError(error) &&
      error.response?.status === HTTP_STATUS_CODE.paymentRequired
    if (isPaymentRequired) redirectToBlockedModule()

    return Promise.reject(error)
  })

  return {
    get<ResponseBody>(url: string) {
      return request<ResponseBody>(client, { method: 'get', url })
    },

    getFile(url) {
      return request<File>(client, { method: 'get', url, responseType: 'blob' })
    },

    post<ResponseBody>(url: string, body?: unknown) {
      return request<ResponseBody>(client, { method: 'post', url, data: body })
    },

    postFormData<ResponseBody>(url: string, body: FormData) {
      return request<ResponseBody>(client, { method: 'post', url, data: body })
    },

    patch<ResponseBody>(url: string, body?: unknown) {
      return request<ResponseBody>(client, { method: 'patch', url, data: body })
    },

    put<ResponseBody>(url: string, body?: unknown) {
      return request<ResponseBody>(client, { method: 'put', url, data: body })
    },

    delete<ResponseBody>(url: string, body?: unknown) {
      return request<ResponseBody>(client, { method: 'delete', url, data: body })
    },

    setBaseUrl(url) {
      client.defaults.baseURL = url
    },

    setHeader(key, value) {
      client.defaults.headers.common[key] = value
    },
    setQueryParam(key, value) {
      const params = (client.defaults.params ?? {}) as Record<string, string | string[]>

      client.defaults.params = {
        ...params,
        [key]: value,
      }
    },

    clearQueryParams() {
      client.defaults.params = {}
    },
  }
}

function redirectToBlockedModule() {
  if (typeof window === 'undefined') return

  const { pathname } = window.location
  if (pathname.replace(/\/$/, '') === ROUTES.blockedModule) return

  const query = new URLSearchParams()
  const blockedModule = getRouteModule(pathname)
  const returnTo = sanitizeReturnTo(pathname)
  if (blockedModule) query.set('module', blockedModule)
  if (returnTo) query.set('returnTo', returnTo)

  window.location.assign(`${ROUTES.blockedModule}?${query}`)
}
