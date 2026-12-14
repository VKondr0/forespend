import { getState, getMode, newId } from '../store.js';
import { changeOccurrence } from '../recurrence.js';
import { forecast } from '../forecast.js';
import { toCents } from '../utils.js';
import { balanceChart } from '../charts.js';

import {
    buildScenario,
    saveScenario,
    duplicateScenario,
    deleteScenario,
    applyScenario
} from '../simulator.js';

import {
    $,
    money,
    dateLabel,
    escapeHTML,
    options,
    emptyState,
    toast,
    saved
} from '../ui/helpers.js';

import { icon } from '../ui/icons.js';
import { openModal } from '../ui/modals.js';

let editor = null;

function getForecast(plan, state) {
    return forecast(
        plan,
        state.settings.horizon,
        options(state)
    );
}

function isStale(scenario, state) {
    return scenario.baseSignature !== JSON.stringify(state.plan);
}

function statusBadge(result) {
    if (result.firstDeficit) {
        return '<span class="badge badge-red">Shortfall</span>';
    }

    if (result.firstReserveBreach) {
        return '<span class="badge badge-orange">Below reserve</span>';
    }

    return '<span class="badge badge-green">Stable</span>';
}

function newScenarioButton() {
    return `
        <button type="button"
                class="btn btn-primary"
                data-scenario-action="new">

            ${icon('plus')} New scenario

        </button>
    `;
}

function scenarioRow(scenario, state, signature) {
    const result = getForecast(scenario.plan, state);
    const stale = scenario.baseSignature !== signature;
    const id = escapeHTML(scenario.id);

    return `
        <tr>
            <td>
                <strong>${escapeHTML(scenario.name)}</strong>

                ${stale ? `
                    <p class="small warning">Based on an older plan</p>
                ` : ''}

                <p class="small muted">
                    ${dateLabel(result.startDate)}
                </p>
            </td>

            <td class="${result.lowestBalance < 0 ? 'negative' : ''}">
                ${money(result.lowestBalance)}
            </td>

            <td>${money(result.endingBalance)}</td>

            <td>${statusBadge(result)}</td>

            <td>
                <div class="page-actions">

                    <button class="btn btn-secondary btn-small"
                            data-scenario-action="compare"
                            data-id="${id}">
                        Compare
                    </button>

                    <button class="btn btn-secondary btn-small"
                            data-scenario-action="edit"
                            data-id="${id}">
                        Edit
                    </button>

                    <button class="btn btn-ghost btn-small"
                            data-scenario-action="duplicate"
                            data-id="${id}">
                        Duplicate
                    </button>

                    <button class="btn btn-primary btn-small"
                            data-scenario-action="apply"
                            data-id="${id}"
                            ${stale ? 'disabled' : ''}>
                        Apply
                    </button>

                    <button class="btn btn-ghost btn-small"
                            data-scenario-action="delete"
                            data-id="${id}">
                        Delete
                    </button>

                </div>
            </td>
        </tr>
    `;
}

export function renderScenarios(state) {
    const original = state.scenarios.length ? getForecast(state.plan, state) : null;
    const signature = JSON.stringify(state.plan);

    return `
        <section id="saved-scenarios">

            <div class="section-title">

                <div>
                    <h2>Scenario builder</h2>

                    <p class="small muted">
                        Compare plans without changing your balance.
                    </p>
                </div>

                ${newScenarioButton()}

            </div>

            <div class="card">

                ${state.scenarios.length ? `

                    <div class="table-wrap">

                        <table class="data-table">

                            <thead>
                                <tr>
                                    <th>Scenario</th>
                                    <th>Lowest balance</th>
                                    <th>Ending balance</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>

                                <tr>
                                    <td>
                                        <strong>Current plan</strong>

                                        <p class="small muted">
                                            ${dateLabel(original.startDate)}
                                        </p>
                                    </td>

                                    <td>
                                        ${money(original.lowestBalance)}
                                    </td>

                                    <td>
                                        ${money(original.endingBalance)}
                                    </td>

                                    <td>${statusBadge(original)}</td>

                                    <td>
                                        <span class="badge">
                                            Active plan
                                        </span>
                                    </td>
                                </tr>

                                ${state.scenarios.map(scenario =>
                                    scenarioRow(scenario, state, signature)
                                ).join('')}

                            </tbody>

                        </table>

                    </div>

                ` : emptyState(
                    'What would you change?',
                    'Create a scenario to explore different spending, income and upcoming expenses.',
                    newScenarioButton()
                )}

                <p class="small muted" style="margin-top: 16px">

                    All scenarios use the selected forecast length
                    of ${state.settings.horizon} days.

                    Older scenarios may use a different starting date
                    or balance.

                    Only scenarios based on your current plan can be applied.

                </p>

            </div>

        </section>
    `;
}

function comparison(original, changed, sameDates = true) {
    const difference =
        changed.endingBalance - original.endingBalance;

    return `
        <div class="stack">

            ${statusBadge(changed)}

            ${sameDates
                ? balanceChart(original, changed)
                : `
                    <div class="alert alert-warning">
                        These plans start on different dates, so they cover different periods.
                    </div>

                    ${balanceChart(changed)}
                `}

            <div class="table-wrap">

                <table class="data-table">

                    <thead>
                        <tr>
                            <th>Metric</th>
                            <th>Current</th>
                            <th>Scenario</th>
                        </tr>
                    </thead>

                    <tbody>

                        <tr>
                            <td>Lowest balance</td>
                            <td>${money(original.lowestBalance)}</td>
                            <td>${money(changed.lowestBalance)}</td>
                        </tr>

                        <tr>
                            <td>Ending balance</td>
                            <td>${money(original.endingBalance)}</td>
                            <td>${money(changed.endingBalance)}</td>
                        </tr>

                        <tr>
                            <td>Total income</td>
                            <td>${money(original.totalIncome)}</td>
                            <td>${money(changed.totalIncome)}</td>
                        </tr>

                        <tr>
                            <td>Total expenses</td>
                            <td>${money(original.totalExpenses)}</td>
                            <td>${money(changed.totalExpenses)}</td>
                        </tr>

                        <tr>
                            <td>Cash shortfall</td>
                            <td>${money(original.shortfall)}</td>
                            <td>${money(changed.shortfall)}</td>
                        </tr>

                        <tr>
                            <td>Reserve shortfall</td>
                            <td>${money(original.reserveShortfall)}</td>
                            <td>${money(changed.reserveShortfall)}</td>
                        </tr>

                    </tbody>

                </table>

            </div>

            ${sameDates ? `

                <div class="result-metric">

                    <span>Change in ending balance</span>

                    <strong class="${difference < 0 ? 'negative' : 'positive'}">

                        ${difference > 0 ? '+' : ''}${money(difference)}

                    </strong>

                </div>

            ` : ''}

            <p class="small muted">

                ${changed.firstDeficit
                    ? 'First projected deficit: ' +
                        dateLabel(changed.firstDeficit)
                    : 'No projected negative balance.'}

            </p>

        </div>
    `;
}

function scenarioForm(id) {
    const state = getState();

    const existing = state.scenarios.find(
        scenario => scenario.id === id
    );

    const plan = existing
        ? existing.plan
        : state.plan;

    const result = forecast(
        plan,
        state.settings.horizon,
        options(state)
    );

    const events = result.timeline.flatMap(day => day.events);

    editor = {
        mode: getMode(),
        existing,
        basePlan: structuredClone(state.plan),
        plan: structuredClone(plan),
        events
    };

    openModal(existing ? 'Edit scenario' : 'New scenario', `

        <form id="scenario-form">

            <div class="stack">

                ${existing && isStale(existing, state) ? `

                    <div class="alert alert-warning">

                        This scenario is based on an older plan.
                        You can edit it, but it cannot replace
                        your current financial plan.

                    </div>

                ` : ''}

                <div class="field">

                    <label for="scenario-name">Scenario name</label>

                    <input id="scenario-name"
                           name="name"
                           maxlength="100"
                           required
                           placeholder="Weekend trip"
                           value="${escapeHTML(existing?.name || '')}">

                </div>

                <div class="field">

                    <label for="scenario-daily">
                        Estimated daily spending
                    </label>

                    <input id="scenario-daily"
                           name="daily"
                           type="number"
                           min="0"
                           step="0.01"
                           required
                           value="${(plan.dailyExpense ?? 0) / 100}">

                </div>

                <hr>

                <h3>Add a transaction</h3>

                <p class="small muted">
                    Leave the name and amount blank to skip this step.
                </p>

                <div class="form-grid">

                    <div class="field wide">

                        <label for="scenario-transaction">
                            Transaction name
                        </label>

                        <input id="scenario-transaction"
                               name="title"
                               maxlength="100"
                               placeholder="Concert tickets">

                    </div>

                    <div class="field">

                        <label for="scenario-amount">Amount</label>

                        <input id="scenario-amount"
                               name="amount"
                               type="number"
                               min="0.01"
                               step="0.01">

                    </div>

                    <div class="field">

                        <label for="scenario-type">Type</label>

                        <select id="scenario-type" name="type">
                            <option value="expense">Expense</option>
                            <option value="income">Income</option>
                            <option value="bill">Bill</option>
                        </select>

                    </div>

                    <div class="field wide">

                        <label for="scenario-date">Date</label>

                        <input id="scenario-date"
                               name="date"
                               type="date"
                               min="${result.startDate}"
                               max="${result.endDate}"
                               value="${result.startDate}">

                    </div>

                </div>

                <hr>

                <h3>Change an upcoming transaction</h3>

                <p class="small muted">
                    Choose a payment to move, edit or skip.
                </p>

                <div class="field">

                    <label for="scenario-event">Transaction</label>

                    <select id="scenario-event" name="event">

                        <option value="">No changes</option>

                        ${events.map((event, index) => `

                            <option value="${index}">

                                ${escapeHTML(event.title)},
                                ${dateLabel(event.date)},
                                ${money(event.amount)}

                            </option>

                        `).join('')}

                    </select>

                </div>

                <div class="field">

                    <label for="scenario-change">Change</label>

                    <select id="scenario-change" name="change">
                        <option value="move">Change date</option>
                        <option value="amount">Change amount</option>
                        <option value="skip">Skip payment</option>
                    </select>

                </div>

                <div class="form-grid">

                    <div class="field">

                        <label for="scenario-new-date">New date</label>

                        <input id="scenario-new-date"
                               name="newDate"
                               type="date"
                               min="${result.startDate}">

                    </div>

                    <div class="field">

                        <label for="scenario-new-amount">
                            New amount
                        </label>

                        <input id="scenario-new-amount"
                               name="newAmount"
                               type="number"
                               min="0.01"
                               step="0.01">

                    </div>

                </div>

                <p class="small muted">

                    Changes only affect this scenario. Skipping a bill here does not cancel the actual bill.

                </p>

                <p id="scenario-error"
                   class="field-error"
                   role="alert"></p>

                <div id="scenario-preview"></div>

                <div class="form-actions">

                    <button type="button"
                            class="btn btn-ghost"
                            data-action="close-modal">
                        Cancel
                    </button>

                    <button type="submit"
                            class="btn btn-secondary"
                            value="preview">
                        Preview
                    </button>

                    <button type="submit"
                            class="btn btn-primary"
                            value="save">
                        Save scenario
                    </button>

                </div>

            </div>

        </form>
    `);

    const form = $('scenario-form');
    function updateFields() {
        const selected = form.elements.event.value !== '';
        const change = form.elements.change.value;
        for (const [name, visible] of Object.entries({
            change: selected,
            newDate: selected && change === 'move',
            newAmount: selected && change === 'amount'
        })) {
            const input = form.elements[name];
            input.disabled = !visible;
            input.required = visible;
            input.closest('.field').hidden = !visible;
        }
        form.elements.date.required = form.elements.amount.value !== '';
    }
    form.addEventListener('input', updateFields);
    updateFields();
}

function readScenario(form) {
    const data = new FormData(form);
    const plan = structuredClone(editor.plan);

    const name = data.get('name').trim();

    if (!name) {
        throw new Error('Enter a scenario name');
    }

    plan.dailyExpense = toCents(data.get('daily'));

    if (data.get('title').trim() && !data.get('amount')) {
        throw new Error('Enter an amount for the new transaction or clear its name.');
    }

    if (data.get('amount') !== '') {
        const type = data.get('type');

        plan.transactions.push({
            id: newId(),
            title: data.get('title').trim() || 'New transaction',
            type,
            amount: toCents(data.get('amount')),
            date: data.get('date'),
            category: type === 'income' ? 'Income' : 'Other',
            status: 'planned',
            certainty: 'confirmed',
            priority: type === 'bill' ? 'essential' : 'flexible'
        });
    }

    if (data.get('event') !== '') {
        const event = editor.events[Number(data.get('event'))];
        const change = data.get('change');

        if (!event) {
            throw new Error('Select a valid transaction');
        }

        if (change === 'move') {
            const date = data.get('newDate');

            if (!date) {
                throw new Error('Choose a new transaction date');
            }

            changeOccurrence(plan, event, { date });
        }

        if (change === 'amount') {
            const amount = toCents(data.get('newAmount'));

            if (amount <= 0) {
                throw new Error('Enter an amount greater than zero');
            }

            changeOccurrence(plan, event, { amount });
        }

        if (change === 'skip') {
            changeOccurrence(plan, event, {
                status: 'skipped'
            });
        }
    }

    if (editor.existing) {
        return {
            ...editor.existing,
            name,
            plan
        };
    }

    return buildScenario(
        editor.basePlan,
        name,
        plan
    );
}

function compareSavedScenario(scenario, state) {
    const original = getForecast(state.plan, state);
    const changed = getForecast(scenario.plan, state);

    openModal(scenario.name, `

        ${isStale(scenario, state) ? `

            <div class="alert alert-warning"
                 style="margin-bottom: 18px">

                Your original financial plan has changed
                since this scenario was created.

            </div>

        ` : ''}

        ${comparison(
            original,
            changed,
            original.startDate === changed.startDate
        )}

        <div class="form-actions">

            <button class="btn btn-secondary"
                    data-action="close-modal">
                Close
            </button>

        </div>
    `);
}

export function bindScenarios() {
    document.addEventListener('click', event => {
        const button = event.target.closest(
            '[data-scenario-action]'
        );

        if (!button || button.disabled) return;

        const action = button.dataset.scenarioAction;
        const id = button.dataset.id;

        const state = getState();

        const scenario = state.scenarios.find(
            item => item.id === id
        );

        try {
            if (action === 'new') {
                scenarioForm();
                return;
            }

            if (!scenario) {
                throw new Error('Scenario not found');
            }

            if (action === 'edit') {
                scenarioForm(id);
            }

            if (action === 'compare') {
                compareSavedScenario(scenario, state);
            }

            if (action === 'duplicate') {
                duplicateScenario(id);
                saved('Scenario duplicated.');
            }

            if (action === 'delete') {
                if (confirm('Delete this scenario?')) {
                    deleteScenario(id);
                    saved('Scenario deleted.');
                }
            }

            if (action === 'apply') {
                if (isStale(scenario, state)) {
                    throw new Error('This scenario is outdated');
                }

                const confirmed = confirm(
                    'Replace your current financial plan with "' +
                    scenario.name + '"? This does not move real money.'
                );

                if (confirmed) {
                    applyScenario(id);
                    saved('Scenario applied to your plan.');
                }
            }

        } catch (error) {
            toast(error.message);
        }
    });

    document.addEventListener('input', event => {
        if (event.target.closest('#scenario-form')) {
            $('scenario-preview').innerHTML = '';
        }
    });

    document.addEventListener('submit', event => {
        const form = event.target;

        if (form.getAttribute('id') !== 'scenario-form') return;

        event.preventDefault();

        try {
            if (!editor || editor.mode !== getMode()) {
                throw new Error('Reopen the scenario editor');
            }

            const state = getState();

            if (
                JSON.stringify(state.plan) !==
                JSON.stringify(editor.basePlan)
            ) {
                throw new Error('Your plan has changed. Reopen the editor.');
            }

            const scenario = readScenario(form);

            const original = getForecast(state.plan, state);
            const changed = getForecast(scenario.plan, state);

            $('scenario-error').textContent = '';

            if (event.submitter?.value === 'save') {
                saveScenario(scenario);

                $('modal').close();

                editor = null;

                saved('Scenario saved.');
            } else {
                $('scenario-preview').innerHTML = comparison(
                    original,
                    changed,
                    original.startDate === changed.startDate
                );
            }

        } catch (error) {
            $('scenario-error').textContent = error.message;
        }
    });
}
