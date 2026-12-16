import { useForm } from '@inertiajs/react';
export default function Login({ status }: { status?: string }) {
    const form = useForm({ email: '', password: '', code: '' });
    return (
        <main className="page active">
            <section className="panel">
                <div className="brand">
                    <div className="brandmark">
                        <img src="/tolou.png" alt="لوگوی طلوع تکنولوژی" />
                    </div>
                </div>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/login', { onFinish: () => form.reset('password', 'code') });
                    }}
                >
                    <label>
                        ایمیل
                        <input
                            className="input"
                            type="email"
                            autoComplete="username"
                            required
                            value={form.data.email}
                            onChange={(e) => form.setData('email', e.target.value)}
                        />
                    </label>
                    <label>
                        رمز عبور
                        <input
                            className="input"
                            type="password"
                            autoComplete="current-password"
                            required
                            value={form.data.password}
                            onChange={(e) => form.setData('password', e.target.value)}
                        />
                    </label>
                    <label>
                        کد تأیید دومرحله‌ای (در صورت فعال بودن)
                        <input
                            className="input"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={form.data.code}
                            onChange={(e) => form.setData('code', e.target.value)}
                        />
                    </label>
                    <a className="btn secondary" href="/forgot-password">
                        فراموشی رمز عبور
                    </a>
                    <p>{status}</p>
                    <button className="btn primary" disabled={form.processing}>
                        ورود
                    </button>
                    <p role="alert">{Object.values(form.errors).join(' ')}</p>
                </form>
            </section>
        </main>
    );
}
