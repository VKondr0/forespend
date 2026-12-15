import { getState, getMode } from '../store.js';
import { currencies } from '../storage.js';
import { openModal } from '../ui/modals.js';
import { pageHeader, dateLabel } from '../ui/helpers.js';

export function balanceForm() {
    const state = getState();

    openModal('Update your balance', `
        <form id="balance-form">

            <div class="form-grid">

                <div class="field wide">
                    <label for="current-balance">Balance on the start date</label>
                    <input id="current-balance" name="balance"
                           type="number" step="0.01" required
                           value="${state.plan.openingBalance / 100}">
                </div>

                <div class="field">
                    <label for="daily-expense">Daily spending</label>
                    <input id="daily-expense" name="daily"
                           type="number" min="0" step="0.01"
                           value="${(state.plan.dailyExpense ?? 0) / 100}" required>
                </div>

                <div class="field">
                    <label for="safety-reserve">Safety reserve</label>
                    <input id="safety-reserve" name="reserve"
                           type="number" min="0" step="0.01"
                           value="${(state.plan.reserve ?? 0) / 100}" required>
                </div>

            </div>

            <p class="small muted" style="margin-top: 15px">
                Starting date: ${dateLabel(state.plan.startDate)}.
                Review transaction statuses before adjusting the balance.
            </p>

            <p id="modal-error" class="field-error" role="alert"></p>

            <div class="form-actions">
                <button class="btn btn-secondary" type="button"
                        data-action="close-modal">Cancel</button>

                <button class="btn btn-primary" type="submit">
                    Save changes
                </button>
            </div>

        </form>
    `);
}

export function renderSettings(state) {
    return `
        ${pageHeader(
            'Preferences',
            'Settings',
            'Change your settings or manage your saved data.'
        )}

        <div class="settings-layout">

            <div class="card">
                <h3>Financial preferences</h3>

                <div class="setting-row">
                    <div>
                        <strong>Financial plan</strong>
                        <p>Update your balance, spending and reserve.</p>
                    </div>

                    <button class="btn btn-secondary"
                            data-action="edit-balance">Edit</button>
                </div>

                <div class="setting-row">
                    <div>
                        <strong>Currency</strong>
                        <p>Amounts stay the same when you change currencies.</p>
                    </div>

                    <select id="currency-setting" aria-label="Currency">
                        ${currencies.map(currency => `
                            <option value="${currency}"
                                ${currency === state.settings.currency
                                    ? 'selected' : ''}>
                                ${currency}
                            </option>
                        `).join('')}
                    </select>
                </div>

                <div class="setting-row">
                    <div>
                        <strong>Include expected income</strong>
                        <p>Turn this off to count only confirmed income.</p>
                    </div>

                    <input type="checkbox" id="expected-setting"
                           aria-label="Include expected income"
                           ${state.settings.includeExpected ? 'checked' : ''}>
                </div>

            </div>

            <div class="card">
                <h3>Appearance</h3>

                <div class="setting-row">
                    <div>
                        <strong>Theme</strong>
                        <p>Choose how Forespend looks.</p>
                    </div>

                    <div class="segmented">
                        ${['light', 'dark', 'system'].map(theme => `
                            <button data-action="set-theme"
                                    data-theme="${theme}"
                                    aria-pressed="${theme === state.settings.theme}">
                                ${theme[0].toUpperCase() + theme.slice(1)}
                            </button>
                        `).join('')}
                    </div>
                </div>

                <div class="setting-row">
                    <div>
                        <strong>Private mode</strong>
                        <p>Hide balances in summaries and charts. Forms and exports still show amounts.</p>
                    </div>

                    <input type="checkbox" id="private-setting"
                           aria-label="Private mode"
                           ${state.settings.privateMode ? 'checked' : ''}>
                </div>

            </div>

            <div class="card">
                <h3>Your data</h3>

                <div class="setting-row">
                    <div>
                        <strong>Export backup</strong>
                        <p>Save your financial plan as a JSON file.</p>
                    </div>

                    <button class="btn btn-secondary"
                            data-action="export">Export</button>
                </div>

                <div class="setting-row">
                    <div>
                        <strong>Import backup</strong>
                        <p>Restore a previously saved financial plan.</p>
                    </div>

                    <button class="btn btn-secondary"
                            data-action="import">Import</button>
                </div>

                <div class="setting-row">
                    <div>
                        <strong>Presentation data</strong>
                        <p>Load the sample plan into your regular workspace.</p>
                    </div>

                    <button type="button" class="btn btn-secondary"
                            data-action="load-presentation">Load presentation data</button>
                </div>

                <div class="setting-row">
                    <div>
                        <strong>Demo mode</strong>
                        <p>Explore Forespend without changing your real plan.</p>
                    </div>

                    <button class="btn btn-secondary"
                            data-action="${getMode() === 'demo' ? 'real' : 'demo'}">
                        ${getMode() === 'demo' ? 'Exit demo' : 'Open demo'}
                    </button>
                </div>

                <div class="setting-row">
                    <div>
                        <strong>Reset data</strong>
                        <p>Clear data in the current plan. This cannot be undone.</p>
                    </div>

                    <button class="btn btn-danger"
                            data-action="reset">Reset</button>
                </div>

            </div>

            <p class="small muted">
                Financial data is stored locally in this browser.
                Private mode hides amounts in summaries. It does not encrypt your data.
                Backups contain your financial information.
                Forecasts are estimates.
            </p>

        </div>
    `;
}
