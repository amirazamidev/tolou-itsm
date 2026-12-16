import { useForm, router } from '@inertiajs/react';
import { useState } from 'react';
export type Member = { id: string; name: string; role: string };
export type Roles = Record<string, Record<string, boolean>>;
export type Org = {
    id: string;
    name: string;
    ticketWrite: boolean;
    assetWrite: boolean;
    access: null | { members: Member[]; roles: Roles };
};
const names: Record<string, string> = {
    owner: 'مالک',
    customer_owner: 'مالک مشتری',
    customer_admin: 'مدیر مشتری',
    technician: 'کارشناس',
    requester: 'درخواست‌دهنده',
    employee: 'کارمند',
    auditor: 'حسابرس',
    network_engineer: 'مهندس شبکه',
    system_admin: 'مدیر سیستم',
    support_manager: 'مدیر پشتیبانی',
    operations_manager: 'مدیر عملیات',
    dispatcher: 'هماهنگ‌کننده',
    finance: 'مدیر قرارداد',
    department_manager: 'مدیر واحد',
    it_manager: 'مدیر فناوری اطلاعات',
    super_admin: 'مدیر ارشد',
    'tickets.read': 'مشاهده تیکت',
    'tickets.create': 'ثبت تیکت',
    'assets.read': 'مشاهده دارایی',
    'assets.create': 'ثبت دارایی',
};
export function Security({ orgs, mfa, pending }: { orgs: Org[]; mfa: boolean; pending: string | null }) {
    const admins = orgs.filter((o) => o.access);
    const [id, setId] = useState('');
    const org = admins.find((o) => o.id === id) ?? admins[0];
    const [selected, select] = useState('technician');
    const roles = org?.access?.roles ?? {};
    const [busy, setBusy] = useState(false);
    const change = (member: string, role: string, permission = '', enabled = false) => {
        setBusy(true);
        router.post(
            '/access',
            { organization: org.id, member, role, permission, enabled },
            { preserveScroll: true, onFinish: () => setBusy(false) },
        );
    };
    const form = useForm({ password: '', code: '' });
    return (
        <>
            <h3>تأیید دومرحله‌ای</h3>
            {!mfa && !pending ? (
                <button className="btn primary" onClick={() => router.post('/mfa/begin')}>
                    فعال‌سازی تأیید دومرحله‌ای
                </button>
            ) : (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.transform((d) => ({ ...d, action: mfa ? 'disable' : 'enable' }));
                        form.post('/mfa/change', {
                            onFinish: () => form.reset(),
                        });
                    }}
                >
                    {!mfa && (
                        <p className="note">
                            این کلید را در برنامهٔ رمزساز با حالت زمان‌دار وارد کنید.{' '}
                            <b dir="ltr" id="secret" style={{ overflowWrap: 'anywhere' }}>
                                {pending}
                            </b>
                        </p>
                    )}
                    <div className="formgrid">
                        <label>
                            رمز عبور فعلی
                            <input
                                type="password"
                                autoComplete="current-password"
                                required
                                value={form.data.password}
                                onChange={(e) => form.setData('password', e.target.value)}
                            />
                        </label>
                        <label>
                            کد شش‌رقمی
                            <input
                                required
                                autoComplete="one-time-code"
                                inputMode="numeric"
                                pattern="[0-9]{6}"
                                value={form.data.code}
                                onChange={(e) => form.setData('code', e.target.value)}
                            />
                        </label>
                    </div>
                    <p role="alert">{Object.values(form.errors).join(' ')}</p>
                    <button disabled={form.processing} className="btn primary">
                        {mfa ? 'غیرفعال‌سازی تأیید دومرحله‌ای' : 'تأیید و فعال‌سازی'}
                    </button>
                </form>
            )}
            {org?.access && (
                <>
                    <h3>نقش‌ها و دسترسی‌ها</h3>
                    <div className="formgrid">
                        <label>
                            سازمان
                            <select value={org.id} onChange={(e) => setId(e.target.value)}>
                                {admins.map((o) => (
                                    <option key={o.id} value={o.id}>
                                        {o.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            مجوزهای نقش
                            <select value={selected} onChange={(e) => select(e.target.value)}>
                                {Object.keys(roles).map((r) => (
                                    <option key={r} value={r}>
                                        {names[r] ?? r}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                    <div className="tabletools">
                        {Object.entries(roles[selected] ?? {}).map(([p, v]) => (
                            <label key={p}>
                                <input
                                    type="checkbox"
                                    checked={v}
                                    disabled={busy}
                                    onChange={() => change('', selected, p, !v)}
                                />
                                {names[p]}
                            </label>
                        ))}
                    </div>
                    <div className="tablewrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>عضو</th>
                                    <th>نقش</th>
                                </tr>
                            </thead>
                            <tbody>
                                {org.access.members.map((m) => (
                                    <tr key={m.id}>
                                        <td>{m.name}</td>
                                        <td>
                                            {roles[m.role] ? (
                                                <select
                                                    className="input"
                                                    aria-label={m.name}
                                                    disabled={busy}
                                                    value={m.role}
                                                    onChange={(e) => change(m.id, e.target.value)}
                                                >
                                                    {Object.keys(roles).map((r) => (
                                                        <option key={r} value={r}>
                                                            {names[r] ?? r}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                names[m.role]
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </>
    );
}
