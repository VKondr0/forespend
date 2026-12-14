import { today, addDays } from './utils.js';

export function createEmptyData() {
    return {
        version: 1,
        initialized: false,
        plan: { startDate: today(), openingBalance: 0, dailyExpense: 0, reserve: 0, transactions: [] },
        settings: { currency: 'USD', theme: 'system', horizon: 30, includeExpected: true, privateMode: false },
        goals: [], scenarios: []
    };
}

export function createDemoData() {
    const data = createEmptyData();
    const start = data.plan.startDate;
    data.initialized = true;
    data.plan.openingBalance = 82000;
    data.plan.dailyExpense = 2000;
    data.plan.reserve = 10000;

    function transaction(id, title, type, amount, offset, category, extra = {}) {
        return { id: 'demo-' + id, title, type, amount,
            date: addDays(start, offset), category, status: 'planned', ...extra };
    }

    data.plan.transactions = [
        transaction('rent', 'Rent', 'bill', 50000, 3, 'Housing', {
            priority: 'essential', recurrence: { frequency: 'monthly', interval: 1 }
        }),
        transaction('income', 'Paycheck', 'income', 70000, 9, 'Income', {
            certainty: 'confirmed', recurrence: { frequency: 'biweekly', interval: 1 }
        }),
        transaction('phone', 'Phone bill', 'bill', 3500, 12, 'Utilities', {
            priority: 'essential', recurrence: { frequency: 'monthly', interval: 1 }
        }),
        transaction('spotify', 'Spotify', 'expense', 1199, 14, 'Subscriptions', {
            priority: 'flexible', recurrence: { frequency: 'monthly', interval: 1 }
        }),
        transaction('transport', 'Transportation', 'expense', 4500, 17, 'Transport', { priority: 'essential' }),
        transaction('dinner', 'Dinner with friends', 'expense', 4000, 20, 'Food', { priority: 'flexible' }),
        transaction('freelance', 'Freelance payment', 'income', 15000, 25, 'Income', { certainty: 'expected' })
    ];

    data.goals = [
        { id: 'demo-goal-1', title: 'Emergency fund', target: 100000, saved: 45000, date: addDays(start, 180) },
        { id: 'demo-goal-2', title: 'New laptop', target: 120000, saved: 30000, date: addDays(start, 270) }
    ];
    return data;
}
