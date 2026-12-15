import { parseBackup } from './storage.js';
import { addDays, daysBetween, today } from './utils.js';

export async function loadPresentationPlan() {
    const response = await fetch('assets/forespend-presentation-plan.json');
    if (!response.ok) throw new Error('Could not load the presentation data. Try again.');

    const data = parseBackup(await response.text());
    const offset = daysBetween(data.plan.startDate, today());
    const shift = date => addDays(date, offset);

    function shiftPlan(plan) {
        plan.startDate = shift(plan.startDate);
        for (const item of plan.transactions) {
            item.date = shift(item.date);
            if (item.recurrence?.until) item.recurrence.until = shift(item.recurrence.until);

            // A rescheduled payment has both an original date and a new date.
            if (item.overrides) {
                const overrides = {};
                for (const [date, change] of Object.entries(item.overrides)) {
                    if (change.date) change.date = shift(change.date);
                    overrides[shift(date)] = change;
                }
                item.overrides = overrides;
            }
        }
    }

    const previous = JSON.stringify(data.plan);
    shiftPlan(data.plan);
    for (const goal of data.goals) {
        if (goal.date) goal.date = shift(goal.date);
        if (goal.lastContribution) goal.lastContribution = shift(goal.lastContribution);
    }

    const current = JSON.stringify(data.plan);
    for (const scenario of data.scenarios) {
        shiftPlan(scenario.plan);
        if (scenario.baseSignature === previous) scenario.baseSignature = current;
    }
    return JSON.stringify(data);
}
