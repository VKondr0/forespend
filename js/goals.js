import { forecast } from './forecast.js';
import { today, addDays, daysBetween } from './utils.js';
import { validateAmount, MAX_HORIZON } from './validation.js';
import { updateState, newId } from './store.js';

export function goalProgress(goal) {
    return {
        remaining: Math.max(0, goal.target - goal.saved),
        percent: Math.min(
            100,
            Math.floor(goal.saved * 100 / goal.target)
        )
    };
}

// Share the base forecast, but test each schedule separately.
export function goalForecast(plan, goals, horizon, options) {
    let days = horizon;
    for (const goal of goals) {
        if (!goal.date || goal.saved >= goal.target) continue;
        const length = daysBetween(plan.startDate, goal.date) + 1;
        if (length <= MAX_HORIZON) days = Math.max(days, length);
    }
    return forecast(plan, days, options);
}

export function checkGoal(plan, goal, horizon = 30, options = {}, base) {
    const progress = goalProgress(goal);
    let start = today() > plan.startDate
        ? today()
        : plan.startDate;

    if (!progress.remaining) {
        return { ...progress, status: 'complete' };
    }

    if (!goal.date) {
        return { ...progress, status: 'no-date' };
    }

    if (goal.date < start) {
        return { ...progress, status: 'overdue' };
    }

    if (goal.lastContribution && goal.lastContribution <= start &&
        daysBetween(goal.lastContribution, start) < 7) {
        const next = addDays(goal.lastContribution, 7);
        start = next < goal.date ? next : goal.date;
    }

    const weeks = Math.floor(
        daysBetween(start, goal.date) / 7
    ) + 1;

    const weekly = Math.ceil(progress.remaining / weeks);
    const payments = Math.ceil(progress.remaining / weekly);

    const lastDate = addDays(start, (payments - 1) * 7);

    const details = {
        ...progress,
        weekly,
        start,
        payments,
        lastDate
    };

    const days = daysBetween(plan.startDate, goal.date) + 1;

    if (days > MAX_HORIZON) {
        return { ...details, status: 'unchecked' };
    }

    const duration = Math.max(days, horizon);
    const baseline = base ?? forecast(plan, duration, options);
    const offset = daysBetween(plan.startDate, start);
    let lowestBalance = plan.openingBalance;
    let firstDeficit = null;

    // Savings leave before income. Cap the last transfer at the exact amount left.
    for (let i = 0; i < duration; i++) {
        const day = baseline.timeline[i];
        const count = i < offset ? 0 : Math.floor((i - offset) / 7) + 1;
        const low = day.lowest - Math.min(count * weekly, progress.remaining);
        lowestBalance = Math.min(lowestBalance, low);
        if (low < 0 && !firstDeficit) firstDeficit = day.date;
    }

    const result = {
        endDate: baseline.timeline[duration - 1].date,
        lowestBalance,
        firstDeficit,
        shortfall: Math.max(0, -lowestBalance)
    };

    let status = 'safe';

    if (lowestBalance < baseline.reserve) status = 'reserve';
    if (result.firstDeficit) status = 'deficit';

    return {
        ...details,
        status,
        result
    };
}

export function saveGoal(goal) {
    return updateState(state => {
        const item = {
            ...goal,
            id: goal.id || newId()
        };

        const index = state.goals.findIndex(
            g => g.id === item.id
        );

        if (index === -1) {
            state.goals.push(item);
        } else {
            const previous = state.goals[index];
            if (item.saved === previous.saved && previous.lastContribution) {
                item.lastContribution = previous.lastContribution;
            }
            state.goals[index] = item;
        }
    });
}

export function deleteGoal(id) {
    return updateState(state => {
        state.goals = state.goals.filter(
            goal => goal.id !== id
        );
    });
}

export function addSavings(id, amount, alreadyExcluded = false) {
    validateAmount(amount, 'contribution');

    if (!amount) {
        throw new Error('Enter an amount greater than zero');
    }

    return updateState(state => {
        const goal = state.goals.find(g => g.id === id);

        if (!goal) {
            throw new Error('Goal not found');
        }

        if (amount > goalProgress(goal).remaining) {
            throw new Error('This amount is more than you need to reach the goal');
        }

        if (!alreadyExcluded) {
            const plan = state.plan;

            if (plan.startDate !== today()) {
                throw new Error(
                    'Update your plan date and balance first, or record money already excluded from your balance'
                );
            }

            if (amount > plan.openingBalance) {
                throw new Error('Not enough money in your available balance');
            }

            plan.openingBalance -= amount;

            plan.transactions.push({
                id: newId(),
                title: 'Savings: ' + goal.title,
                type: 'savings',
                amount,
                date: plan.startDate,
                category: 'Savings',
                status: 'paid'
            });
        }

        goal.saved += amount;
        goal.lastContribution = today();
    });
}
