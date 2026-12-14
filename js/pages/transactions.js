import { getState, newId, saveTransaction } from '../store.js';
import { effectiveTransaction } from '../recurrence.js';
import { FREQUENCIES, types } from '../validation.js';
import { toCents } from '../utils.js';
import { openModal } from '../ui/modals.js';
import { $, money, dateLabel, escapeHTML, saved, pageHeader, emptyState, addButton } from '../ui/helpers.js';

let transactionFilter = 'all';
let transactionSearch = '';
const categories = ['Housing', 'Food', 'Transport', 'Shopping', 'Education', 'Entertainment', 'Health', 'Subscriptions', 'Utilities', 'Travel', 'Income', 'Savings', 'Other'];

export function setTransactionFilter(value) { transactionFilter = value; }
export function setTransactionSearch(value) { transactionSearch = value; }

function displayLabel(value) {
    const labels = { all: 'All types', biweekly: 'Every two weeks', paid: 'Paid / received', skipped: 'Skipped', none: 'No repeat' };
    return labels[value] || value.charAt(0).toUpperCase() + value.slice(1);
}

function selectOptions(values, selected) {
    return values.map(value => `<option value="${escapeHTML(value)}" ${value === selected ? 'selected' : ''}>${escapeHTML(displayLabel(value))}</option>`).join('');
}

function repeatLabel(rule) {
    const interval = rule.interval ?? 1;
    if (interval === 1 && rule.frequency !== 'custom') return displayLabel(rule.frequency);
    const units = { monthly: 'month', yearly: 'year', weekly: 'week', biweekly: 'week' };
    const count = rule.frequency === 'biweekly' ? interval * 2 : interval;
    return count === 1 ? 'Daily' : `Every ${count} ${units[rule.frequency] || 'day'}s`;
}

export function transactionRows(state) {
    const search = transactionSearch.toLowerCase().trim();
    const list = state.plan.transactions.map(effectiveTransaction).filter(t =>
        (transactionFilter === 'all' || t.type === transactionFilter) &&
        (t.title + ' ' + (t.category || '')).toLowerCase().includes(search)
    ).sort((a, b) => a.date.localeCompare(b.date));

    if (!list.length) return `<tr><td colspan="6">${emptyState('No transactions found', 'Add a transaction or change your filters.', addButton())}</td></tr>`;

    return list.map(t => `
        <tr>
            <td><strong>${escapeHTML(t.title)}</strong>
                <p class="small muted">${escapeHTML(t.category || 'Other')}${t.recurrence ? ' · ' + repeatLabel(t.recurrence) : ''}</p></td>
            <td>${dateLabel(t.date)}</td>
            <td><span class="badge">${escapeHTML(displayLabel(t.type))}</span></td>
            <td><span class="badge ${t.status === 'paid' ? 'badge-green' : ''}">${escapeHTML(displayLabel(t.status || 'planned'))}</span></td>
            <td class="amount ${t.type === 'income' ? 'positive' : ''}">${t.type === 'income' ? '+' : '−'}${money(t.amount)}</td>
            <td><button class="btn btn-small btn-secondary" data-action="edit-transaction" data-id="${escapeHTML(t.id)}">Edit</button>
                <button class="btn btn-small btn-ghost" data-action="delete-transaction" data-id="${escapeHTML(t.id)}">Delete</button></td>
        </tr>`).join('');
}

export function renderTransactions(state) {
    return `${pageHeader('Payments', 'Transactions', 'Keep track of income, bills and future expenses.', addButton())}
        <div class="card">
            <div class="toolbar">
                <input class="search-input" id="transaction-search" type="search" aria-label="Search transactions" placeholder="Search transactions..." value="${escapeHTML(transactionSearch)}">
                <div class="filter-group"><select id="transaction-filter" aria-label="Filter by transaction type">${selectOptions(['all', ...types], transactionFilter)}</select></div>
            </div>
            <div class="table-wrap"><table class="data-table transaction-table">
                <thead><tr><th>Transaction</th><th>Starting date</th><th>Type</th><th>Status</th><th>Amount</th><th>Actions</th></tr></thead>
                <tbody id="transaction-rows">${transactionRows(state)}</tbody>
            </table></div>
        </div>
        <p class="small muted" style="margin-top:15px">Each row shows a single transaction or the default schedule for a series. Use Manage payments to change one payment.</p>`;
}

function field(label, name, control, wide = false) {
    return `<div class="field${wide ? ' wide' : ''}"><label for="transaction-${name}">${label}</label>${control}</div>`;
}

function input(name, value, attrs = '') {
    return `<input id="transaction-${name}" name="${name}" value="${escapeHTML(value)}" ${attrs}>`;
}

function select(name, values, value) {
    return `<select id="transaction-${name}" name="${name}">${selectOptions(values, value)}</select>`;
}

export function transactionForm(id) {
    const state = getState();
    const existing = state.plan.transactions.find(t => t.id === id);
    const t = existing ? effectiveTransaction(existing) : { title: '', amount: '', type: 'expense', date: state.plan.startDate, category: 'Other', priority: 'flexible', certainty: 'confirmed', status: 'planned' };

    openModal(existing ? 'Edit transaction' : 'New transaction', `
        <form id="transaction-form">
            <input type="hidden" name="recordId" value="${escapeHTML(t.id || '')}">
            <div class="form-grid">
                ${field('Name', 'title', input('title', t.title, 'required maxlength="100" placeholder="Rent, paycheck, groceries..."'), true)}
                ${field('Amount', 'amount', input('amount', t.amount ? t.amount / 100 : '', 'type="number" min="0.01" step="0.01" required'))}
                ${field('Date', 'date', input('date', t.date, 'type="date" required'))}
                ${field('Type', 'type', select('type', types, t.type))}
                ${field('Category', 'category', input('category', t.category || 'Other', 'list="category-list" maxlength="50"') + `<datalist id="category-list">${categories.map(c => `<option value="${c}"></option>`).join('')}</datalist>`)}
                ${field('Priority', 'priority', select('priority', ['flexible', 'essential'], t.priority || (t.type === 'bill' ? 'essential' : 'flexible')))}
                ${field('Income status', 'certainty', select('certainty', ['confirmed', 'expected'], t.certainty || 'confirmed'))}
                ${field('Repeat', 'frequency', select('frequency', ['none', ...FREQUENCIES], t.recurrence?.frequency || 'none'))}
                ${field('Repeat interval', 'interval', input('interval', t.recurrence?.interval || 1, 'type="number" min="1" max="365" step="1"') + '<small>For example, 2 with Monthly means every 2 months. Custom uses days.</small>')}
                ${field('Repeat through', 'until', input('until', t.recurrence?.until || '', 'type="date"'))}
                ${field('Status', 'status', select('status', ['planned', 'paid', 'skipped'], t.status || 'planned'))}
                ${field('Note (optional)', 'note', `<textarea id="transaction-note" name="note" maxlength="500">${escapeHTML(t.note || '')}</textarea>`, true)}
            </div>
            <p class="small muted" style="margin-top:15px">For a repeat, the status applies to the entire series. Only mark a payment as paid if your balance already includes it.</p>
            <p class="field-error" id="modal-error" role="alert"></p>
            <div class="form-actions"><button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Save transaction</button></div>
        </form>`);

    const form = $('transaction-form');
    function updateFields() {
        const repeats = form.elements.frequency.value !== 'none';
        const income = form.elements.type.value === 'income';
        for (const [name, visible] of Object.entries({
            interval: repeats, until: repeats, priority: !income, certainty: income
        })) {
            const input = form.elements[name];
            input.closest('.field').hidden = !visible;
            input.disabled = !visible;
        }
        form.elements.interval.required = repeats;
        form.elements.until.min = form.elements.date.value;
    }
    form.addEventListener('change', event => {
        if (event.target.name === 'type') {
            form.elements.priority.value = event.target.value === 'bill' ? 'essential' : 'flexible';
        }
        updateFields();
    });
    updateFields();
}

export function saveTransactionForm(form) {
    const data = new FormData(form);
    const item = getState().plan.transactions.find(t => t.id === data.get('recordId'));
    const existing = item && effectiveTransaction(item);
    const t = {
        id: data.get('recordId') || newId(), title: data.get('title').trim(),
        amount: toCents(data.get('amount')), type: data.get('type'), date: data.get('date'),
        category: data.get('category').trim() || 'Other', priority: data.get('priority') || 'flexible',
        certainty: data.get('certainty') || 'confirmed', status: data.get('status'), note: data.get('note').trim()
    };
    if (data.get('frequency') !== 'none') {
        t.recurrence = { frequency: data.get('frequency'), interval: Number(data.get('interval')) || 1 };
        if (data.get('until')) t.recurrence.until = data.get('until');
    }
    const sameSchedule = existing && existing.date === t.date &&
        existing.recurrence?.frequency === t.recurrence?.frequency &&
        (existing.recurrence?.interval ?? 1) === (t.recurrence?.interval ?? 1) &&
        (existing.recurrence?.until || '') === (t.recurrence?.until || '');
    if (sameSchedule && existing.overrides) {
        t.overrides = existing.overrides;
        if (t.status !== existing.status && t.status !== 'planned') {
            for (const change of Object.values(t.overrides)) {
                if (change.status === 'planned') delete change.status;
            }
        }
    }
    if (existing?.overrides && !sameSchedule && !confirm('Changing the schedule will reset individual payment changes. Continue?')) return;
    saveTransaction(t);
    $('modal').close();
    saved('Transaction saved.');
}
