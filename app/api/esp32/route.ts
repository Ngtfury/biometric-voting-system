import { NextResponse } from 'next/server'

// Global in-memory state for ESP32 communication
let systemState = {
  mode: 'verify', // 'verify', 'register', or 'standby'
  enroll_id: 0, // ID for new fingerprint enrollment
  last_result: null as any, // Stores result from ESP32
  instruction: '', // Real-time instruction from ESP32
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const action = searchParams.get('action')

  // ESP32 polls this endpoint to get current mode and enroll_id
  if (action === 'status') {
    return NextResponse.json({
      mode: systemState.mode,
      enroll_id: systemState.enroll_id,
    })
  }

  // Frontend polls this endpoint for ESP32 scan results
  if (action === 'poll_result') {
    const result = systemState.last_result
    systemState.last_result = null // Clear after reading
    return NextResponse.json({
      ...(result || { status: 'waiting' }),
      instruction: systemState.instruction,
    })
  }

  return NextResponse.json({ error: 'Invalid action' })
}

export async function POST(req: Request) {
  const body = await req.json()

  // ESP32 sends real-time instruction (e.g., "Place finger")
  if (body.action === 'instruction') {
    systemState.instruction = body.message
    return NextResponse.json({ success: true })
  }

  // Frontend tells ESP32 to switch mode (e.g., start enrollment)
  if (body.action === 'set_mode') {
    systemState.mode = body.mode // 'register', 'verify', or 'standby'
    systemState.enroll_id = body.id || 0
    systemState.last_result = null // Clear stale results when switching modes
    systemState.instruction = '' // Clear instructions
    console.log(`[ESP32] Mode changed to: ${body.mode}, Enroll ID: ${body.id || 0}`)
    return NextResponse.json({ success: true })
  }

  // ESP32 sends fingerprint scan result
  if (body.action === 'result') {
    console.log('[ESP32] Scan Result:', {
      type: body.type,
      id: body.id,
      status: body.status,
    })
    systemState.last_result = body

    // After successful enrollment OR FAILURE, switch back to 'standby'/'verify' to prevent loops
    if (body.type === 'enroll') {
       if (body.status === 'success') {
          systemState.mode = 'verify';
       } else {
          systemState.mode = 'standby'; // Stop ESP32 from looping if it failed
       }
       systemState.enroll_id = 0;
    }

    return NextResponse.json({ success: true })
  }

  return NextResponse.json({ error: 'Invalid POST action' })
}
