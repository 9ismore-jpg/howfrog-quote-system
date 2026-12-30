import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import { useState } from 'react'
import {
  bootstrapOwner,
  loginAccount,
  registerAccount,
  type AuthUser,
} from '../lib/cloudApi'
import { resolveBrandAssets } from '../templates/registry'

type GateTab = 'login' | 'register' | 'bootstrap'

export function AuthGate({
  ownerInitialized,
  onAuthenticated,
}: {
  ownerInitialized: boolean
  onAuthenticated: (user: AuthUser) => void
}) {
  const assets = resolveBrandAssets(import.meta.env.BASE_URL)
  const [tab, setTab] = useState<GateTab>(
    ownerInitialized ? 'login' : 'bootstrap',
  )
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [defaultIssuerName, setDefaultIssuerName] = useState('')
  const [setupKey, setSetupKey] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shakeCount, setShakeCount] = useState(0)

  const switchTab = (next: GateTab) => {
    setTab(next)
    setError(null)
    setPassword('')
    setConfirmPassword('')
  }

  const fail = (message: string) => {
    setError(message)
    setShakeCount((c) => c + 1)
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting) return
    setError(null)

    if (!username.trim()) {
      fail('请输入用户名。')
      return
    }
    if (!password) {
      fail('请输入密码。')
      return
    }

    if (tab !== 'login') {
      if (password.length < 6) {
        fail('密码至少需要 6 位字符。')
        return
      }
      if (password !== confirmPassword) {
        fail('两次输入的密码不一致，请重新确认。')
        return
      }
    }

    setSubmitting(true)
    try {
      if (tab === 'bootstrap') {
        if (!setupKey.trim()) {
          fail('请输入站长初始化口令。')
          setSubmitting(false)
          return
        }
        const res = await bootstrapOwner({
          setupKey: setupKey.trim(),
          username: username.trim(),
          password,
          displayName: displayName.trim() || undefined,
        })
        onAuthenticated(res.user)
        return
      }

      if (tab === 'register') {
        const res = await registerAccount({
          username: username.trim(),
          password,
          displayName: displayName.trim() || undefined,
          inviteCode: inviteCode.trim() || undefined,
          defaultIssuerName: !inviteCode.trim()
            ? defaultIssuerName.trim() || undefined
            : undefined,
        })
        onAuthenticated(res.user)
        return
      }

      const res = await loginAccount({
        username: username.trim(),
        password,
      })
      onAuthenticated(res.user)
    } catch (err) {
      fail(err instanceof Error ? err.message : '操作失败，请稍后重试。')
    } finally {
      setSubmitting(false)
    }
  }

  const hasInviteInput = inviteCode.trim().length > 0

  return (
    <main className="gate-screen" aria-label="云端账号登录与注册">
      <section
        key={shakeCount}
        className={`gate-card gate-card-cloud${shakeCount > 0 ? ' is-shake' : ''}`}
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
            <ShieldCheck size={16} />
            云端报价工作台
          </h1>
          <p>独立账号 · 数据云端隔离 · 严格单页 A4 PDF 导出</p>
        </div>

        <div className="gate-tabs" role="tablist" aria-label="账号入口切换">
          {!ownerInitialized && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'bootstrap'}
              className={`gate-tab${tab === 'bootstrap' ? ' is-active' : ''}`}
              onClick={() => switchTab('bootstrap')}
            >
              <KeyRound size={13} />
              首次初始化站长
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            className={`gate-tab${tab === 'login' ? ' is-active' : ''}`}
            onClick={() => switchTab('login')}
          >
            <LogIn size={13} />
            登录
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'register'}
            className={`gate-tab${tab === 'register' ? ' is-active' : ''}`}
            onClick={() => switchTab('register')}
          >
            <UserPlus size={13} />
            注册账号
          </button>
        </div>

        <form className="gate-form" onSubmit={handleSubmit}>
          {tab === 'bootstrap' && (
            <label className="gate-field">
              <span>站长初始化口令（仅首次使用）</span>
              <div className="gate-input-wrap">
                <input
                  type="password"
                  autoComplete="off"
                  placeholder="输入部署时生成的初始化口令"
                  aria-label="站长初始化口令"
                  value={setupKey}
                  onChange={(event) => setSetupKey(event.target.value)}
                />
              </div>
            </label>
          )}

          <label className="gate-field">
            <span>用户名</span>
            <div className="gate-input-wrap">
              <input
                type="text"
                autoComplete="username"
                autoFocus
                placeholder="2–32 位字母、数字或中文（无空格）"
                aria-label="用户名"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value)
                  if (error) setError(null)
                }}
              />
            </div>
          </label>

          {tab !== 'login' && (
            <label className="gate-field">
              <span>昵称（选填）</span>
              <div className="gate-input-wrap">
                <input
                  type="text"
                  placeholder="例如：Cody 或你的工作室名"
                  aria-label="昵称"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </div>
            </label>
          )}

          <label className="gate-field">
            <span>密码</span>
            <div className={`gate-input-wrap${error ? ' is-error' : ''}`}>
              <input
                type={revealed ? 'text' : 'password'}
                autoComplete={
                  tab === 'login' ? 'current-password' : 'new-password'
                }
                placeholder={
                  tab === 'login' ? '请输入登录密码' : '至少 6 位字符'
                }
                aria-label="密码"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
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

          {tab !== 'login' && (
            <label className="gate-field">
              <span>确认密码</span>
              <div className="gate-input-wrap">
                <input
                  type={revealed ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="再次输入密码"
                  aria-label="确认密码"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value)
                    if (error) setError(null)
                  }}
                />
              </div>
            </label>
          )}

          {tab === 'register' && (
            <>
              <label className="gate-field">
                <span>好蛙邀请码（选填 · 有邀请码可使用好蛙 Logo）</span>
                <div className="gate-input-wrap">
                  <input
                    type="text"
                    placeholder="没有邀请码请留空直接注册"
                    aria-label="好蛙邀请码"
                    value={inviteCode}
                    onChange={(event) => setInviteCode(event.target.value)}
                  />
                </div>
              </label>

              {!hasInviteInput && (
                <label className="gate-field">
                  <span>您的公司 / 工作室抬头（选填，可在报价页随时修改）</span>
                  <div className="gate-input-wrap">
                    <input
                      type="text"
                      placeholder="例如：XX 视觉设计工作室"
                      aria-label="默认公司抬头"
                      value={defaultIssuerName}
                      onChange={(event) =>
                        setDefaultIssuerName(event.target.value)
                      }
                    />
                  </div>
                </label>
              )}

              <div
                className={`gate-role-preview${hasInviteInput ? ' is-invited' : ''}`}
                data-testid="register-role-preview"
              >
                <Sparkles size={13} />
                <span>
                  {hasInviteInput
                    ? '将注册为「好蛙成员」：独立云端报价库，默认解锁 HOWFROG 品牌 Logo。'
                    : '将注册为「外部用户」：独立云端报价库，纯文字无 Logo 版式（仅填公司名，确保单页 A4 导出）。'}
                </span>
              </div>
            </>
          )}

          {error && (
            <div className="gate-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="button button-lime button-wide gate-submit"
          >
            {submitting
              ? '处理中…'
              : tab === 'bootstrap'
                ? '初始化站长账号并进入'
                : tab === 'register'
                  ? '创建我的独立报价空间'
                  : '登录进入报价系统'}
            <ArrowRight size={15} />
          </button>
        </form>

        <footer className="gate-footer">
          每个账号的数据完全独立存储于 Cloudflare D1 云端，不同账号间互不可见。
        </footer>
      </section>
    </main>
  )
}
