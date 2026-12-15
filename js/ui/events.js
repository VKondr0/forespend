import {
    getState,
    getSettings,
    getMode,
    updateState,
    updatePlan,
    updateSettings,
    setMode,
    resetData,
    importData
} from '../store.js';

import { today, toCents } from '../utils.js';
import { downloadBackup } from '../storage.js';
import { loadPresentationPlan } from '../presentation.js';
import { $, toast, saved } from './helpers.js';
import { navigate } from './navigation.js';

import {
    transactionRows,
    transactionForm,
    saveTransactionForm,
    setTransactionSearch,
    setTransactionFilter
} from '../pages/transactions.js';

import {
    runSimulation,
    setSimulationTab
} from '../pages/simulator.js';

import { balanceForm } from '../pages/settings.js';
import { deleteWithUndo } from '../pages/maintenance.js';

function clearWorkspaceUI() {
    setTransactionSearch('');
    setTransactionFilter('all');
    $('setup-form').reset();
    $('toasts').replaceChildren();
}

// Changing the forecast period or appearance should keep the numbers being tested.
function updateDisplay(changes) {
    const form = document.querySelector('.simulator-controls');
    const submitted = document.querySelector('.simulator-result');
    updateSettings(changes);
    if (!form) return;

    const next = $(form.id);
    if (!next) return;
    for (const [name, value] of new FormData(form)) {
        next.elements[name].value = value;
    }
    next.elements.delay?.dispatchEvent(new Event('input', { bubbles: true }));
    if (submitted && next.checkValidity()) next.requestSubmit();
}

export function bindEvents(render) {
    document.addEventListener('click', async event => {
        if (event.target.closest('#skip-content')) {
            event.preventDefault();
            $('page').focus();
            return;
        }

        const button = event.target.closest('[data-action]');

        if (!button || button.disabled) return;

        const action = button.dataset.action;
        if (button.getAttribute('aria-pressed') === 'true' && action !== 'privacy') return;

        try {
            if (action === 'demo' || action === 'real') {
                clearWorkspaceUI();
                setMode(action);
                navigate('overview');
            }

            if (action === 'reload') {
                location.reload();
            }

            if (action === 'settings') {
                navigate('settings');
            }

            if (action === 'privacy') {
                updateDisplay({
                    privateMode: !getSettings().privateMode
                });
            }

            if (action === 'theme') {
                const dark = document.documentElement.dataset.theme === 'dark';

                updateDisplay({ theme: dark ? 'light' : 'dark' });
            }

            if (action === 'set-theme') {
                updateSettings({
                    theme: button.dataset.theme
                });
            }

            if (action === 'horizon') {
                updateDisplay({
                    horizon: Number(button.dataset.days)
                });
            }

            if (action === 'edit-balance') {
                balanceForm();
            }

            if (action === 'add-transaction') {
                transactionForm();
            }

            if (action === 'edit-transaction') {
                transactionForm(button.dataset.id);
            }

            if (action === 'delete-transaction') {
                const confirmed = confirm(
                    'Delete this transaction or recurring series?'
                );

                if (confirmed) {
                    deleteWithUndo(button.dataset.id);
                }
            }

            if (action === 'close-modal') {
                $('modal').close();
            }

            if (action === 'simulator-tab') {
                setSimulationTab(button.dataset.tab);
                render();
            }

            if (action === 'export') {
                if (getState().settings.privateMode) {
                    const confirmed = confirm(
                        'Your backup contains actual financial data. Continue?'
                    );

                    if (!confirmed) return;
                }

                downloadBackup(getState());
            }

            if (action === 'load-presentation') {
                button.disabled = true;
                try {
                    const text = await loadPresentationPlan();
                    if (!button.isConnected || button.closest('[hidden]') || $('modal').open) return;

                    const replace = getState().initialized || $('setup-balance').value ||
                        !$('setup-recovery').hidden;
                    if (replace && !confirm('Replace your regular plan, goals and scenarios with presentation data? Your demo data will stay the same.')) return;

                    importData(text, 'real');
                    clearWorkspaceUI();
                    navigate('overview');
                    saved('Presentation data loaded.');
                } finally {
                    button.disabled = false;
                }
            }

            if (action === 'import') {
                $('backup-input').click();
            }

            if (action === 'reset') {
                const confirmed = confirm(
                    'Clear all data in this plan?'
                );

                if (confirmed) {
                    resetData();
                    clearWorkspaceUI();
                    navigate('overview');

                    saved('Workspace reset.');
                }
            }

        } catch (error) {
            toast(error.message);
        }
    });

    document.addEventListener('submit', event => {
        const form = event.target;

        const id = form.getAttribute('id');
        const forms = [
            'setup-form',
            'transaction-form',
            'balance-form',
            'purchase-form',
            'stress-form'
        ];

        if (!forms.includes(id)) return;

        event.preventDefault();

        try {
            const data = new FormData(form);

            if (id === 'setup-form') {
                updateState(state => {
                    state.plan.startDate = today();

                    state.plan.openingBalance =
                        toCents(data.get('balance'));

                    state.plan.dailyExpense =
                        toCents(data.get('daily'));

                    state.plan.reserve =
                        toCents(data.get('reserve'));

                    state.settings.currency =
                        data.get('currency');

                    state.initialized = true;
                });

                form.reset();
                navigate('overview');
            }

            if (id === 'transaction-form') {
                saveTransactionForm(form);
            }

            if (id === 'balance-form') {
                updatePlan({
                    openingBalance: toCents(data.get('balance')),
                    dailyExpense: toCents(data.get('daily')),
                    reserve: toCents(data.get('reserve'))
                });

                $('modal').close();

                saved('Financial plan updated.');
            }

            if (
                id === 'purchase-form' ||
                id === 'stress-form'
            ) {
                runSimulation(form);
            }

        } catch (error) {
            const message = form.querySelector('.field-error');

            if (message) {
                message.textContent = error.message;
            } else {
                toast(error.message);
            }
        }
    });

    document.addEventListener('input', event => {
        const input = event.target;

        if (input.id === 'transaction-search') {
            setTransactionSearch(input.value);

            $('transaction-rows').innerHTML =
                transactionRows(getState());
        }

        if (input.id === 'income-delay') {
            $('delay-value').textContent =
                input.value + (input.value === '1' ? ' day' : ' days');
        }
    });

    document.addEventListener('change', event => {
        const input = event.target;

        // WebKit can keep a cleared optional date invalid even when validity.valid is true.
        if (input.type === 'date' && !input.required && !input.value &&
            input.validity.valid && input.matches(':invalid')) {
            input.value = '';
        }

        if (input.id === 'transaction-filter') {
            setTransactionFilter(input.value);

            $('transaction-rows').innerHTML =
                transactionRows(getState());
        }

        try {
            if (input.id === 'currency-setting') {
                if (confirm('Change the currency label? The amounts will stay the same.')) {
                    updateSettings({ currency: input.value });
                } else {
                    render();
                }
            }
            if (input.id === 'private-setting') updateSettings({ privateMode: input.checked });
            if (input.id === 'expected-setting') updateSettings({ includeExpected: input.checked });
        } catch (error) {
            render();
            toast(error.message);
        }
    });

    $('backup-input').addEventListener('change', async event => {
        const file = event.target.files[0];

        if (!file) return;

        try {
            // A UTF-8 file can use up to three bytes per UTF-16 code unit.
            if (file.size > 15000000) {
                throw new Error('Backup file is too large');
            }

            const confirmed = confirm(
                'Replace this workspace with the imported backup?'
            );

            if (confirmed) {
                const mode = getMode();
                const text = await file.text();
                if (getMode() !== mode) throw new Error('Switch back to the original plan to import.');

                importData(text);
                clearWorkspaceUI();
                navigate('overview');

                saved('Backup imported.');
            }

        } catch (error) {
            toast(error.message);
        } finally {
            event.target.value = '';
        }
    });
}
