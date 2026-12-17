import { useState } from 'react';
import { router } from '@inertiajs/react';
import { post } from './Operations';
type Visit = {
    id: string;
    org: string;
    ticket: string;
    tech: string;
    place: string;
    scheduled: string;
    finished: string | null;
    report: string | null;
};
export type FieldData = { agents: { org: string; id: string; name: string }[]; visits: Visit[] };
export function Visits({
    agents,
    visits,
    open,
    company,
}: { open: { id: string; title: string; org: string }[]; company: (id: string) => string | undefined } & FieldData) {
    const [modal, show] = useState<Visit | 'new' | null>(null),
        [selection, pick] = useState(''),
        [busy, lock] = useState(false),
        [error, fail] = useState('');
    const available = open.filter(
        (i) => agents.some((a) => a.org === i.org) && !visits.some((v) => !v.finished && v.ticket === i.id),
    );
    const ticket = available.find((i) => i.id === selection) || available[0];
    const pending = visits.filter((v) => !v.finished);
    const start = (v: Visit | 'new') => {
        fail('');
        show(v);
    };
    return (
        <>
            <div className="pagehead">
                <div>
                    <h1>اعزام و خدمات حضوری</h1>
                    <p>زمان‌بندی مأموریت، تخصیص تکنسین و ثبت گزارش حضور در محل.</p>
                </div>
                <button className="btn primary" onClick={() => start('new')}>
                    ＋ مأموریت جدید
                </button>
            </div>
            <div className="sectiongrid">
                {[
                    ['در انتظار', pending.length],
                    ['موعد گذشته', pending.filter((v) => Date.parse(v.scheduled) < Date.now()).length],
                    ['تکمیل‌شده', visits.length - pending.length],
                ].map(([label, count]) => (
                    <div key={label} className="panel info">
                        <small>{label}</small>
                        <strong>{count.toLocaleString('fa-IR')}</strong>
                    </div>
                ))}
            </div>
            <div className="panel" style={{ marginTop: 14 }}>
                <div className="tablewrap">
                    <table>
                        <thead>
                            <tr>
                                {['مأموریت', 'مشتری / محل', 'تکنسین', 'زمان', 'وضعیت', 'تیکت'].map((s) => (
                                    <th key={s}>{s}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {visits.map((v) => (
                                <tr key={v.id}>
                                    <td>{v.id.slice(0, 8)}</td>
                                    <td>
                                        {company(v.org)} / {v.place}
                                    </td>
                                    <td>{v.tech}</td>
                                    <td>{new Date(v.scheduled).toLocaleString('fa-IR')}</td>
                                    <td>
                                        <button className="btn secondary" onClick={() => start(v)}>
                                            {v.finished ? 'مشاهده گزارش' : 'ثبت گزارش'}
                                        </button>
                                    </td>
                                    <td>{v.ticket.slice(0, 8)}</td>
                                </tr>
                            ))}
                            {!visits.length && (
                                <tr>
                                    <td colSpan={6}>—</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            {modal && (
                <div className="modalback show">
                    <div className="modal" role="dialog">
                        <div className="modalhead">
                            <h3>{modal === 'new' ? 'مأموریت جدید' : 'گزارش حضور'}</h3>
                            <button className="close" disabled={busy} onClick={() => show(null)}>
                                ×
                            </button>
                        </div>
                        <div className="modalbody" style={{ maxHeight: '75dvh', overflow: 'auto' }}>
                            {modal === 'new' && !ticket ? (
                                <p>
                                    برای اعزام به دسترسی مدیریت، تیکت باز بدون مأموریت جاری و کارشناس همان شرکت نیاز
                                    دارید.
                                </p>
                            ) : modal !== 'new' && modal.finished ? (
                                <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{modal.report}</p>
                            ) : (
                                <form
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                        const f = new FormData(e.currentTarget);
                                        lock(true);
                                        fail('');
                                        try {
                                            if (modal === 'new')
                                                await post(ticket.org, 'visit', {
                                                    ticket: ticket.id,
                                                    place: f.get('place'),
                                                    tech: f.get('tech'),
                                                    scheduled: new Date(String(f.get('scheduled'))).toISOString(),
                                                });
                                            else
                                                await post(modal.org, 'finish', {
                                                    ticket: modal.ticket,
                                                    id: modal.id,
                                                    report: f.get('report'),
                                                });
                                            show(null);
                                            router.reload({ only: ['live'] });
                                        } catch {
                                            fail('ثبت انجام نشد. وضعیت تیکت، اطلاعات و دسترسی را بررسی کنید.');
                                        } finally {
                                            lock(false);
                                        }
                                    }}
                                >
                                    <div className="formgrid">
                                        {modal === 'new' ? (
                                            <>
                                                <label>
                                                    تیکت
                                                    <select value={ticket.id} onChange={(e) => pick(e.target.value)}>
                                                        {available.map((t) => (
                                                            <option key={t.id} value={t.id}>
                                                                {company(t.org)} · {t.title} · {t.id.slice(0, 8)}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>
                                                <label>
                                                    تکنسین
                                                    <select required name="tech" key={ticket.org}>
                                                        {agents
                                                            .filter((a) => a.org === ticket.org)
                                                            .map((a) => (
                                                                <option key={a.id} value={a.id}>
                                                                    {a.name}
                                                                </option>
                                                            ))}
                                                    </select>
                                                </label>
                                                <label>
                                                    محل
                                                    <input required name="place" maxLength={200} />
                                                </label>
                                                <label>
                                                    زمان
                                                    <input type="datetime-local" required name="scheduled" />
                                                </label>
                                            </>
                                        ) : (
                                            <label>
                                                گزارش حضور
                                                <textarea required maxLength={2000} name="report" />
                                            </label>
                                        )}
                                    </div>
                                    {error && <p role="alert">{error}</p>}
                                    <button disabled={busy} className="btn primary">
                                        ذخیره
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
export function download(rows: string[][]) {
    const cell = (s: string) => '"' + (/^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
    const url = URL.createObjectURL(
        new Blob(['\ufeff', rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tolou-tickets.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
}
