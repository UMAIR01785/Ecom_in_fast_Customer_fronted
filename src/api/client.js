import axios from "axios"

const apiUrl = import.meta.env.VITE_API_URL?.trim()

const api = axios.create({
  baseURL: apiUrl || (
    import.meta.env.DEV ? "http://localhost:8000" : "https://api.dev-umair.me"
  ),
  withCredentials: true,
})

let isRefreshing = false
let pendingQueue = []

function processQueue(error, token = null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error)
    else resolve(token)
  })
  pendingQueue = []
}

const AUTH_PATHS = ["/accounts/login", "/accounts/refresh", "/accounts/logout"]

export async function postEventStream(path, payload, onToken = () => {}) {
  const request = () => {
    const token = localStorage.getItem("ecom_token")
    const headers = {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    }
    if (token) headers.Authorization = `Bearer ${token}`

    return fetch(new URL(path, api.defaults.baseURL), {
      method: "POST",
      headers,
      credentials: "include",
      body: JSON.stringify(payload),
    })
  }

  let response = await request()
  if (response.status === 401) {
    await response.body?.cancel()
    let refreshed
    try {
      refreshed = await api.post("/accounts/refresh")
    } catch (error) {
      localStorage.removeItem("ecom_token")
      localStorage.removeItem("ecom_user")
      window.dispatchEvent(new Event("auth:session-expired"))
      throw error
    }
    localStorage.setItem("ecom_token", refreshed.data.access_token)
    response = await request()
  }

  if (!response.ok) {
    let data
    try {
      data = await response.json()
    } catch {
      data = { detail: response.statusText || "Request failed" }
    }
    const error = new Error(data.detail || "Request failed")
    error.response = { status: response.status, data }
    throw error
  }

  if (!response.body) {
    throw new Error("The server did not provide a response stream")
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  let result
  let completed = false

  async function dispatch(frame) {
    let event = "message"
    const dataLines = []
    for (const line of frame.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim()
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart())
    }
    if (dataLines.length === 0) return

    let data
    try {
      data = JSON.parse(dataLines.join("\n"))
    } catch (cause) {
      throw new Error("The server sent an invalid streaming event", { cause })
    }

    if (event === "token") {
      if (typeof data.text !== "string") {
        throw new Error("The server sent an invalid token event")
      }
      await onToken(data.text)
    } else if (event === "done") {
      result = data
      completed = true
    } else if (event === "error") {
      const error = new Error(data.detail || "The AI response failed")
      error.response = {
        status: data.status,
        data: { detail: error.message },
      }
      throw error
    } else {
      throw new Error(`Unknown streaming event: ${event}`)
    }
  }

  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      buffer = buffer.replace(/\r\n/g, "\n")

      let boundary = buffer.indexOf("\n\n")
      while (boundary !== -1) {
        await dispatch(buffer.slice(0, boundary))
        buffer = buffer.slice(boundary + 2)
        boundary = buffer.indexOf("\n\n")
      }

      if (done) {
        if (buffer.trim()) await dispatch(buffer)
        break
      }
    }
  } finally {
    reader.releaseLock()
  }

  if (!completed) {
    throw new Error("The response stream ended before completion")
  }
  return result
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("ecom_token")
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    const status = error?.response?.status
    const url = originalRequest?.url || ""
    const isAuthPath = AUTH_PATHS.some((p) => url.includes(p))

    if (status === 401 && !isAuthPath && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject })
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`
          return api(originalRequest)
        })
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const res = await api.post("/accounts/refresh")
        const newToken = res.data.access_token
        localStorage.setItem("ecom_token", newToken)
        processQueue(null, newToken)
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError, null)
        localStorage.removeItem("ecom_token")
        localStorage.removeItem("ecom_user")
        window.dispatchEvent(new Event("auth:session-expired"))
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

export function getErrorMessage(error) {
  const detail = error?.response?.data?.detail

  if (!detail) {
    return error?.message === "Network Error"
      ? "We could not connect to the service. Please try again shortly."
      : "Something went wrong. Please try again."
  }

  if (typeof detail === "string") {
    return detail
  }

  if (Array.isArray(detail)) {
    return detail
      .map((err) => {
        const field = err.loc?.[err.loc.length - 1]
        return field ? `${field}: ${err.msg}` : err.msg
      })
      .join(", ")
  }

  return "Something went wrong. Please try again."
}

export default api
