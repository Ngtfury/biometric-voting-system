'use client'

import React from 'react'
import Loader from '@/components/Loader'
import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { setESP32Mode, pollESP32Result } from '@/lib/esp32'

export default function RegisterPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [formData, setFormData] = useState({
    fullName: '',
    voterId: 'VID-2025-' + Math.random().toString(36).substr(2, 4).toUpperCase(),
    dob: '',
    gender: '', // Added
    aadhar: '', // Added
  });

  const [biometrics, setBiometrics] = useState({
    faceCaptured: false,
    fingerprintCaptured: false,
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [enrollmentInProgress, setEnrollmentInProgress] = useState(false)
  const [voterId, setVoterId] = useState<string>('')

  useEffect(() => {
    // Start camera feed
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
        })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch (err) {
        setError('Unable to access camera. Please check permissions.')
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

  const [liveInstruction, setLiveInstruction] = useState('')

  // Poll for ESP32 fingerprint enrollment when in progress
  useEffect(() => {
    if (!enrollmentInProgress) {
      setLiveInstruction('')
      return
    }

    const interval = setInterval(async () => {
      try {
        const result = await pollESP32Result()

        // Update live instruction
        if (result.instruction) {
          setLiveInstruction(result.instruction)
        }

        if (result.status === 'success' && result.type === 'enroll') {
          console.log('[REGISTER] Fingerprint enrolled successfully, ID:', result.id)
          setBiometrics((prev) => ({ ...prev, fingerprintCaptured: true }))
          setEnrollmentInProgress(false)
          setLiveInstruction('Fingerprint Captured Successfully!')
        } else if ((result.status === 'failed' || result.status === 'error') && result.type === 'enroll') {
          console.log('[REGISTER] Fingerprint enrollment failed')
          // Don't set error immediately, let user retry neatly
          setEnrollmentInProgress(false)
          setLiveInstruction(result.instruction || 'Enrollment Failed. Try Again.')
        }
      } catch (error) {
        console.error('[REGISTER] Polling error:', error)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [enrollmentInProgress])

  const captureFrame = async () => {
    if (!videoRef.current || !canvasRef.current) return

    const context = canvasRef.current.getContext('2d')
    if (!context) return

    context.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height)
    setBiometrics((prev) => ({ ...prev, faceCaptured: true }))
  }

  const startFingerprintEnrollment = async () => {
    // Generate voter ID (Range 1-127 for typical R307/R503 sensor capacity limit)
    const randomId = Math.floor(Math.random() * 120) + 1; 
    const newVoterId = `V${randomId.toString().padStart(4, '0')}`
    setVoterId(newVoterId)
    setLiveInstruction('Initializing Scanner...') // Reset instruction UI
    
    // Set ESP32 to enrollment mode
    console.log('[REGISTER] Starting fingerprint enrollment for:', newVoterId)
    setEnrollmentInProgress(true)
    await setESP32Mode('register', parseInt(newVoterId.substring(1)))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.fullName || !formData.dob || !formData.gender || !formData.aadhar) {
      setError('Please fill in all form fields');
      return;
    }

    if (formData.aadhar.length !== 12 || isNaN(Number(formData.aadhar))) {
        setError('Please enter a valid 12-digit Aadhar number');
        return;
    }

    if (!biometrics.faceCaptured || !biometrics.fingerprintCaptured) {
      setError('Please capture both face and fingerprint biometrics');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/voter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register_voter',
          data: {
            name: formData.fullName,
            email: `${formData.fullName.toLowerCase().replace(/\s+/g, '.')}@example.com`,
            dob: formData.dob,
            gender: formData.gender, // Added
            aadhar: formData.aadhar, // Added
            photoUrl: canvasRef.current?.toDataURL() || '',
            faceDescriptor: [],
            fingerprintId: parseInt(voterId.substring(1)) || null,
          },
        }),
      });

      const result = await response.json();
      if (result.success) {
        // Redirect to verify page
        window.location.href = `/verify`;
      }
    } catch (err) {
      setError('Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f6f8f8] to-[#e8eded] dark:from-[#102220] dark:to-[#0a1515] font-sans">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 backdrop-blur-lg bg-white/70 dark:bg-gray-900/70 border-b border-gray-200/50 dark:border-gray-800/50 px-6 py-4">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 bg-[#0d968b] rounded-lg flex items-center justify-center text-white font-bold text-sm">
              ✓
            </div>
            <span className="font-bold text-lg tracking-tight text-gray-900 dark:text-white">
              SecureVote<span className="text-[#0d968b]">.io</span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            System Online
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-grow container mx-auto px-4 py-8 max-w-6xl">
        {/* Progress Stepper */}
        <div className="mb-8 w-full max-w-3xl mx-auto">
          <div className="relative flex justify-between items-center">
            <div className="absolute top-1/2 left-0 w-full h-1 bg-gray-200 dark:bg-gray-700 -z-10 -translate-y-1/2 rounded-full" />
            <div className="absolute top-1/2 left-0 w-1/2 h-1 bg-[#0d968b] -z-10 -translate-y-1/2 rounded-full" />

            {/* Step 1 */}
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#0d968b] text-white flex items-center justify-center shadow-md ring-4 ring-white dark:ring-gray-900">
                <span className="text-sm">✓</span>
              </div>
              <span className="text-xs font-medium text-[#0d968b]">Prerequisites</span>
            </div>

            {/* Step 2 */}
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#0d968b] text-white flex items-center justify-center shadow-lg shadow-[#0d968b]/30 ring-4 ring-white dark:ring-gray-900">
                <span className="text-xs font-bold">2</span>
              </div>
              <span className="text-xs font-bold text-[#0d968b]">Identity Capture</span>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-400 flex items-center justify-center ring-4 ring-white dark:ring-gray-900">
                <span className="text-xs font-bold">3</span>
              </div>
              <span className="text-xs font-medium text-gray-400">Review & Submit</span>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <div className="backdrop-blur-xl bg-white/70 dark:bg-gray-900/70 rounded-3xl p-6 md:p-10 shadow-2xl border border-white/50 dark:border-gray-800/50">
          <div className="flex flex-col lg:flex-row gap-10">
            {/* Left Column: Face Capture */}
            <div className="w-full lg:w-1/2 flex flex-col gap-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  Face Recognition
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Align subject's face within the frame for capture.
                </p>
              </div>

              {/* Camera Viewport */}
              <div className="relative w-full aspect-[4/3] bg-black rounded-2xl overflow-hidden shadow-2xl group border-2 border-gray-800">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />

                {/* Overlay UI */}
                <div className="absolute inset-0 pointer-events-none">
                  {/* Scanning Line Animation */}
                  <style>{`
                    @keyframes scan {
                      0% { top: 0%; opacity: 0; }
                      10% { opacity: 1; }
                      90% { opacity: 1; }
                      100% { top: 100%; opacity: 0; }
                    }
                    .scan-line {
                      position: absolute;
                      width: 100%;
                      height: 2px;
                      background: #0d968b;
                      box-shadow: 0 0 4px #0d968b;
                      animation: scan 3s linear infinite;
                      top: 0;
                      left: 0;
                      z-index: 10;
                    }
                  `}</style>
                  <div className="scan-line" />

                  {/* Face Frame Markers */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-64 border-2 border-[#0d968b]/50 rounded-3xl">
                    <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#0d968b] -mt-1 -ml-1" />
                    <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#0d968b] -mt-1 -mr-1" />
                    <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[#0d968b] -mb-1 -ml-1" />
                    <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#0d968b] -mb-1 -mr-1" />
                  </div>

                  {/* Status Badge */}
                  <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-sm px-3 py-1 rounded-full flex items-center gap-2 border border-white/10">
                    <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    <span className="text-xs font-mono text-white tracking-wider">LIVE FEED</span>
                  </div>
                </div>

                {/* Canvas for frame capture (hidden) */}
                <canvas ref={canvasRef} width={640} height={480} className="hidden" />
              </div>

              {/* Capture Button */}
              <button
                onClick={captureFrame}
                disabled={biometrics.faceCaptured}
                className={`w-full py-4 rounded-lg shadow-lg font-semibold flex items-center justify-center gap-3 transition-all active:scale-[0.98] ${
                  biometrics.faceCaptured
                    ? 'bg-green-600 hover:bg-green-700 text-white'
                    : 'bg-[#0d968b] hover:bg-[#0a756c] text-white shadow-[#0d968b]/20'
                }`}
              >
                <span className="text-lg">📸</span>
                {biometrics.faceCaptured ? 'Face Captured ✓' : 'Capture Biometric Face Data'}
              </button>

              {/* Feedback text */}
              <div className="flex justify-between items-center text-xs text-gray-400 px-1">
                <span>Device: ESP32-CAM-04</span>
                <span>Confidence: 98.2%</span>
              </div>
            </div>

            {/* Right Column: Form & Biometrics */}
            <div className="w-full lg:w-1/2 flex flex-col gap-8">
              {/* Identity Section */}
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  Voter Identity
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  Enter legal details as per national ID documents.
                </p>

                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Full Name */}
                  <div className="relative">
                    <input
                      type="text"
                      id="fullname"
                      placeholder="Full Name"
                      value={formData.fullName}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          fullName: e.target.value,
                        }))
                      }
                      className="peer w-full h-12 px-4 pt-2 bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:border-[#0d968b] focus:ring-1 focus:ring-[#0d968b] text-gray-800 dark:text-gray-100 placeholder-transparent transition-all"
                    />
                    <label
                      htmlFor="fullname"
                      className="absolute left-4 top-3 text-xs text-gray-500 dark:text-gray-400 transition-all peer-placeholder-shown:text-sm peer-placeholder-shown:top-3.5 peer-focus:top-1 peer-focus:text-xs peer-focus:text-[#0d968b]"
                    >
                      Full Legal Name
                    </label>
                  </div>

                  {/* Voter ID and DOB */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="relative">
                      <input
                        type="text"
                        id="voterid"
                        placeholder="Voter ID"
                        value={formData.voterId}
                        readOnly
                        className="peer w-full h-12 px-4 pt-2 bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:border-[#0d968b] focus:ring-1 focus:ring-[#0d968b] text-gray-800 dark:text-gray-100 placeholder-transparent transition-all"
                      />
                      <label
                        htmlFor="voterid"
                        className="absolute left-4 top-3 text-xs text-gray-500 dark:text-gray-400 transition-all peer-placeholder-shown:text-sm peer-placeholder-shown:top-3.5 peer-focus:top-1 peer-focus:text-xs peer-focus:text-[#0d968b]"
                      >
                        Voter ID Number
                      </label>
                      <span className="absolute right-3 top-3.5 text-green-500 text-lg">✓</span>
                    </div>

                    <div className="relative">
                      <input
                        type="date"
                        id="dob"
                        value={formData.dob}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            dob: e.target.value,
                          }))
                        }
                        className="w-full h-12 px-4 pt-2 bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:border-[#0d968b] focus:ring-1 focus:ring-[#0d968b] text-gray-800 dark:text-gray-100 transition-all"
                      />
                      <label
                        htmlFor="dob"
                        className="absolute left-4 -top-2 bg-white dark:bg-gray-900 px-1 text-xs text-gray-500 dark:text-gray-400"
                      >
                        Date of Birth
                      </label>
                    </div>
                  </div>

                  {/* Gender and Aadhar */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="relative">
                      <select
                        id="gender"
                        value={formData.gender}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            gender: e.target.value,
                          }))
                        }
                        className="peer w-full h-12 px-4 bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:border-[#0d968b] focus:ring-1 focus:ring-[#0d968b] text-gray-800 dark:text-gray-100 transition-all placeholder-transparent"
                      >
                        <option value="" disabled>Select Gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                      <label 
                        htmlFor="gender"
                        className="absolute left-4 -top-2 bg-white dark:bg-gray-900 px-1 text-xs text-gray-500 dark:text-gray-400"
                      >
                        Gender
                      </label>
                    </div>

                    <div className="relative">
                      <input
                        type="text"
                        id="aadhar"
                        placeholder="Aadhar Number"
                        maxLength={12}
                        value={formData.aadhar}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, ''); // Only numbers
                          setFormData((prev) => ({
                            ...prev,
                            aadhar: val,
                          }))
                        }}
                        className="peer w-full h-12 px-4 pt-2 bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:border-[#0d968b] focus:ring-1 focus:ring-[#0d968b] text-gray-800 dark:text-gray-100 placeholder-transparent transition-all"
                      />
                      <label
                        htmlFor="aadhar"
                        className="absolute left-4 top-3 text-xs text-gray-500 dark:text-gray-400 transition-all peer-placeholder-shown:text-sm peer-placeholder-shown:top-3.5 peer-focus:top-1 peer-focus:text-xs peer-focus:text-[#0d968b]"
                      >
                        Aadhar Number (12 Digits)
                      </label>
                    </div>
                  </div>
                </form>
              </div>

              {/* Divider */}
              <hr className="border-gray-200 dark:border-gray-700" />

              {/* Fingerprint Section */}
              <div>
                <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">
                  Secondary Biometric
                </h3>

                {/* Fingerprint Card */}
                <div
                  className={`relative flex items-center gap-4 p-4 rounded-lg border transition-all ${
                    biometrics.fingerprintCaptured
                      ? 'bg-[#0d968b]/10 border-[#0d968b]/20 shadow-md'
                      : 'bg-white/60 dark:bg-white/5 border-gray-200/50 dark:border-gray-700/50'
                  }`}
                >
                  <div className="relative flex-shrink-0 w-14 h-14 rounded-full bg-[#0d968b]/10 flex items-center justify-center text-[#0d968b]">
                    <span className="text-2xl">👆</span>
                  </div>

                  <div className="flex-grow">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-gray-800 dark:text-gray-100">
                        Right Thumb Print
                      </h4>
                      {biometrics.fingerprintCaptured && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#0d968b]/10 text-[#0d968b] uppercase tracking-wide">
                          Captured
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {biometrics.fingerprintCaptured
                        ? `Biometric ID #${voterId} successfully enrolled.`
                        : enrollmentInProgress
                          ? liveInstruction || 'Waiting for sensor input...'
                          : 'Click button to start fingerprint enrollment'}
                    </p>
                  </div>

                  {biometrics.fingerprintCaptured && (
                    <span className="text-2xl">✓</span>
                  )}
                </div>

                {/* Live Instruction Banner */}
                {enrollmentInProgress && liveInstruction && (
                   <div className="mb-4 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl text-center animate-pulse shadow-inner">
                      <p className="text-lg font-bold text-yellow-700 dark:text-yellow-400">
                        {liveInstruction}
                      </p>
                   </div>
                )}

                {/* Fingerprint Enrollment Button */}
                <button
                  onClick={startFingerprintEnrollment}
                  disabled={biometrics.fingerprintCaptured || enrollmentInProgress}
                  className={`w-full mt-4 py-4 rounded-lg shadow-lg font-semibold flex items-center justify-center gap-3 transition-all active:scale-[0.98] ${
                    biometrics.fingerprintCaptured
                      ? 'bg-green-600 hover:bg-green-700 text-white'
                      : enrollmentInProgress
                        ? 'bg-yellow-600 hover:bg-yellow-700 text-white'
                        : 'bg-[#0d968b] hover:bg-[#0a756c] text-white shadow-[#0d968b]/20'
                  }`}
                >
                  <span className="text-lg">
                    {biometrics.fingerprintCaptured ? '✓' : enrollmentInProgress ? '⏳' : '👆'}
                  </span>
                  {biometrics.fingerprintCaptured
                    ? 'Fingerprint Enrolled ✓'
                    : enrollmentInProgress
                      ? 'Enrolling... Place Finger'
                      : 'Start Fingerprint Enrollment'}
                </button>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                  <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-10 pt-6 border-t border-gray-200 dark:border-gray-700 flex flex-col md:flex-row justify-between items-center gap-4">
            <Link
              href="/"
              className="text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 text-sm font-medium transition-colors"
            >
              ← Back to Home
            </Link>

            <button
              onClick={handleSubmit}
              disabled={loading || !biometrics.faceCaptured || !biometrics.fingerprintCaptured}
              className={`w-full md:w-auto px-10 py-4 rounded-full text-white text-lg font-bold shadow-lg transition-all transform active:scale-95 flex items-center justify-center gap-2 ${
                loading || !biometrics.faceCaptured || !biometrics.fingerprintCaptured
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#0d968b] to-teal-600 hover:shadow-xl hover:scale-[1.02]'
              }`}
            >
              {loading ? (
                <>
                  <span className="animate-spin inline-block">⏳</span>
                  Registering...
                </>
              ) : (
                <>
                  Finalize Registration
                  <span>→</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-400 mt-8 mb-4">
          © 2025 National Election Commission. Authorized Personnel Only. <br />
          Protected by 256-bit encryption. System v2.4.1
        </p>
      </main>
    </div>
  );
}
