import { parseDate } from './utils.js';

export const MAX_AMOUNT = 100000000000;
export const MAX_HORIZON = 365;

export const FREQUENCIES = [
    'daily', 'weekly', 'biweekly',
    'monthly', 'yearly', 'custom'
];

export const types = ['income', 'expense', 'bill', 'savings'];
const statuses = ['planned', 'paid', 'skipped'];

function isObject(value) {
    return value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value);
}

export function validateAmount(value, label, allowNegative = false) {
    if (!Number.isSafeInteger(value) || Math.abs(value) > MAX_AMOUNT) {
        throw new Error('Invalid ' + label);
    }

    if (!allowNegative && value < 0) {
        throw new Error(label + ' cannot be negative');
    }
}

export function validateTransaction(t) {
    if (!isObject(t) || typeof t.id !== 'string' || !t.id.trim()) {
        throw new Error('Missing transaction ID');
    }

    if (typeof t.title !== 'string' || !t.title.trim()) {
        throw new Error('Enter a transaction name');
    }

    for (const field of ['category', 'note']) {
        if (t[field] != null && typeof t[field] !== 'string') {
            throw new Error('Invalid transaction ' + field);
        }
    }

    if (!types.includes(t.type)) {
        throw new Error('Invalid transaction type');
    }

    if (!statuses.includes(t.status ?? 'planned')) {
        throw new Error('Invalid transaction status');
    }

    validateAmount(t.amount, 'amount');

    if (t.amount === 0) {
        throw new Error('Amount must be greater than zero');
    }

    parseDate(t.date);

    if (t.priority != null && !['essential', 'flexible'].includes(t.priority)) {
        throw new Error('Invalid priority');
    }

    if (t.certainty != null && !['confirmed', 'expected'].includes(t.certainty)) {
        throw new Error('Invalid income certainty');
    }

    if (t.recurrence != null) {
        const r = t.recurrence;

        if (!isObject(r) || !FREQUENCIES.includes(r.frequency)) {
            throw new Error('Invalid recurrence');
        }

        const interval = r.interval ?? 1;

        if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
            throw new Error('Invalid recurrence interval');
        }

        if (r.until != null) {
            parseDate(r.until);

            if (r.until < t.date) {
                throw new Error('End date is before the first payment');
            }
        }
    }

    if (t.overrides != null) {
        if (!isObject(t.overrides)) {
            throw new Error('Invalid payment changes');
        }

        for (const date of Object.keys(t.overrides)) {
            parseDate(date);

            const change = t.overrides[date];

            if (!isObject(change)) {
                throw new Error('Invalid payment change');
            }

            if (change.status != null && !statuses.includes(change.status)) {
                throw new Error('Invalid payment status');
            }

            if (change.date != null) {
                parseDate(change.date);
            }

            if (change.amount != null) {
                validateAmount(change.amount, 'payment amount');

                if (change.amount === 0) {
                    throw new Error('Payment must be greater than zero');
                }
            }
        }
    }

    return t;
}

export function validatePlan(plan) {
    if (!isObject(plan)) {
        throw new Error('Invalid financial plan');
    }

    parseDate(plan.startDate);
    if (plan.startDate > '9998-12-01') {
        throw new Error('The start date is too late for a full forecast');
    }

    validateAmount(plan.openingBalance, 'balance', true);
    validateAmount(plan.dailyExpense ?? 0, 'daily expenses');
    validateAmount(plan.reserve ?? 0, 'reserve');

    if (Array.isArray(plan.transactions) && plan.transactions.length > 1000) {
        throw new Error('A plan can have up to 1,000 transactions. Remove an old one to make room.');
    }

    if (!Array.isArray(plan.transactions)) {
        throw new Error('Invalid transaction list');
    }

    const ids = new Set();

    for (const t of plan.transactions) {
        validateTransaction(t);

        if (ids.has(t.id)) {
            throw new Error('Duplicate transaction ID');
        }

        ids.add(t.id);
    }

    return plan;
}

export function validateHorizon(days) {
    if (!Number.isInteger(days) || days < 1 || days > MAX_HORIZON) {
        throw new Error('Choose a period between 1 and 365 days');
    }
}
