require('dotenv').config({ path: ['.env.local', '.env'] })
const { MongoClient, ObjectId } = require('mongodb')
const bcrypt = require('bcryptjs')

const DB_URL = process.env.DB_URL || 'mongodb+srv://mongodb:K97u%21q%21YkXev7%21P@cluster0.zs5mtep.mongodb.net/taskdb?retryWrites=true&w=majority'
const DB_NAME = process.env.DB_NAME || 'taskdb'

function uid(prefix = 'id') {
    return `${prefix}_${Math.random().toString(36).slice(2, 8)}`
}

const DEFAULT_LABELS = [
    { id: 'l101', title: 'Done', color: '#00c875' },
    { id: 'l102', title: 'Progress', color: '#fdab3d' },
    { id: 'l103', title: 'Stuck', color: '#e2445c' },
    { id: 'l104', title: 'Low', color: '#ffcb00' },
    { id: 'l105', title: 'Medium', color: '#a25ddc' },
    { id: 'l106', title: 'High', color: '#e2445c' },
    { id: 'l107', title: '', color: '#c4c4c4' },
]

const DEFAULT_CMPS_ORDER = [
    'status-picker',
    'member-picker',
    'date-picker',
    'priority-picker',
    'updated-picker',
    'deadline-picker',
]

function makeTask(title, status, priority, memberIds, dueDate, deadline, commentText) {
    return {
        id: uid('tsk'),
        title,
        status,
        priority,
        memberIds,
        dueDate,
        deadline,
        comments: commentText
            ? [{
                id: uid('cmt'),
                txt: commentText,
                createdAt: Date.now() - 3600000,
                byMember: { fullname: 'DIFMO Demo Lead', imgUrl: 'https://ui-avatars.com/api/?name=DIFMO+Demo&background=6161FF&color=fff' }
            }]
            : [],
        updatedBy: {
            date: Date.now() - 1800000,
            imgUrl: 'https://ui-avatars.com/api/?name=DIFMO+Demo&background=6161FF&color=fff',
        },
        files: [],
        version: 1,
    }
}

async function seed() {
    const client = new MongoClient(DB_URL)
    await client.connect()
    const db = client.db(DB_NAME)

    const passwordHash = await bcrypt.hash('Demo@1234', 10)

    const demoUsersData = [
        { username: 'demo@workio.in', fullname: 'DIFMO Demo Lead', imgUrl: 'https://ui-avatars.com/api/?name=DIFMO+Demo&background=6161FF&color=fff', isAdmin: true },
        { username: 'aarav@workio.in', fullname: 'Aarav Sharma', imgUrl: 'https://ui-avatars.com/api/?name=Aarav+Sharma&background=00c875&color=fff', isAdmin: false },
        { username: 'priya@workio.in', fullname: 'Priya Verma', imgUrl: 'https://ui-avatars.com/api/?name=Priya+Verma&background=fdab3d&color=fff', isAdmin: false },
        { username: 'keshav@workio.in', fullname: 'Keshav Pathak', imgUrl: 'https://ui-avatars.com/api/?name=Keshav+Pathak&background=a25ddc&color=fff', isAdmin: false },
        { username: 'nazim@workio.in', fullname: 'Nazim Khan', imgUrl: 'https://ui-avatars.com/api/?name=Nazim+Khan&background=e2445c&color=fff', isAdmin: false },
    ]

    const userCol = db.collection('user')
    const users = []
    for (const u of demoUsersData) {
        const existing = await userCol.findOne({ username: u.username })
        if (existing) {
            await userCol.updateOne({ _id: existing._id }, { $set: { password: passwordHash, fullname: u.fullname, imgUrl: u.imgUrl, isAdmin: u.isAdmin } })
            users.push({ ...existing, ...u, _id: existing._id.toString() })
        } else {
            const doc = { ...u, password: passwordHash, starredBoardIds: [] }
            const res = await userCol.insertOne(doc)
            users.push({ ...doc, _id: res.insertedId.toString() })
        }
    }

    const demoUser = users[0]
    const memberIdsAll = users.map(u => u._id)
    const memberSummaries = users.map(u => ({ _id: u._id, fullname: u.fullname, imgUrl: u.imgUrl }))

    // Clean previous seeded boards/workspaces for demo@workio.in to keep idempotent
    const wsCol = db.collection('workspace')
    const boardCol = db.collection('board')
    await boardCol.deleteMany({ 'createdBy._id': demoUser._id })
    await wsCol.deleteMany({ 'createdBy._id': demoUser._id })

    const workspacesDef = [
        { title: 'DIFMO Product Engineering', description: 'Core SaaS products, sprints, and release pipelines', color: '#6161FF' },
        { title: 'Client Delivery & Operations', description: 'Active client builds, QA, and production handovers', color: '#00ca72' },
        { title: 'Marketing & Growth', description: 'Outbound B2B campaigns, SEO, and LinkedIn sprints', color: '#ff3d71' },
    ]

    const createdWorkspaces = []
    for (const w of workspacesDef) {
        const doc = {
            title: w.title,
            description: w.description,
            color: w.color,
            members: memberSummaries.map((m, idx) => ({ ...m, role: idx === 0 ? 'owner' : 'member' })),
            boardIds: [],
            createdBy: { _id: demoUser._id, fullname: demoUser.fullname, imgUrl: demoUser.imgUrl },
        }
        const res = await wsCol.insertOne(doc)
        createdWorkspaces.push({ ...doc, _id: res.insertedId.toString() })
    }

    const boardsDef = [
        {
            title: 'Q4 Product Roadmap & Sprint Tracker',
            description: 'End-to-end sprint tracking across DashFlow, Workio, and Smart Hotel.',
            workspaceId: createdWorkspaces[0]._id,
            isStarred: true,
            groups: [
                {
                    id: uid('grp'),
                    title: 'Sprint 14 — Active Development',
                    style: { color: '#6161FF' },
                    tasks: [
                        makeTask('Implement Role-Based Access & SSO Flow', 'Progress', 'High', [users[0]._id, users[3]._id], '2026-12-20', '2026-12-22', 'OAuth callback verified on staging'),
                        makeTask('Redesign Kanban & Board Header Sticky Bar', 'Done', 'Medium', [users[1]._id], '2026-12-18', '2026-12-19', 'Approved by design lead'),
                        makeTask('Optimize MongoDB Aggregation for Activity Feed', 'Progress', 'High', [users[3]._id], '2026-12-21', '2026-12-23', 'Adding compound index on workspaceId'),
                        makeTask('Real-Time Socket.IO Board Sync Stress Test', 'Stuck', 'High', [users[2]._id, users[3]._id], '2026-12-19', '2026-12-21', 'Waiting on Redis pub/sub config'),
                    ],
                },
                {
                    id: uid('grp'),
                    title: 'Backlog & Architecture',
                    style: { color: '#a25ddc' },
                    tasks: [
                        makeTask('Automated Weekly PDF Executive Digest', 'Low', 'Medium', [users[4]._id], '2026-12-26', '2026-12-28', 'Drafting email template layout'),
                        makeTask('Custom Formula & Budget Columns Support', 'Low', 'Low', [users[1]._id], '2026-12-29', '2027-01-03', ''),
                        makeTask('Webhook Triggers for Slack & WhatsApp Alerts', 'Progress', 'Medium', [users[0]._id, users[2]._id], '2026-12-24', '2026-12-27', 'DIFWA API webhook endpoint ready'),
                    ],
                },
                {
                    id: uid('grp'),
                    title: 'Released to Production',
                    style: { color: '#00c875' },
                    tasks: [
                        makeTask('Dark Mode CSS Variable Theme Engine', 'Done', 'Low', [users[1]._id], '2026-12-14', '2026-12-15', 'Live on production'),
                        makeTask('Bulk CSV Import & Task Duplication', 'Done', 'Medium', [users[2]._id], '2026-12-12', '2026-12-14', 'Zero regressions in QA'),
                    ],
                },
            ],
        },
        {
            title: 'Client Onboarding & Delivery Pipeline',
            description: 'Tracking active client deliveries, UAT sign-offs, and live launches.',
            workspaceId: createdWorkspaces[1]._id,
            isStarred: true,
            groups: [
                {
                    id: uid('grp'),
                    title: 'Active Client Builds',
                    style: { color: '#fdab3d' },
                    tasks: [
                        makeTask('PureBite-Dental — Clinic Booking & Odontogram Sync', 'Progress', 'High', [users[3]._id, users[4]._id], '2026-12-20', '2026-12-24', 'Demo credentials shared with BA team'),
                        makeTask('Acanex School ERP — Fee Receipt & Bus Tracking', 'Progress', 'High', [users[1]._id, users[2]._id], '2026-12-22', '2026-12-26', 'Benchmarked against Schoolo dashboard'),
                        makeTask('Seedha Hisab — Field App & Order Service API', 'Stuck', 'Medium', [users[3]._id], '2026-12-19', '2026-12-22', 'Pending Swagger auth token refresh'),
                    ],
                },
                {
                    id: uid('grp'),
                    title: 'Launched & Live',
                    style: { color: '#00c875' },
                    tasks: [
                        makeTask('Smart Hotel PMS — Front Desk & OTA Sync', 'Done', 'High', [users[0]._id, users[4]._id], '2026-12-15', '2026-12-16', 'Live on Play Store & Web'),
                        makeTask('Root Classes LMS — CBT Exam & Razorpay PDF', 'Done', 'Medium', [users[2]._id], '2026-12-11', '2026-12-13', 'Live on rootsclasses.in'),
                    ],
                },
            ],
        },
        {
            title: 'Mobile App Release Checklist (Android & iOS)',
            description: 'Fastlane AAB builds, Play Console compliance, and TestFlight releases.',
            workspaceId: createdWorkspaces[0]._id,
            isStarred: false,
            groups: [
                {
                    id: uid('grp'),
                    title: 'Play Store Production Track',
                    style: { color: '#00c875' },
                    tasks: [
                        makeTask('Shrimpbite App v1.0.30+42 — Live Socket & Maps', 'Done', 'High', [users[1]._id], '2026-12-10', '2026-12-12', 'Uploaded via Fastlane supply'),
                        makeTask('BoxArena User / Partner / Scorer Apps', 'Done', 'High', [users[0]._id, users[2]._id], '2026-12-09', '2026-12-11', 'Reviewer OTP allowlist configured'),
                        makeTask('Karylog Fieldwork App — GPS & Check-in Audit', 'Progress', 'Medium', [users[4]._id], '2026-12-21', '2026-12-23', 'BA testing in progress'),
                    ],
                },
            ],
        },
        {
            title: 'Sales & Outbound Growth Campaigns',
            description: 'B2B outreach sprints, demo scheduling, and conversion tracking.',
            workspaceId: createdWorkspaces[2]._id,
            isStarred: false,
            groups: [
                {
                    id: uid('grp'),
                    title: 'Enterprise & SaaS Outreach',
                    style: { color: '#ff3d71' },
                    tasks: [
                        makeTask('Dental Clinics 100-Lead WhatsApp + Voice Campaign', 'Progress', 'High', [users[4]._id, users[0]._id], '2026-12-20', '2026-12-22', '18 callbacks booked'),
                        makeTask('Smart Hotel Demo Walkthrough Deck for Hospitality', 'Done', 'Medium', [users[4]._id], '2026-12-16', '2026-12-17', 'Shared with Nazim'),
                        makeTask('SalesOS CRM — Plivo Voice AI Agent Script Tuning', 'Progress', 'Medium', [users[2]._id], '2026-12-23', '2026-12-25', ''),
                    ],
                },
            ],
        },
        {
            title: 'Infrastructure, DevOps & Security Audits',
            description: 'VPS Nginx/PM2 uptime, SSL renewals, and domain portfolio tracking.',
            workspaceId: createdWorkspaces[1]._id,
            isStarred: false,
            groups: [
                {
                    id: uid('grp'),
                    title: 'VPS & Domain Maintenance',
                    style: { color: '#579bfc' },
                    tasks: [
                        makeTask('Renew closetesting.com & closetesting.in on GoDaddy', 'Stuck', 'High', [users[0]._id], '2026-12-16', '2026-12-16', 'Urgent: autoRenew is False'),
                        makeTask('Certbot SSL & PM2 Health Check on 13.140.254.215', 'Done', 'High', [users[3]._id], '2026-12-15', '2026-12-16', 'All services HTTP 200 OK'),
                        makeTask('Automated Daily MongoDB Atlas Snapshot Verification', 'Progress', 'Medium', [users[1]._id], '2026-12-21', '2026-12-24', ''),
                    ],
                },
            ],
        },
    ]

    const starredBoardIds = []
    for (const b of boardsDef) {
        const doc = {
            title: b.title,
            description: b.description,
            workspaceId: b.workspaceId,
            archivedAt: null,
            isStarred: b.isStarred,
            createdBy: { _id: demoUser._id, fullname: demoUser.fullname, imgUrl: demoUser.imgUrl },
            labels: DEFAULT_LABELS,
            members: memberSummaries,
            groups: b.groups,
            activities: [
                {
                    id: uid('act'),
                    txt: `Created board "${b.title}"`,
                    createdAt: Date.now() - 86400000,
                    byMember: { _id: demoUser._id, fullname: demoUser.fullname, imgUrl: demoUser.imgUrl },
                },
            ],
            automations: [],
            cmpsOrder: DEFAULT_CMPS_ORDER,
            cmpsOption: {},
            cmpsTitles: {},
        }
        const res = await boardCol.insertOne(doc)
        const boardIdStr = res.insertedId.toString()
        if (b.isStarred) starredBoardIds.push(boardIdStr)
        await wsCol.updateOne({ _id: ObjectId(b.workspaceId) }, { $push: { boardIds: boardIdStr } })
    }

    await userCol.updateOne({ _id: ObjectId(demoUser._id) }, { $set: { starredBoardIds } })

    console.log('✅ Seeded Workio demo data:')
    console.log('   Demo Account: demo@workio.in / Demo@1234')
    console.log(`   Users: ${users.length}, Workspaces: ${createdWorkspaces.length}, Boards: ${boardsDef.length}`)
    await client.close()
}

seed().catch((err) => {
    console.error('❌ Seed failed:', err)
    process.exit(1)
})
