import { getState, getMode } from '../store.js';

import {
    simulatePurchase,
    stressTest,
    buildScenario,
    saveScenario
} from '../simulator.js';

import { recoveryPlan } from '../recovery.js';
import { balanceChart } from '../charts.js';
import { addDays, toCents } from '../utils.js';
import { icon } from '../ui/icons.js';
import { openModal } from '../ui/modals.js';

import {
    $,
    money,
    dateLabel,
    escapeHTML,
    options,
    pageHeader,
    emptyState,
    horizonButtons,
    toast,
    saved
} from '../ui/helpers.js';

let simulation = null;
let simulationTab = 'purchase';
let simulationName = '';
let suggestions = [];
let pendingSave = null;

export function resetSimulation() {
    simulation = null;
    simulationName = '';
    suggestions = [];
    pendingSave = null;
}

export function setSimulationTab(tab) {
    simulationTab = tab;
    resetSimulation();
}

function comparisonRow(label, original, changed) {
    return `
        <tr>
            <td>${label}</td>
            <td>${money(original)}</td>
            <td class="${changed < 0 ? 'negative' : ''}">
                ${money(changed)}
            </td>
        </tr>
    `;
}

export function renderSimulationResult() {
    if (!simulation) {
        return `
            <div class="card">
                ${emptyState(
                    'No simulation yet',
                    'Enter a few details to see how your balance could change.'
                )}
            </div>
        `;
    }

    const { original, changed } = simulation;

    let status = 'Your balance stays at or above your reserve';
    let color = 'success';

    if (changed.firstDeficit) {
        status = 'You may run out of money';
        color = 'danger';
    } else if (changed.firstReserveBreach) {
        status = 'Your balance may fall below your reserve';
        color = 'warning';
    }

    return `
        <div class="card simulator-result">

            <div class="alert alert-${color}">

                ${icon(color === 'success' ? 'check' : 'alert')}

                <div>
                    <strong>${status}</strong>

                    <p>
                        ${changed.firstDeficit
                            ? 'First deficit: ' + dateLabel(changed.firstDeficit)
                            : 'Your balance stays at or above zero.'}
                    </p>
                </div>

            </div>

            <h3>Current plan vs. simulation</h3>

            ${balanceChart(original, changed)}

            <div class="table-wrap">

                <table class="data-table">

                    <thead>
                        <tr>
                            <th>Metric</th>
                            <th>Current</th>
                            <th>Simulated</th>
                        </tr>
                    </thead>

                    <tbody>

                        ${comparisonRow(
                            'Lowest balance',
                            original.lowestBalance,
                            changed.lowestBalance
                        )}

                        ${comparisonRow(
                            'Ending balance',
                            original.endingBalance,
                            changed.endingBalance
                        )}

                        ${comparisonRow(
                            'Cash shortfall',
                            original.shortfall,
                            changed.shortfall
                        )}

                        ${comparisonRow(
                            'Reserve shortfall',
                            original.reserveShortfall,
                            changed.reserveShortfall
                        )}

                    </tbody>

                </table>

            </div>

            ${simulation.maximumPurchase != null ? `

                <div class="result-metric">

                    <span>Spending limit including fees</span>

                    <strong>
                        ${money(simulation.maximumPurchase)}
                    </strong>
                    <p class="small muted">Total purchase cost including fees: ${money(simulation.purchaseCost)}</p>

                </div>

            ` : ''}

            ${simulation.delayApplied === false ? `

                <div class="alert alert-warning">

                    There is no upcoming income to delay.

                </div>

            ` : ''}

            ${simulation.delayedIncome ? `

                <p class="small muted">

                    ${escapeHTML(simulation.delayedIncome.title)}
                    moved from
                    ${dateLabel(simulation.delayedIncome.originalDate)}
                    to
                    ${dateLabel(simulation.delayedIncome.newDate)}.

                </p>

            ` : ''}

            <button type="button"
                    class="btn btn-primary"
                    data-sim-save="simulation">

                ${icon('plus')} Save as scenario

            </button>

            <p class="small muted">
                Your plan stays the same until you apply a scenario.
            </p>

        </div>
    `;
}

export function renderRecovery(state) {
    const plan = simulation?.plan || state.plan;

    const result = recoveryPlan(
        plan,
        state.settings.horizon,
        options(state),
        simulation?.changed
    );

    suggestions = result.suggestions;

    if (!result.needed) return '';

    return `
        <div class="section-title">
            <h2>Recovery plan</h2>
        </div>

        <div class="card">

            <div class="card-header">

                <div>
                    <h3>Ways to protect your reserve</h3>

                    <p>Reserve shortfall: ${money(result.gap)}</p>
                </div>

            </div>

            ${suggestions.map((item, index) => {
                let description = '';

                if (item.type === 'reduce-daily') {
                    description =
                        `Reduce estimated daily spending to ${money(item.newDaily)}.`;
                }

                if (item.type === 'additional-funds') {
                    description =
                        `You would need an extra ${money(item.amount)} at the start.`;
                }

                if (item.type === 'reschedule') {
                    description =
                        `Move ${escapeHTML(item.transactionTitle)} from ${dateLabel(item.oldDate)} to ${dateLabel(item.newDate)}.`;
                }

                return `
                    <div class="activity-item"
                         style="flex-wrap: wrap">

                        <div class="activity-info">

                            <strong>${escapeHTML(item.title)}</strong>

                            <p>${description}</p>

                            <p>
                                Remaining shortfall:
                                ${money(item.remainingGap)}
                            </p>

                            <p>
                                Projected lowest balance:
                                ${money(item.lowestBalance)}
                            </p>

                        </div>

                        <div class="page-actions">

                            <span class="badge ${item.resolved
                                ? 'badge-green'
                                : 'badge-orange'}">

                                ${item.resolved ? 'Resolved' : 'Partial'}

                            </span>

                            ${item.type !== 'additional-funds' ? `

                                <button type="button"
                                        class="btn btn-secondary btn-small"
                                        data-sim-save="recovery"
                                        data-index="${index}">

                                    Save scenario

                                </button>

                            ` : ''}

                        </div>

                    </div>
                `;
            }).join('')}

            ${!suggestions.length ? `

                <p class="muted">
                    No adjustment was found for this plan.
                </p>

            ` : ''}

            <p class="small muted" style="margin-top: 16px">

                These are suggestions. Only cut expenses you can change, and add extra money once you receive it.

            </p>

        </div>
    `;
}

function purchaseForm(start, end) {
    return `
        <form id="purchase-form" class="simulator-controls">

            <h3>Can I afford it?</h3>

            <div class="field">

                <label for="purchase-name">Purchase name</label>

                <input id="purchase-name"
                       name="title"
                       placeholder="New headphones"
                       maxlength="100">

            </div>

            <div class="field">

                <label for="purchase-amount">Purchase price</label>

                <input id="purchase-amount"
                       name="amount"
                       type="number"
                       min="0.01"
                       step="0.01"
                       required
                       placeholder="150.00">

            </div>

            <div class="field">

                <label for="purchase-extra">Extra costs</label>

                <input id="purchase-extra"
                       name="extra"
                       type="number"
                       min="0"
                       step="0.01"
                       value="0"
                       required>

                <small>Taxes, shipping or other fees.</small>

            </div>

            <div class="field">

                <label for="purchase-date">Purchase date</label>

                <input id="purchase-date"
                       name="date"
                       type="date"
                       required
                       min="${start}"
                       max="${end}"
                       value="${start}">

            </div>

            <p id="simulation-error"
               class="field-error" role="alert"></p>

            <button type="submit" class="btn btn-primary">
                Simulate purchase
            </button>

        </form>
    `;
}

function stressForm() {
    return `
        <form id="stress-form" class="simulator-controls">

            <h3>What if things change?</h3>

            <div class="range-field">

                <div class="range-heading">

                    <label for="income-delay">Delay next income</label>

                    <strong id="delay-value">5 days</strong>

                </div>

                <input id="income-delay"
                       name="delay"
                       type="range"
                       min="0"
                       max="30"
                       step="1"
                       value="5">

                <div class="range-labels">
                    <span>0 days</span>
                    <span>30 days</span>
                </div>

            </div>

            <div class="field">

                <label for="emergency-expense">
                    Unexpected expense
                </label>

                <input id="emergency-expense"
                       name="emergency"
                       type="number"
                       min="0"
                       step="0.01"
                       value="100"
                       required>

            </div>

            <div class="field">

                <label for="extra-daily">Extra daily spending</label>

                <input id="extra-daily"
                       name="daily"
                       type="number"
                       min="0"
                       step="0.01"
                       value="0"
                       required>

            </div>

            <p id="simulation-error"
               class="field-error" role="alert"></p>

            <button type="submit" class="btn btn-primary">
                Run stress test
            </button>

        </form>
    `;
}

export function renderSimulator(state) {
    const start = state.plan.startDate;
    const end = addDays(start, state.settings.horizon - 1);

    return `
        ${pageHeader(
            'Planning',
            'Financial simulator',
            'Try a purchase or an unexpected expense without changing your plan.',
            horizonButtons(state.settings.horizon)
        )}

        <div class="segmented" style="margin-bottom: 20px">

            <button data-action="simulator-tab"
                    data-tab="purchase"
                    aria-pressed="${simulationTab === 'purchase'}">

                Purchase simulator

            </button>

            <button data-action="simulator-tab"
                    data-tab="stress"
                    aria-pressed="${simulationTab === 'stress'}">

                Stress test

            </button>

        </div>

        <div class="simulator-layout">

            <div class="card">

                ${simulationTab === 'purchase'
                    ? purchaseForm(start, end)
                    : stressForm()}

            </div>

            <div id="simulation-result">

                ${renderSimulationResult()}

            </div>

        </div>

        <div id="recovery-result">

            ${renderRecovery(state)}

        </div>
    `;
}

export function runSimulation(form) {
    const state = getState();
    const data = new FormData(form);
    const days = state.settings.horizon;

    if (form.getAttribute('id') === 'purchase-form') {
        const title = data.get('title').trim();

        simulation = simulatePurchase(
            state.plan,
            {
                title,
                amount: toCents(data.get('amount')),
                extra: toCents(data.get('extra')),
                date: data.get('date')
            },
            days,
            options(state)
        );

        simulationName = title || 'New purchase';

    } else {
        simulation = stressTest(
            state.plan,
            {
                incomeDelay: Number(data.get('delay')),
                emergencyExpense: toCents(data.get('emergency')),
                extraDailyExpense: toCents(data.get('daily'))
            },
            days,
            options(state)
        );

        simulationName = 'Stress test';
    }

    $('simulation-error').textContent = '';

    $('simulation-result').innerHTML =
        renderSimulationResult();

    $('recovery-result').innerHTML =
        renderRecovery(state);
}

function saveForm(plan, name) {
    const state = getState();

    pendingSave = {
        mode: getMode(),
        base: JSON.stringify(state.plan),
        plan: structuredClone(plan)
    };

    openModal('Save scenario', `

        <form id="save-simulation-form">

            <div class="stack">

                <div class="field">

                    <label for="saved-simulation-name">
                        Scenario name
                    </label>

                    <input id="saved-simulation-name"
                           name="name"
                           maxlength="100"
                           required
                           value="${escapeHTML(name.slice(0, 100))}">

                </div>

                <p class="small muted">

                    This saves a scenario without changing your current plan.

                </p>

                <p id="save-simulation-error"
                   class="field-error"
                   role="alert"></p>

            </div>

            <div class="form-actions">

                <button type="button"
                        class="btn btn-secondary"
                        data-action="close-modal">

                    Cancel

                </button>

                <button type="submit" class="btn btn-primary">

                    Save scenario

                </button>

            </div>

        </form>
    `);
}

export function bindSimulationSaves() {
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-sim-save]');

        if (!button || button.disabled) return;

        try {
            if (button.dataset.simSave === 'simulation') {
                if (!simulation) {
                    throw new Error('Run a simulation first');
                }

                saveForm(simulation.plan, simulationName);
            }

            if (button.dataset.simSave === 'recovery') {
                const item = suggestions[Number(button.dataset.index)];

                if (!item || item.type === 'additional-funds') {
                    throw new Error('This option is unavailable');
                }

                const name = simulationName
                    ? simulationName + ': ' + item.title
                    : item.title;

                saveForm(item.plan, name);
            }

        } catch (error) {
            toast(error.message);
        }
    });

    document.addEventListener('input', event => {
        const form = event.target.closest(
            '#purchase-form, #stress-form'
        );

        if (!form || !simulation) return;

        resetSimulation();

        $('simulation-result').innerHTML =
            renderSimulationResult();

        $('recovery-result').innerHTML =
            renderRecovery(getState());
    });

    document.addEventListener('submit', event => {
        const form = event.target;

        if (form.getAttribute('id') !== 'save-simulation-form') return;

        event.preventDefault();

        try {
            const state = getState();

            if (
                !pendingSave ||
                pendingSave.mode !== getMode() ||
                pendingSave.base !== JSON.stringify(state.plan)
            ) {
                throw new Error(
                    'Your plan has changed. Run the simulation again.'
                );
            }

            const data = new FormData(form);

            const scenario = buildScenario(
                state.plan,
                data.get('name'),
                pendingSave.plan
            );

            saveScenario(scenario);

            pendingSave = null;

            $('modal').close();

            saved('Scenario saved.');

            $('saved-scenarios')?.scrollIntoView({
                block: 'start'
            });

        } catch (error) {
            $('save-simulation-error').textContent =
                error.message;
        }
    });
}
