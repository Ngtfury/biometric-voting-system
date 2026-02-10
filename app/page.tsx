import Link from 'next/link'

export default function Home() {
  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark flex flex-col">
      {/* Navbar */}
      <nav className="w-full px-6 py-4 flex justify-between items-center bg-white/50 dark:bg-gray-900/50 backdrop-blur-md border-b border-gray-200 dark:border-gray-700 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 bg-primary rounded-lg flex items-center justify-center text-white font-bold text-sm">
            ✓
          </div>
          <span className="font-bold text-lg tracking-tight text-gray-900 dark:text-white">
            SecureVote<span className="text-primary">.io</span>
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
          System Online
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-grow container mx-auto px-4 py-12 max-w-6xl flex flex-col items-center justify-center">
        <div className="text-center mb-12">
          <h1 className="text-5xl md:text-7xl font-bold text-gray-900 dark:text-white mb-4">
            Biometric Voting System
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-400 mb-8 max-w-2xl mx-auto">
            Secure, transparent, and tamper-proof voting through advanced biometric authentication.
          </p>
        </div>

        {/* Feature Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-12 w-full max-w-4xl">
          <div className="bg-white/70 dark:bg-gray-800/70 backdrop-blur-xl rounded-2xl p-6 border border-white/50 dark:border-gray-700/50 shadow-lg">
            <div className="text-4xl mb-4">👤</div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
              Face Recognition
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Advanced facial biometrics using face-api.js for voter identity verification
            </p>
          </div>

          <div className="bg-white/70 dark:bg-gray-800/70 backdrop-blur-xl rounded-2xl p-6 border border-white/50 dark:border-gray-700/50 shadow-lg">
            <div className="text-4xl mb-4">👆</div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
              Fingerprint Scanning
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              ESP32-based fingerprint scanner integration for robust voter authentication
            </p>
          </div>

          <div className="bg-white/70 dark:bg-gray-800/70 backdrop-blur-xl rounded-2xl p-6 border border-white/50 dark:border-gray-700/50 shadow-lg">
            <div className="text-4xl mb-4">🔐</div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
              Secure & Encrypted
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              256-bit encryption and secure database storage of biometric data
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 w-full max-w-2xl">
          <Link
            href="/register"
            className="flex-1 px-8 py-4 bg-primary hover:bg-primary-dark text-white text-lg font-bold rounded-2xl shadow-lg shadow-primary/30 transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3"
          >
            <span>📝</span>
            Voter Registration
          </Link>

          <Link
            href="/verify"
            className="flex-1 px-8 py-4 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white text-lg font-bold rounded-2xl shadow-lg transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3"
          >
            <span>⚔️</span>
            Officer Dashboard
          </Link>
        </div>

        {/* System Info */}
        <div className="mt-12 bg-white/70 dark:bg-gray-800/70 backdrop-blur-xl rounded-2xl p-8 border border-white/50 dark:border-gray-700/50 shadow-lg max-w-2xl">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            System Architecture
          </h2>
          <div className="space-y-3 text-sm text-gray-700 dark:text-gray-300">
            <div className="flex items-start gap-3">
              <span className="text-primary text-lg">✓</span>
              <div>
                <p className="font-semibold">Frontend: Next.js 16 with React 19</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Modern, responsive UI with Tailwind CSS and glassmorphism effects
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-primary text-lg">✓</span>
              <div>
                <p className="font-semibold">Backend: Next.js API Routes</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  JSON-based voter database with filesystem storage
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-primary text-lg">✓</span>
              <div>
                <p className="font-semibold">Hardware Integration</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  ESP32 fingerprint scanner with WebSocket polling
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-primary text-lg">✓</span>
              <div>
                <p className="font-semibold">Biometric Processing</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  face-api.js for face recognition and feature extraction
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 text-center text-xs text-gray-500 dark:text-gray-500 bg-white/50 dark:bg-gray-900/50 backdrop-blur-md">
        © 2024 National Election Commission. Authorized Personnel Only. Protected by 256-bit encryption. System v2.4.1
      </footer>
    </div>
  )
}
