import { forecast } from './forecast.js';
import { addDays } from './utils.js';
import { MAX_AMOUNT } from './validation.js';
import { changeOccurrence } from './recurrence.js';
import { spendingLimit } from './budget.js';

function makeResult(type, plan, original, result, target, details) {
    const oldGap = Math.max(0, target - original.lowestBalance);
    const newGap = Math.max(0, target - result.lowestBalance);

    return {
        type,
        ...details,
        improvement: oldGap - newGap,
        remainingGap: newGap,
        resolved: newGap === 0,
        lowestBalance: result.lowestBalance,
        plan
    };
}

export function recoveryPlan(
    plan,
    days = 30,
    options = {},
    original = forecast(plan, days, options)
) {

    const target = options.preserveReserve === false
        ? 0
        : plan.reserve ?? 0;

    const gap = Math.max(0, target - original.lowestBalance);

    const suggestions = [];

    if (gap === 0) {
        return {
            needed: false,
            gap: 0,
            target,
            suggestions
        };
    }

    const daily = plan.dailyExpense ?? 0;

    if (daily > 0) {
        const newDaily = Math.max(0, spendingLimit(original, target));

        const changedPlan = {
            ...plan,
            dailyExpense: newDaily
        };

        const result = forecast(changedPlan, days, options);

        const suggestion = makeResult(
            'reduce-daily',
            changedPlan,
            original,
            result,
            target,
            {
                title: 'Reduce daily spending',
                newDaily
            }
        );

        if (suggestion.improvement > 0) {
            suggestions.push(suggestion);
        }
    }

    const newBalance = plan.openingBalance + gap;

    if (Math.abs(newBalance) <= MAX_AMOUNT) {
        const changedPlan = {
            ...plan,
            openingBalance: newBalance
        };

        // Adding money at the start raises every projected balance equally.
        const result = { lowestBalance: original.lowestBalance + gap };

        suggestions.push(
            makeResult(
                'additional-funds',
                changedPlan,
                original,
                result,
                target,
                {
                    title: 'Add available funds',
                    amount: gap,
                    date: plan.startDate
                }
            )
        );
    }

    const firstIssue = target === 0
        ? original.firstDeficit
        : original.firstReserveBreach;

    const nextIncomeDay = original.timeline.find(
        day => day.income > 0 && day.date >= firstIssue
    );

    if (nextIncomeDay && nextIncomeDay.date < original.endDate) {
        const newDate = addDays(nextIncomeDay.date, 1);
        let largest = null;

        for (const day of original.timeline) {
            if (day.date > firstIssue) break;

            for (const event of day.events) {
                if (
                    event.type === 'expense' &&
                    event.priority === 'flexible' &&
                    !event.overdue
                ) {
                    if (!largest || event.amount > largest.amount) largest = event;
                }
            }
        }

        // All candidates are due by the first breach and move to the same day.
        // The largest one gives the greatest possible relief during that gap.
        if (largest) {
            const event = largest;
            const changedPlan = structuredClone(plan);
            changeOccurrence(changedPlan, event, {
                date: newDate
            });

            const result = forecast(
                changedPlan,
                days,
                options
            );

            const suggestion = makeResult(
                'reschedule',
                changedPlan,
                original,
                result,
                target,
                {
                    title: 'Reschedule a flexible expense',
                    transactionTitle: event.title,
                    amount: event.amount,
                    oldDate: event.date,
                    newDate
                }
            );

            if (suggestion.improvement > 0) suggestions.push(suggestion);
        }
    }

    suggestions.sort((a, b) => {
        if (a.resolved !== b.resolved) {
            return Number(b.resolved) - Number(a.resolved);
        }

        return b.improvement - a.improvement;
    });

    return {
        needed: true,
        gap,
        target,
        firstIssue,
        suggestions
    };
}
