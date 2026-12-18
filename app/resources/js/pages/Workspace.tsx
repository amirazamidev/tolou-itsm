import { Visits, download, type FieldData } from '../Visits';
import { Entry, titles, type Directory, type Mode } from '../Directory';
import { Operations, Summary, risk, states, priority, slaText, type OperationsData } from '../Operations';
import { router, useForm } from '@inertiajs/react';
import { useState, useEffect, type ReactNode } from 'react';
import { Security, type Org } from '../Security';
type Item = { id: string; title: string; org: string; date: string };
type Live = FieldData & {
    personal: boolean;
    submitters: Record<string, string>;
    directory: Directory;
    organizations: Org[];
    tickets: Item[];
    assets: Item[];
    ops: OperationsData;
};
type Counts = { id: string; assets: number | null; tickets: number | null };
const num = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('fa-IR'));
const date = (s: string) => new Date(s).toLocaleString('fa-IR');
const labels = {
    dashboard: 'داشبورد عملیات',
    tickets: 'مدیریت تیکت‌ها',
    customers: 'شرکت‌های مشتری',
    technicians: 'کارشناسان و تیم‌ها',
    assets: 'دارایی‌ها و تجهیزات',
    phone: 'تلفن تحت وب',
    remote: 'پشتیبانی ریموت',
    chat: 'گفت‌وگوها',
    contracts: 'قراردادها و SLA',
    field: 'اعزام و خدمات حضوری',
    reports: 'گزارش‌ها',
    settings: 'تنظیمات',
};
export default function Workspace({
    name,
    data,
    live,
    socket,
    mfa,
    pending,
}: {
    name: string;
    data: string;
    live: string;
    socket?: string;
    mfa: boolean;
    pending: string | null;
}) {
    const {
        organizations: orgs,
        tickets,
        assets,
        ops,
        directory,
        agents,
        visits,
        personal,
        submitters,
    }: Live = JSON.parse(live);
    const counts: Counts[] = JSON.parse(data);
    const [page, setPage] = useState<keyof typeof labels>(personal ? 'tickets' : 'dashboard');
    const allowedPages = ['tickets', 'chat', 'settings'];
    const [dialog, setDialog] = useState<Mode | 'menu' | 'security' | 'tickets' | 'assets' | null>(null);
    const [search, query] = useState('');
    const [company, filter] = useState('');
    const form = useForm({ organization: '', title: '', description: '' });
    const [selected, setSelected] = useState('');
    const [expanded, expand] = useState(false),
        [bucket, setBucket] = useState(0);
    const assigned = new Map(visits.filter((v) => !v.finished).map((v) => [v.ticket, v.tech]));
    function mean(field: 'first_reply' | 'resolved_at') {
        const samples = tickets.flatMap((t) => {
            const end = ops.clocks[t.id]?.[field];
            return end ? [Date.parse(end) - Date.parse(t.date)] : [];
        });
        return samples.length
            ? num(Math.round(samples.reduce((sum, v) => sum + v, 0) / samples.length / 60000)) + ' دقیقه'
            : '—';
    }
    const openTickets = tickets.filter((i) => ops.clocks[i.id]?.state !== 'resolved');
    useEffect(() => {
        if (!['dashboard', 'contracts', 'remote', 'tickets', 'field', 'reports'].includes(page)) return;
        const timer = setInterval(() => {
            if (!document.hidden) router.reload({ only: ['live'] });
        }, 30000);
        return () => clearInterval(timer);
    }, [page]);
    const go = (id: keyof typeof labels) => {
        setBucket(0);
        setSelected('');
        query('');
        filter('');
        setPage(id);
        window.scrollTo(0, 0);
    };
    const orgName = (id: string) => orgs.find((o) => o.id === id)?.name;
    const writable = (kind: string) => orgs.filter((o) => (kind === 'tickets' ? o.ticketWrite : o.assetWrite));
    function open(kind: 'tickets' | 'assets') {
        form.reset();
        form.setData({ title: '', description: '', organization: writable(kind)[0]?.id ?? '' });
        setDialog(kind);
    }
    function tools(kind: string) {
        if (kind === 'dashboard')
            return (
                <div className="tabletools">
                    {['همه درخواست‌ها', 'بحرانی', 'بدون مسئول', 'نزدیک نقض SLA'].map((label, i) => (
                        <button
                            key={label}
                            aria-pressed={i === bucket}
                            onClick={() => {
                                if (i === 0) go('tickets');
                                else setBucket(i === bucket ? 0 : i);
                            }}
                            className={i === bucket ? 'btn soft' : 'btn secondary'}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            );
        return (
            <div className="tabletools">
                <input
                    className="input"
                    placeholder="جست‌وجو..."
                    value={search}
                    onChange={(e) => query(e.target.value)}
                />
                {kind !== 'customers' && (
                    <select className="input" value={company} onChange={(e) => filter(e.target.value)}>
                        <option value="">همه مشتریان</option>
                        {orgs.map((o) => (
                            <option key={o.id} value={o.id}>
                                {o.name}
                            </option>
                        ))}
                    </select>
                )}
            </div>
        );
    }
    function rows(kind: string, n: number) {
        let result: ReactNode[] = [];
        if (kind === 'customers')
            result = orgs
                .filter((o) => o.name.includes(search))
                .map((o) => {
                    const c = counts.find((x) => x.id === o.id);
                    return (
                        <tr key={o.id}>
                            <td>
                                {directory[o.id]?.owner ? (
                                    <button
                                        style={{
                                            font: 'inherit',
                                            background: 'none',
                                            border: 0,
                                            cursor: 'pointer',
                                            color: 'inherit',
                                        }}
                                        onClick={() => {
                                            setSelected(o.id);
                                            setDialog('profile');
                                        }}
                                    >
                                        <b>{o.name}</b>
                                    </button>
                                ) : (
                                    <b>{o.name}</b>
                                )}
                            </td>
                            <td dir="ltr">{o.id}</td>
                            <td>{directory[o.id]?.contact || '—'}</td>
                            <td>—</td>
                            <td>{num(c?.assets)}</td>
                            <td>{num(c?.tickets == null ? null : openTickets.filter((i) => i.org === o.id).length)}</td>
                            <td>—</td>
                        </tr>
                    );
                });
        if (['assets', 'tickets', 'dashboard'].includes(kind))
            result = (kind === 'assets' ? assets : tickets)
                .filter((i) =>
                    kind === 'dashboard'
                        ? ops.clocks[i.id]?.state !== 'resolved' &&
                          (!bucket ||
                              (bucket === 1 && ops.clocks[i.id]?.priority === 'critical') ||
                              (bucket === 2 && !assigned.has(i.id)) ||
                              (bucket === 3 && risk(ops.clocks[i.id]) === 1))
                        : (!company || company === i.org) && (i.title.includes(search) || i.id.includes(search)),
                )
                .slice(0, kind === 'dashboard' ? 4 : undefined)
                .map((i) => {
                    const key = (
                            <b title={i.id} dir="ltr">
                                {i.id.slice(0, 8)}
                            </b>
                        ),
                        state = <span className="pill blue">{states[ops.clocks[i.id]?.state] || 'جدید'}</span>;
                    if (kind === 'assets')
                        return (
                            <tr key={i.id}>
                                <td>{i.title}</td>
                                <td>{orgName(i.org)}</td>
                                <td>—</td>
                                <td>—</td>
                                <td>—</td>
                                <td>—</td>
                                <td>—</td>
                            </tr>
                        );
                    return kind === 'dashboard' ? (
                        <tr key={i.id}>
                            <td>
                                {key}
                                <span className="sub">{i.title}</span>
                            </td>
                            <td>{orgName(i.org)}</td>
                            <td>{priority[ops.clocks[i.id]?.priority]}</td>
                            <td>{assigned.get(i.id) || '—'}</td>
                            <td>{state}</td>
                        </tr>
                    ) : (
                        <tr key={i.id}>
                            <td>{key}</td>
                            <td>
                                <button
                                    className="link"
                                    style={{
                                        font: 'inherit',
                                        background: 'none',
                                        border: 0,
                                        color: 'inherit',
                                        cursor: 'pointer',
                                    }}
                                    onClick={() => {
                                        go('chat');
                                        setSelected(i.id);
                                    }}
                                >
                                    {i.title}
                                </button>
                            </td>
                            <td>{orgName(i.org)}</td>
                            <td>{submitters[i.id] || '—'}</td>
                            <td>{priority[ops.clocks[i.id]?.priority]}</td>
                            <td>{assigned.get(i.id) || '—'}</td>
                            <td>{state}</td>
                            <td>{slaText(ops.clocks[i.id])}</td>
                        </tr>
                    );
                });
        return (
            <tbody>
                {result.length ? (
                    result
                ) : (
                    <tr>
                        <td colSpan={n}>—</td>
                    </tr>
                )}
            </tbody>
        );
    }
    const activity = [...tickets, ...assets]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, expanded ? undefined : 3);
    const disconnected = 'اتصال برقرار نشده است';
    return (
        <>
            <div className={'app'}>
                <aside className={'sidebar'}>
                    <div className={'brand'}>
                        <div className={'brandmark'}>
                            <img src={'/tolou.png'} alt={'لوگوی طلوع تکنولوژی'} />
                        </div>
                        <div>
                            <strong>{'طلوع تکنولوژی'}</strong>
                            <small>{'TOLOU TECHNOLOGY · IT SERVICES'}</small>
                        </div>
                    </div>
                    <nav className={'nav'}>
                        <div className={'navlabel'}>{'فضای کاری'}</div>
                        {!personal && (
                            <a
                                data-page={'dashboard'}
                                onClick={() => {
                                    go('dashboard');
                                }}
                                className={page === 'dashboard' ? 'active' : ''}
                            >
                                <span className={'ico'}>{'▦'}</span>
                                {'داشبورد عملیات'}
                            </a>
                        )}
                        <a
                            data-page={'tickets'}
                            onClick={() => {
                                go('tickets');
                            }}
                            className={page === 'tickets' ? 'active' : ''}
                        >
                            <span className={'ico'}>{'▤'}</span>
                            {'مدیریت تیکت‌ها '}
                            <span className={'badge'}>{num(openTickets.length)}</span>
                        </a>
                        {!personal && (
                            <a
                                data-page={'customers'}
                                onClick={() => {
                                    go('customers');
                                }}
                                className={page === 'customers' ? 'active' : ''}
                            >
                                <span className={'ico'}>{'◉'}</span>
                                {'شرکت‌های مشتری'}
                            </a>
                        )}
                        {!personal && (
                            <a
                                data-page={'technicians'}
                                onClick={() => {
                                    go('technicians');
                                }}
                                className={page === 'technicians' ? 'active' : ''}
                            >
                                <span className={'ico'}>{'⌘'}</span>
                                {'کارشناسان و تیم‌ها'}
                            </a>
                        )}
                        {!personal && (
                            <a
                                data-page={'assets'}
                                onClick={() => {
                                    go('assets');
                                }}
                                className={page === 'assets' ? 'active' : ''}
                            >
                                <span className={'ico'}>{'▣'}</span>
                                {'دارایی‌ها و تجهیزات'}
                            </a>
                        )}
                        <div className={'navlabel'}>{'مرکز ارتباطات'}</div>
                        {!personal && (
                            <a
                                data-page={'phone'}
                                onClick={() => {
                                    go('phone');
                                }}
                                className={page === 'phone' ? 'active' : ''}
                            >
                                <span className={'ico'}>{'◖'}</span>
                                {'تلفن تحت وب'}
                            </a>
                        )}
                        {!personal && (
                            <a
                                data-page={'remote'}
                                onClick={() => {
                                    go('remote');
                                }}
                                className={page === 'remote' ? 'active' : ''}
                            >
                                <span className={'ico'}>{'▧'}</span>
                                {'پشتیبانی ریموت'}
                            </a>
                        )}
                        <a
                            data-page={'chat'}
                            onClick={() => {
                                go('chat');
                            }}
                            className={page === 'chat' ? 'active' : ''}
                        >
                            <span className={'ico'}>{'☷'}</span>
                            {'گفت‌وگوها'}
                        </a>
                        <div className={'navlabel'}>{'مدیریت خدمات'}</div>
                        {!personal && (
                            <a
                                data-page={'contracts'}
                                onClick={() => {
                                    go('contracts');
                                }}
                                className={page === 'contracts' ? 'active' : ''}
                            >
                                <span className={'ico'}>{'▧'}</span>
                                {'قراردادها و SLA'}
                            </a>
                        )}
                        {!personal && (
                            <a
                                data-page={'field'}
                                onClick={() => {
                                    go('field');
                                }}
                                className={page === 'field' ? 'active' : ''}
                            >
                                <span className={'ico'}>{'⌖'}</span>
                                {'اعزام و خدمات حضوری'}
                            </a>
                        )}
                        {!personal && (
                            <a
                                data-page={'reports'}
                                onClick={() => {
                                    go('reports');
                                }}
                                className={page === 'reports' ? 'active' : ''}
                            >
                                <span className={'ico'}>{'▥'}</span>
                                {'گزارش‌ها'}
                            </a>
                        )}
                        <a
                            data-page={'settings'}
                            onClick={() => {
                                go('settings');
                            }}
                            className={page === 'settings' ? 'active' : ''}
                        >
                            <span className={'ico'}>{'⚙'}</span>
                            {'تنظیمات'}
                        </a>
                    </nav>
                    <div className={'sidefoot'}>
                        <b>وضعیت زیرساخت</b>
                        <br />
                        <span className="online"></span>PostgreSQL
                        <br />
                        {orgs.map((o) => (
                            <div key={o.id}>{o.name}</div>
                        ))}
                    </div>
                </aside>
                {'\n'}
                <main className={'main'}>
                    <header className={'topbar'}>
                        <div
                            className="crumb"
                            role="button"
                            aria-label="فضای کاری"
                            tabIndex={0}
                            onClick={() => setDialog('menu')}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') setDialog('menu');
                            }}
                        >
                            {'طلوع تکنولوژی '}
                            <span style={{ color: '#c3cbd6' }}>{'/'}</span> <b id={'crumb'}>{labels[page]}</b>
                        </div>
                        <div className={'topright'}>
                            <input
                                className="search"
                                style={{ font: 'inherit' }}
                                placeholder={personal ? 'جست‌وجوی تیکت...' : '⌕   جست‌وجوی مشتری، تیکت، دستگاه...'}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        const v = e.currentTarget.value;
                                        go(
                                            personal
                                                ? 'tickets'
                                                : orgs.some((o) => o.name.includes(v))
                                                  ? 'customers'
                                                  : assets.some((i) => i.title.includes(v))
                                                    ? 'assets'
                                                    : 'tickets',
                                        );
                                        query(v);
                                    }
                                }}
                            />
                            <span style={{ fontSize: '18px', color: '#718096' }}>{'♧'}</span>
                            <div className={'avatar'}>{name.slice(0, 1)}</div>
                            <div>
                                <b style={{ fontSize: '10px' }}>{name}</b>
                                <small className="sub">
                                    <a
                                        onClick={() => router.post('/logout')}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') router.post('/logout');
                                        }}
                                    >
                                        خروج
                                    </a>
                                </small>
                            </div>
                        </div>
                    </header>
                    <section className={'content'}>
                        {'\n'}
                        <div className={page === 'dashboard' ? 'page active' : 'page'} id={'dashboard'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'نمای کلی عملیات'}</h1>
                                    <p>{'وضعیت پشتیبانی مشتریان و فعالیت تیم فنی را در یک نگاه دنبال کنید.'}</p>
                                </div>
                                <div className={'actions'}>
                                    <button
                                        disabled={!writable('tickets').length}
                                        className={'btn secondary'}
                                        onClick={() => {
                                            open('tickets');
                                        }}
                                    >
                                        {'＋ ثبت تیکت'}
                                    </button>
                                    <button
                                        className={'btn primary'}
                                        onClick={() => {
                                            go('phone');
                                        }}
                                    >
                                        {'◖ شروع تماس'}
                                    </button>
                                </div>
                            </div>
                            <div className={'metrics'}>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>
                                        {'تیکت‌های باز '}
                                        <span
                                            className={'metricicon'}
                                            style={{ background: '#edf3ff', color: '#3268e8' }}
                                        >
                                            {'▤'}
                                        </span>
                                    </div>
                                    <strong>{num(openTickets.length)}</strong>
                                    <span className={'trend'}>—</span>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>
                                        {'بحرانی و فوری '}
                                        <span
                                            className={'metricicon'}
                                            style={{ background: '#fff0f0', color: '#df5b62' }}
                                        >
                                            {'⚑'}
                                        </span>
                                    </div>
                                    <strong>
                                        {num(
                                            openTickets.filter((i) =>
                                                ['critical', 'urgent'].includes(ops.clocks[i.id]?.priority),
                                            ).length,
                                        )}
                                    </strong>
                                    <span style={{ fontSize: '10px', color: '#df5b62' }}>—</span>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>
                                        {'جلسات ریموت فعال '}
                                        <span
                                            className={'metricicon'}
                                            style={{ background: '#eaf8f2', color: '#249b78' }}
                                        >
                                            {'▧'}
                                        </span>
                                    </div>
                                    <strong>—</strong>
                                    <span style={{ fontSize: '10px', color: '#249b78' }}>—</span>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>
                                        {'میانگین پاسخ اولیه '}
                                        <span
                                            className={'metricicon'}
                                            style={{ background: '#fff5e9', color: '#d18a2d' }}
                                        >
                                            {'◷'}
                                        </span>
                                    </div>
                                    <strong>{mean('first_reply')}</strong>
                                    <span className={'trend'}>—</span>
                                </div>
                            </div>
                            <div className={'layout'}>
                                <div className={'panel'}>
                                    <div className={'panelhead'}>
                                        <h2>{'صف تیکت‌های نیازمند رسیدگی'}</h2>
                                        <a
                                            onClick={() => {
                                                go('tickets');
                                            }}
                                        >
                                            {'مشاهده همه ←'}
                                        </a>
                                    </div>
                                    {tools('dashboard')}
                                    <div className={'tablewrap'}>
                                        <table>
                                            <thead>
                                                <tr>
                                                    <th>{'شناسه / موضوع'}</th>
                                                    <th>{'مشتری'}</th>
                                                    <th>{'اولویت'}</th>
                                                    <th>{'مسئول'}</th>
                                                    <th>{'وضعیت'}</th>
                                                </tr>
                                            </thead>
                                            {rows('dashboard', 5)}
                                        </table>
                                    </div>
                                </div>
                                <div className={'rightcol'}>
                                    <div className={'panel'}>
                                        <div className={'panelhead'}>
                                            <h2>{'پایش تعهدات SLA'}</h2>
                                            <a
                                                onClick={() => {
                                                    go('contracts');
                                                }}
                                            >
                                                {'جزئیات'}
                                            </a>
                                        </div>
                                        <Summary ops={ops} />
                                    </div>
                                    <div className={'panel'}>
                                        <div className={'panelhead'}>
                                            <h2>{'جریان فعالیت‌ها'}</h2>
                                            <a
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') expand(!expanded);
                                                }}
                                                onClick={() => expand(!expanded)}
                                            >
                                                {expanded ? 'نمایش کمتر' : 'همه فعالیت‌ها'}
                                            </a>
                                        </div>
                                        <div className={'activity'}>
                                            {activity.map((i) => (
                                                <div className="event" key={i.id}>
                                                    <i className="dot" style={{ background: '#16a6b5' }} />
                                                    <div>
                                                        <b>{i.title}</b>
                                                        <p>{orgName(i.org)}</p>
                                                        <time>{date(i.date)}</time>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className={'split'}>
                                <div className={'panel comm'}>
                                    <div className={'commicon'} style={{ background: '#edf3ff', color: '#3268e8' }}>
                                        {'◖'}
                                    </div>
                                    <div>
                                        <h3>{'مرکز تماس تحت وب'}</h3>
                                        <p>{disconnected}</p>
                                    </div>
                                    <button
                                        className={'btn soft'}
                                        onClick={() => {
                                            go('phone');
                                        }}
                                    >
                                        {'باز کردن تلفن'}
                                    </button>
                                </div>
                                <div className={'panel comm'}>
                                    <div className={'commicon'} style={{ background: '#eaf8f2', color: '#249b78' }}>
                                        {'▧'}
                                    </div>
                                    <div>
                                        <h3>{'پشتیبانی ریموت'}</h3>
                                        <p>{disconnected}</p>
                                    </div>
                                    <button
                                        className={'btn soft'}
                                        onClick={() => {
                                            go('remote');
                                        }}
                                    >
                                        {'مدیریت ریموت'}
                                    </button>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        <div className={page === 'tickets' ? 'page active' : 'page'} id={'tickets'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{personal ? 'تیکت‌های من' : 'مدیریت تیکت‌ها'}</h1>
                                    <p>
                                        {personal
                                            ? 'برای مشاهده پاسخ و ادامه گفت‌وگو، عنوان تیکت را انتخاب کنید.'
                                            : 'صف واحد درخواست‌ها، ارجاع، اولویت و پیگیری SLA.'}
                                    </p>
                                </div>
                                <button
                                    disabled={!writable('tickets').length}
                                    className={'btn primary'}
                                    onClick={() => {
                                        open('tickets');
                                    }}
                                >
                                    {'＋ تیکت جدید'}
                                </button>
                            </div>
                            <div className={'panel'}>
                                {tools('tickets')}
                                <div className={'tablewrap'}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{'شناسه'}</th>
                                                <th>{'موضوع'}</th>
                                                <th>{'مشتری'}</th>
                                                <th>{'ثبت‌کننده'}</th>
                                                <th>{'اولویت'}</th>
                                                <th>{'مسئول'}</th>
                                                <th>{'وضعیت'}</th>
                                                <th>{'SLA'}</th>
                                            </tr>
                                        </thead>
                                        {rows('tickets', 8)}
                                    </table>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        <div className={page === 'customers' ? 'page active' : 'page'} id={'customers'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'شرکت‌های مشتری'}</h1>
                                    <p>{'پرونده هر مشتری، شعب، کاربران، قراردادها و سوابق خدمات.'}</p>
                                </div>
                                <button
                                    onClick={() => {
                                        setSelected('');
                                        setDialog('customer');
                                    }}
                                    className={'btn primary'}
                                >
                                    {'＋ افزودن مشتری'}
                                </button>
                                {orgs.some((o) => directory[o.id]?.owner) && (
                                    <button
                                        className="btn secondary"
                                        onClick={() => {
                                            setSelected(company);
                                            setDialog('requester');
                                        }}
                                    >
                                        ＋ افزودن کاربر شرکت
                                    </button>
                                )}
                            </div>
                            <div className={'metrics'}>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'مشتریان فعال'}</div>
                                    <strong>{num(orgs.length)}</strong>
                                    <span className={'trend'}>—</span>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'شعب تحت پوشش'}</div>
                                    <strong>—</strong>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'قراردادهای فعال'}</div>
                                    <strong>—</strong>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'درخواست‌های این ماه'}</div>
                                    <strong>—</strong>
                                </div>
                            </div>
                            <div className={'panel'}>
                                {tools('customers')}
                                <div className={'tablewrap'}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{'شرکت'}</th>
                                                <th>{'شناسه مشتری'}</th>
                                                <th>{'مدیر ارتباط'}</th>
                                                <th>{'شعب'}</th>
                                                <th>{'تجهیزات'}</th>
                                                <th>{'تیکت باز'}</th>
                                                <th>{'وضعیت قرارداد'}</th>
                                            </tr>
                                        </thead>
                                        {rows('customers', 7)}
                                    </table>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        <div className={page === 'technicians' ? 'page active' : 'page'} id={'technicians'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'کارشناسان و تیم‌ها'}</h1>
                                    <p>{'تخصیص ظرفیت، وضعیت حضور و مهارت‌های فنی تیم پشتیبانی.'}</p>
                                </div>
                                <button
                                    onClick={() => {
                                        setSelected('');
                                        setDialog('technician');
                                    }}
                                    className={'btn primary'}
                                >
                                    {'＋ ثبت کارشناس'}
                                </button>
                            </div>
                            <div className="panel">
                                <div className="tablewrap">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>کارشناس</th>
                                                <th>شرکت</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {orgs.flatMap(
                                                (o) =>
                                                    o.access?.members
                                                        .filter((m) => m.role === 'technician')
                                                        .map((m) => (
                                                            <tr key={o.id + m.id}>
                                                                <td>{m.name}</td>
                                                                <td>{o.name}</td>
                                                            </tr>
                                                        )) || [],
                                            )}
                                        </tbody>
                                    </table>
                                    {!orgs.some((o) => o.access?.members.some((m) => m.role === 'technician')) && (
                                        <p>کارشناسی برای نمایش وجود ندارد.</p>
                                    )}
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        <div className={page === 'assets' ? 'page active' : 'page'} id={'assets'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'دارایی‌ها و تجهیزات'}</h1>
                                    <p>{'موجودی سخت‌افزار و نرم‌افزار مشتریان و ارتباط آن با سوابق تیکت.'}</p>
                                </div>
                                <button
                                    disabled={!writable('assets').length}
                                    className={'btn primary'}
                                    onClick={() => {
                                        open('assets');
                                    }}
                                >
                                    {'＋ ثبت تجهیز'}
                                </button>
                            </div>
                            <div className={'panel'}>
                                {tools('assets')}
                                <div className={'tablewrap'}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{'نام تجهیز'}</th>
                                                <th>{'مشتری / شعبه'}</th>
                                                <th>{'نوع'}</th>
                                                <th>{'سیستم‌عامل'}</th>
                                                <th>{'Agent'}</th>
                                                <th>{'آخرین مشاهده'}</th>
                                                <th>{'وضعیت'}</th>
                                            </tr>
                                        </thead>
                                        {rows('assets', 7)}
                                    </table>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        {['phone', 'chat', 'remote', 'contracts'].includes(page) && (
                            <Operations
                                directory={directory}
                                newTicket={() => open('tickets')}
                                key={page + selected}
                                initial={selected}
                                page={page}
                                socket={socket}
                                ops={ops}
                                orgs={orgs}
                                assets={assets}
                                tickets={tickets}
                            />
                        )}
                        <div className={page === 'field' ? 'page active' : 'page'} id={'field'}>
                            {page === 'field' && (
                                <Visits agents={agents} visits={visits} open={openTickets} company={orgName} />
                            )}
                        </div>
                        <div className={page === 'reports' ? 'page active' : 'page'} id={'reports'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'گزارش‌های مدیریتی'}</h1>
                                    <p>{'عملکرد تیم، کیفیت خدمات و سلامت قراردادها.'}</p>
                                </div>
                                <button
                                    className="btn secondary"
                                    onClick={() =>
                                        download([
                                            [
                                                'شناسه',
                                                'تیکت',
                                                'شرکت',
                                                'تاریخ',
                                                'اولویت',
                                                'وضعیت',
                                                'تکنسین اعزامی',
                                                'SLA',
                                            ],
                                            ...tickets.map((i) => [
                                                i.id,
                                                i.title,
                                                orgName(i.org) || '',
                                                i.date,
                                                priority[ops.clocks[i.id].priority],
                                                states[ops.clocks[i.id].state],
                                                assigned.get(i.id) || '',
                                                slaText(ops.clocks[i.id]),
                                            ]),
                                        ])
                                    }
                                >
                                    {'خروجی گزارش'}
                                </button>
                            </div>
                            <div className={'sectiongrid'}>
                                <div className={'panel info'}>
                                    <small>{'نرخ حل در اولین تماس'}</small>
                                    <strong>—</strong>
                                    <p>{'First Contact Resolution'}</p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'میانگین زمان حل'}</small>
                                    <strong>{mean('resolved_at')}</strong>
                                    <p>{'Mean Time To Resolution'}</p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'رضایت مشتری'}</small>
                                    <strong>—</strong>
                                    <p>{'بر اساس نظرسنجی پس از بستن تیکت'}</p>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        <div className={page === 'settings' ? 'page active' : 'page'} id={'settings'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'تنظیمات سامانه'}</h1>
                                    <p>{'پیکربندی سازمان، امنیت، کانال‌های ارتباطی و سیاست‌های مشتریان.'}</p>
                                </div>
                            </div>
                            <div className={'sectiongrid'}>
                                {!personal && (
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => {
                                            setSelected('');
                                            setDialog('profile');
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                setSelected('');
                                                setDialog('profile');
                                            }
                                        }}
                                        className={'panel info'}
                                    >
                                        <small>{'سازمان'}</small>
                                        <strong>{'هویت طلوع تکنولوژی'}</strong>
                                        <p>
                                            {'لوگوی رسمی، رنگ‌های سازمانی سرمه‌ای و نارنجی، زبان و دامنه پورتال مشتری.'}
                                        </p>
                                    </div>
                                )}
                                <div
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') setDialog('security');
                                    }}
                                    className={'panel info'}
                                    onClick={() => {
                                        setDialog('security');
                                    }}
                                    role={'button'}
                                >
                                    <small>{'امنیت'}</small>
                                    <strong>{'نقش‌ها و دسترسی‌ها'}</strong>
                                    <p>{'RBAC، MFA، نشست‌ها، سیاست رمز عبور و ثبت رویداد.'}</p>
                                </div>
                                {!personal && (
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => {
                                            go('phone');
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                go('phone');
                                            }
                                        }}
                                        className={'panel info'}
                                    >
                                        <small>{'ارتباطات'}</small>
                                        <strong>{'تلفن و ریموت'}</strong>
                                        <p>{'تنظیم اتصال SIP/PBX، WebRTC، Remote Gateway و Agentها.'}</p>
                                    </div>
                                )}
                                {!personal && (
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => {
                                            setSelected('');
                                            setDialog('security');
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                setSelected('');
                                                setDialog('security');
                                            }
                                        }}
                                        className={'panel info'}
                                    >
                                        <small>{'چندمشتری'}</small>
                                        <strong>{'سیاست‌های جداسازی'}</strong>
                                        <p>{'Tenant isolation، دامنه‌ها و تنظیمات اختصاصی مشتریان.'}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                        {'\n'}
                    </section>
                </main>
            </div>
            {'\n'}
            {'\n'}
            {'\n'}
            {'\n'}
            {dialog && (
                <div id="modal" className="modalback show">
                    <div className="modal">
                        <div className="modalhead">
                            <h3>
                                {dialog === 'requester' ||
                                dialog === 'customer' ||
                                dialog === 'technician' ||
                                dialog === 'profile'
                                    ? titles[dialog]
                                    : dialog === 'menu'
                                      ? 'فضای کاری'
                                      : dialog === 'security'
                                        ? 'امنیت'
                                        : dialog === 'tickets'
                                          ? 'ثبت درخواست جدید'
                                          : 'ثبت تجهیز'}
                            </h3>
                            <button className="close" onClick={() => setDialog(null)}>
                                ×
                            </button>
                        </div>
                        <div className="modalbody" style={{ maxHeight: '75dvh', overflowY: 'auto' }}>
                            {dialog === 'requester' ||
                            dialog === 'customer' ||
                            dialog === 'technician' ||
                            dialog === 'profile' ? (
                                <Entry
                                    initial={selected}
                                    orgs={orgs.filter((o) => directory[o.id]?.owner)}
                                    directory={directory}
                                    mode={dialog}
                                    close={() => {
                                        query('');
                                        setDialog(null);
                                    }}
                                />
                            ) : dialog === 'menu' ? (
                                <div className="formgrid">
                                    {(Object.keys(labels) as (keyof typeof labels)[])
                                        .filter((k) => !personal || allowedPages.includes(k))
                                        .map((k) => (
                                            <button
                                                className="btn secondary"
                                                key={k}
                                                onClick={() => {
                                                    go(k);
                                                    setDialog(null);
                                                }}
                                            >
                                                {labels[k]}
                                            </button>
                                        ))}
                                </div>
                            ) : dialog === 'security' ? (
                                <Security orgs={orgs} mfa={mfa} pending={pending} />
                            ) : (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        form.transform((d) => ({ ...d, kind: dialog }));
                                        form.post('/records', {
                                            onSuccess: () => {
                                                query('');
                                                filter('');
                                                setDialog(null);
                                            },
                                        });
                                    }}
                                >
                                    <div className="formgrid">
                                        <label>
                                            مشتری
                                            <select
                                                required
                                                value={form.data.organization}
                                                onChange={(e) => form.setData('organization', e.target.value)}
                                            >
                                                {writable(dialog).map((o) => (
                                                    <option key={o.id} value={o.id}>
                                                        {o.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        <label>
                                            {dialog === 'tickets' ? 'موضوع' : 'نام تجهیز'}
                                            <input
                                                required
                                                maxLength={200}
                                                value={form.data.title}
                                                onChange={(e) => form.setData('title', e.target.value)}
                                            />
                                        </label>
                                    </div>
                                    {dialog === 'tickets' && (
                                        <div className="formgrid">
                                            <label>
                                                شرح درخواست
                                                <textarea
                                                    name="description"
                                                    rows={4}
                                                    maxLength={4000}
                                                    value={form.data.description}
                                                    onChange={(e) => form.setData('description', e.target.value)}
                                                />
                                            </label>
                                        </div>
                                    )}
                                    <p role="alert">{Object.values(form.errors).join(' ')}</p>
                                    <button
                                        className="btn primary"
                                        disabled={!form.data.title.trim() || form.processing}
                                    >
                                        ثبت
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
