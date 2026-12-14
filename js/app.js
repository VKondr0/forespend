import {
    getState,
    getStorageError,
    subscribe
} from './store.js';

import { today } from './utils.js';
import { bindCharts } from './charts.js';

import {
    $,
    dateLabel,
    escapeHTML
} from './ui/helpers.js';

import {
    getPage,
    renderNavigation,
    applyTheme
} from './ui/navigation.js';

import { bindEvents } from './ui/events.js';
import { closeModal } from './ui/modals.js';

import { renderOverview } from './pages/overview.js';
import { renderForecast } from './pages/forecast.js';
import { renderTransactions } from './pages/transactions.js';
import { renderSettings } from './pages/settings.js';

import {
    renderSimulator,
    resetSimulation,
    bindSimulationSaves
} from './pages/simulator.js';

import {
    renderCalendar,
    bindCalendar
} from './pages/calendar.js';

import {
    renderGoals,
    bindGoals
} from './pages/goals.js';

import {
    renderScenarios,
    bindScenarios
} from './pages/scenarios.js';

import {
    renderMaintenance,
    bindMaintenance
} from './pages/maintenance.js';

function renderSimulatorPage(state) {
    return renderSimulator(state) + renderScenarios(state);
}

const pages = {
    overview: renderOverview,
    transactions: renderTransactions,
    forecast: renderForecast,
    simulator: renderSimulatorPage,
    calendar: renderCalendar,
    goals: renderGoals,
    settings: renderSettings
};

function render() {
    const state = getState();

    applyTheme(state);

    $('skip-content').hidden = !state.initialized;
    $('setup').hidden = state.initialized;
    $('app').hidden = !state.initialized;

    if (!state.initialized) {
        $('page').replaceChildren();
        $('setup-error').textContent = getStorageError() || '';
        $('setup-recovery').hidden = !getStorageError();
        return;
    }

    renderNavigation();

    const page = getPage();
    let content = '';

    try {
        const renderPage = pages[page] || renderOverview;

        content = renderPage(state);
        content += renderMaintenance(state, page);

    } catch (error) {
        content = `
            <div class="alert alert-danger">
                ${escapeHTML(error.message)}
            </div>
        `;
    }

    const storageError = getStorageError();

    if (storageError) {
        content = `
            <div class="alert alert-warning"
                 style="margin-bottom: 18px">

                <div style="flex: 1">${escapeHTML(storageError)}</div>
                <button type="button" class="btn btn-secondary btn-small" data-action="reload">Reload</button>

            </div>
        ` + content;
    }

    if (state.plan.startDate !== today()) {
        content = `
            <div class="alert alert-warning"
                 style="margin-bottom: 18px">

                <div style="flex: 1">

                    <strong>Update your plan</strong>

                    <p>
                        Your forecast starts on
                        ${dateLabel(state.plan.startDate)}.

                        Check your current balance and recent payments.
                    </p>

                </div>

                ${state.plan.startDate < today() ? `

                    <button class="btn btn-secondary btn-small"
                            data-maintenance-action="reconcile">

                        Review

                    </button>

                ` : ''}

            </div>
        ` + content;
    }

    $('page').innerHTML = content;
}

if (new URLSearchParams(location.search).get('from') === 'presentation') {
    document.querySelectorAll('.presentation-return').forEach(link => {
        link.hidden = false;
    });
}

bindEvents(render);
bindCharts();
bindCalendar(render);
bindGoals();
bindScenarios();
bindMaintenance();
bindSimulationSaves();

window.addEventListener('hashchange', () => {
    closeModal();
    resetSimulation();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
});

matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', () => applyTheme(getState()));

subscribe(() => {
    resetSimulation();
    render();
});

render();
