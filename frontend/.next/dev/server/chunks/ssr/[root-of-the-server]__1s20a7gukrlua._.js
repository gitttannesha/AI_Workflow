module.exports=[(()=>{"use strict";return["[project]/frontend/src/lib/api.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "USE_MOCK",
    ()=>USE_MOCK,
    "api",
    ()=>api
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$http$2d$api$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/http-api.ts [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$mock$2d$api$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/mock-api.ts [app-ssr] (ecmascript)");
;
;
const USE_MOCK = ("TURBOPACK compile-time value", "true") !== 'false';
const api = ("TURBOPACK compile-time truthy", 1) ? __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$mock$2d$api$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["mockApi"] : "TURBOPACK unreachable";
}),"[project]/frontend/src/lib/auth.tsx [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "AuthProvider",
    ()=>AuthProvider,
    "useAuth",
    ()=>useAuth
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$api$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/api.ts [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$http$2d$api$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/http-api.ts [app-ssr] (ecmascript)");
'use client';
;
;
;
;
const USER_KEY = 'leadflow-user';
const AuthContext = /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["createContext"])(null);
function AuthProvider({ children }) {
    const [user, setUser] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(null);
    const [ready, setReady] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(false);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useEffect"])(()=>{
        // Reading localStorage must happen after mount (static export has no browser at build time).
        try {
            const saved = window.localStorage.getItem(USER_KEY);
            // eslint-disable-next-line react-hooks/set-state-in-effect
            if (saved) setUser(JSON.parse(saved));
        } catch  {
        // ignore corrupted data
        }
        setReady(true);
    }, []);
    const finish = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useCallback"])((result)=>{
        window.localStorage.setItem(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$http$2d$api$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["TOKEN_KEY"], result.token);
        window.localStorage.setItem(USER_KEY, JSON.stringify(result.user));
        setUser(result.user);
    }, []);
    const value = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useMemo"])(()=>({
            user,
            ready,
            login: async (email, password)=>finish(await __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$api$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["api"].login(email, password)),
            register: async (name, email, password)=>finish(await __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$api$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["api"].register(name, email, password)),
            logout: ()=>{
                window.localStorage.removeItem(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$http$2d$api$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["TOKEN_KEY"]);
                window.localStorage.removeItem(USER_KEY);
                setUser(null);
            }
        }), [
        user,
        ready,
        finish
    ]);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(AuthContext.Provider, {
        value: value,
        children: children
    }, void 0, false, {
        fileName: "[project]/frontend/src/lib/auth.tsx",
        lineNumber: 58,
        columnNumber: 10
    }, this);
}
function useAuth() {
    const ctx = (0, __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useContext"])(AuthContext);
    if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
    return ctx;
}
}),"[project]/frontend/src/lib/http-api.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "TOKEN_KEY",
    ()=>TOKEN_KEY,
    "httpApi",
    ()=>httpApi
]);
// Real API client for the Node service (built in Phase 3).
// Endpoint paths below are the contract the Node API should implement.
const BASE = (("TURBOPACK compile-time value", "http://localhost:4000") ?? 'http://localhost:4000').replace(/\/$/, '');
const TOKEN_KEY = 'leadflow-token';
async function request(path, init = {}) {
    const token = ("TURBOPACK compile-time truthy", 1) ? null : "TURBOPACK unreachable";
    let res;
    try {
        res = await fetch(`${BASE}${path}`, {
            ...init,
            headers: {
                'Content-Type': 'application/json',
                ...("TURBOPACK compile-time falsy", 0) ? "TURBOPACK unreachable" : {},
                ...init.headers
            }
        });
    } catch  {
        throw new Error('Cannot reach the server. Check that the API is running.');
    }
    if (res.status === 404) return null;
    if (!res.ok) {
        const body = await res.json().catch(()=>null);
        throw new Error(body?.error ?? `Request failed (${res.status}).`);
    }
    return await res.json();
}
const json = (data)=>({
        method: 'POST',
        body: JSON.stringify(data)
    });
const httpApi = {
    login: (email, password)=>request('/auth/login', json({
            email,
            password
        })),
    register: (name, email, password)=>request('/auth/register', json({
            name,
            email,
            password
        })),
    listLeads: ({ status, q })=>{
        const params = new URLSearchParams();
        if (status && status !== 'all') params.set('status', status);
        if (q) params.set('q', q);
        return request(`/leads?${params.toString()}`);
    },
    getLead: (id)=>request(`/leads/${encodeURIComponent(id)}`),
    saveDraft: (id, data)=>request(`/followups/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify(data)
        }),
    approveDraft: (id)=>request(`/followups/${encodeURIComponent(id)}/approve`, {
            method: 'POST'
        }),
    regenerateDraft: (id)=>request(`/followups/${encodeURIComponent(id)}/regenerate`, {
            method: 'POST'
        }),
    importLeads: (rows)=>request('/leads/import', json({
            rows
        })),
    getCampaign: ()=>request('/campaign'),
    updateCampaign: (data)=>request('/campaign', {
            method: 'PUT',
            body: JSON.stringify(data)
        }),
    getStats: ()=>request('/stats')
};
}),"[project]/frontend/src/lib/mock-api.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "mockApi",
    ()=>mockApi,
    "resetMockData",
    ()=>resetMockData
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$status$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/frontend/src/lib/status.ts [app-ssr] (ecmascript)");
;
// In-browser fake backend. Data lives in localStorage so it survives refreshes.
// Swap for the real API with NEXT_PUBLIC_USE_MOCK=false (see lib/api.ts).
const STORAGE_KEY = 'leadflow-mock-v1';
const DAY = 86_400_000;
const wait = ()=>("TURBOPACK compile-time falsy", 0) ? "TURBOPACK unreachable" : new Promise((r)=>setTimeout(r, 120));
let counter = 0;
const uid = (prefix)=>`${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}`;
const ago = (days, hours = 0)=>new Date(Date.now() - days * DAY - hours * 3_600_000).toISOString();
const inFuture = (days)=>new Date(Date.now() + days * DAY).toISOString();
const TEMPLATES = [
    (first, company, from)=>({
            subject: `Quick idea for ${company}`,
            body: `Hi ${first},\n\nThanks for your interest. Teams like ${company} usually come to us when follow-ups start slipping through the cracks. We take that off your plate: every lead gets a timely, personal reply without anyone chasing it by hand.\n\nWould a 15-minute call this week work?\n\nBest,\n${from}`
        }),
    (first, company, from)=>({
            subject: `${first}, a short note about ${company}`,
            body: `Hi ${first},\n\nI saw you got in touch and wanted to follow up properly. If it helps, I can show you how a small team set up automatic follow-ups in an afternoon and stopped losing leads after the first email.\n\nTell me a day that suits you and I will send a calendar invite.\n\nThanks,\n${from}`
        }),
    (first, company, from)=>({
            subject: `Next step for ${company}?`,
            body: `Hi ${first},\n\nA quick check-in. Is getting faster, more consistent follow-ups something ${company} wants to fix this quarter? If yes, I can share a two-minute walkthrough.\n\nRegards,\n${from}`
        })
];
function makeDraft(lead, from, variant) {
    const first = lead.name.trim().split(/\s+/)[0];
    return TEMPLATES[variant % TEMPLATES.length](first, lead.company ?? 'your team', from);
}
function seed() {
    const campaign = {
        id: 'camp_1',
        name: 'Demo campaign',
        tone: 'friendly',
        fromName: 'Demo Team',
        day3DelayHours: 72,
        day7DelayHours: 168
    };
    const people = [
        {
            name: 'Priya Sharma',
            company: 'BrightPath Logistics',
            source: 'form',
            score: null,
            steps: [
                [
                    'new',
                    0
                ]
            ]
        },
        {
            name: 'Rahul Mehta',
            company: 'Nova Retail',
            source: 'csv',
            score: 74,
            steps: [
                [
                    'new',
                    1
                ],
                [
                    'drafted',
                    1
                ],
                [
                    'awaiting_approval',
                    1
                ]
            ],
            pendingSeq: 0
        },
        {
            name: 'Daniel Okafor',
            company: 'Kestrel Health',
            source: 'form',
            score: 88,
            steps: [
                [
                    'new',
                    0
                ],
                [
                    'drafted',
                    0
                ],
                [
                    'awaiting_approval',
                    0
                ]
            ],
            pendingSeq: 0
        },
        {
            name: 'Arjun Nair',
            company: 'Tidal Freight',
            source: 'form',
            score: 79,
            steps: [
                [
                    'new',
                    0
                ],
                [
                    'drafted',
                    0
                ]
            ],
            pendingSeq: 0
        },
        {
            name: 'Ana Costa',
            company: 'Orbit Studio',
            source: 'webhook',
            score: 68,
            steps: [
                [
                    'new',
                    2
                ],
                [
                    'drafted',
                    2
                ],
                [
                    'awaiting_approval',
                    2
                ],
                [
                    'contacted',
                    2,
                    'user',
                    'Draft approved'
                ]
            ],
            sent: [
                2
            ]
        },
        {
            name: 'Chloe Martin',
            company: 'Paperplane Co',
            source: 'form',
            score: 63,
            steps: [
                [
                    'new',
                    4
                ],
                [
                    'drafted',
                    4
                ],
                [
                    'awaiting_approval',
                    4
                ],
                [
                    'contacted',
                    4,
                    'user',
                    'Draft approved'
                ]
            ],
            sent: [
                4
            ],
            pendingSeq: 1
        },
        {
            name: 'Meera Iyer',
            company: 'Lumen Analytics',
            source: 'form',
            score: 91,
            steps: [
                [
                    'new',
                    6
                ],
                [
                    'drafted',
                    6
                ],
                [
                    'awaiting_approval',
                    6
                ],
                [
                    'contacted',
                    6,
                    'user',
                    'Draft approved'
                ],
                [
                    'replied_interested',
                    1,
                    'system',
                    'Reply classified as interested: wants a call next week'
                ]
            ],
            sent: [
                6,
                3
            ]
        },
        {
            name: 'Tom Becker',
            company: 'Alder & Finch',
            source: 'csv',
            score: 52,
            steps: [
                [
                    'new',
                    8
                ],
                [
                    'drafted',
                    8
                ],
                [
                    'awaiting_approval',
                    8
                ],
                [
                    'contacted',
                    8,
                    'user',
                    'Draft approved'
                ],
                [
                    'replied_not_now',
                    3,
                    'system',
                    'Reply classified as not now: revisit next quarter'
                ]
            ],
            sent: [
                8
            ]
        },
        {
            name: 'Sofia Rossi',
            company: 'Verde Foods',
            source: 'webhook',
            score: 40,
            steps: [
                [
                    'new',
                    9
                ],
                [
                    'drafted',
                    9
                ],
                [
                    'awaiting_approval',
                    9
                ],
                [
                    'contacted',
                    9,
                    'user',
                    'Draft approved'
                ],
                [
                    'unsubscribed',
                    7,
                    'system',
                    'Reply classified as unsubscribe'
                ]
            ],
            sent: [
                9
            ]
        },
        {
            name: 'Kenji Tanaka',
            company: 'Harbor Systems',
            source: 'csv',
            score: 85,
            steps: [
                [
                    'new',
                    12
                ],
                [
                    'drafted',
                    12
                ],
                [
                    'awaiting_approval',
                    12
                ],
                [
                    'contacted',
                    12,
                    'user',
                    'Draft approved'
                ],
                [
                    'replied_interested',
                    9,
                    'system',
                    'Reply classified as interested'
                ],
                [
                    'closed',
                    5,
                    'user',
                    'Deal won'
                ]
            ],
            sent: [
                12,
                9
            ]
        }
    ];
    const leads = [];
    const followUps = [];
    const history = [];
    people.forEach((p, i)=>{
        const id = `lead_${i + 1}`;
        const email = `${p.name.split(' ')[0].toLowerCase()}@${p.company.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '')}.example`;
        const last = p.steps[p.steps.length - 1];
        leads.push({
            id,
            name: p.name,
            email,
            company: p.company,
            source: p.source,
            status: last[0],
            score: p.score,
            campaignId: campaign.id,
            createdAt: ago(p.steps[0][1]),
            updatedAt: ago(last[1])
        });
        p.steps.forEach((s, j)=>{
            history.push({
                id: `hist_${i + 1}_${j}`,
                leadId: id,
                fromStatus: j === 0 ? null : p.steps[j - 1][0],
                toStatus: s[0],
                changedBy: s[2] ?? 'system',
                note: s[3] ?? (s[0] === 'new' ? 'Lead added' : s[0] === 'drafted' ? 'Score ' + p.score + ' and first draft written by AI' : s[0] === 'awaiting_approval' ? 'Waiting for your approval' : null),
                createdAt: ago(s[1], (p.steps.length - j) * 5 / 60)
            });
        });
        (p.sent ?? []).forEach((daysAgo, seq)=>{
            const d = makeDraft({
                name: p.name,
                company: p.company
            }, campaign.fromName, seq);
            followUps.push({
                id: `fu_${i + 1}_${seq}`,
                leadId: id,
                sequenceNumber: seq,
                subject: d.subject,
                body: d.body,
                rationale: null,
                status: 'sent',
                scheduledFor: null,
                sentAt: ago(daysAgo),
                createdAt: ago(daysAgo, 1)
            });
        });
        if (p.pendingSeq !== undefined) {
            const d = makeDraft({
                name: p.name,
                company: p.company
            }, campaign.fromName, p.pendingSeq + i);
            followUps.push({
                id: `fu_${i + 1}_${p.pendingSeq}`,
                leadId: id,
                sequenceNumber: p.pendingSeq,
                subject: d.subject,
                body: d.body,
                rationale: `${p.name.split(' ')[0]} asked about ${p.company}'s workflow, so the draft leads with follow-up time saved and keeps the ask small.`,
                status: 'draft',
                scheduledFor: p.pendingSeq === 0 ? null : inFuture(0),
                sentAt: null,
                createdAt: ago(0, 1)
            });
        }
    });
    return {
        leads,
        followUps,
        history,
        campaign
    };
}
function load() {
    if ("TURBOPACK compile-time truthy", 1) return seed();
    //TURBOPACK unreachable
    ;
    const fresh = undefined;
}
function save(store) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch  {
    // storage full or blocked: changes last until refresh
    }
}
function resetMockData() {
    if ("TURBOPACK compile-time falsy", 0) //TURBOPACK unreachable
    ;
}
function detail(store, id) {
    const lead = store.leads.find((l)=>l.id === id);
    if (!lead) return null;
    return {
        ...lead,
        followUps: store.followUps.filter((f)=>f.leadId === id).sort((a, b)=>a.sequenceNumber - b.sequenceNumber),
        history: store.history.filter((h)=>h.leadId === id).sort((a, b)=>a.createdAt.localeCompare(b.createdAt))
    };
}
function authFor(email, name) {
    const nice = name?.trim() || email.split('@')[0].replace(/[._-]+/g, ' ');
    return {
        token: 'mock-token',
        user: {
            id: 'user_1',
            email,
            name: nice.replace(/\b\w/g, (c)=>c.toUpperCase())
        }
    };
}
const mockApi = {
    async login (email, password) {
        await wait();
        if (!email.includes('@') || password.length < 6) {
            throw new Error('Check your email and password (6 or more characters).');
        }
        return authFor(email, email === 'demo@leadflow.dev' ? 'Demo User' : undefined);
    },
    async register (name, email, password) {
        await wait();
        if (!name.trim()) throw new Error('Enter your name.');
        if (!email.includes('@')) throw new Error('Enter a valid email address.');
        if (password.length < 6) throw new Error('Use a password with 6 or more characters.');
        return authFor(email, name);
    },
    async listLeads ({ status, q }) {
        await wait();
        const term = q?.trim().toLowerCase();
        return load().leads.filter((l)=>!status || status === 'all' || l.status === status).filter((l)=>!term || l.name.toLowerCase().includes(term) || l.email.toLowerCase().includes(term) || (l.company ?? '').toLowerCase().includes(term)).sort((a, b)=>b.createdAt.localeCompare(a.createdAt));
    },
    async getLead (id) {
        await wait();
        return detail(load(), id);
    },
    async saveDraft (followUpId, data) {
        await wait();
        const store = load();
        const fu = store.followUps.find((f)=>f.id === followUpId);
        if (!fu) throw new Error('Draft not found.');
        if (fu.status !== 'draft') throw new Error('This email was already sent and cannot be edited.');
        fu.subject = data.subject;
        fu.body = data.body;
        save(store);
        return fu;
    },
    async approveDraft (followUpId) {
        await wait();
        const store = load();
        const fu = store.followUps.find((f)=>f.id === followUpId);
        if (!fu) throw new Error('Draft not found.');
        if (fu.status !== 'draft') throw new Error('This email was already sent.');
        const lead = store.leads.find((l)=>l.id === fu.leadId);
        const now = new Date().toISOString();
        fu.status = 'sent';
        fu.sentAt = now;
        fu.scheduledFor = null;
        if (lead.status !== 'contacted') {
            store.history.push({
                id: uid('hist'),
                leadId: lead.id,
                fromStatus: lead.status,
                toStatus: 'contacted',
                changedBy: 'user',
                note: 'Draft approved and sent',
                createdAt: now
            });
            lead.status = 'contacted';
        } else {
            store.history.push({
                id: uid('hist'),
                leadId: lead.id,
                fromStatus: 'contacted',
                toStatus: 'contacted',
                changedBy: 'user',
                note: 'Follow-up approved and sent',
                createdAt: now
            });
        }
        lead.updatedAt = now;
        save(store);
        return detail(store, lead.id);
    },
    async regenerateDraft (followUpId) {
        await wait();
        const store = load();
        const fu = store.followUps.find((f)=>f.id === followUpId);
        if (!fu) throw new Error('Draft not found.');
        if (fu.status !== 'draft') throw new Error('This email was already sent.');
        const lead = store.leads.find((l)=>l.id === fu.leadId);
        const options = TEMPLATES.map((_, i)=>makeDraft(lead, store.campaign.fromName, i)).filter((d)=>d.subject !== fu.subject);
        const d = options[Math.floor(Math.random() * options.length)];
        fu.subject = d.subject;
        fu.body = d.body;
        save(store);
        return fu;
    },
    async importLeads (rows) {
        await wait();
        const store = load();
        const existing = new Set(store.leads.map((l)=>l.email.toLowerCase()));
        let added = 0;
        let skipped = 0;
        for (const row of rows){
            const email = row.email.toLowerCase();
            if (existing.has(email)) {
                skipped++;
                continue;
            }
            existing.add(email);
            const now = new Date().toISOString();
            const id = uid('lead');
            store.leads.push({
                id,
                name: row.name,
                email,
                company: row.company || null,
                source: 'csv',
                status: 'new',
                score: null,
                campaignId: store.campaign.id,
                createdAt: now,
                updatedAt: now
            });
            store.history.push({
                id: uid('hist'),
                leadId: id,
                fromStatus: null,
                toStatus: 'new',
                changedBy: 'system',
                note: 'Imported from CSV',
                createdAt: now
            });
            added++;
        }
        save(store);
        return {
            added,
            skipped
        };
    },
    async getCampaign () {
        await wait();
        return load().campaign;
    },
    async updateCampaign (data) {
        await wait();
        const store = load();
        store.campaign = {
            ...store.campaign,
            ...data
        };
        save(store);
        return store.campaign;
    },
    async getStats () {
        await wait();
        const store = load();
        const byStatus = Object.fromEntries(__TURBOPACK__imported__module__$5b$project$5d2f$frontend$2f$src$2f$lib$2f$status$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["STATUS_ORDER"].map((s)=>[
                s,
                0
            ]));
        store.leads.forEach((l)=>byStatus[l.status]++);
        const weekAgo = Date.now() - 7 * DAY;
        const sentThisWeek = store.followUps.filter((f)=>f.sentAt && new Date(f.sentAt).getTime() > weekAgo).length;
        const repliedTotal = byStatus.replied_interested + byStatus.replied_not_now;
        const contactedTotal = byStatus.contacted + repliedTotal + byStatus.unsubscribed + byStatus.closed;
        const awaiting = store.followUps.filter((f)=>f.status === 'draft').map((followUp)=>({
                followUp,
                lead: store.leads.find((l)=>l.id === followUp.leadId)
            })).filter((x)=>x.lead && [
                'drafted',
                'awaiting_approval',
                'contacted'
            ].includes(x.lead.status)).sort((a, b)=>(b.lead.score ?? 0) - (a.lead.score ?? 0));
        return {
            total: store.leads.length,
            byStatus,
            sentThisWeek,
            replyRate: contactedTotal ? repliedTotal / contactedTotal : 0,
            contactedTotal,
            repliedTotal,
            awaiting
        };
    }
};
}),"[project]/frontend/src/lib/status.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "SEQUENCE_LABEL",
    ()=>SEQUENCE_LABEL,
    "STATUS_BADGE",
    ()=>STATUS_BADGE,
    "STATUS_BAR",
    ()=>STATUS_BAR,
    "STATUS_LABEL",
    ()=>STATUS_LABEL,
    "STATUS_ORDER",
    ()=>STATUS_ORDER,
    "sequenceLabel",
    ()=>sequenceLabel
]);
const STATUS_ORDER = [
    'new',
    'drafted',
    'awaiting_approval',
    'contacted',
    'replied_interested',
    'replied_not_now',
    'unsubscribed',
    'closed'
];
const STATUS_LABEL = {
    new: 'New',
    drafted: 'Draft ready',
    awaiting_approval: 'Needs approval',
    contacted: 'Contacted',
    replied_interested: 'Interested',
    replied_not_now: 'Not now',
    unsubscribed: 'Unsubscribed',
    closed: 'Closed'
};
const STATUS_BADGE = {
    new: 'bg-[#e4e9f4] text-[#2f3f66]',
    drafted: 'bg-[#fdf1d6] text-[#7a4b00]',
    awaiting_approval: 'bg-[#fdf1d6] text-[#7a4b00]',
    contacted: 'bg-[#dfe7ff] text-[#1f3aa8]',
    replied_interested: 'bg-[#dcf1e6] text-[#14573b]',
    replied_not_now: 'bg-[#e9edf2] text-[#434d62]',
    unsubscribed: 'bg-[#f6e0dd] text-[#7d2a22]',
    closed: 'bg-[#e9edf2] text-[#434d62]'
};
const STATUS_BAR = {
    new: 'bg-[#9aa8c7]',
    drafted: 'bg-[#f2c35e]',
    awaiting_approval: 'bg-[#e8a317]',
    contacted: 'bg-[#2c4fd8]',
    replied_interested: 'bg-[#1f7a55]',
    replied_not_now: 'bg-[#8b94a7]',
    unsubscribed: 'bg-[#c0564b]',
    closed: 'bg-[#4f5970]'
};
const SEQUENCE_LABEL = {
    0: 'First email',
    1: 'Day 3 follow-up',
    2: 'Day 7 follow-up'
};
function sequenceLabel(n) {
    return SEQUENCE_LABEL[n] ?? `Follow-up ${n}`;
}
})]})(),"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/action-async-storage.external.js [external] (next/dist/server/app-render/action-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/action-async-storage.external.js", () => require("next/dist/server/app-render/action-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/dynamic-access-async-storage.external.js [external] (next/dist/server/app-render/dynamic-access-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/dynamic-access-async-storage.external.js", () => require("next/dist/server/app-render/dynamic-access-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/runtime-reacts.external.js [external] (next/dist/server/runtime-reacts.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/runtime-reacts.external.js", () => require("next/dist/server/runtime-reacts.external.js"));

module.exports = mod;
})];

//# sourceMappingURL=%5Broot-of-the-server%5D__1s20a7gukrlua._.js.map