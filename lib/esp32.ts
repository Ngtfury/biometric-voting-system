// ESP32 Communication Utilities

export async function setESP32Mode(mode: 'register' | 'verify' | 'standby', voterId?: number) {
  try {
    const response = await fetch('/api/esp32', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'set_mode',
        mode,
        id: voterId || 0,
      }),
    })
    return await response.json()
  } catch (error) {
    console.error('[ESP32] Failed to set mode:', error)
    return { success: false }
  }
}

export async function pollESP32Result() {
  try {
    const response = await fetch('/api/esp32?action=poll_result', {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' }
    })
    return await response.json()
  } catch (error) {
    console.error('[ESP32] Failed to poll result:', error)
    return { status: 'error' }
  }
}

export async function getESP32Status() {
  try {
    const response = await fetch('/api/esp32?action=status')
    return await response.json()
  } catch (error) {
    console.error('[ESP32] Failed to get status:', error)
    return { mode: 'error' }
  }
}

export interface ESP32Result {
  action: string
  type: 'verify' | 'enroll'
  id: number
  status: 'success' | 'failed' | 'error'
  waiting?: boolean
}
