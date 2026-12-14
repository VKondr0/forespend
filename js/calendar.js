import { forecast } from './forecast.js';
import { addDays, addMonths, daysBetween, parseDate } from './utils.js';
import { MAX_HORIZON } from './validation.js';

export function monthStart(date) {
    parseDate(date);
    return date.slice(0, 7) + '-01';
}

export function calendarEnd(plan) {
    return addDays(plan.startDate, MAX_HORIZON - 1);
}

export function getCalendarMonth(plan, date, options = {}) {
    const start = monthStart(date);
    const next = addMonths(start, 1);
    const end = addDays(next, -1);
    const last = calendarEnd(plan);

    if (end < plan.startDate || start > last) {
        throw new Error('Month is outside the forecast period');
    }

    const forecastEnd = end < last ? end : last;
    const days = daysBetween(plan.startDate, forecastEnd) + 1;
    const result = forecast(plan, days, options);

    const monthDays = result.timeline.filter(day => day.date >= start);
    const byDate = new Map();

    let income = 0;
    let expenses = 0;
    let lowest = Infinity;

    for (const day of monthDays) {
        byDate.set(day.date, day);

        income += day.income;
        expenses += day.expenses;
        lowest = Math.min(lowest, day.lowest);
    }

    const offset = (parseDate(start).getUTCDay() + 6) % 7;
    const count = daysBetween(start, next);
    const cells = [];

    for (let i = 0; i < offset; i++) {
        cells.push(null);
    }

    for (let i = 0; i < count; i++) {
        const date = addDays(start, i);

        cells.push({
            date,
            number: i + 1,
            day: byDate.get(date) ?? null
        });
    }

    while (cells.length % 7 !== 0) {
        cells.push(null);
    }

    return {
        start,
        end,
        cells,
        monthDays,
        income,
        expenses,
        lowest,
        closing: monthDays[monthDays.length - 1].closing,
        canGoBack: start > monthStart(plan.startDate),
        canGoNext: start < monthStart(last)
    };
}