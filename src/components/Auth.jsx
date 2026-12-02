
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Wallet, Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react'

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()

    setError('')
    setMessage('')
    setLoading(true)

    try {
      const cleanEmail = email.trim().toLowerCase()

      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })

        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        })

        if (error) throw error

        if (!data.session) {
          setMessage('Account created! You can now log in.')
          setIsLogin(true)
          setPassword('')
        }
      }
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#080B14] px-4 py-10">
      <div className="w-full max-w-md">

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-400/10 border border-emerald-400/20 mb-4">
            <Wallet size={32} className="text-emerald-400" />
          </div>

          <h1 className="text-3xl font-bold text-white">
            My<span className="text-emerald-400">Pocket</span>
          </h1>

          <p className="text-gray-400 mt-2">
            Your money, your control.
          </p>
        </div>

        <div className="bg-[#111827] border border-white/10 rounded-2xl p-7 shadow-2xl">

          <div className="mb-7">
            <h2 className="text-2xl font-semibold text-white">
              {isLogin ? 'Welcome back!' : 'Create account'}
            </h2>

            <p className="text-sm text-gray-400 mt-2">
              {isLogin
                ? 'Log in to manage your finances.'
                : 'Create your MyPocket account to get started.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Email address
              </label>

              <div className="relative">
                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />

                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-[#080B14] border border-white/10 rounded-xl py-3 pl-11 pr-4 text-white outline-none focus:border-emerald-400 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Password
              </label>

              <div className="relative">
                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />

                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-[#080B14] border border-white/10 rounded-xl py-3 pl-11 pr-12 text-white outline-none focus:border-emerald-400 transition"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-xl p-3">
                {error}
              </div>
            )}

            {message && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm rounded-xl p-3">
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-[#080B14] font-semibold py-3 rounded-xl transition"
            >
              {loading
                ? 'Please wait...'
                : isLogin ? 'Log In' : 'Create Account'}

              {!loading && <ArrowRight size={18} />}
            </button>

          </form>

          <div className="text-center mt-6 text-sm text-gray-400">
            {isLogin
              ? "Don't have an account?"
              : 'Already have an account?'}

            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin)
                setError('')
                setMessage('')
                setPassword('')
              }}
              className="text-emerald-400 font-semibold ml-2 hover:text-emerald-300"
            >
              {isLogin ? 'Sign up' : 'Log in'}
            </button>
          </div>

        </div>

        <p className="text-center text-xs text-gray-600 mt-6">
          Securely managing your money with MyPocket.
        </p>

      </div>
    </div>
  )
}
