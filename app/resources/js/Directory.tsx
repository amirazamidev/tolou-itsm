import { useState } from 'react';
import { router } from '@inertiajs/react';
import type { Org } from './Security';
export type Directory = Record<string, { owner: boolean; phone: string; contact: string }>;
export type Mode = 'requester' | 'customer' | 'technician' | 'profile';
export const titles = {
    requester: 'افزودن کاربر شرکت',
    customer: 'افزودن مشتری',
    technician: 'ثبت کارشناس',
    profile: 'اطلاعات و شماره تماس شرکت',
};
export const digits = (v: string) =>
    v
        .trim()
        .replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16))
        .replace(/[ ()-]/g, '');
export function Entry({
    orgs,
    directory,
    mode,
    initial,
    close,
}: {
    orgs: Org[];
    directory: Directory;
    mode: Mode;
    initial: string;
    close: () => void;
}) {
    const [id, pick] = useState(initial || orgs[0]?.id),
        [busy, lock] = useState(false),
        [error, fail] = useState('');
    const edit = mode === 'profile',
        tech = mode === 'technician' || mode === 'requester';
    if (!orgs.length) return <p>فقط مالک سازمان مجاز به ثبت و ویرایش است.</p>;
    return (
        <form
            onSubmit={async (e) => {
                e.preventDefault();
                const v = new FormData(e.currentTarget);
                const field = (s: string) => String(v.get(s) ?? '');
                const password = field('password');
                if (tech && new TextEncoder().encode(password).length > 72)
                    return fail('رمز باید حداکثر ۷۲ بایت باشد.');
                lock(true);
                fail('');
                try {
                    const r = await fetch('/directory', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Accept: 'application/json',
                            'X-XSRF-TOKEN': decodeURIComponent(
                                document.cookie
                                    .split('; ')
                                    .find((s) => s.startsWith('XSRF-TOKEN='))
                                    ?.slice(11) ?? '',
                            ),
                        },
                        body: JSON.stringify({
                            organization: id,
                            kind: mode,
                            name: field('name').trim(),
                            contact: field('contact').trim(),
                            phone: digits(field('phone')),
                            email: field('email').trim(),
                            password,
                            verified: v.has('verified'),
                        }),
                    });
                    if (!r.ok || r.redirected) throw Error();
                    if (!(await r.json()).saved) {
                        fail(
                            tech
                                ? 'ایمیل تکراری یا نامعتبر است یا مجوز ثبت ندارید.'
                                : 'نام تکراری، شماره نامعتبر یا مجوز ناکافی است.',
                        );
                        return;
                    }
                    router.reload({ only: ['live', 'data'], onSuccess: () => close() });
                } catch {
                    fail('ذخیره انجام نشد. اطلاعات و نشست ورود را بررسی کنید.');
                } finally {
                    lock(false);
                }
            }}
        >
            {mode === 'requester' && (
                <p>کاربر با ایمیل و رمز خود وارد می‌شود و فقط تیکت‌های خودش را در این شرکت می‌بیند.</p>
            )}
            <div className="formgrid">
                <label>
                    {mode === 'customer' ? 'سازمان مبنا' : 'شرکت'}
                    <select value={id} onChange={(e) => pick(e.target.value)}>
                        {orgs.map((o) => (
                            <option key={o.id} value={o.id}>
                                {o.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    {mode === 'requester' ? 'نام کاربر' : tech ? 'نام کارشناس' : 'نام شرکت'}
                    <input
                        key={id}
                        required
                        name="name"
                        maxLength={150}
                        defaultValue={edit ? orgs.find((o) => o.id === id)?.name : ''}
                    />
                </label>
                {tech ? (
                    <>
                        <label>
                            ایمیل
                            <input type="email" name="email" dir="ltr" required autoComplete="off" />
                        </label>
                        <label>
                            رمز ورود (حداقل ۱۵ نویسه)
                            <input
                                name="password"
                                dir="ltr"
                                type="password"
                                required
                                minLength={15}
                                autoComplete="new-password"
                            />
                        </label>
                        <label>
                            <input required name="verified" type="checkbox" /> هویت و ایمیل را تأیید کرده‌ام. حساب مستقیم
                            ساخته می‌شود و ایمیل ارسال نمی‌شود.
                        </label>
                    </>
                ) : (
                    <>
                        <label>
                            مدیر ارتباط
                            <input
                                key={id}
                                name="contact"
                                maxLength={150}
                                defaultValue={edit ? directory[id]?.contact : ''}
                            />
                        </label>
                        <label>
                            شماره تماس
                            <input
                                key={id}
                                type="tel"
                                dir="ltr"
                                name="phone"
                                defaultValue={edit ? directory[id]?.phone : ''}
                            />
                        </label>
                    </>
                )}
            </div>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="btn primary">
                ذخیره
            </button>
        </form>
    );
}
export function Dial({ orgs, directory }: { orgs: Org[]; directory: Directory }) {
    const list = orgs.filter((o) => directory[o.id]);
    const [number, set] = useState(directory[list[0]?.id]?.phone || '');
    const n = digits(number);
    if (!list.length) return null;
    return (
        <div className="tabletools">
            <select className="input" aria-label="شرکت تماس" onChange={(e) => set(directory[e.target.value].phone)}>
                {list.map((o) => (
                    <option key={o.id} value={o.id}>
                        {o.name}
                    </option>
                ))}
            </select>
            <input
                className="input"
                type="tel"
                dir="ltr"
                aria-label="شماره تماس"
                placeholder="شماره تماس"
                value={number}
                onChange={(e) => set(e.target.value)}
            />
            <button
                className="btn primary"
                disabled={!/^[+]?[0-9]{2,20}$/.test(n)}
                onClick={() => (location.href = 'tel:' + n)}
            >
                شماره‌گیری با تلفن دستگاه
            </button>
        </div>
    );
}
