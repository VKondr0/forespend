import { forecast } from './forecast.js';
import { daysBetween, parseDate } from './utils.js';

// Remove the running daily estimate to find the limit set by each day's bills.
// Round down so a fractional cent never pushes the balance below the reserve.
export function spendingLimit(result, target = result.reserve) {
    let allowance = Infinity;
    for (const [i, day] of result.timeline.entries()) {
        const days = i + 1;
        const beforeDaily = day.lowest + day.dailyExpense * days;
        allowance = Math.min(allowance, Math.floor((beforeDaily - target) / days));
    }
    return allowance;
}

export function calculateBudget(plan, days = 30, options = {}) {
    const current = forecast(plan, days, options);
    const limit = spendingLimit(current);
    const dailyAllowance = Math.max(0, limit);
    const weeklyDays = Math.min(7, days);

    return {
        dailyAllowance,
        weeklyAllowance: dailyAllowance * weeklyDays,
        weeklyDays,
        safeToSpend: Math.max(0, current.lowestBalance - current.reserve),
        fixedExpensesCovered: limit >= 0,
        dailyAdjustment: dailyAllowance - (plan.dailyExpense ?? 0),
        runway: current.firstDeficit
            ? daysBetween(plan.startDate, current.firstDeficit)
            : days,
        runwayIsMinimum: current.firstDeficit === null,
        forecast: current
    };
}

export function maximumPurchase(result, date) {
    parseDate(date);
    if (date < result.startDate || date > result.endDate) {
        throw new Error('Purchase date is outside the forecast period');
    }

    if (result.firstReserveBreach) return 0;

    let available = Infinity;
    for (const day of result.timeline) {
        if (day.date >= date) {
            available = Math.min(available, day.lowest - result.reserve);
        }
    }
    return available;
}
