import { Dial, digits, type Directory } from './Directory';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { router } from '@inertiajs/react';
import Pusher from 'pusher-js';
import type { Org } from './Security';

type RecordItem = { id: string; title: string; org: string; date: string };
type Right = { staff: boolean; manage: boolean; reply: boolean; consent: boolean };
type Clock = {
    id: string;
    priority: string;
    state: string;
    first_reply: string | null;
    resolved_at: string | null;
    response_min: number | null;
    resolution_min: number | null;
    response_seconds: number | null;
    resolution_seconds: number | null;
    paused: boolean;
};
type Policy = {
    organization_id: string;
    priority: string;
    response_min: number;
    resolution_min: number;
    start_min: number;
    end_min: number;
    weekdays: number[];
    holidays: string[];
    pause_customer: boolean;
    pause_vendor: boolean;
};
type Call = {
    id: string;
    name: string;
    started: string;
    organization_id: string;
    ticket_id: string;
    number: string;
    outcome: string;
    direction: string;
    seconds: number;
    note: string;
};
type Consent = {
    id: string;
    org: string;
    name: string;
    ticket: string;
    asset: string;
    reason: string;
    status: string;
    expires: string;
    mine: boolean;
};
type Message = {
    id: string;
    name: string;
    body: string;
    sent: string;
    mine: boolean;
    seen: boolean;
    internal: boolean;
};
export type OperationsData = {
    rights: Record<string, Right>;
    clocks: Record<string, Clock>;
    policies: Policy[];
    calls: Call[];
    remote: Consent[];
};
type Props = {
    directory: Directory;
    newTicket: () => void;
    ops: OperationsData;
    orgs: Org[];
    tickets: RecordItem[];
    assets: RecordItem[];
    page: string;
    socket?: string;
    initial: string;
};
const fa = (n: number) => n.toLocaleString('fa-IR');
const date = (s: string) => new Date(s).toLocaleString('fa-IR');
export const priority: Record<string, string> = {
    low: 'کم',
    normal: 'عادی',
    high: 'زیاد',
    urgent: 'فوری',
    critical: 'بحرانی',
};
export const states: Record<string, string> = {
    new: 'جدید',
    active: 'در حال بررسی',
    customer: 'انتظار مشتری',
    vendor: 'انتظار تأمین‌کننده',
    resolved: 'حل‌شده',
};
const outcomes: Record<string, string> = { answered: 'پاسخ داده شد', missed: 'بی‌پاسخ', busy: 'اشغال' };
const statuses: Record<string, string> = {
    pending: 'در انتظار تأیید',
    approved: 'رضایت ثبت شد',
    rejected: 'رد شد',
    expired: 'منقضی',
    revoked: 'لغو شد',
};
const opts = (list: Record<string, string>) =>
    Object.entries(list).map(([v, n]) => (
        <option key={v} value={v}>
            {n}
        </option>
    ));
function token() {
    return decodeURIComponent(
        document.cookie
            .split('; ')
            .find((s) => s.startsWith('XSRF-TOKEN='))
            ?.slice(11) ?? '',
    );
}
export async function post(org: string, kind: string, payload: object) {
    const r = await fetch('/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': token() },
        body: JSON.stringify({ organization: org, kind, payload: JSON.stringify(payload) }),
    });
    if (!r.ok || r.redirected || !(await r.json()).saved)
        throw Error('عملیات انجام نشد. داده‌ها، مجوز و اعتبار نشست را بررسی کنید.');
}
function reload() {
    router.reload({ only: ['live', 'data'] });
}
export function risk(c?: Clock) {
    if (!c?.resolution_min || !c.response_min) return -1;
    const first = (c.response_seconds ?? 0) / (60 * c.response_min),
        second = (c.resolution_seconds ?? 0) / (60 * c.resolution_min);
    if (first > 1 || second > 1) return 2;
    return !c.resolved_at && ((!c.first_reply && first >= 0.8) || second >= 0.8) ? 1 : 0;
}
const levels = ['در محدوده مجاز', 'نزدیک به مهلت', 'نقض‌شده'];
export function slaText(c?: Clock) {
    return risk(c) < 0 ? '—' : levels[risk(c)] + (c?.paused ? ' · متوقف' : '');
}
export function Summary({ ops }: { ops: OperationsData }) {
    const all = Object.values(ops.clocks)
        .map(risk)
        .filter((v) => v >= 0);
    return (
        <div className="statuslist">
            {levels.map((label, i) => {
                const percent = all.length ? Math.round((all.filter((v) => v === i).length * 100) / all.length) : 0;
                return (
                    <div key={label}>
                        <div className="statusrow">
                            <span>{label}</span>
                            <b>{all.length ? fa(percent) + '٪' : '—'}</b>
                        </div>
                        <div className="bar">
                            <span style={{ width: percent + '%', background: ['#249b78', '#f0a13c', '#e45d62'][i] }} />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
function Thread({ ticket, rights, socket }: { ticket: RecordItem; rights: Right; socket?: string }) {
    const [messages, set] = useState<Message[]>([]),
        [text, edit] = useState(''),
        [internal, mark] = useState(false),
        [typing, hint] = useState(false),
        [busy, wait] = useState(false),
        [error, fail] = useState(''),
        [online, connected] = useState(false);
    const refresh = useRef(() => {}),
        last = useRef(0),
        bottom = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let alive = true,
            seq = 0,
            seen = '',
            push: Pusher | undefined;
        const load = async () => {
            const id = ++seq;
            try {
                const response = await fetch('/threads/' + ticket.id, {
                    headers: { Accept: 'application/json' },
                    cache: 'no-store',
                });
                if (!response.ok) throw Error();
                const data: { messages: Message[]; typing: boolean } = await response.json();
                if (!alive || seq !== id) return;
                set(data.messages);
                hint(data.typing);
                const tail = data.messages.at(-1)?.id;
                if (tail && tail !== seen && document.visibilityState === 'visible') {
                    seen = tail;
                    requestAnimationFrame(() => bottom.current?.scrollIntoView({ block: 'nearest' }));
                    if (rights.reply)
                        void post(ticket.org, 'read', { ticket: ticket.id }).catch(() => {
                            seen = '';
                        });
                }
            } catch {
                if (alive && id === seq) {
                    set([]);
                    fail('دریافت پیام‌ها ممکن نیست.');
                }
            }
        };
        refresh.current = load;
        void load();
        const timer = setInterval(load, 4000);
        if (socket) {
            push = new Pusher(socket, {
                cluster: 'mt1',
                forceTLS: location.protocol === 'https:',
                wsHost: location.hostname,
                wsPort: 18084,
                wssPort: 443,
                enabledTransports: ['ws', 'wss'],
                disableStats: true,
                channelAuthorization: {
                    endpoint: '/broadcasting/auth',
                    transport: 'ajax',
                    headersProvider: () => ({ 'X-XSRF-TOKEN': token(), Accept: 'application/json' }),
                },
            });
            const channel = push.subscribe('private-tickets.' + ticket.id);
            channel.bind('pusher:subscription_succeeded', () => connected(true));
            channel.bind('chat.refresh', load);
            push.connection.bind('disconnected', () => connected(false));
        }
        return () => {
            alive = false;
            clearInterval(timer);
            push?.disconnect();
        };
    }, [ticket.id, ticket.org, rights.reply, socket]);
    async function send(e: FormEvent) {
        e.preventDefault();
        if (busy || !text.trim()) return;
        wait(true);
        fail('');
        try {
            await post(ticket.org, internal ? 'note' : 'message', { ticket: ticket.id, body: text });
            edit('');
            refresh.current();
            reload();
        } catch (e) {
            fail((e as Error).message);
        } finally {
            wait(false);
        }
    }
    return (
        <div className="panel">
            <div className="panelhead">
                <h2>{ticket.title}</h2>
                <small id="chat-mode">{online ? 'زنده' : 'به‌روزرسانی دوره‌ای'}</small>
            </div>
            <div className="activity" style={{ maxHeight: '42dvh', overflow: 'auto' }}>
                {messages.map((m) => (
                    <div key={m.id} className="event">
                        <div style={{ overflowWrap: 'anywhere', minWidth: 0 }}>
                            <b>
                                {m.name}
                                {m.internal ? ' · یادداشت داخلی' : ''}
                            </b>
                            <p style={{ whiteSpace: 'pre-wrap' }}>{m.body}</p>
                            <time>
                                {date(m.sent)} {m.mine && m.seen ? ' · خوانده شد' : ''}
                            </time>
                        </div>
                    </div>
                ))}
                <div ref={bottom} />
            </div>
            {rights.reply && (
                <form className="tabletools" onSubmit={send}>
                    <input
                        aria-label="پیام"
                        className="input"
                        style={{ flex: 1, minWidth: 0 }}
                        placeholder="پیام"
                        value={text}
                        maxLength={4000}
                        disabled={busy}
                        onChange={(e) => {
                            edit(e.target.value);
                            if (!internal && Date.now() - last.current > 3000) {
                                last.current = Date.now();
                                void post(ticket.org, 'typing', { ticket: ticket.id }).catch(() => {});
                            }
                        }}
                    />
                    {rights.staff && (
                        <label>
                            <input type="checkbox" checked={internal} onChange={(e) => mark(e.target.checked)} />
                            یادداشت داخلی
                        </label>
                    )}
                    <button className="btn primary" disabled={busy || !text.trim()}>
                        {internal ? 'ثبت یادداشت داخلی' : 'ارسال'}
                    </button>
                </form>
            )}
            {typing && <p className="note">در حال نوشتن…</p>}
            {error && <p role="alert">{error}</p>}
        </div>
    );
}
function Table({ heads, children }: { heads: string[]; children: ReactNode }) {
    return (
        <div className="tablewrap">
            <table>
                <thead>
                    <tr>
                        {heads.map((h) => (
                            <th key={h}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>{children}</tbody>
            </table>
        </div>
    );
}
function minutes(v: number) {
    return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0');
}
function toMinutes(s: string) {
    const [h, m] = s.split(':').map(Number);
    return h * 60 + m;
}
function Calendar({ policy, save, busy }: { policy?: Policy; save: (v: object) => void; busy: boolean }) {
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const holidays = String(f.get('holidays'))
                    .split(/[,،\s]+/)
                    .filter(Boolean);
                save({
                    response: Number(f.get('response')),
                    resolution: Number(f.get('resolution')),
                    start: toMinutes(String(f.get('start'))),
                    end: toMinutes(String(f.get('end'))),
                    days: f.getAll('day').map(Number),
                    holidays,
                    customer: f.has('customer'),
                    vendor: f.has('vendor'),
                });
            }}
        >
            <div className="formgrid">
                <label>
                    اولین پاسخ (دقیقه)
                    <input required type="number" min="1" name="response" defaultValue={policy?.response_min} />
                </label>
                <label>
                    رفع مشکل (دقیقه)
                    <input required type="number" min="1" name="resolution" defaultValue={policy?.resolution_min} />
                </label>
                <label>
                    شروع کار به وقت تهران
                    <input required type="time" name="start" defaultValue={minutes(policy?.start_min ?? 540)} />
                </label>
                <label>
                    پایان کار به وقت تهران
                    <input required type="time" name="end" defaultValue={minutes(policy?.end_min ?? 1020)} />
                </label>
                <label>
                    تعطیلات میلادی با ویرگول
                    <input
                        dir="ltr"
                        name="holidays"
                        placeholder="YYYY-MM-DD"
                        defaultValue={policy?.holidays.join(',')}
                    />
                </label>
            </div>
            <div className="tabletools">
                {['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'].map((day, i) => (
                    <label key={day}>
                        <input
                            name="day"
                            type="checkbox"
                            value={i}
                            defaultChecked={policy ? policy.weekdays.includes(i) : i !== 5}
                        />
                        {day}
                    </label>
                ))}
            </div>
            <div className="tabletools">
                <label>
                    <input name="customer" type="checkbox" defaultChecked={policy?.pause_customer} />
                    توقف هنگام انتظار مشتری
                </label>
                <label>
                    <input name="vendor" type="checkbox" defaultChecked={policy?.pause_vendor} />
                    توقف هنگام انتظار تأمین‌کننده
                </label>
            </div>
            <button className="btn primary" disabled={busy}>
                ذخیره سیاست
            </button>
        </form>
    );
}
export function Operations({ directory, newTicket, ops, orgs, tickets, assets, page, socket, initial }: Props) {
    const list =
        page === 'chat'
            ? tickets
            : tickets.filter(
                  (t) =>
                      ops.rights[t.org]?.staff &&
                      (page !== 'remote' ||
                          (ops.clocks[t.id]?.state !== 'resolved' && assets.some((a) => a.org === t.org))),
              );
    const managers = orgs.filter((o) => ops.rights[o.id]?.manage);
    const [id, pick] = useState(initial),
        [modal, show] = useState(''),
        [busy, lock] = useState(false),
        [error, fail] = useState(''),
        [org, choose] = useState(managers[0]?.id || ''),
        [prio, rank] = useState('normal');
    const t = list.find((i) => i.id === id) || list[0];
    const title = (v: string) => tickets.find((i) => i.id === v)?.title;
    const company = (v: string) => orgs.find((o) => o.id === v)?.name;
    const action = page === 'phone' ? 'ثبت تماس' : page === 'remote' ? 'درخواست ریموت' : 'تنظیم سیاست SLA';
    const open = (v: string) => {
        fail('');
        show(v);
    };
    async function save(o: string, k: string, v: object) {
        if (busy) return;
        lock(true);
        fail('');
        try {
            await post(o, k, v);
            show('');
            reload();
        } catch (e) {
            fail(String(e));
        } finally {
            lock(false);
        }
    }
    function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(e.currentTarget));
        void save(t.org, modal, {
            ...v,
            ticket: t.id,
            ...(modal === 'call' ? { started: new Date(String(v.started)).toISOString() } : {}),
        });
    }
    const selector = (
        <label>
            تیکت
            <select className="input" style={{ maxWidth: '70vw' }} value={t?.id} onChange={(e) => pick(e.target.value)}>
                {list.map((i) => (
                    <option key={i.id} value={i.id}>
                        {company(i.org)} · {i.title} · {i.id.slice(0, 6)}
                    </option>
                ))}
            </select>
        </label>
    );
    const btn = (v: string, label: string, cb: () => void) => (
        <button key={v} disabled={busy} className="btn secondary" onClick={cb}>
            {label}
        </button>
    );
    const duration = (n: number | null, m: number | null) =>
        n == null || m == null ? '—' : fa(Math.floor(n / 60)) + ' از ' + fa(m) + ' دقیقه';
    return (
        <div id={page} className="page active">
            <div className="pagehead" style={{ gap: 12 }}>
                <div>
                    <h1>
                        {
                            {
                                phone: 'تلفن تحت وب',
                                remote: 'پشتیبانی ریموت',
                                chat: 'گفت‌وگوها',
                                contracts: 'قراردادها و SLA',
                            }[page]
                        }
                    </h1>
                    <p>
                        {
                            {
                                phone: 'ثبت دستی سوابق تماس مرتبط با تیکت‌ها · مرکز تلفن متصل نیست',
                                remote: 'درخواست رضایت ده‌دقیقه‌ای برای یک دستگاه · اتصال ریموت برقرار نمی‌شود',
                                chat: 'گفت‌وگو بر اساس تیکت',
                                contracts: 'زمان کاری تا اولین پاسخ و حل تیکت',
                            }[page]
                        }
                    </p>
                </div>
                {page !== 'chat' && (page === 'contracts' ? managers.length > 0 : !!t) && (
                    <button
                        className="btn primary"
                        onClick={() => open(page === 'phone' ? 'call' : page === 'remote' ? 'request' : 'policy')}
                    >
                        ＋ {action}
                    </button>
                )}
            </div>
            <div className="panel">
                {page === 'phone' && (
                    <>
                        <Dial directory={directory} orgs={orgs} />
                        {!t && orgs.some((o) => o.ticketWrite) && (
                            <button className="btn secondary" onClick={newTicket}>
                                ثبت تیکت برای سابقه تماس
                            </button>
                        )}
                    </>
                )}
                {!modal && error && <p role="alert">{error}</p>}
                {page === 'chat' &&
                    (t ? (
                        <>
                            <div className="tabletools">{selector}</div>
                            <Thread
                                key={t.id}
                                ticket={t}
                                rights={{
                                    ...ops.rights[t.org],
                                    reply: ops.rights[t.org].reply && ops.clocks[t.id].state !== 'resolved',
                                }}
                                socket={socket}
                            />
                        </>
                    ) : (
                        <p>تیکتی برای گفت‌وگو وجود ندارد.</p>
                    ))}
                {page === 'phone' && (
                    <Table heads={['زمان', 'تیکت', 'کارشناس', 'شماره', 'جهت', 'نتیجه', 'مدت', 'یادداشت']}>
                        {ops.calls.map((c) => (
                            <tr key={c.id}>
                                <td>{date(c.started)}</td>
                                <td>{title(c.ticket_id)}</td>
                                <td>{c.name}</td>
                                <td dir="ltr">{c.number}</td>
                                <td>{c.direction === 'in' ? 'ورودی' : 'خروجی'}</td>
                                <td>{outcomes[c.outcome]}</td>
                                <td>{fa(c.seconds)} ثانیه</td>
                                <td>{c.note}</td>
                            </tr>
                        ))}
                    </Table>
                )}
                {page === 'remote' && (
                    <Table heads={['تیکت', 'دستگاه', 'درخواست‌کننده', 'دلیل', 'انقضا', 'وضعیت', 'عملیات']}>
                        {ops.remote.map((q) => {
                            const consent = ops.rights[q.org]?.consent;
                            const act = (v: string, label: string) =>
                                btn(v, label, () => void save(q.org, v, { ticket: q.ticket, request: q.id }));
                            return (
                                <tr key={q.id}>
                                    <td>{title(q.ticket)}</td>
                                    <td>{assets.find((a) => a.id === q.asset)?.title}</td>
                                    <td>{q.name}</td>
                                    <td>{q.reason}</td>
                                    <td>{date(q.expires)}</td>
                                    <td>{statuses[q.status]}</td>
                                    <td>
                                        {consent && !q.mine && q.status === 'pending' && (
                                            <>
                                                {act('approve', 'تأیید')}
                                                {act('reject', 'رد')}
                                            </>
                                        )}
                                        {(q.mine || consent) &&
                                            ['approved', 'pending'].includes(q.status) &&
                                            act('revoke', 'لغو')}
                                    </td>
                                </tr>
                            );
                        })}
                    </Table>
                )}
                {page === 'contracts' && (
                    <Table heads={['شرکت', 'تیکت', 'اولویت', 'وضعیت', 'پاسخ اول', 'حل', 'SLA', 'عملیات']}>
                        {tickets.map((i) => {
                            const c = ops.clocks[i.id];
                            return (
                                c && (
                                    <tr key={i.id}>
                                        <td>{company(i.org)}</td>
                                        <td>{i.title}</td>
                                        <td>{priority[c.priority]}</td>
                                        <td>{states[c.state]}</td>
                                        <td>
                                            {duration(c.response_seconds, c.response_min)}
                                            {c.first_reply && ' ✓'}
                                        </td>
                                        <td>{duration(c.resolution_seconds, c.resolution_min)}</td>
                                        <td>{slaText(c)}</td>
                                        <td>
                                            {ops.rights[i.org].staff &&
                                                c.state !== 'resolved' &&
                                                btn('s', 'تغییر وضعیت', () => {
                                                    pick(i.id);
                                                    open('state');
                                                })}
                                        </td>
                                    </tr>
                                )
                            );
                        })}
                    </Table>
                )}
                {((page === 'phone' && !ops.calls.length) ||
                    (page === 'remote' && !ops.remote.length) ||
                    (page === 'contracts' && !tickets.length)) && (
                    <p>
                        {page === 'remote' && !t
                            ? 'برای درخواست، تیکت باز و دستگاه همان شرکت لازم است.'
                            : 'رکوردی برای نمایش وجود ندارد.'}
                    </p>
                )}
            </div>
            {modal && (
                <div className="modalback show">
                    <div className="modal" role="dialog">
                        <div className="modalhead">
                            <b>{modal === 'state' ? 'تغییر وضعیت' : action}</b>
                            <button className="close" disabled={busy} onClick={() => open('')}>
                                ×
                            </button>
                        </div>
                        <div className="modalbody" style={{ maxHeight: '75dvh', overflowY: 'auto' }}>
                            {error && <p role="alert">{error}</p>}
                            {modal === 'policy' ? (
                                <>
                                    <div className="formgrid">
                                        <label>
                                            شرکت
                                            <select value={org} onChange={(e) => choose(e.target.value)}>
                                                {managers.map((o) => (
                                                    <option key={o.id} value={o.id}>
                                                        {o.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        <label>
                                            اولویت
                                            <select value={prio} onChange={(e) => rank(e.target.value)}>
                                                {opts(priority)}
                                            </select>
                                        </label>
                                    </div>
                                    <Calendar
                                        key={org + prio}
                                        busy={busy}
                                        policy={ops.policies.find(
                                            (p) => p.organization_id === org && p.priority === prio,
                                        )}
                                        save={(v) => void save(org, 'policy', { ...v, priority: prio })}
                                    />
                                </>
                            ) : (
                                t && (
                                    <form onSubmit={submit}>
                                        <div className="formgrid">
                                            {modal !== 'state' ? selector : <b>{t.title}</b>}
                                            {modal === 'state' && (
                                                <>
                                                    <label>
                                                        اولویت
                                                        <select
                                                            name="priority"
                                                            defaultValue={ops.clocks[t.id].priority}
                                                        >
                                                            {opts(priority)}
                                                        </select>
                                                    </label>
                                                    <label>
                                                        وضعیت
                                                        <select
                                                            name="state"
                                                            defaultValue={
                                                                ops.clocks[t.id].state === 'new'
                                                                    ? 'active'
                                                                    : ops.clocks[t.id].state
                                                            }
                                                        >
                                                            {opts({
                                                                active: states.active,
                                                                customer: states.customer,
                                                                vendor: states.vendor,
                                                                resolved: states.resolved,
                                                            })}
                                                        </select>
                                                    </label>
                                                </>
                                            )}
                                            {modal === 'request' && (
                                                <label>
                                                    دستگاه
                                                    <select name="asset" key={t.org} required>
                                                        {assets
                                                            .filter((a) => a.org === t.org)
                                                            .map((a) => (
                                                                <option key={a.id} value={a.id}>
                                                                    {a.title} · {a.id.slice(0, 6)}
                                                                </option>
                                                            ))}
                                                    </select>
                                                </label>
                                            )}
                                            {modal === 'call' && (
                                                <>
                                                    <label>
                                                        شماره
                                                        <input
                                                            key={t.org}
                                                            defaultValue={directory[t.org]?.phone}
                                                            name="number"
                                                            dir="ltr"
                                                            required
                                                            onChange={(e) => (e.target.value = digits(e.target.value))}
                                                            pattern="[+]?[0-9]{2,20}"
                                                        />
                                                    </label>
                                                    <label>
                                                        زمان شروع
                                                        <input type="datetime-local" name="started" required />
                                                    </label>
                                                    <label>
                                                        جهت
                                                        <select name="direction">
                                                            {opts({ in: 'ورودی', out: 'خروجی' })}
                                                        </select>
                                                    </label>
                                                    <label>
                                                        نتیجه<select name="outcome">{opts(outcomes)}</select>
                                                    </label>
                                                    <label>
                                                        مدت به ثانیه
                                                        <input
                                                            required
                                                            type="number"
                                                            name="seconds"
                                                            min="0"
                                                            defaultValue="0"
                                                        />
                                                    </label>
                                                </>
                                            )}
                                            {modal !== 'state' && (
                                                <label>
                                                    {modal === 'request' ? 'دلیل درخواست' : 'یادداشت'}
                                                    <textarea required={modal === 'request'} name="body" />
                                                </label>
                                            )}
                                        </div>
                                        <button className="btn primary" disabled={busy}>
                                            ذخیره
                                        </button>
                                    </form>
                                )
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
