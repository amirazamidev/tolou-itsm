import { useForm } from '@inertiajs/react';
export default function Recovery({
    email = '',
    token = '',
    status,
}: {
    email?: string;
    token?: string;
    status?: string;
}) {
    const form = useForm({ email, token, password: '', password_confirmation: '' });
    return (
        <main className="page active">
            <section className="panel">
                <div className="panelhead">
                    <h2>بازیابی رمز عبور</h2>
                </div>
                <form
                    className="modalbody"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(token ? '/reset-password' : '/forgot-password', {
                            onFinish: () => form.reset('password', 'password_confirmation'),
                        });
                    }}
                >
                    <div className="formgrid">
                        <label>
                            ایمیل
                            <input
                                type="email"
                                autoComplete="username"
                                required
                                readOnly={!!token}
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                            />
                        </label>
                        {token &&
                            (['password', 'password_confirmation'] as const).map((k) => (
                                <label key={k}>
                                    {k === 'password' ? 'رمز جدید (حداقل ۱۵ کاراکتر)' : 'تکرار رمز جدید'}
                                    <input
                                        type="password"
                                        required
                                        minLength={15}
                                        autoComplete="new-password"
                                        value={form.data[k]}
                                        onChange={(e) => form.setData(k, e.target.value)}
                                    />
                                </label>
                            ))}
                    </div>
                    <p role="alert">{Object.values(form.errors).join(' ') || status}</p>
                    <button className="btn primary" disabled={form.processing}>
                        {token ? 'ذخیره رمز جدید' : 'ارسال لینک بازیابی'}
                    </button>
                    <a className="btn secondary" href="/">
                        بازگشت به ورود
                    </a>
                </form>
            </section>
        </main>
    );
}
