import {
    getState,
    getMode,
    saveTransaction,
    deleteTransaction
} from '../store.js';

import {
    pendingEvents,
    reconciliationEvents,
    reconcileActual,
    editPayment,
    downloadCSV
} from '../maintenance.js';

import { today, addDays, toCents } from '../utils.js';

import {
    $,
    money,
    dateLabel,
    escapeHTML,
    toast,
    saved
} from '../ui/helpers.js';

import { openModal } from '../ui/modals.js';

let editor = null;
let undo = null;

function actionButton(action, label, primary = false) {
    return `
        <button type="button"
                class="btn ${primary ? 'btn-primary' : 'btn-secondary'}"
                data-maintenance-action="${action}">
            ${label}
        </button>
    `;
}

export function renderMaintenance(state, page) {
    if (page === 'overview') {
        return `
            <div class="card" style="margin-top: 18px">

                <div class="card-header">

                    <div>
                        <h3>Keep your plan up to date</h3>
                        <p>Review your actual balance and recent payments.</p>
                    </div>

                    ${actionButton('reconcile', 'Update actual balance')}

                </div>

            </div>
        `;
    }

    if (page === 'transactions') {
        return `
            <div class="card" style="margin-top: 18px">

                <div class="card-header">

                    <div>
                        <h3>Individual payments</h3>
                        <p>Edit one payment without changing the rest.</p>
                    </div>

                    ${actionButton('payments', 'Manage payments', true)}

                </div>

                <p class="small muted">

                    Review planned payments, change their dates,
                    adjust amounts or mark completed payments as paid.

                </p>

            </div>
        `;
    }

    if (page === 'settings') {
        return `
            <div class="settings-layout" style="margin-top: 18px">

                <div class="card">

                    <h3>Financial reports</h3>

                    <div class="setting-row">

                        <div>
                            <strong>Cash flow forecast</strong>
                            <p>Daily balances, income and expenses.</p>
                        </div>

                        ${actionButton('forecast-csv', 'Export CSV')}

                    </div>

                    <div class="setting-row">

                        <div>
                            <strong>Scheduled payments</strong>
                            <p>
                                Pending and overdue transactions,
                                including expected income.
                            </p>
                        </div>

                        ${actionButton('payments-csv', 'Export CSV')}

                    </div>

                    <div class="setting-row">

                        <div>
                            <strong>Update actual balance</strong>
                            <p>Update your balance and plan date.</p>
                        </div>

                        ${actionButton('reconcile', 'Review')}

                    </div>

                    <p class="small muted">

                        Reports use your selected forecast period
                        of ${state.settings.horizon} days.

                        CSV files contain actual financial amounts.

                    </p>

                </div>

            </div>
        `;
    }

    return '';
}

function beginEditor(state) {
    editor = {
        mode: getMode(),
        plan: JSON.stringify(state.plan),
        events: []
    };
}

function checkEditor() {
    if (
        !editor ||
        editor.mode !== getMode() ||
        editor.plan !== JSON.stringify(getState().plan)
    ) {
        throw new Error('Your plan has changed. Reopen this window.');
    }
}

function formActions(label) {
    return `
        <div class="form-actions">

            <button type="button"
                    class="btn btn-secondary"
                    data-action="close-modal">
                Cancel
            </button>

            <button type="submit" class="btn btn-primary">
                ${label}
            </button>

        </div>
    `;
}

function reviewRows(events) {
    if (!events.length) {
        return `
            <p class="small muted">
                No pending payments to review for this date.
            </p>
        `;
    }

    return events.map((event, index) => `
        <div class="activity-item">

            <div class="activity-info">

                <strong>${escapeHTML(event.title)}</strong>

                <p>

                    ${dateLabel(event.date)} ·
                    ${money(event.type === 'income'
                        ? event.amount
                        : -event.amount)}

                    ${event.overdue ? ' · Overdue' : ''}

                </p>

            </div>

            <div class="field">

                <label class="sr-only"
                       for="review-${index}">

                    Status of ${escapeHTML(event.title)}

                </label>

                <select id="review-${index}"
                        name="review-${index}" required>

                    <option value="">Review status</option>

                    <option value="planned">
                        Still pending
                    </option>

                    <option value="paid">
                        Included in balance
                    </option>

                    <option value="skipped">
                        Skipped
                    </option>

                </select>

            </div>

        </div>
    `).join('');
}

function loadReview(date) {
    checkEditor();

    editor.events = reconciliationEvents(
        getState().plan,
        date
    );

    $('review-list').innerHTML = reviewRows(editor.events);
    $('maintenance-error').textContent = '';
}

function reconcileForm() {
    const state = getState();
    const plan = state.plan;

    if (plan.startDate > today()) {
        throw new Error('Your financial plan starts in the future');
    }

    beginEditor(state);

    const limit = addDays(plan.startDate, 365);

    const date = today() < limit
        ? today()
        : limit;

    openModal('Update your actual balance', `

        <form id="reconcile-form">

            <div class="stack">

                <p class="muted">

                    Enter your actual available balance.
                    Check which payments are already included.

                </p>

                <div class="form-grid">

                    <div class="field">

                        <label for="reconcile-date">
                            Balance date
                        </label>

                        <input id="reconcile-date"
                               name="date"
                               type="date"
                               min="${plan.startDate}"
                               max="${date}"
                               value="${date}"
                               required>

                    </div>

                    <div class="field">

                        <label for="reconcile-balance">
                            Actual balance
                        </label>

                        <input id="reconcile-balance"
                               name="balance"
                               type="number"
                               step="0.01"
                               placeholder="0.00"
                               required>

                    </div>

                </div>

                <h3>Review your payments</h3>

                <p class="small muted">

                    Payments marked as included in your balance
                    will not be counted again.

                </p>

                <div id="review-list"></div>

                <div class="alert">

                    <p>

                        Unpaid expenses stay in the forecast. Late income is not counted until you move it to a new date. Daily spending still counts on the new start date.

                    </p>

                </div>

                <p id="maintenance-error"
                   class="field-error"
                   role="alert"></p>

            </div>

            ${formActions('Update financial plan')}

        </form>
    `);

    loadReview(date);
}

function fillPayment(index) {
    checkEditor();

    const event = editor.events[index];

    if (!event) return;

    $('payment-amount').value = event.amount / 100;
    $('payment-date').value = event.date;
    $('payment-status').value = 'planned';

    $('payment-original').textContent =
        'Original payment date: ' + dateLabel(event.originalDate);

    $('maintenance-error').textContent = '';
}

function paymentForm() {
    const state = getState();

    beginEditor(state);

    const end = addDays(
        state.plan.startDate,
        state.settings.horizon - 1
    );

    editor.events = pendingEvents(state.plan, end);

    if (!editor.events.length) {
        openModal('Individual payments', `

            <div class="empty-state">

                <h3>No pending payments</h3>

                <p>

                    Add a transaction or extend your forecast period.

                </p>

                <button class="btn btn-secondary"
                        data-action="close-modal">

                    Close

                </button>

            </div>
        `);

        return;
    }

    openModal('Manage individual payment', `

        <form id="payment-form">

            <div class="stack">

                <div class="field">

                    <label for="payment-select">Payment</label>

                    <select id="payment-select"
                            name="payment">

                        ${editor.events.map((event, index) => `

                            <option value="${index}">

                                ${escapeHTML(event.title)},
                                ${dateLabel(event.date)},
                                ${money(event.amount)}

                            </option>

                        `).join('')}

                    </select>

                    <small id="payment-original"></small>

                </div>

                <div class="form-grid">

                    <div class="field">

                        <label for="payment-amount">Amount</label>

                        <input id="payment-amount"
                               name="amount"
                               type="number"
                               min="0.01"
                               step="0.01"
                               required>

                    </div>

                    <div class="field">

                        <label for="payment-date">Payment date</label>

                        <input id="payment-date"
                               name="date"
                               type="date"
                               required>

                    </div>

                    <div class="field wide">

                        <label for="payment-status">Status</label>

                        <select id="payment-status" name="status">

                            <option value="planned">Planned</option>

                            <option value="paid">
                                Paid / received
                            </option>

                            <option value="skipped">Skipped</option>

                        </select>

                    </div>

                </div>

                <p class="small muted">

                    These changes affect only this payment.

                    Mark a payment as paid only if it is already
                    included in your available balance.

                </p>

                <p id="maintenance-error"
                   class="field-error"
                   role="alert"></p>

            </div>

            ${formActions('Save payment')}

        </form>
    `);

    fillPayment(0);
}

export function deleteWithUndo(id) {
    const state = getState();

    const transaction = state.plan.transactions.find(
        t => t.id === id
    );

    if (!transaction) {
        throw new Error('Transaction not found');
    }

    deleteTransaction(id);

    const item = {
        transaction,
        mode: getMode(),
        plan: JSON.stringify(getState().plan)
    };

    $('toasts').querySelector('[data-maintenance-action="undo-delete"]')?.closest('.toast').remove();
    undo = item;

    const message = document.createElement('div');
    message.className = 'toast';

    const text = document.createElement('span');
    text.textContent = 'Transaction deleted.';

    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'btn btn-secondary btn-small';
    button.textContent = 'Undo';

    button.dataset.maintenanceAction = 'undo-delete';

    message.append(text, button);

    $('toasts').append(message);

    button.addEventListener('click', () => {
        if (undo !== item) {
            button.disabled = true;
        }
    });

    setTimeout(() => {
        message.remove();

        if (undo === item) {
            undo = null;
        }
    }, 12000);
}

function undoDelete(button) {
    if (button.disabled) return;

    if (
        !undo ||
        undo.mode !== getMode() ||
        undo.plan !== JSON.stringify(getState().plan)
    ) {
        undo = null;

        button.closest('.toast')?.remove();

        throw new Error(
            'The financial plan has changed. Undo is no longer available.'
        );
    }

    saveTransaction(undo.transaction);

    undo = null;

    button.closest('.toast')?.remove();

    saved('Transaction restored.');
}

export function bindMaintenance() {
    document.addEventListener('click', event => {
        const button = event.target.closest(
            '[data-maintenance-action]'
        );

        if (!button || button.disabled) return;

        const action = button.dataset.maintenanceAction;

        try {
            if (action === 'reconcile') {
                reconcileForm();
            }

            if (action === 'payments') {
                paymentForm();
            }

            if (action === 'undo-delete') {
                undoDelete(button);
            }

            if (
                action === 'forecast-csv' ||
                action === 'payments-csv'
            ) {
                const state = getState();

                if (state.settings.privateMode) {
                    const accepted = confirm(
                        'This report will contain your actual financial amounts. Continue?'
                    );

                    if (!accepted) return;
                }

                downloadCSV(
                    state,
                    action === 'forecast-csv'
                        ? 'forecast'
                        : 'payments'
                );
            }

        } catch (error) {
            toast(error.message);
        }
    });

    document.addEventListener('change', event => {
        const input = event.target;

        try {
            if (input.id === 'payment-select') {
                fillPayment(Number(input.value));
            }

            if (input.id === 'reconcile-date') {
                loadReview(input.value);
            }

        } catch (error) {
            const message = $('maintenance-error');

            if (message) {
                message.textContent = error.message;
            }
        }
    });

    document.addEventListener('submit', event => {
        const form = event.target;

        if (
            form.getAttribute('id') !== 'reconcile-form' &&
            form.getAttribute('id') !== 'payment-form'
        ) {
            return;
        }

        event.preventDefault();

        try {
            checkEditor();

            const data = new FormData(form);

            if (form.getAttribute('id') === 'reconcile-form') {
                const decisions = new Map();

                editor.events.forEach((payment, index) => {
                    decisions.set(
                        payment.id,
                        data.get('review-' + index)
                    );
                });

                reconcileActual(
                    toCents(data.get('balance')),
                    data.get('date'),
                    decisions
                );

                saved('Financial plan updated.');
            }

            if (form.getAttribute('id') === 'payment-form') {
                const payment = editor.events[
                    Number(data.get('payment'))
                ];

                if (!payment) {
                    throw new Error('Select a payment');
                }

                const status = data.get('status');

                if (status === 'paid') {
                    const confirmed = confirm(
                        'Is this payment already included in your available balance?'
                    );

                    if (!confirmed) return;
                }

                editPayment(payment.id, {
                    amount: toCents(data.get('amount')),
                    date: data.get('date'),
                    status
                });

                saved('Payment updated.');
            }

            editor = null;

            $('modal').close();

        } catch (error) {
            $('maintenance-error').textContent = error.message;
        }
    });
}
