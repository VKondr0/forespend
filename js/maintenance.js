import { downloadFile } from './storage.js';
import { expandTransactions, changeOccurrence } from './recurrence.js';
import { forecast } from './forecast.js';
import { today, addDays, daysBetween, parseDate } from './utils.js';
import { validateAmount } from './validation.js';
import { updateState } from './store.js';

export function pendingEvents(plan, end) {
    const result = expandTransactions(
        plan.transactions,
        plan.startDate,
        end,
        { includeExpected: true }
    );

    const events = new Map();

    for (const event of result.events) {
        events.set(event.id, event);
    }

    for (const event of result.overdue) {
        events.set(event.id, event);
    }

    return [...events.values()].sort((a, b) =>
        a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
    );
}

export function reconciliationEvents(plan, date = today()) {
    const elapsed = daysBetween(plan.startDate, date);

    if (elapsed < 0 || elapsed > 365) {
        throw new Error('Choose a date within 365 days of the plan start');
    }

    return pendingEvents(plan, date);
}

export function reconcileActual(balance, date, decisions) {
    validateAmount(balance, 'balance', true);

    if (date > today()) {
        throw new Error('Date cannot be in the future');
    }

    return updateState(state => {
        const plan = state.plan;
        const events = reconciliationEvents(plan, date);

        for (const event of events) {
            const status = decisions.get(event.id);

            if (!['planned', 'paid', 'skipped'].includes(status)) {
                throw new Error('Choose a status for each payment before continuing');
            }

            changeOccurrence(plan, event, { status });
        }

        plan.openingBalance = balance;
        plan.startDate = date;
    });
}

export function editPayment(id, changes) {
    parseDate(changes.date);
    validateAmount(changes.amount, 'amount');

    if (!changes.amount) {
        throw new Error('Amount must be positive');
    }

    if (!['planned', 'paid', 'skipped'].includes(changes.status)) {
        throw new Error('Invalid payment status');
    }

    return updateState(state => {
        const plan = state.plan;

        const end = addDays(
            plan.startDate,
            state.settings.horizon - 1
        );

        const event = pendingEvents(plan, end).find(
            e => e.id === id
        );

        if (!event) {
            throw new Error('Payment is no longer available');
        }

        if (
            changes.date < plan.startDate &&
            changes.date !== event.date
        ) {
            throw new Error('Choose a date on or after the plan start');
        }

        changeOccurrence(plan, event, changes);
    });
}

function csvCell(value) {
    if (typeof value === 'number') {
        return String(value);
    }

    let text = String(value ?? '').replace(/\u0000/g, '');

    if (/^[\s]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(text)) {
        text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
}

export function makeCSV(rows) {
    return rows.map(row =>
        row.map(csvCell).join(',')
    ).join('\r\n');
}

export function reportCSV(state, type) {
    const currency = state.settings.currency;
    const days = state.settings.horizon;
    const plan = state.plan;

    if (type === 'forecast') {
        const result = forecast(plan, days, {
            includeExpected: state.settings.includeExpected
        });

        const rows = [[
            'Date',
            'Currency',
            'Opening balance',
            'Income',
            'Expenses',
            'Daily spending',
            'Lowest balance',
            'Closing balance'
        ]];

        for (const day of result.timeline) {
            rows.push([
                day.date,
                currency,
                day.opening / 100,
                day.income / 100,
                day.expenses / 100,
                day.dailyExpense / 100,
                day.lowest / 100,
                day.closing / 100
            ]);
        }

        return makeCSV(rows);
    }

    if (type !== 'payments') {
        throw new Error('Unknown report');
    }

    const rows = [[
        'Date',
        'Original date',
        'Name',
        'Type',
        'Category',
        'Currency',
        'Amount',
        'Certainty',
        'Status'
    ]];

    const end = addDays(plan.startDate, days - 1);

    for (const event of pendingEvents(plan, end)) {
        rows.push([
            event.date,
            event.originalDate,
            event.title,
            event.type,
            event.category,
            currency,

            (event.type === 'income'
                ? event.amount
                : -event.amount) / 100,

            event.type === 'income' ? event.certainty : '',
            event.overdue ? 'Overdue' : 'Planned'
        ]);
    }

    return makeCSV(rows);
}

export function downloadCSV(state, type) {
    const file = new Blob(
        ['\uFEFF', reportCSV(state, type)],
        { type: 'text/csv;charset=utf-8' }
    );

    downloadFile(file, `forespend-${type}.csv`);
}
