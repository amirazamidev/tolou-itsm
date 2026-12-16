import { useState, useEffect, useRef, type ReactNode } from 'react';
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
export default function Preview() {
    const [page, setPage] = useState<keyof typeof labels>('dashboard');
    const [dialog, setDialog] = useState<{ title: string; body: ReactNode } | null>(null);
    const [call, setCall] = useState(false);
    const [message, setMessage] = useState('');
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);
    function go(id: keyof typeof labels) {
        setPage(id);
        window.scrollTo(0, 0);
    }
    function toast(text: string) {
        setMessage(text);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setMessage(''), 2800);
    }
    function startCall() {
        setCall(true);
        go('phone');
    }
    function endCall() {
        setCall(false);
    }
    function hideModal() {
        setDialog(null);
    }
    function openNewTicket() {
        setDialog({
            title: 'ثبت درخواست جدید',
            body: (
                <>
                    <div className={'formgrid'}>
                        <label>
                            {'شرکت مشتری'}
                            <select>
                                <option>{'انتخاب شرکت...'}</option>
                                <option>{'گروه آریا'}</option>
                                <option>{'پارس تجارت'}</option>
                            </select>
                        </label>
                        <label>
                            {'دسته‌بندی'}
                            <select>
                                <option>{'شبکه و زیرساخت'}</option>
                                <option>{'سرور'}</option>
                                <option>{'نرم‌افزار'}</option>
                                <option>{'VoIP'}</option>
                                <option>{'امنیت'}</option>
                            </select>
                        </label>
                        <label>
                            {'عنوان درخواست'}
                            <input placeholder={'شرح کوتاه مشکل'} />
                        </label>
                        <label>
                            {'اولویت'}
                            <select>
                                <option>{'متوسط'}</option>
                                <option>{'بحرانی'}</option>
                                <option>{'بالا'}</option>
                                <option>{'عادی'}</option>
                            </select>
                        </label>
                        <label style={{ gridColumn: '1/-1' }}>
                            {'توضیحات'}
                            <textarea placeholder={'شرح کامل مشکل، محل وقوع و پیام خطا...'}></textarea>
                        </label>
                    </div>
                    <p className={'note'}>
                        {'فرم نمایشی است؛ ذخیره‌سازی و شماره‌دهی خودکار پس از اتصال Backend انجام می‌شود.'}
                    </p>
                    <button
                        className={'btn primary'}
                        onClick={() => {
                            hideModal();
                            toast('این فرم پیش‌نمایشی است؛ هنوز تیکتی ذخیره نشده است.');
                        }}
                    >
                        {'ثبت پیش‌نمایشی'}
                    </button>
                </>
            ),
        });
    }
    function ticketDetail() {
        setDialog({
            title: 'تیکت TK-2084 · اختلال ارتباط شعبه مرکزی',
            body: (
                <>
                    <div className={'detailgrid'}>
                        <div className={'detail'}>
                            <small>{'مشتری'}</small>
                            <b>{'گروه آریا'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'اولویت / وضعیت'}</small>
                            <b>{'بحرانی · در حال بررسی'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'کارشناس مسئول'}</small>
                            <b>{'علی رضایی'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'دسته‌بندی'}</small>
                            <b>{'شبکه و زیرساخت'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'تجهیز مرتبط'}</small>
                            <b>{'Firewall-HQ-01'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'SLA'}</small>
                            <b style={{ color: '#d85058' }}>{'۴۲ دقیقه تا هشدار'}</b>
                        </div>
                    </div>
                    <div className={'timeline'}>
                        <div>
                            <b>{'تیکت ثبت شد'}</b>
                            <p className={'sub'}>{'مشتری · ۱۰:۲۲'}</p>
                        </div>
                        <div>
                            <b>{'به کارشناس شبکه ارجاع شد'}</b>
                            <p className={'sub'}>{'سیستم · ۱۰:۲۴'}</p>
                        </div>
                        <div>
                            <b>{'بررسی مسیر VPN آغاز شد'}</b>
                            <p className={'sub'}>{'علی رضایی · ۱۰:۳۱'}</p>
                        </div>
                    </div>
                    <div className={'toolbar'}>
                        <button
                            onClick={() => {
                                hideModal();
                                startCall();
                            }}
                        >
                            {'◖ تماس با مشتری'}
                        </button>
                        <button
                            onClick={() => {
                                hideModal();
                                go('remote');
                            }}
                        >
                            {'▧ شروع ریموت'}
                        </button>
                        <button
                            onClick={() => {
                                toast('یادداشت داخلی در نسخه متصل ثبت می‌شود.');
                            }}
                        >
                            {'＋ یادداشت داخلی'}
                        </button>
                        <button
                            onClick={() => {
                                toast('گزارش کار در نسخه متصل ثبت می‌شود.');
                            }}
                        >
                            {'ثبت گزارش کار'}
                        </button>
                    </div>
                </>
            ),
        });
    }
    function customerDetail() {
        setDialog({
            title: 'پرونده مشتری · گروه آریا',
            body: (
                <>
                    <div className={'detailgrid'}>
                        <div className={'detail'}>
                            <small>{'شناسه مشتری'}</small>
                            <b>{'CUS-0018'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'مدیر ارتباط'}</small>
                            <b>{'مریم احمدی'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'قرارداد'}</small>
                            <b>{'Enterprise · فعال'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'شعب'}</small>
                            <b>{'۴ شعبه'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'دارایی ثبت‌شده'}</small>
                            <b>{'۱۲۸ دستگاه'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'تیکت باز'}</small>
                            <b>{'۸ مورد'}</b>
                        </div>
                    </div>
                    <div className={'toolbar'}>
                        <button
                            onClick={() => {
                                hideModal();
                                go('tickets');
                            }}
                        >
                            {'تیکت‌های مشتری'}
                        </button>
                        <button
                            onClick={() => {
                                hideModal();
                                go('assets');
                            }}
                        >
                            {'تجهیزات مشتری'}
                        </button>
                        <button
                            onClick={() => {
                                hideModal();
                                go('contracts');
                            }}
                        >
                            {'قرارداد و SLA'}
                        </button>
                    </div>
                </>
            ),
        });
    }
    function deviceDetail() {
        setDialog({
            title: 'مشخصات دستگاه · Accounting-PC',
            body: (
                <>
                    <div className={'detailgrid'}>
                        <div className={'detail'}>
                            <small>{'مشتری'}</small>
                            <b>{'پارس تجارت'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'سیستم‌عامل'}</small>
                            <b>{'Windows 11 Pro'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'وضعیت Agent'}</small>
                            <b style={{ color: '#249b78' }}>{'آنلاین · v1.4.2'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'نوع دسترسی'}</small>
                            <b>{'با تأیید / از پیش مجاز'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'آخرین اتصال'}</small>
                            <b>{'۵ دقیقه پیش'}</b>
                        </div>
                        <div className={'detail'}>
                            <small>{'تیکت مرتبط'}</small>
                            <b>{'TK-2083'}</b>
                        </div>
                    </div>
                    <div className={'toolbar'}>
                        <button
                            onClick={() => {
                                hideModal();
                                go('remote');
                            }}
                        >
                            {'رفتن به مرکز ریموت'}
                        </button>
                        <button
                            onClick={() => {
                                toast('درخواست دسترسی به‌صورت امن در نسخه عملیاتی صادر می‌شود.');
                            }}
                        >
                            {'درخواست اتصال'}
                        </button>
                    </div>
                </>
            ),
        });
    }
    function remoteSession() {
        setDialog({
            title: 'ایجاد جلسه ریموت',
            body: (
                <>
                    <div className={'formgrid'}>
                        <label>
                            {'شرکت مشتری'}
                            <select>
                                <option>{'پارس تجارت'}</option>
                                <option>{'گروه آریا'}</option>
                            </select>
                        </label>
                        <label>
                            {'دستگاه'}
                            <select>
                                <option>{'Accounting-PC'}</option>
                                <option>{'SRV-AD-01'}</option>
                            </select>
                        </label>
                        <label>
                            {'نوع اتصال'}
                            <select>
                                <option>{'Attended · با تأیید کاربر'}</option>
                                <option>{'Unattended · با مجوز قبلی'}</option>
                            </select>
                        </label>
                        <label>
                            {'تیکت مرتبط'}
                            <input defaultValue={'TK-2083'} />
                        </label>
                    </div>
                    <p className={'note'}>
                        {
                            'برای اتصال بدون حضور، دستگاه باید قبلاً ثبت شده و مجوز سازمانی معتبر و قابل لغو داشته باشد. همه نشست‌ها با هویت کارشناس و رویدادهای امنیتی ثبت می‌شوند.'
                        }
                    </p>
                    <button
                        className={'btn primary'}
                        onClick={() => {
                            hideModal();
                            toast('درخواست جلسه نمونه ساخته شد؛ اتصال واقعی هنوز پیکربندی نشده است.');
                        }}
                    >
                        {'ایجاد درخواست اتصال'}
                    </button>
                </>
            ),
        });
    }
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
                        <a
                            data-page={'tickets'}
                            onClick={() => {
                                go('tickets');
                            }}
                            className={page === 'tickets' ? 'active' : ''}
                        >
                            <span className={'ico'}>{'▤'}</span>
                            {'مدیریت تیکت‌ها '}
                            <span className={'badge'}>{'۱۲'}</span>
                        </a>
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
                        <div className={'navlabel'}>{'مرکز ارتباطات'}</div>
                        <a
                            data-page={'phone'}
                            onClick={() => {
                                startCall();
                            }}
                            className={page === 'phone' ? 'active' : ''}
                        >
                            <span className={'ico'}>{'◖'}</span>
                            {'تلفن تحت وب'}
                        </a>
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
                        <b>{'وضعیت زیرساخت'}</b>
                        <br />
                        <span className={'online'}></span>
                        {'سرویس‌های نمونه فعال‌اند'}
                        <br />
                        {'این محیط صرفاً پیش‌نمایش تعاملی است.'}
                    </div>
                </aside>
                {'\n'}
                <main className={'main'}>
                    <header className={'topbar'}>
                        <div className={'crumb'}>
                            {'طلوع تکنولوژی '}
                            <span style={{ color: '#c3cbd6' }}>{'/'}</span> <b id={'crumb'}>{labels[page]}</b>
                        </div>
                        <div className={'topright'}>
                            <div className={'search'}>{'⌕   جست‌وجوی مشتری، تیکت، دستگاه...'}</div>
                            <span style={{ fontSize: '18px', color: '#718096' }}>{'♧'}</span>
                            <div className={'avatar'}>{'م'}</div>
                            <div>
                                <b style={{ fontSize: '10px' }}>{'مدیر سیستم'}</b>
                                <small className={'sub'}>{'مدیر عملیات'}</small>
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
                                        className={'btn secondary'}
                                        onClick={() => {
                                            openNewTicket();
                                        }}
                                    >
                                        {'＋ ثبت تیکت'}
                                    </button>
                                    <button
                                        className={'btn primary'}
                                        onClick={() => {
                                            startCall();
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
                                    <strong>{'۴۸'}</strong>
                                    <span className={'trend'}>{'↑ ۸٪ نسبت به هفته قبل'}</span>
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
                                    <strong>{'۰۶'}</strong>
                                    <span style={{ fontSize: '10px', color: '#df5b62' }}>
                                        {'۲ مورد نیازمند رسیدگی فوری'}
                                    </span>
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
                                    <strong>{'۰۳'}</strong>
                                    <span style={{ fontSize: '10px', color: '#249b78' }}>{'۳ کارشناس متصل'}</span>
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
                                    <strong>
                                        {'۱۸ '}
                                        <small style={{ fontSize: '11px' }}>{'دقیقه'}</small>
                                    </strong>
                                    <span className={'trend'}>{'↓ ۱۲٪ بهبود این هفته'}</span>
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
                                    <div className={'tabletools'}>
                                        <button className={'btn soft'}>{'همه درخواست‌ها'}</button>
                                        <button className={'btn secondary'}>{'بحرانی'}</button>
                                        <button className={'btn secondary'}>{'بدون مسئول'}</button>
                                        <button className={'btn secondary'}>{'نزدیک نقض SLA'}</button>
                                    </div>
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
                                            <tbody>
                                                <tr
                                                    onClick={() => {
                                                        ticketDetail();
                                                    }}
                                                >
                                                    <td>
                                                        <span className={'id'}>{'#TK-2084'}</span>
                                                        <span className={'sub'}>{'اختلال ارتباط شعبه مرکزی'}</span>
                                                    </td>
                                                    <td>
                                                        {'گروه آریا'}
                                                        <span className={'sub'}>{'شبکه و زیرساخت'}</span>
                                                    </td>
                                                    <td>
                                                        <span className={'pill red'}>{'بحرانی'}</span>
                                                    </td>
                                                    <td>{'علی رضایی'}</td>
                                                    <td>
                                                        <span className={'pill blue'}>{'در حال بررسی'}</span>
                                                    </td>
                                                </tr>
                                                <tr
                                                    onClick={() => {
                                                        ticketDetail();
                                                    }}
                                                >
                                                    <td>
                                                        <span className={'id'}>{'#TK-2083'}</span>
                                                        <span className={'sub'}>{'عدم دسترسی به فایل سرور'}</span>
                                                    </td>
                                                    <td>{'پارس تجارت'}</td>
                                                    <td>
                                                        <span className={'pill orange'}>{'بالا'}</span>
                                                    </td>
                                                    <td>{'سارا محمدی'}</td>
                                                    <td>
                                                        <span className={'pill gray'}>{'در انتظار مشتری'}</span>
                                                    </td>
                                                </tr>
                                                <tr
                                                    onClick={() => {
                                                        ticketDetail();
                                                    }}
                                                >
                                                    <td>
                                                        <span className={'id'}>{'#TK-2081'}</span>
                                                        <span className={'sub'}>{'نصب نرم‌افزار حسابداری'}</span>
                                                    </td>
                                                    <td>{'آتیه‌سازان'}</td>
                                                    <td>
                                                        <span className={'pill blue'}>{'متوسط'}</span>
                                                    </td>
                                                    <td>{'محمد کریمی'}</td>
                                                    <td>
                                                        <span className={'pill blue'}>{'تخصیص‌یافته'}</span>
                                                    </td>
                                                </tr>
                                                <tr
                                                    onClick={() => {
                                                        ticketDetail();
                                                    }}
                                                >
                                                    <td>
                                                        <span className={'id'}>{'#TK-2079'}</span>
                                                        <span className={'sub'}>{'قطعی تلفن‌های داخلی'}</span>
                                                    </td>
                                                    <td>{'نگین صنعت'}</td>
                                                    <td>
                                                        <span className={'pill orange'}>{'بالا'}</span>
                                                    </td>
                                                    <td>{'تیم شبکه'}</td>
                                                    <td>
                                                        <span className={'pill green'}>{'در حال انجام'}</span>
                                                    </td>
                                                </tr>
                                            </tbody>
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
                                        <div className={'statuslist'}>
                                            <div className={'statusrow'}>
                                                <span>{'در محدوده مجاز'}</span>
                                                <b>{'۸۶٪'}</b>
                                            </div>
                                            <div className={'bar'}>
                                                <span style={{ width: '86%', background: '#249b78' }}></span>
                                            </div>
                                            <div className={'statusrow'}>
                                                <span>{'نزدیک به مهلت'}</span>
                                                <b>{'۹٪'}</b>
                                            </div>
                                            <div className={'bar'}>
                                                <span style={{ width: '9%', background: '#f0a13c' }}></span>
                                            </div>
                                            <div className={'statusrow'}>
                                                <span>{'نقض‌شده'}</span>
                                                <b>{'۵٪'}</b>
                                            </div>
                                            <div className={'bar'}>
                                                <span style={{ width: '5%', background: '#e45d62' }}></span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className={'panel'}>
                                        <div className={'panelhead'}>
                                            <h2>{'جریان فعالیت‌ها'}</h2>
                                            <a>{'همه فعالیت‌ها'}</a>
                                        </div>
                                        <div className={'activity'}>
                                            <div className={'event'}>
                                                <i className={'dot'}></i>
                                                <div>
                                                    <b>{'علی رضایی گزارش کار ثبت کرد'}</b>
                                                    <p>{'TK-2084 · گروه آریا'}</p>
                                                    <time>{'۳ دقیقه پیش'}</time>
                                                </div>
                                            </div>
                                            <div className={'event'}>
                                                <i className={'dot'} style={{ background: '#16a6b5' }}></i>
                                                <div>
                                                    <b>{'جلسه ریموت پایان یافت'}</b>
                                                    <p>{'Accounting-PC · پارس تجارت'}</p>
                                                    <time>{'۱۲ دقیقه پیش'}</time>
                                                </div>
                                            </div>
                                            <div className={'event'}>
                                                <i className={'dot'} style={{ background: '#f39a38' }}></i>
                                                <div>
                                                    <b>{'تیکت جدید دریافت شد'}</b>
                                                    <p>{'TK-2085 · نگین صنعت'}</p>
                                                    <time>{'۲۸ دقیقه پیش'}</time>
                                                </div>
                                            </div>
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
                                        <p>
                                            <span className={'online'}></span>
                                            {'۲ کارشناس آماده پاسخ‌گویی'}
                                        </p>
                                    </div>
                                    <button
                                        className={'btn soft'}
                                        onClick={() => {
                                            startCall();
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
                                        <p>{'۳ جلسه فعال · ۲۱ دستگاه آنلاین'}</p>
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
                                    <h1>{'مدیریت تیکت‌ها'}</h1>
                                    <p>{'صف واحد درخواست‌ها، ارجاع، اولویت و پیگیری SLA.'}</p>
                                </div>
                                <button
                                    className={'btn primary'}
                                    onClick={() => {
                                        openNewTicket();
                                    }}
                                >
                                    {'＋ تیکت جدید'}
                                </button>
                            </div>
                            <div className={'panel'}>
                                <div className={'tabletools'}>
                                    <input className={'input'} placeholder={'جست‌وجوی شناسه یا موضوع'} />
                                    <select className={'select'}>
                                        <option>{'همه مشتریان'}</option>
                                        <option>{'گروه آریا'}</option>
                                    </select>
                                    <select className={'select'}>
                                        <option>{'همه وضعیت‌ها'}</option>
                                        <option>{'جدید'}</option>
                                        <option>{'در حال انجام'}</option>
                                    </select>
                                    <select className={'select'}>
                                        <option>{'همه اولویت‌ها'}</option>
                                        <option>{'بحرانی'}</option>
                                    </select>
                                </div>
                                <div className={'tablewrap'}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{'شناسه'}</th>
                                                <th>{'موضوع'}</th>
                                                <th>{'مشتری'}</th>
                                                <th>{'دسته'}</th>
                                                <th>{'اولویت'}</th>
                                                <th>{'مسئول'}</th>
                                                <th>{'وضعیت'}</th>
                                                <th>{'SLA'}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr
                                                onClick={() => {
                                                    ticketDetail();
                                                }}
                                            >
                                                <td className={'id'}>{'TK-2084'}</td>
                                                <td>{'اختلال ارتباط شعبه مرکزی'}</td>
                                                <td>{'گروه آریا'}</td>
                                                <td>{'شبکه'}</td>
                                                <td>
                                                    <span className={'pill red'}>{'بحرانی'}</span>
                                                </td>
                                                <td>{'علی رضایی'}</td>
                                                <td>
                                                    <span className={'pill blue'}>{'در حال بررسی'}</span>
                                                </td>
                                                <td style={{ color: '#d95761' }}>{'۴۲ دقیقه'}</td>
                                            </tr>
                                            <tr
                                                onClick={() => {
                                                    ticketDetail();
                                                }}
                                            >
                                                <td className={'id'}>{'TK-2083'}</td>
                                                <td>{'عدم دسترسی به فایل سرور'}</td>
                                                <td>{'پارس تجارت'}</td>
                                                <td>{'سرور'}</td>
                                                <td>
                                                    <span className={'pill orange'}>{'بالا'}</span>
                                                </td>
                                                <td>{'سارا محمدی'}</td>
                                                <td>
                                                    <span className={'pill gray'}>{'در انتظار مشتری'}</span>
                                                </td>
                                                <td>{'۲ ساعت'}</td>
                                            </tr>
                                            <tr
                                                onClick={() => {
                                                    ticketDetail();
                                                }}
                                            >
                                                <td className={'id'}>{'TK-2081'}</td>
                                                <td>{'نصب نرم‌افزار حسابداری'}</td>
                                                <td>{'آتیه‌سازان'}</td>
                                                <td>{'نرم‌افزار'}</td>
                                                <td>
                                                    <span className={'pill blue'}>{'متوسط'}</span>
                                                </td>
                                                <td>{'محمد کریمی'}</td>
                                                <td>
                                                    <span className={'pill blue'}>{'تخصیص‌یافته'}</span>
                                                </td>
                                                <td>{'۶ ساعت'}</td>
                                            </tr>
                                            <tr
                                                onClick={() => {
                                                    ticketDetail();
                                                }}
                                            >
                                                <td className={'id'}>{'TK-2079'}</td>
                                                <td>{'قطعی تلفن‌های داخلی'}</td>
                                                <td>{'نگین صنعت'}</td>
                                                <td>{'VoIP'}</td>
                                                <td>
                                                    <span className={'pill orange'}>{'بالا'}</span>
                                                </td>
                                                <td>{'تیم شبکه'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'در حال انجام'}</span>
                                                </td>
                                                <td>{'۳ ساعت'}</td>
                                            </tr>
                                            <tr
                                                onClick={() => {
                                                    ticketDetail();
                                                }}
                                            >
                                                <td className={'id'}>{'TK-2077'}</td>
                                                <td>{'ایجاد حساب کاربری جدید'}</td>
                                                <td>{'گروه آریا'}</td>
                                                <td>{'دسترسی'}</td>
                                                <td>
                                                    <span className={'pill gray'}>{'عادی'}</span>
                                                </td>
                                                <td>{'—'}</td>
                                                <td>
                                                    <span className={'pill gray'}>{'جدید'}</span>
                                                </td>
                                                <td>{'۱ روز'}</td>
                                            </tr>
                                        </tbody>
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
                                    className={'btn primary'}
                                    onClick={() => {
                                        toast('فرم ایجاد مشتری در نسخه متصل به Backend فعال می‌شود.');
                                    }}
                                >
                                    {'＋ افزودن مشتری'}
                                </button>
                            </div>
                            <div className={'metrics'}>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'مشتریان فعال'}</div>
                                    <strong>{'۲۸'}</strong>
                                    <span className={'trend'}>{'۳ مشتری جدید این ماه'}</span>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'شعب تحت پوشش'}</div>
                                    <strong>{'۶۴'}</strong>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'قراردادهای فعال'}</div>
                                    <strong>{'۲۴'}</strong>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'درخواست‌های این ماه'}</div>
                                    <strong>{'۳۱۲'}</strong>
                                </div>
                            </div>
                            <div className={'panel'}>
                                <div className={'tabletools'}>
                                    <input className={'input'} placeholder={'نام شرکت یا شناسه'} />
                                    <select className={'select'}>
                                        <option>{'همه وضعیت‌ها'}</option>
                                        <option>{'فعال'}</option>
                                        <option>{'تعلیق'}</option>
                                    </select>
                                </div>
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
                                        <tbody>
                                            <tr
                                                onClick={() => {
                                                    customerDetail();
                                                }}
                                            >
                                                <td>
                                                    <b>{'گروه آریا'}</b>
                                                    <span className={'sub'}>{'arya.example · صنعت و بازرگانی'}</span>
                                                </td>
                                                <td>{'CUS-0018'}</td>
                                                <td>{'مریم احمدی'}</td>
                                                <td>{'۴'}</td>
                                                <td>{'۱۲۸'}</td>
                                                <td>{'۸'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'فعال'}</span>
                                                </td>
                                            </tr>
                                            <tr
                                                onClick={() => {
                                                    customerDetail();
                                                }}
                                            >
                                                <td>
                                                    <b>{'پارس تجارت'}</b>
                                                    <span className={'sub'}>{'pars.example · بازرگانی'}</span>
                                                </td>
                                                <td>{'CUS-0019'}</td>
                                                <td>{'رضا کریمی'}</td>
                                                <td>{'۲'}</td>
                                                <td>{'۷۶'}</td>
                                                <td>{'۵'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'فعال'}</span>
                                                </td>
                                            </tr>
                                            <tr
                                                onClick={() => {
                                                    customerDetail();
                                                }}
                                            >
                                                <td>
                                                    <b>{'آتیه‌سازان'}</b>
                                                    <span className={'sub'}>{'atieh.example · خدماتی'}</span>
                                                </td>
                                                <td>{'CUS-0020'}</td>
                                                <td>{'نگار موسوی'}</td>
                                                <td>{'۱'}</td>
                                                <td>{'۳۹'}</td>
                                                <td>{'۳'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'فعال'}</span>
                                                </td>
                                            </tr>
                                        </tbody>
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
                                    className={'btn primary'}
                                    onClick={() => {
                                        toast('فرم دعوت کارشناس در نسخه عملیاتی متصل می‌شود.');
                                    }}
                                >
                                    {'＋ دعوت کارشناس'}
                                </button>
                            </div>
                            <div className={'sectiongrid'}>
                                <div className={'panel info'}>
                                    <small>
                                        <span className={'online'}></span>
                                        {'در دسترس'}
                                    </small>
                                    <strong>{'علی رضایی'}</strong>
                                    <p>
                                        {'تیم شبکه و زیرساخت'}
                                        <br />
                                        {'مهارت: Routing, Firewall, VPN'}
                                        <br />
                                        {'تیکت‌های فعال: ۴ · امروز: ۷'}
                                    </p>
                                </div>
                                <div className={'panel info'}>
                                    <small>
                                        <span className={'online'}></span>
                                        {'در دسترس'}
                                    </small>
                                    <strong>{'سارا محمدی'}</strong>
                                    <p>
                                        {'تیم سرور'}
                                        <br />
                                        {'مهارت: Windows Server, VMware'}
                                        <br />
                                        {'تیکت‌های فعال: ۳ · امروز: ۵'}
                                    </p>
                                </div>
                                <div className={'panel info'}>
                                    <small style={{ color: '#c27d27' }}>{'● مشغول'}</small>
                                    <strong>{'محمد کریمی'}</strong>
                                    <p>
                                        {'تیم پشتیبانی کاربران'}
                                        <br />
                                        {'مهارت: Windows, Office, Endpoint'}
                                        <br />
                                        {'تیکت‌های فعال: ۶ · امروز: ۸'}
                                    </p>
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
                                    className={'btn primary'}
                                    onClick={() => {
                                        toast('فرم ثبت تجهیز جدید در نسخه عملیاتی فعال می‌شود.');
                                    }}
                                >
                                    {'＋ ثبت تجهیز'}
                                </button>
                            </div>
                            <div className={'panel'}>
                                <div className={'tabletools'}>
                                    <input className={'input'} placeholder={'نام یا شماره سریال'} />
                                    <select className={'select'}>
                                        <option>{'همه مشتریان'}</option>
                                    </select>
                                    <select className={'select'}>
                                        <option>{'همه انواع'}</option>
                                        <option>{'Server'}</option>
                                        <option>{'Workstation'}</option>
                                        <option>{'Network'}</option>
                                    </select>
                                </div>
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
                                        <tbody>
                                            <tr
                                                onClick={() => {
                                                    deviceDetail();
                                                }}
                                            >
                                                <td>
                                                    <b>{'SRV-AD-01'}</b>
                                                    <span className={'sub'}>{'SN: DELL-8K21-91'}</span>
                                                </td>
                                                <td>{'گروه آریا · دفتر مرکزی'}</td>
                                                <td>{'سرور'}</td>
                                                <td>{'Windows Server 2022'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'نصب‌شده'}</span>
                                                </td>
                                                <td>{'۲ دقیقه پیش'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'آنلاین'}</span>
                                                </td>
                                            </tr>
                                            <tr
                                                onClick={() => {
                                                    deviceDetail();
                                                }}
                                            >
                                                <td>
                                                    <b>{'Accounting-PC'}</b>
                                                    <span className={'sub'}>{'SN: HP-55A1-20'}</span>
                                                </td>
                                                <td>{'پارس تجارت · مالی'}</td>
                                                <td>{'Workstation'}</td>
                                                <td>{'Windows 11'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'نصب‌شده'}</span>
                                                </td>
                                                <td>{'۵ دقیقه پیش'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'آنلاین'}</span>
                                                </td>
                                            </tr>
                                            <tr
                                                onClick={() => {
                                                    deviceDetail();
                                                }}
                                            >
                                                <td>
                                                    <b>{'SW-Core-01'}</b>
                                                    <span className={'sub'}>{'مدل: Cisco Catalyst'}</span>
                                                </td>
                                                <td>{'نگین صنعت · اتاق سرور'}</td>
                                                <td>{'Switch'}</td>
                                                <td>{'Network OS'}</td>
                                                <td>
                                                    <span className={'pill gray'}>{'بدون Agent'}</span>
                                                </td>
                                                <td>{'۳ ساعت پیش'}</td>
                                                <td>
                                                    <span className={'pill orange'}>{'هشدار'}</span>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        <div className={page === 'phone' ? 'page active' : 'page'} id={'phone'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'تلفن تحت وب'}</h1>
                                    <p>
                                        {'Softphone مرورگری برای تماس ورودی و خروجی؛ متصل‌سازی به SIP/PBX در فاز فنی.'}
                                    </p>
                                </div>
                                <span className={'pill green'}>{'رابط آماده اتصال'}</span>
                            </div>
                            <div className={'sectiongrid'}>
                                <div className={'panel info'}>
                                    <small>{'داخلی کارشناس'}</small>
                                    <strong>{'۱۰۱ · مرکز پشتیبانی'}</strong>
                                    <p>
                                        {'وضعیت نمونه: آماده'}
                                        <br />
                                        {'پروتکل موردنظر: WebRTC + SIP over WSS'}
                                    </p>
                                    <button
                                        className={'btn primary'}
                                        style={{ marginTop: '12px' }}
                                        onClick={() => {
                                            startCall();
                                        }}
                                    >
                                        {'باز کردن شماره‌گیر'}
                                    </button>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'صف تماس ورودی'}</small>
                                    <strong>{'۲ تماس در انتظار'}</strong>
                                    <p>
                                        {'گروه پشتیبانی سطح یک'}
                                        <br />
                                        {'میانگین انتظار نمونه: ۰۰:۴۵'}
                                    </p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'تماس‌های امروز'}</small>
                                    <strong>{'۳۷ تماس'}</strong>
                                    <p>
                                        {'پاسخ‌داده‌شده: ۳۳'}
                                        <br />
                                        {'از دست‌رفته: ۴'}
                                    </p>
                                </div>
                            </div>
                            <div className={'panel'} style={{ marginTop: '14px' }}>
                                <div className={'panelhead'}>
                                    <h2>{'آخرین تماس‌ها'}</h2>
                                </div>
                                <div className={'tablewrap'}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{'زمان'}</th>
                                                <th>{'شماره / مشتری'}</th>
                                                <th>{'کارشناس'}</th>
                                                <th>{'مدت'}</th>
                                                <th>{'تیکت مرتبط'}</th>
                                                <th>{'نتیجه'}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td>{'۱۰:۴۲'}</td>
                                                <td>{'گروه آریا'}</td>
                                                <td>{'علی رضایی'}</td>
                                                <td>{'۰۸:۲۱'}</td>
                                                <td>{'TK-2084'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'پاسخ داده شد'}</span>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td>{'۱۰:۱۵'}</td>
                                                <td>{'پارس تجارت'}</td>
                                                <td>{'سارا محمدی'}</td>
                                                <td>{'۰۴:۰۳'}</td>
                                                <td>{'TK-2083'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'پاسخ داده شد'}</span>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        <div className={page === 'remote' ? 'page active' : 'page'} id={'remote'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'مرکز پشتیبانی ریموت'}</h1>
                                    <p>{'جلسات کنترل از راه دور با رضایت کاربر یا سیاست دسترسی از پیش‌مجاز مشتری.'}</p>
                                </div>
                                <button
                                    className={'btn primary'}
                                    onClick={() => {
                                        remoteSession();
                                    }}
                                >
                                    {'＋ شروع جلسه'}
                                </button>
                            </div>
                            <div className={'metrics'}>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'دستگاه‌های آنلاین'}</div>
                                    <strong>{'۲۱'}</strong>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'جلسات فعال'}</div>
                                    <strong>{'۰۳'}</strong>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'در انتظار تأیید'}</div>
                                    <strong>{'۰۲'}</strong>
                                </div>
                                <div className={'metric'}>
                                    <div className={'metrichead'}>{'Agentهای نیازمند بروزرسانی'}</div>
                                    <strong>{'۰۱'}</strong>
                                </div>
                            </div>
                            <div className={'panel'}>
                                <div className={'panelhead'}>
                                    <h2>{'دستگاه‌های آماده اتصال'}</h2>
                                    <span className={'pill green'}>{'۳ دستگاه نمونه آنلاین'}</span>
                                </div>
                                <div className={'tablewrap'}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{'دستگاه'}</th>
                                                <th>{'مشتری'}</th>
                                                <th>{'سیستم‌عامل'}</th>
                                                <th>{'نوع دسترسی'}</th>
                                                <th>{'Agent'}</th>
                                                <th>{'وضعیت'}</th>
                                                <th>{'عملیات'}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td>
                                                    <b>{'Accounting-PC'}</b>
                                                </td>
                                                <td>{'پارس تجارت'}</td>
                                                <td>{'Windows 11'}</td>
                                                <td>{'Attended / Unattended'}</td>
                                                <td>{'v1.4.2'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'آنلاین'}</span>
                                                </td>
                                                <td>
                                                    <button
                                                        className={'btn soft'}
                                                        onClick={() => {
                                                            remoteSession();
                                                        }}
                                                    >
                                                        {'اتصال'}
                                                    </button>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td>
                                                    <b>{'SRV-AD-01'}</b>
                                                </td>
                                                <td>{'گروه آریا'}</td>
                                                <td>{'Windows Server 2022'}</td>
                                                <td>{'Unattended مجاز'}</td>
                                                <td>{'v1.4.2'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'آنلاین'}</span>
                                                </td>
                                                <td>
                                                    <button
                                                        className={'btn soft'}
                                                        onClick={() => {
                                                            remoteSession();
                                                        }}
                                                    >
                                                        {'اتصال'}
                                                    </button>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td>
                                                    <b>{'Reception-PC'}</b>
                                                </td>
                                                <td>{'آتیه‌سازان'}</td>
                                                <td>{'Windows 10'}</td>
                                                <td>{'فقط با تأیید'}</td>
                                                <td>{'v1.3.8'}</td>
                                                <td>
                                                    <span className={'pill orange'}>{'نیازمند تأیید'}</span>
                                                </td>
                                                <td>
                                                    <button
                                                        className={'btn soft'}
                                                        onClick={() => {
                                                            remoteSession();
                                                        }}
                                                    >
                                                        {'درخواست اجازه'}
                                                    </button>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <p className={'note'}>
                                {
                                    'جلسه واقعی فقط پس از احراز هویت کارشناس، کنترل مجوز سازمانی، ثبت رویداد و دریافت رضایت لازم برقرار می‌شود. این محیط فعلاً شبیه‌سازی است.'
                                }
                            </p>
                        </div>
                        {'\n'}
                        <div className={page === 'chat' ? 'page active' : 'page'} id={'chat'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'گفت‌وگوها'}</h1>
                                    <p>{'مکالمات مشتریان در کنار تیکت و سوابق تماس.'}</p>
                                </div>
                            </div>
                            <div className={'sectiongrid'}>
                                <div className={'panel info'}>
                                    <small>{'گروه آریا · پشتیبانی شبکه'}</small>
                                    <strong>{'درخواست وضعیت اختلال شعبه'}</strong>
                                    <p>
                                        {'آخرین پیام: لطفاً وضعیت اتصال VPN را بررسی کنید.'}
                                        <br />
                                        {'مرتبط با TK-2084'}
                                    </p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'پارس تجارت · پشتیبانی سرور'}</small>
                                    <strong>{'دسترسی فایل سرور'}</strong>
                                    <p>
                                        {'آخرین پیام: دسترسی کاربر مالی بازیابی شد؟'}
                                        <br />
                                        {'مرتبط با TK-2083'}
                                    </p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'نگین صنعت · VoIP'}</small>
                                    <strong>{'کیفیت تماس داخلی‌ها'}</strong>
                                    <p>
                                        {'آخرین پیام: نمونه تماس برای بررسی ارسال شد.'}
                                        <br />
                                        {'مرتبط با TK-2079'}
                                    </p>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        <div className={page === 'contracts' ? 'page active' : 'page'} id={'contracts'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'قراردادها و SLA'}</h1>
                                    <p>{'سطح خدمات، ساعات پوشش، زمان پاسخ و زمان هدف رفع مشکل.'}</p>
                                </div>
                                <button
                                    className={'btn primary'}
                                    onClick={() => {
                                        toast('فرم قرارداد جدید در نسخه عملیاتی فعال می‌شود.');
                                    }}
                                >
                                    {'＋ قرارداد جدید'}
                                </button>
                            </div>
                            <div className={'panel'}>
                                <div className={'tablewrap'}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{'مشتری'}</th>
                                                <th>{'پلن خدمات'}</th>
                                                <th>{'پوشش'}</th>
                                                <th>{'پاسخ اولیه P1'}</th>
                                                <th>{'هدف حل P1'}</th>
                                                <th>{'اعتبار'}</th>
                                                <th>{'وضعیت'}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td>{'گروه آریا'}</td>
                                                <td>{'Enterprise'}</td>
                                                <td>{'۲۴×۷'}</td>
                                                <td>{'۱۵ دقیقه'}</td>
                                                <td>{'۴ ساعت'}</td>
                                                <td>{'تا ۱۴۰۶/۰۶/۳۱'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'فعال'}</span>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td>{'پارس تجارت'}</td>
                                                <td>{'Business'}</td>
                                                <td>{'شنبه تا پنجشنبه'}</td>
                                                <td>{'۱ ساعت'}</td>
                                                <td>{'۸ ساعت'}</td>
                                                <td>{'تا ۱۴۰۶/۰۳/۳۱'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'فعال'}</span>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td>{'آتیه‌سازان'}</td>
                                                <td>{'Basic'}</td>
                                                <td>{'ساعات اداری'}</td>
                                                <td>{'۴ ساعت'}</td>
                                                <td>{'۲۴ ساعت'}</td>
                                                <td>{'تا ۱۴۰۵/۱۲/۲۹'}</td>
                                                <td>
                                                    <span className={'pill orange'}>{'نزدیک تمدید'}</span>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <p className={'note'}>
                                {
                                    'زمان‌های SLA باید بر اساس قرارداد واقعی، تقویم کاری، تعطیلات، منطقه زمانی و وضعیت‌های متوقف‌کننده ساعت محاسبه شوند.'
                                }
                            </p>
                        </div>
                        {'\n'}
                        <div className={page === 'field' ? 'page active' : 'page'} id={'field'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'اعزام و خدمات حضوری'}</h1>
                                    <p>{'زمان‌بندی مأموریت، تخصیص تکنسین و ثبت گزارش حضور در محل.'}</p>
                                </div>
                                <button
                                    className={'btn primary'}
                                    onClick={() => {
                                        toast('فرم مأموریت جدید در نسخه عملیاتی فعال می‌شود.');
                                    }}
                                >
                                    {'＋ مأموریت جدید'}
                                </button>
                            </div>
                            <div className={'sectiongrid'}>
                                <div className={'panel info'}>
                                    <small>{'امروز · برنامه‌ریزی‌شده'}</small>
                                    <strong>{'۰۴ مأموریت'}</strong>
                                    <p>
                                        {'۲ مأموریت در حال انجام'}
                                        <br />
                                        {'۱ مأموریت در مسیر'}
                                        <br />
                                        {'۱ مأموریت برنامه‌ریزی‌شده'}
                                    </p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'گزارش‌های در انتظار'}</small>
                                    <strong>{'۰۲ گزارش'}</strong>
                                    <p>{'تأیید مدیر عملیات موردنیاز است.'}</p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'میانگین زمان حضور'}</small>
                                    <strong>{'۱:۳۵ ساعت'}</strong>
                                    <p>{'بر اساس نمونه داده‌های نمایشی'}</p>
                                </div>
                            </div>
                            <div className={'panel'} style={{ marginTop: '14px' }}>
                                <div className={'tablewrap'}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{'مأموریت'}</th>
                                                <th>{'مشتری / محل'}</th>
                                                <th>{'تکنسین'}</th>
                                                <th>{'زمان'}</th>
                                                <th>{'وضعیت'}</th>
                                                <th>{'تیکت'}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td>{'FS-104'}</td>
                                                <td>{'گروه آریا · دفتر مرکزی'}</td>
                                                <td>{'علی رضایی'}</td>
                                                <td>{'۱۱:۰۰'}</td>
                                                <td>
                                                    <span className={'pill orange'}>{'در مسیر'}</span>
                                                </td>
                                                <td>{'TK-2084'}</td>
                                            </tr>
                                            <tr>
                                                <td>{'FS-103'}</td>
                                                <td>{'پارس تجارت · شعبه ۲'}</td>
                                                <td>{'محمد کریمی'}</td>
                                                <td>{'۰۹:۳۰'}</td>
                                                <td>
                                                    <span className={'pill green'}>{'در حال انجام'}</span>
                                                </td>
                                                <td>{'TK-2069'}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                        <div className={page === 'reports' ? 'page active' : 'page'} id={'reports'}>
                            <div className={'pagehead'}>
                                <div>
                                    <h1>{'گزارش‌های مدیریتی'}</h1>
                                    <p>{'عملکرد تیم، کیفیت خدمات و سلامت قراردادها.'}</p>
                                </div>
                                <button
                                    className={'btn secondary'}
                                    onClick={() => {
                                        toast('خروجی CSV/PDF پس از اتصال به داده واقعی فعال می‌شود.');
                                    }}
                                >
                                    {'خروجی گزارش'}
                                </button>
                            </div>
                            <div className={'sectiongrid'}>
                                <div className={'panel info'}>
                                    <small>{'نرخ حل در اولین تماس'}</small>
                                    <strong>{'۶۸٪'}</strong>
                                    <p>{'First Contact Resolution'}</p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'میانگین زمان حل'}</small>
                                    <strong>{'۳:۲۴ ساعت'}</strong>
                                    <p>{'Mean Time To Resolution'}</p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'رضایت مشتری'}</small>
                                    <strong>{'۴.۶ / ۵'}</strong>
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
                                <div className={'panel info'}>
                                    <small>{'سازمان'}</small>
                                    <strong>{'هویت طلوع تکنولوژی'}</strong>
                                    <p>{'لوگوی رسمی، رنگ‌های سازمانی سرمه‌ای و نارنجی، زبان و دامنه پورتال مشتری.'}</p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'امنیت'}</small>
                                    <strong>{'نقش‌ها و دسترسی‌ها'}</strong>
                                    <p>{'RBAC، MFA، نشست‌ها، سیاست رمز عبور و ثبت رویداد.'}</p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'ارتباطات'}</small>
                                    <strong>{'تلفن و ریموت'}</strong>
                                    <p>{'تنظیم اتصال SIP/PBX، WebRTC، Remote Gateway و Agentها.'}</p>
                                </div>
                                <div className={'panel info'}>
                                    <small>{'چندمشتری'}</small>
                                    <strong>{'سیاست‌های جداسازی'}</strong>
                                    <p>{'Tenant isolation، دامنه‌ها و تنظیمات اختصاصی مشتریان.'}</p>
                                </div>
                            </div>
                        </div>
                        {'\n'}
                    </section>
                </main>
            </div>
            {'\n'}
            <div className={'modalback' + (dialog ? ' show' : '')} id={'modal'}>
                <div className={'modal'}>
                    <div className={'modalhead'}>
                        <h3 id={'modtitle'}>{dialog?.title}</h3>
                        <button
                            className={'close'}
                            onClick={() => {
                                hideModal();
                            }}
                        >
                            {'×'}
                        </button>
                    </div>
                    <div className={'modalbody'} id={'modbody'}>
                        {dialog?.body}
                    </div>
                </div>
            </div>
            {'\n'}
            <div className={'callpanel' + (call ? ' show' : '')} id={'call'}>
                <div className={'calltop'}>
                    <span>{'تلفن تحت وب · داخلی ۱۰۱'}</span>
                    <button
                        className={'close'}
                        onClick={() => {
                            endCall();
                        }}
                    >
                        {'×'}
                    </button>
                </div>
                <div className={'callname'}>
                    <div className={'avatar'} style={{ margin: 'auto auto 10px', width: '50px', height: '50px' }}>
                        {'آ'}
                    </div>
                    <b>{'شماره‌گیر آزمایشی'}</b>
                    <small>{'آماده اتصال · WebRTC در فاز پیاده‌سازی'}</small>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                    <input className={'input'} style={{ flex: '1', minWidth: '0' }} placeholder={'شماره یا داخلی'} />
                    <button
                        className={'btn primary'}
                        onClick={() => {
                            toast('شماره‌گیر نمونه است و تماس واقعی برقرار نمی‌کند.');
                        }}
                    >
                        {'تماس'}
                    </button>
                </div>
                <div className={'callcontrols'} style={{ marginTop: '12px' }}>
                    <button style={{ background: '#344963', color: 'white' }}>{'⌕'}</button>
                    <button style={{ background: '#344963', color: 'white' }}>{'Ⅱ'}</button>
                    <button
                        className={'hang'}
                        onClick={() => {
                            endCall();
                        }}
                    >
                        {'☎'}
                    </button>
                </div>
            </div>
            {'\n'}
            <div
                id={'toast'}
                style={{
                    position: 'fixed',
                    bottom: '18px',
                    right: '50%',
                    transform: 'translateX(50%)',
                    background: '#17243a',
                    color: '#fff',
                    padding: '10px 16px',
                    borderRadius: '9px',
                    fontSize: '11px',
                    zIndex: '50',
                    display: message ? 'block' : 'none',
                }}
            >
                {message}
            </div>
            {'\n'}
        </>
    );
}

