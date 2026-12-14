import { getState } from '../store.js';
import { toCents } from '../utils.js';

import {
    checkGoal,
    goalForecast,
    goalProgress,
    saveGoal,
    deleteGoal,
    addSavings
} from '../goals.js';

import {
    $,
    money,
    dateLabel,
    escapeHTML,
    options,
    pageHeader,
    stat,
    emptyState,
    toast,
    saved
} from '../ui/helpers.js';

import { icon } from '../ui/icons.js';
import { openModal } from '../ui/modals.js';

function newGoalButton() {
    return `
        <button class="btn btn-primary"
                data-goal-action="new">
            ${icon('plus')} New goal
        </button>
    `;
}

function goalStatus(details) {
    const statuses = {
        complete: ['Completed', 'green'],
        safe: ['Fits your plan', 'green'],
        reserve: ['Uses your reserve', 'orange'],
        deficit: ['Projected shortfall', 'red'],
        overdue: ['Past deadline', 'red'],
        'no-date': ['No deadline', ''],
        unchecked: ['Not verified', '']
    };

    const [label, color] = statuses[details.status];

    return `
        <span class="badge ${color ? 'badge-' + color : ''}">
            ${label}
        </span>
    `;
}

function goalInsight(details) {
    if (details.status === 'complete') {
        return `
            <div class="alert alert-success">
                ${icon('check')}
                <div>
                    <strong>You reached your goal!</strong>
                    <p>You’ve saved the full amount.</p>
                </div>
            </div>
        `;
    }

    if (details.status === 'no-date') {
        return `
            <p class="small muted">
                Add a target date to see how much to save each week.
            </p>
        `;
    }

    if (details.status === 'overdue') {
        return `
            <div class="alert alert-warning">
                The target date has passed.
                Update your deadline to create a new savings plan.
            </div>
        `;
    }

    if (details.status === 'unchecked') {
        return `
            <p class="small muted">
                The deadline is beyond the 365-day forecast. The weekly amount is an estimate.
            </p>
        `;
    }

    const result = details.result;

    if (details.status === 'deficit') {
        return `
            <div class="alert alert-danger">

                ${icon('alert')}

                <div>
                    <strong>You may run out of money</strong>

                    <p>
                        Projected deficit: ${money(result.shortfall)}.
                        First deficit on ${dateLabel(result.firstDeficit)}.
                    </p>
                </div>

            </div>
        `;
    }

    if (details.status === 'reserve') {
        return `
            <div class="alert alert-warning">

                ${icon('shield')}

                <div>
                    <strong>Your balance may fall below your reserve</strong>

                    <p>
                        Lowest projected balance:
                        ${money(result.lowestBalance)}.
                    </p>
                </div>

            </div>
        `;
    }

    return `
        <div class="alert alert-success">

            ${icon('check')}

            <div>
                <strong>This schedule fits your plan</strong>

                <p>
                    Your balance stays at or above your reserve
                    through ${dateLabel(result.endDate)}.
                </p>
            </div>

        </div>
    `;
}

function goalCard(goal, state, base) {
    const details = checkGoal(
        state.plan,
        goal,
        state.settings.horizon,
        options(state),
        base
    );

    return `
        <article class="card goal-card">

            <div class="goal-top">

                <div class="stat-icon">
                    ${icon('goals')}
                </div>

                <div>
                    <h3>${escapeHTML(goal.title)}</h3>
                    <p class="small muted">
                        ${goal.date
                            ? 'Target: ' + dateLabel(goal.date)
                            : 'No target date'}
                    </p>
                </div>

            </div>

            ${goalStatus(details)}

            <div>

                <div class="goal-amount">

                    <strong>${money(goal.saved)}</strong>

                    <span>of ${money(goal.target)}</span>

                </div>

                <div class="progress-track"
                     role="progressbar"
                     aria-label="${escapeHTML(goal.title)} progress"
                     aria-valuemin="0"
                     aria-valuemax="100"
                     aria-valuenow="${details.percent}">

                    <div class="progress-fill"
                         style="width: ${details.percent}%"></div>

                </div>

                <div class="goal-footer">

                    <span>${details.percent}% saved</span>

                    <span>
                        ${money(details.remaining)} remaining
                    </span>

                </div>

            </div>

            ${details.weekly != null ? `

                <div class="result-metric">

                    <span>Weekly contribution</span>

                    <strong>${money(details.weekly)}</strong>

                    <p class="small muted">

                        ${details.payments === 1 ? '1 payment.' : details.payments + ' payments. The last one may be smaller.'}

                    </p>

                    <p class="small muted">

                        ${dateLabel(details.start)}${details.payments > 1 ? ' to ' + dateLabel(details.lastDate) : ''}

                    </p>

                </div>

            ` : ''}

            ${goalInsight(details)}

            <div class="page-actions">

                ${details.remaining > 0 ? `

                    <button class="btn btn-primary btn-small"
                            data-goal-action="contribute"
                            data-id="${escapeHTML(goal.id)}">

                        ${icon('plus')} Add savings

                    </button>

                ` : ''}

                <button class="btn btn-secondary btn-small"
                        data-goal-action="edit"
                        data-id="${escapeHTML(goal.id)}">
                    Edit
                </button>

                <button class="btn btn-ghost btn-small"
                        data-goal-action="delete"
                        data-id="${escapeHTML(goal.id)}">
                    Delete
                </button>

            </div>

        </article>
    `;
}

export function renderGoals(state) {
    const goals = state.goals;
    const base = goals.length
        ? goalForecast(state.plan, goals, state.settings.horizon, options(state))
        : null;

    let totalSaved = 0;
    let totalTarget = 0;
    let totalRemaining = 0;
    let completed = 0;

    for (const goal of goals) {
        const progress = goalProgress(goal);

        totalSaved += goal.saved;
        totalTarget += goal.target;
        totalRemaining += progress.remaining;

        if (!progress.remaining) completed++;
    }

    return `
        ${pageHeader(
            'Savings',
            'Financial goals',
            'See how much you need to save to reach your goals.',
            newGoalButton()
        )}

        <div class="stats-grid">

            ${stat(
                'Total saved',
                money(totalSaved),
                'Across all goals',
                'positive'
            )}

            ${stat(
                'Combined target',
                money(totalTarget)
            )}

            ${stat(
                'Remaining to save',
                money(totalRemaining)
            )}

            ${stat(
                'Completed goals',
                completed + ' / ' + goals.length
            )}

        </div>

        <div class="section-title">
            <h2>Your goals</h2>
            <span class="small muted">
                ${goals.length} goal${goals.length === 1 ? '' : 's'}
            </span>
        </div>

        ${goals.length ? `

            <div class="goals-grid">

                ${goals.map(goal =>
                    goalCard(goal, state, base)
                ).join('')}

            </div>

        ` : `

            <div class="card">

                ${emptyState(
                    'Start saving for something',
                    'Create a goal for your next purchase, trip or emergency fund.',
                    newGoalButton()
                )}

            </div>

        `}

        <div class="card" style="margin-top: 20px">

            <div class="card-header">
                <div>
                    <h3>How savings forecasts work</h3>
                    <p>Plan your goals without changing your actual balance.</p>
                </div>
            </div>

            <p class="small muted">
                The app calculates how much to save each week and checks it against your forecast. After a contribution, the next one is due in a week or by your deadline, whichever comes first.
            </p>

            <p class="small muted" style="margin-top: 10px">
                Goals are checked one at a time. You might not be able to save for all of them at once. Suggested savings are not added to your transactions automatically.
            </p>

            <p class="small muted" style="margin-top: 10px">
                Keep money already set aside outside your available
                balance to avoid counting it twice.
            </p>

        </div>
    `;
}

function goalForm(id) {
    const state = getState();

    const existing = state.goals.find(
        goal => goal.id === id
    );

    const goal = existing || {
        id: '',
        title: '',
        target: '',
        saved: 0,
        date: ''
    };

    openModal(existing ? 'Edit goal' : 'New financial goal', `

        <form id="goal-form">

            <input type="hidden" name="recordId"
                   value="${escapeHTML(goal.id)}">

            <div class="form-grid">

                <div class="field wide">

                    <label for="goal-title">Goal name</label>

                    <input id="goal-title" name="title"
                           maxlength="100" required
                           value="${escapeHTML(goal.title)}"
                           placeholder="New laptop, emergency fund...">

                </div>

                <div class="field">

                    <label for="goal-target">Target amount</label>

                    <input id="goal-target" name="target"
                           type="number" min="0.01"
                           step="0.01" required
                           value="${goal.target
                               ? goal.target / 100
                               : ''}">

                </div>

                <div class="field">

                    <label for="goal-saved">Already saved</label>

                    <input id="goal-saved" name="saved"
                           type="number" min="0"
                           step="0.01" required
                           value="${goal.saved / 100}">

                </div>

                <div class="field wide">

                    <label for="goal-date">
                        Target date (optional)
                    </label>

                    <input id="goal-date" name="date"
                           type="date"
                           value="${escapeHTML(goal.date || '')}">

                </div>

            </div>

            <p class="small muted" style="margin-top: 15px">

                Already saved means money that has been set aside.
                Editing this amount does not change your available balance.

            </p>

            <p class="field-error"
               id="goal-error" role="alert"></p>

            <div class="form-actions">

                <button type="button" class="btn btn-secondary"
                        data-action="close-modal">
                    Cancel
                </button>

                <button type="submit" class="btn btn-primary">
                    Save goal
                </button>

            </div>

        </form>
    `);
}

function contributionForm(id) {
    const state = getState();

    const goal = state.goals.find(
        item => item.id === id
    );

    if (!goal) {
        throw new Error('Goal not found');
    }

    const progress = goalProgress(goal);

    openModal('Add savings', `

        <form id="contribution-form">

            <input type="hidden" name="recordId"
                   value="${escapeHTML(goal.id)}">

            <div class="stack">

                <div>

                    <h3>${escapeHTML(goal.title)}</h3>

                    <p class="small muted">

                        Remaining: ${money(progress.remaining)}

                    </p>

                </div>

                <div class="field">

                    <label for="contribution-amount">
                        Amount saved
                    </label>

                    <input id="contribution-amount"
                           name="amount"
                           type="number" step="0.01"
                           min="0.01"
                           max="${progress.remaining / 100}"
                           required>

                </div>

                <label class="checkbox-row">

                    <input name="excluded" type="checkbox">

                    <span>
                        This money is already excluded from
                        my available balance.
                    </span>

                </label>

                <p class="small muted">
                    Leave this unchecked if you want to subtract the savings from your available balance.
                </p>

            </div>

            <p class="field-error"
               id="goal-error" role="alert"></p>

            <div class="form-actions">

                <button type="button" class="btn btn-secondary"
                        data-action="close-modal">
                    Cancel
                </button>

                <button type="submit" class="btn btn-primary">
                    Record savings
                </button>

            </div>

        </form>
    `);
}

export function bindGoals() {
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-goal-action]');

        if (!button) return;

        const action = button.dataset.goalAction;
        const id = button.dataset.id;

        try {
            if (action === 'new') {
                goalForm();
            }

            if (action === 'edit') {
                goalForm(id);
            }

            if (action === 'contribute') {
                contributionForm(id);
            }

            if (action === 'delete') {
                const confirmed = confirm(
                    'Delete this goal? Previously saved money will not be returned to your balance.'
                );

                if (confirmed) {
                    deleteGoal(id);
                    saved('Goal deleted.');
                }
            }

        } catch (error) {
            toast(error.message);
        }
    });

    document.addEventListener('submit', event => {
        const form = event.target;

        if (
            form.getAttribute('id') !== 'goal-form' &&
            form.getAttribute('id') !== 'contribution-form'
        ) {
            return;
        }

        event.preventDefault();

        const data = new FormData(form);

        try {
            if (form.getAttribute('id') === 'goal-form') {
                if (toCents(data.get('saved')) > toCents(data.get('target'))) {
                    throw new Error('The saved amount is higher than your target.');
                }
                saveGoal({
                    id: data.get('recordId'),
                    title: data.get('title').trim(),
                    target: toCents(data.get('target')),
                    saved: toCents(data.get('saved')),
                    date: data.get('date') || null
                });

                saved('Goal saved.');
            }

            if (form.getAttribute('id') === 'contribution-form') {
                addSavings(
                    data.get('recordId'),
                    toCents(data.get('amount')),
                    data.has('excluded')
                );

                saved('Savings recorded.');
            }

            $('modal').close();

        } catch (error) {
            $('goal-error').textContent = error.message;
        }
    });
}
