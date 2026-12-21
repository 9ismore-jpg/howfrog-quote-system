import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { useRef, useState } from 'react'
import { unlockAccess } from '../lib/accessGate'
import { resolveBrandAssets } from '../templates/registry'

export function PasscodeGate({ onUnlock }: { onUnlock: () => void }) {
  const assets = resolveBrandAssets(import.meta.env.BASE_URL)
  const inputRef = useRef<HTMLInputElement>(null)
  const [passcode, setPasscode] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shakeCount, setShakeCount] = useState(0)

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (unlockAccess(passcode)) {
      setError(null)
      onUnlock()
      return
    }
    setError('访问密码不正确，请重新输入')
    setShakeCount((count) => count + 1)
    setPasscode('')
    inputRef.current?.focus()
  }

  return (
    <main className="gate-screen" aria-label="访问密码验证">
      <section
        key={shakeCount}
        className={`gate-card${shakeCount > 0 ? ' is-shake' : ''}`}
      >
        <div className="gate-brand">
          <img
            src={assets.markLime}
            alt="HOWFROG"
            className="gate-mark-img"
          />
          <img
            src={assets.wordmarkWhite}
            alt="HOWFROG"
            className="gate-wm-img"
          />
        </div>

        <div className="gate-heading">
          <h1>
            <LockKeyhole size={16} />
            好蛙报价系统
          </h1>
          <p>内部工作台 · 请输入访问密码进入报价页面</p>
        </div>

        <form className="gate-form" onSubmit={handleSubmit}>
          <label className="gate-field">
            <span>访问密码</span>
            <div className={`gate-input-wrap${error ? ' is-error' : ''}`}>
              <input
                ref={inputRef}
                type={revealed ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="current-password"
                autoFocus
                placeholder="请输入访问密码"
                aria-label="访问密码"
                value={passcode}
                onChange={(event) => {
                  setPasscode(event.target.value)
                  if (error) setError(null)
                }}
              />
              <button
                type="button"
                className="gate-eye-btn"
                aria-label={revealed ? '隐藏密码' : '显示密码'}
                onClick={() => setRevealed((prev) => !prev)}
              >
                {revealed ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </label>

          {error && (
            <div className="gate-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="button button-lime button-wide gate-submit"
          >
            进入报价系统
            <ArrowRight size={15} />
          </button>
        </form>

        <footer className="gate-footer">
          验证通过后将在本设备保持 7 天免重输，可随时点击右上角锁定图标退出。
        </footer>
      </section>
    </main>
  )
}
