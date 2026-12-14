import { calculateBudget } from '../budget.js';
import { miniChart } from '../charts.js';
import { icon } from '../ui/icons.js';
import { money, dateLabel, relativeDate, escapeHTML, options, pageHeader, stat, emptyState, horizonButtons, addButton } from '../ui/helpers.js';

export function activity(event) {
    const income = event.type === 'income';
    const sign = income ? '+' : '−';

    return `
        <div class="activity-item">

            <div class="activity-icon">
                ${icon(income ? 'wallet' : 'transactions')}
            </div>

            <div class="activity-info">
                <strong>${escapeHTML(event.title)}</strong>
                <p>
                    ${escapeHTML(event.category)} ·
                    ${event.overdue ? 'Overdue' : relativeDate(event.date)}
                </p>
            </div>

            <strong class="activity-amount ${income ? 'positive' : ''}">
                ${sign}${money(event.amount)}
            </strong>

        </div>
    `;
}

export function financialInsights(result, budget) {
    let insights = '';

    if (result.firstDeficit) {
        insights += `
            <div class="alert alert-danger">
                ${icon('alert')}
                <div>
                    <strong>You may run out of money</strong>
                    <p>
                        Your balance may turn negative on
                        ${dateLabel(result.firstDeficit)}.
                        Maximum shortfall: ${money(result.shortfall)}.
                    </p>
                </div>
            </div>
        `;
    } else if (result.firstReserveBreach) {
        insights += `
            <div class="alert alert-warning">
                ${icon('shield')}
                <div>
                    <strong>Your balance may fall below your reserve</strong>
                    <p>
                        This could happen on
                        ${dateLabel(result.firstReserveBreach)}.
                    </p>
                </div>
            </div>
        `;
    } else {
        insights += `
            <div class="alert alert-success">
                ${icon('check')}
                <div>
                    <strong>Your plan looks stable</strong>
                    <p>Your balance stays at or above your reserve in this forecast.</p>
                </div>
            </div>
        `;
    }

    if (!budget.fixedExpensesCovered) {
        insights += `
            <div class="insight-item">
                ${icon('alert')}
                <div class="insight-info">
                    <strong>Daily cuts alone won’t cover the gap</strong>
                    <p>Even with no daily spending, your balance would fall below your reserve.</p>
                </div>
            </div>
        `;
    } else if (budget.dailyAdjustment < 0) {
        insights += `
            <div class="insight-item">
                ${icon('alert')}
                <div class="insight-info">
                    <strong>Daily spending is above your limit</strong>
                    <p>
                        Reduce estimated spending by
                        ${money(-budget.dailyAdjustment)} per day
                        to stay within your current budget.
                    </p>
                </div>
            </div>
        `;
    }

    if (!result.nextIncome) {
        insights += `
            <div class="insight-item">
                ${icon('calendar')}
                <div class="insight-info">
                    <strong>No income in this forecast</strong>
                    <p>Add a paycheck or choose a longer period if you expect one.</p>
                </div>
            </div>
        `;
    }

    if (result.overdue.length) {
        insights += `
            <div class="insight-item">
                ${icon('alert')}
                <div class="insight-info">
                    <strong>${result.overdue.length} overdue transaction${result.overdue.length === 1 ? '' : 's'}</strong>
                    <p>Check payments you still owe or expect to receive.</p>
                </div>
            </div>
        `;
    }

    return insights;
}

export function renderOverview(state) {
    const plan = state.plan;
    const budget = calculateBudget(
        plan, state.settings.horizon, options(state)
    );

    const result = budget.forecast;

    const events = [];
    for (const day of result.timeline) {
        events.push(...day.events.slice(0, 5 - events.length));
        if (events.length === 5) break;
    }

    return `
        ${pageHeader(
            'Budget',
            'Financial overview',
            'See your balance, spending limit and upcoming payments.',
            addButton()
        )}

        <div class="dashboard-grid">

            <div class="balance-hero">

                <div class="hero-top">
                    <span class="hero-label">Current balance</span>

                    <button class="btn btn-small btn-secondary"
                            data-action="edit-balance">
                        Update
                    </button>
                </div>

                <div class="hero-balance">
                    ${money(plan.openingBalance)}
                </div>

                <div class="hero-chart">
                    ${miniChart(result)}
                </div>

                <div class="hero-bottom">

                    <div>
                        <span>Next income</span>
                        <strong>
                            ${result.nextIncome
                                ? money(result.nextIncome.amount)
                                : 'Not scheduled'}
                        </strong>
                    </div>

                    <div>
                        <span>Daily limit · ${result.days} days</span>
                        <strong class="hero-accent">
                            ${money(budget.dailyAllowance)}
                        </strong>
                    </div>

                </div>

            </div>

            <div class="card">

                <div class="card-header">
                    <div>
                        <h3>Upcoming activity</h3>
                        <p>Scheduled income and expenses</p>
                    </div>

                    <a href="#transactions" class="small">View all</a>
                </div>

                <div class="activity-list">
                    ${events.length
                        ? events.map(activity).join('')
                        : emptyState(
                            'Nothing scheduled',
                            'Add an income or expense to start planning.'
                        )}
                </div>

            </div>

        </div>

        <div class="stats-grid">

            ${stat(
                'Safe to spend now',
                money(budget.safeToSpend),
                `Extra after spending and reserve`
            )}

            ${stat(
                'Weekly allowance',
                money(budget.weeklyAllowance),
                `Daily limit × ${budget.weeklyDays} ${budget.weeklyDays === 1 ? 'day' : 'days'}`
            )}

            ${stat(
                'Lowest projected balance',
                money(result.lowestBalance),
                dateLabel(result.lowestDate),
                result.lowestBalance < 0 ? 'negative' : ''
            )}

            ${stat(
                'Safety reserve',
                money(result.reserve),
                'Money you want to keep aside'
            )}

        </div>

        <div class="section-title">
            <h2>Financial insights</h2>
            ${horizonButtons(state.settings.horizon)}
        </div>

        <div class="grid-two">

            <div class="card insight-list">
                ${financialInsights(result, budget)}
            </div>

            <div class="card">

                <div class="card-header">
                    <h3>Your outlook</h3>
                </div>

                <div class="activity-list">

                    <div class="activity-item">
                        <div class="activity-info">
                            <strong>Projected ending balance</strong>
                            <p>${dateLabel(result.endDate)}</p>
                        </div>
                        <strong>${money(result.endingBalance)}</strong>
                    </div>

                    <div class="activity-item">
                        <div class="activity-info">
                            <strong>Estimated daily expenses</strong>
                        </div>
                        <strong>${money(plan.dailyExpense ?? 0)}</strong>
                    </div>

                    <div class="activity-item">
                        <div class="activity-info">
                            <strong>Days before running out of money</strong>
                            <p>Based on your forecast</p>
                        </div>
                        <strong>
                            ${budget.runway}${budget.runwayIsMinimum ? '+' : ''}
                            ${budget.runway === 1 && !budget.runwayIsMinimum ? 'day' : 'days'}
                        </strong>
                    </div>

                </div>

            </div>

        </div>

        <div class="simulator-promo">
            <div>
                <h3>What if you bought it today?</h3>
                <p>Check how a purchase would affect your balance.</p>
            </div>

            <a href="#simulator" class="btn btn-primary">
                Open simulator ${icon('arrow')}
            </a>
        </div>
    `;
}
