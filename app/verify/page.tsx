'use client'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { setESP32Mode, pollESP32Result } from '@/lib/esp32'

interface Voter {
  voterId: string
  name: string
  dob: string
  photoUrl: string
  constituency: string
  gender: string
  aadhar: string
  age: number
  hasVoted: boolean
  fingerprintId: number
}

export default function VerifyPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [currentVoter, setCurrentVoter] = useState<Voter | null>(null)
  const [matchConfidence, setMatchConfidence] = useState(0)
  const [loading, setLoading] = useState(false)
  const [pollingActive, setPollingActive] = useState(true)
  const [scanStatus, setScanStatus] = useState<'idle' | 'scanning' | 'found' | 'not-found'>('idle')

  // Simulate camera feed
  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
        })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch (error) {
        console.error('Error accessing camera:', error)
      }
    }

    startCamera()

    return () => {
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks()
        tracks.forEach((track) => track.stop())
      }
    }
  }, [])

  // Initialize ESP32 to verify mode on component mount
  useEffect(() => {
    setESP32Mode('verify')
  }, [])

  // Poll for fingerprint scans every 1 second from ESP32
  useEffect(() => {
    // Always poll to keep the connection alive, but only process data if pollingActive is true or we just want to update status
    const interval = setInterval(async () => {
      try {
        // Poll ESP32 for fingerprint scan results
        // Note: pollESP32Result internally fetches from /api/esp32?action=poll_result
        // This is where the ESP32 pushes its latest scan via POST, effectively queueing it for us
        const result = await pollESP32Result()

        if (result && result.type === 'verify') {
          if (result.status === 'success') {
            console.log('[VERIFY] FOUND VOTER ID:', result.id)
            setScanStatus('found')
          
            // Only proceed if we aren't already displaying a voter
            if (pollingActive) {
                // Fetch voter details from database using fingerprint ID
                const response = await fetch('/api/voter', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'get_voter_by_fingerprint',
                    data: { fingerprintId: result.id },
                }),
                })

                const data = await response.json()
                if (data.success && data.voter) {
                console.log('[VERIFY] Voter Data Fetched:', data.voter.name)
                setCurrentVoter(data.voter)
                setMatchConfidence(98)
                setPollingActive(false) // Stop looking for new fingerprints while one is displayed
                } else {
                console.warn(`[VERIFY] Fingerprint ID ${result.id} scanned but no voter found in DB.`)
                setScanStatus('not-found')
                setTimeout(() => setScanStatus('idle'), 3000)
                }
            }
          } else if (result.status === 'failed') {
             console.log('[VERIFY] Fingerprint NOT FOUND')
             setScanStatus('not-found')
             // Reset status back to idle after 3 seconds so the red box disappears
             setTimeout(() => setScanStatus('idle'), 3000)
          }
        }
      } catch (error) {
        console.error('[VERIFY] Polling error:', error)
      }
    }, 800) // Increase frequency slightly to 800ms

    return () => clearInterval(interval)
  }, [pollingActive]) // Only recreate interval if pollingActive changes (but we handle logic inside)

  const handleAuthorizeVote = async () => {
    if (!currentVoter) return

    setLoading(true)
    try {
      const response = await fetch('/api/voter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'authorize_vote',
          data: { voterId: currentVoter.voterId },
        }),
      })

      if (response.ok) {
        alert('Vote authorized! EVM unit unlocked.')
        setCurrentVoter(null)
        setPollingActive(true)
      }
    } catch (error) {
      console.error('Authorization error:', error)
      alert('Failed to authorize vote')
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setCurrentVoter(null)
    setMatchConfidence(0)
    setPollingActive(true)
    setScanStatus('idle')
  }

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark flex flex-col">
      {/* Header */}
      <header className="flex justify-between items-center mb-6 px-6 py-4 bg-white/50 dark:bg-gray-900/50 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-4">
          <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center text-primary font-bold">
            ⚔
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white leading-tight">
              ElectionGuard
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Booth #104 — Officer Dashboard
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* System Status Indicators */}
          <div className="flex items-center gap-2 bg-white dark:bg-gray-800 px-4 py-2 rounded-full shadow-sm border border-gray-100 dark:border-gray-700">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
            </span>
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">
              ESP32 Fingerprint
            </span>
          </div>

          <div className="flex items-center gap-2 bg-white dark:bg-gray-800 px-4 py-2 rounded-full shadow-sm border border-gray-100 dark:border-gray-700">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
            </span>
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">
              Cam Feed
            </span>
          </div>
        </div>
      </header>

      {/* Main Dashboard Grid */}
      <main className="flex-1 grid grid-cols-12 gap-6 h-full pb-2 px-6">
        {/* Left: Live Feed */}
        <section className="col-span-12 lg:col-span-8 relative h-full flex flex-col">
          <div className="relative w-full h-[65vh] lg:h-full rounded-3xl overflow-hidden shadow-2xl bg-black group border-4 border-white dark:border-gray-800">
            {/* Camera Feed */}
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />

            {/* Dark Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30"></div>

            {/* Face Recognition UI Overlay - REMOVED OLD COMPLEX LOGIC, SIMPLIFIED */}
            <div className="absolute inset-0 flex items-center justify-center">
              {/* Bounding Box */}
              {!currentVoter ? (
                <div className={`relative w-64 md:w-80 h-64 md:h-80 border-2 rounded-2xl backdrop-blur-[2px] transition-all duration-300 ${
                    scanStatus === 'not-found' 
                        ? 'border-red-500 bg-red-900/20 shadow-[0_0_50px_rgba(239,68,68,0.5)]' 
                        : 'border-white/20'
                }`}>
                   <div className={`absolute inset-0 flex flex-col gap-2 items-center justify-center animate-pulse ${
                       scanStatus === 'not-found' ? 'text-red-500 font-bold' : 'text-white/50'
                   }`}>
                      {scanStatus === 'not-found' ? (
                          <>
                            <span className="text-4xl">❌</span>
                            <span>NO MATCH FOUND</span>
                          </>
                      ) : (
                          'Waiting for scan...'
                      )}
                   </div>
                </div>
              ) : (
                <div className="relative w-64 md:w-80 h-64 md:h-80 border-2 border-primary rounded-2xl backdrop-blur-none shadow-[0_0_50px_rgba(13,150,139,0.5)] transition-all">
                  {/* Corners */}
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-lg -mt-1 -ml-1"></div>
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-lg -mt-1 -mr-1"></div>
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-lg -mb-1 -ml-1"></div>
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-lg -mb-1 -mr-1"></div>

                   {/* Scanning Line Animation */}
                  <div className="animate-scan absolute w-full h-0.5 bg-primary/80 shadow-[0_0_15px_#0d968b]"></div>

                  {/* Identity Label */}
                   <div className="absolute -bottom-16 left-0 right-0 flex justify-center">
                    <div className="bg-black/80 backdrop-blur-md px-6 py-3 rounded-xl border border-primary/30 flex flex-col items-center">
                      <span className="text-primary text-[10px] uppercase font-bold tracking-widest mb-1">IDENTITY VERIFIED</span>
                      <span className="text-white text-lg font-bold">{currentVoter.name}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Match Confidence Meter */}
            {currentVoter && matchConfidence > 0 && (
              <div className="absolute bottom-8 left-8 flex flex-col gap-2 z-20">
                <div className="text-white/80 text-xs font-semibold uppercase tracking-wider">
                  Confidence Score
                </div>
                <div className="flex items-end gap-3">
                  <span className="text-5xl font-bold text-white tabular-nums">
                    {matchConfidence}
                    <span className="text-2xl text-primary">%</span>
                  </span>
                  <div className="h-12 w-1.5 bg-gray-700 rounded-full overflow-hidden mb-1">
                    <div
                      className="h-full w-full bg-primary rounded-full transition-all duration-300"
                      style={{
                        height: `${matchConfidence}%`,
                        boxShadow: '0 0 10px #0d968b',
                      }}
                    ></div>
                  </div>
                </div>
              </div>
            )}

            {/* Camera Info */}
            <div className="absolute top-6 left-6 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
              <span className="text-white/90 text-xs font-mono">
                REC • CAM_01 • 1080p
              </span>
            </div>
          </div>
        </section>

        {/* Right: Verification Results */}
        <section className="col-span-12 lg:col-span-4 h-full flex flex-col justify-end">
          <div className="bg-white/70 dark:bg-gray-800/70 backdrop-blur-xl rounded-3xl p-6 lg:p-8 flex flex-col h-auto max-h-full overflow-y-auto transform transition-all duration-500 hover:shadow-xl border border-white/50 dark:border-gray-700/50 shadow-lg">
            {currentVoter ? (
              <>
                {/* Status Header */}
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2">
                    <span>👆</span>
                    Verification Results
                  </h2>
                  <span className="text-xs font-mono text-gray-500 bg-gray-100 dark:bg-gray-800 dark:text-gray-400 px-2 py-1 rounded">
                    REQ #8821
                  </span>
                </div>

                {/* Voter Identity Section */}
                <div className="flex flex-col items-center mb-8">
                  <div className="relative mb-4">
                    <div className="w-28 h-28 rounded-2xl overflow-hidden ring-4 ring-white dark:ring-gray-700 shadow-lg">
                      <img
                        src={
                          currentVoter.photoUrl ||
                          'https://lh3.googleusercontent.com/aida-public/AB6AXuAxfMB_qc35dilUFQtEtXMtRRJft4T2pC8eM9nJFbaCXBrgQKksv5_sMiSF-AB3F2QdrPG0w6CTQyGopMSPPwWkLtq0S3tXMZWdJBCyYWlNL7yfsoWxwzF-OvLf5j_CBB34PNYcOsLXEm9M2dppLDKt03RcBc6sADTjbmK6XP6PaTYDx4biCMJBRb3ylxw6bq0PcbN2msMoUyCJL_GeBsTnJnRxAI10VZo0BJf7R2V2yp3SmyGOXJr7LB4g44lkgIqPxlp10r8zMfPp'
                         || "/placeholder.svg"}
                        alt={currentVoter.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="absolute -bottom-2 -right-2 bg-green-500 text-white rounded-full p-1 border-4 border-background-light dark:border-background-dark">
                      ✓
                    </div>
                  </div>

                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                    {currentVoter.name}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 font-medium tracking-wide">
                    AADHAAR: <span className="font-mono text-gray-700 dark:text-gray-300">
                       {currentVoter.aadhar ? `XXXX-XXXX-${currentVoter.aadhar.slice(-4)}` : 'N/A'}
                    </span>
                  </p>
                </div>

                {/* Status Badge */}
                <div className="bg-primary/10 dark:bg-primary/20 rounded-2xl p-4 mb-8 text-center border border-primary/20">
                  <p className="text-xs font-bold text-primary uppercase tracking-widest mb-1">
                    VOTING STATUS
                  </p>
                  <div className="flex items-center justify-center gap-2 text-primary">
                    <span className="text-3xl">✓</span>
                    <span className="text-2xl font-black tracking-tight">
                      {currentVoter.hasVoted ? 'ALREADY VOTED' : 'CLEAR TO VOTE'}
                    </span>
                  </div>
                </div>

                {/* Additional Details */}
                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="bg-white/50 dark:bg-black/20 p-3 rounded-xl border border-gray-100 dark:border-gray-700">
                    <p className="text-[10px] text-gray-500 uppercase font-bold">
                      Constituency
                    </p>
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                      {currentVoter.constituency}
                    </p>
                  </div>
                  <div className="bg-white/50 dark:bg-black/20 p-3 rounded-xl border border-gray-100 dark:border-gray-700">
                    <p className="text-[10px] text-gray-500 uppercase font-bold">
                      Gender / Age
                    </p>
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                      {currentVoter.gender} / {currentVoter.age}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-auto space-y-3">
                  {!currentVoter.hasVoted ? (
                    <button
                      onClick={handleAuthorizeVote}
                      disabled={loading}
                      className="group w-full bg-primary hover:bg-primary-dark text-white font-bold py-4 px-6 rounded-2xl shadow-lg shadow-primary/30 transition-all duration-200 flex items-center justify-center gap-3 transform active:scale-95 disabled:opacity-50"
                    >
                      <span className="group-hover:animate-bounce">🗳️</span>
                      {loading ? 'Processing...' : 'AUTHORIZE BALLOT'}
                    </button>
                  ) : (
                    <div className="w-full bg-red-500/20 text-red-600 dark:text-red-400 font-bold py-4 px-6 rounded-2xl border border-red-200 dark:border-red-800 flex items-center justify-center gap-3">
                      <span>⛔</span>
                      ALREADY VOTED
                    </div>
                  )}

                  <button
                    onClick={handleReset}
                    className="w-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-semibold py-3 px-6 rounded-xl transition-all"
                  >
                    Next Voter
                  </button>

                  <p className="text-center text-[10px] text-gray-400 flex items-center justify-center gap-1 mt-2">
                    <span>🔒</span>
                    This action will unlock the EVM unit momentarily
                  </p>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="text-5xl mb-4">👆</div>
                <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-2">
                  Waiting for Fingerprint...
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Place voter's thumb on the ESP32 fingerprint scanner
                </p>
                <div className="mt-6 flex gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full animate-pulse"></span>
                  <span className="w-2 h-2 bg-primary rounded-full animate-pulse delay-150"></span>
                  <span className="w-2 h-2 bg-primary rounded-full animate-pulse delay-300"></span>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Footer Navigation */}
      <footer className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center bg-white/50 dark:bg-gray-900/50 backdrop-blur-md">
        <Link
          href="/"
          className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 text-sm font-medium"
        >
          ← Back to Home
        </Link>

        {/* Admin Tool */}
        <button
          onClick={() => {
            if (confirm('Are you sure you want to WIPEOUT ALL fingerprints from the sensor? This cannot be undone.')) {
               setESP32Mode('clear_database' as any).then(() => alert('Command sent to ESP32! Check Serial Monitor.'));
            }
          }}
          className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded shadow-lg transition-all"
        >
          ⚠️ RESET SENSOR DATABASE
        </button>

        <div className="text-xs text-gray-500 dark:text-gray-500">
          © 2024 National Election Commission
        </div>
      </footer>
    </div>
  )
}
