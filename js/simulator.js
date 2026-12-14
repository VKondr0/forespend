import { forecast } from './forecast.js';
import { maximumPurchase } from './budget.js';
import { addDays, parseDate } from './utils.js';
import { validatePlan, validateAmount } from './validation.js';
import { changeOccurrence } from './recurrence.js';
import { newId, updateState, getState } from './store.js';

function signature(plan) {
    return JSON.stringify(plan);
}

export function simulatePurchase(
    plan,
    purchase,
    days = 30,
    options = {}
) {
    validateAmount(purchase.amount, 'purchase amount');
    validateAmount(purchase.extra ?? 0, 'additional costs');

    parseDate(purchase.date);

    if (purchase.amount <= 0) {
        throw new Error('Purchase amount must be positive');
    }

    const total = purchase.amount + (purchase.extra ?? 0);

    validateAmount(total, 'total purchase cost');

    const original = forecast(plan, days, options);

    if (
        purchase.date < original.startDate ||
        purchase.date > original.endDate
    ) {
        throw new Error('Purchase date is outside the forecast period');
    }

    const changedPlan = structuredClone(plan);

    changedPlan.transactions.push({
        id: newId(),
        title: purchase.title?.trim() || 'New purchase',
        type: 'expense',
        amount: total,
        date: purchase.date,
        category: purchase.category || 'Shopping',
        status: 'planned',
        priority: 'flexible'
    });

    const changed = forecast(changedPlan, days, options);

    return {
        original,
        changed,
        purchaseCost: total,
        maximumPurchase: maximumPurchase(original, purchase.date),
        plan: changedPlan
    };
}

export function stressTest(
    plan,
    assumptions = {},
    days = 30,
    options = {}
) {
    const delay = assumptions.incomeDelay ?? 0;
    const emergency = assumptions.emergencyExpense ?? 0;
    const extraDaily = assumptions.extraDailyExpense ?? 0;

    if (!Number.isInteger(delay) || delay < 0 || delay > 365) {
        throw new Error('Invalid income delay');
    }

    validateAmount(emergency, 'unexpected expense');
    validateAmount(extraDaily, 'extra daily expenses');

    const original = forecast(plan, days, options);
    const changedPlan = structuredClone(plan);

    let delayedIncome = null;

    if (delay > 0 && original.nextIncome) {
        const income = original.nextIncome;
        const newDate = addDays(income.date, delay);

        changeOccurrence(changedPlan, income, {
            date: newDate
        });

        delayedIncome = {
            title: income.title,
            originalDate: income.date,
            newDate,
            amount: income.amount
        };
    }

    if (emergency > 0) {
        changedPlan.transactions.push({
            id: newId(),
            title: 'Unexpected expense',
            type: 'expense',
            amount: emergency,
            date: plan.startDate,
            category: 'Other',
            status: 'planned',
            priority: 'essential'
        });
    }

    changedPlan.dailyExpense =
        (plan.dailyExpense ?? 0) + extraDaily;

    const changed = forecast(changedPlan, days, options);

    return {
        original,
        changed,
        delayedIncome,
        delayApplied: delay === 0 || delayedIncome !== null,
        plan: changedPlan
    };
}

export function buildScenario(
    plan,
    name,
    changes = {}
) {
    if (typeof name !== 'string' || !name.trim()) {
        throw new Error('Enter a scenario name');
    }

    const changedPlan = structuredClone({
        ...plan,
        ...changes
    });

    if (changedPlan.startDate !== plan.startDate) {
        throw new Error('Scenarios must use the same starting date');
    }

    validatePlan(changedPlan);

    if (changedPlan.openingBalance !== plan.openingBalance) {
        throw new Error('Scenarios cannot change your actual balance');
    }

    return {
        id: newId(),
        name: name.trim(),
        baseSignature: signature(plan),
        plan: changedPlan
    };
}

export function saveScenario(scenario) {
    return updateState(state => {
        const index = state.scenarios.findIndex(
            item => item.id === scenario.id
        );

        if (index === -1) {
            state.scenarios.push(scenario);
        } else {
            state.scenarios[index] = scenario;
        }
    });
}

export function duplicateScenario(id) {
    const state = getState();

    const scenario = state.scenarios.find(
        item => item.id === id
    );

    if (!scenario) {
        throw new Error('Scenario not found');
    }

    const duplicate = structuredClone(scenario);

    duplicate.id = newId();
    duplicate.name = duplicate.name.slice(0, 93) + ' (copy)';

    return saveScenario(duplicate);
}

export function deleteScenario(id) {
    return updateState(state => {
        state.scenarios = state.scenarios.filter(
            item => item.id !== id
        );
    });
}

export function applyScenario(id) {
    return updateState(state => {
        const scenario = state.scenarios.find(
            item => item.id === id
        );

        if (!scenario) {
            throw new Error('Scenario not found');
        }

        if (scenario.baseSignature !== signature(state.plan)) {
            throw new Error(
                'Your financial plan has changed. Create an updated scenario.'
            );
        }

        if (scenario.plan.startDate !== state.plan.startDate ||
            scenario.plan.openingBalance !== state.plan.openingBalance) {
            throw new Error('This scenario cannot change your actual balance or plan date');
        }

        state.plan = structuredClone(scenario.plan);
    });
}
