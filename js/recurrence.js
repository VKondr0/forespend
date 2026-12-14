import { addDays, addMonths, daysBetween } from './utils.js';

// Older plans can store individual edits even on one-time payments.
export function effectiveTransaction(t) {
    const change = t.overrides?.[t.date];
    if (t.recurrence || !change) return t;
    return {
        ...t,
        date: change.date ?? t.date,
        amount: change.amount ?? t.amount,
        status: change.status ?? t.status,
        overrides: undefined
    };
}

export function changeOccurrence(plan, event, changes) {
    const transaction = plan.transactions.find(
        t => t.id === event.transactionId
    );

    if (!transaction) {
        throw new Error('Transaction not found');
    }

    if (!transaction.recurrence) {
        Object.assign(transaction, effectiveTransaction(transaction), changes);
        return;
    }

    transaction.overrides ??= {};

    transaction.overrides[event.originalDate] = {
        ...transaction.overrides[event.originalDate],
        ...changes
    };
}

function stepDays(frequency) {
    if (frequency === 'weekly') return 7;
    if (frequency === 'biweekly') return 14;
    return 1;
}

function getDate(t, index) {
    if (!t.recurrence) return t.date;

    const frequency = t.recurrence.frequency;
    const interval = (t.recurrence.interval ?? 1) * index;

    if (frequency === 'monthly') {
        return addMonths(t.date, interval);
    }

    if (frequency === 'yearly') {
        return addMonths(t.date, interval * 12);
    }

    return addDays(t.date, interval * stepDays(frequency));
}

function getIndex(t, date) {
    const frequency = t.recurrence.frequency;
    const interval = t.recurrence.interval ?? 1;

    if (frequency === 'monthly' || frequency === 'yearly') {
        const yearDiff = Number(date.slice(0, 4)) -
            Number(t.date.slice(0, 4));

        const monthDiff = Number(date.slice(5, 7)) -
            Number(t.date.slice(5, 7));

        const months = yearDiff * 12 + monthDiff;
        const step = frequency === 'yearly' ? interval * 12 : interval;

        return months / step;
    }

    return daysBetween(t.date, date) / (interval * stepDays(frequency));
}

export function expandTransactions(
    transactions,
    start,
    end,
    { includeExpected = true } = {}
) {
    const events = [];
    const overdue = [];

    for (const t of transactions) {
        const seen = new Set();

        function addEvent(originalDate) {
            if (seen.has(originalDate)) return;

            seen.add(originalDate);

            const change = t.overrides?.[originalDate];
            const status = change?.status ?? t.status ?? 'planned';
            const date = change?.date ?? originalDate;

            if (status !== 'planned' || date > end) return;
            if (!includeExpected && t.type === 'income' && t.certainty === 'expected') return;

            let priority = t.priority ?? 'flexible';

            if (t.type === 'bill' && !t.priority) {
                priority = 'essential';
            }

            const event = {
                id: `${t.id}:${originalDate}`,
                transactionId: t.id,
                originalDate,
                date,
                title: t.title,
                type: t.type,
                amount: change?.amount ?? t.amount,
                category: t.category ?? 'Other',
                priority,
                certainty: t.certainty ?? 'confirmed',
                overdue: date < start
            };

            if (date < start) {
                overdue.push({ ...event });

                if (t.type === 'income') return;

                event.date = start;
            }

            events.push(event);
        }

        if (!t.recurrence) {
            addEvent(t.date);
            continue;
        }

        const until = t.recurrence.until ?? end;
        const lastDate = until < end ? until : end;

        if (t.date <= lastDate) {
            let index = Math.max(0, Math.floor(getIndex(t, start)));

            const lastIndex = Math.floor(getIndex(t, lastDate));
            while (index <= lastIndex) {
                const date = getDate(t, index);

                if (date > lastDate) break;

                if (date >= start) {
                    addEvent(date);
                }

                if (date === lastDate) break;

                index++;
            }
        }

        for (const date of Object.keys(t.overrides ?? {})) {
            const index = getIndex(t, date);

            if (!Number.isInteger(index) || index < 0) continue;
            if (getDate(t, index) !== date) continue;

            if (t.recurrence.until && date > t.recurrence.until) {
                continue;
            }

            addEvent(date);
        }
    }

    events.sort((a, b) => {
        if (a.date !== b.date) {
            return a.date.localeCompare(b.date);
        }

        if (a.type === 'income' && b.type !== 'income') return 1;
        if (b.type === 'income' && a.type !== 'income') return -1;

        return a.id.localeCompare(b.id);
    });

    return { events, overdue };
}
