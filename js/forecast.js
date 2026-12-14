import { addDays } from './utils.js';
import { validatePlan, validateHorizon } from './validation.js';
import { expandTransactions } from './recurrence.js';

export function forecast(plan, days = 30, options = {}) {
    validatePlan(plan);
    validateHorizon(days);

    const start = plan.startDate;
    const end = addDays(start, days - 1);

    const { events, overdue } = expandTransactions(
        plan.transactions,
        start,
        end,
        options
    );

    const byDate = new Map();

    for (const event of events) {
        if (!byDate.has(event.date)) {
            byDate.set(event.date, []);
        }

        byDate.get(event.date).push(event);
    }

    const dailyExpense = plan.dailyExpense ?? 0;
    const reserve = plan.reserve ?? 0;

    let balance = plan.openingBalance;
    let lowestBalance = balance;
    let lowestDate = start;

    let totalIncome = 0;
    let totalExpenses = 0;

    let firstDeficit = balance < 0 ? start : null;
    let firstReserveBreach = balance < reserve ? start : null;

    const timeline = [];

    for (let i = 0; i < days; i++) {
        const date = addDays(start, i);
        const entries = byDate.get(date) ?? [];
        const opening = balance;

        let income = 0;
        let expenses = dailyExpense;

        for (const event of entries) {
            if (event.type === 'income') {
                income += event.amount;
            } else {
                expenses += event.amount;
            }
        }

        // Assume expenses can happen before income on the same day.
        const lowest = opening - expenses;

        balance = lowest + income;

        totalIncome += income;
        totalExpenses += expenses;

        const amounts = [
            income,
            expenses,
            lowest,
            balance,
            totalIncome,
            totalExpenses
        ];

        if (!amounts.every(Number.isSafeInteger)) {
            throw new Error('Forecast amount is too large');
        }

        if (lowest < lowestBalance) {
            lowestBalance = lowest;
            lowestDate = date;
        }

        if (lowest < 0 && firstDeficit === null) {
            firstDeficit = date;
        }

        if (lowest < reserve && firstReserveBreach === null) {
            firstReserveBreach = date;
        }

        timeline.push({
            date,
            opening,
            income,
            expenses,
            dailyExpense,
            closing: balance,
            lowest,
            events: entries
        });
    }

    const nextIncome = events.find(e => e.type === 'income') ?? null;

    return {
        startDate: start,
        endDate: end,
        days,
        openingBalance: plan.openingBalance,
        endingBalance: balance,
        lowestBalance,
        lowestDate,
        firstDeficit,
        firstReserveBreach,
        reserve,
        shortfall: Math.max(0, -lowestBalance),
        reserveShortfall: Math.max(0, reserve - lowestBalance),
        totalIncome,
        totalExpenses,
        nextIncome,
        timeline,
        overdue,
        sameDayPolicy: 'expenses-first'
    };
}