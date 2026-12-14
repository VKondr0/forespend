import { getState, getMode } from '../store.js';
import { addMonths, parseDate, today } from '../utils.js';

import {
    monthStart,
    calendarEnd,
    getCalendarMonth
} from '../calendar.js';

import {
    money,
    dateLabel,
    escapeHTML,
    options,
    pageHeader,
    stat
} from '../ui/helpers.js';

let currentMonth = null;
let selectedDate = null;
let workspace = null;

function defaultDate(plan) {
    const date = today();

    if (date >= plan.startDate && date <= calendarEnd(plan)) {
        return date;
    }

    return plan.startDate;
}

function syncCalendar(state) {
    const plan = state.plan;
    const key = getMode() + ':' + plan.startDate;

    if (workspace !== key || !currentMonth) {
        workspace = key;
        selectedDate = defaultDate(plan);
        currentMonth = monthStart(selectedDate);
    }
}

function renderDay(cell, reserve, privateMode) {
    if (!cell) {
        return '<div aria-hidden="true"></div>';
    }

    const { date, number, day } = cell;
    const classes = ['calendar-day'];

    if (date === today()) classes.push('today');
    if (date === selectedDate) classes.push('selected');
    if (!day) classes.push('outside');

    let status = '';
    let color = '';

    if (day && day.lowest < 0) {
        classes.push('has-deficit');

        status = 'Deficit';
        color = 'negative';
    } else if (day && day.lowest < reserve) {
        status = 'Reserve';
        color = 'warning';
    }

    if (!day) {
        return `
            <div class="${classes.join(' ')}"
                 title="No forecast for this day">

                <span class="day-number">${number}</span>

            </div>
        `;
    }

    const income = day.events.some(
        event => event.type === 'income'
    );

    const expense = day.events.some(
        event => event.type !== 'income'
    );

    const label = dateLabel(date) +
        ', closing balance ' + money(day.closing) +
        (status ? ', ' + status : '');

    return `
        <button type="button"
                class="${classes.join(' ')}"
                data-calendar-date="${date}"
                aria-pressed="${date === selectedDate}"
                ${date === today() ? 'aria-current="date"' : ''}
                aria-label="${escapeHTML(label)}">

            <span class="day-number">${number}</span>

            <span class="day-amount ${day.closing < 0 ? 'negative' : ''}">
                ${privateMode ? '•••' : money(day.closing)}
            </span>

            ${status ? `
                <span class="day-amount ${color}">
                    ${status}
                </span>
            ` : ''}

            <span class="calendar-events" aria-hidden="true">

                ${income
                    ? '<i class="calendar-dot income"></i>'
                    : ''}

                ${expense
                    ? '<i class="calendar-dot expense"></i>'
                    : ''}

            </span>

        </button>
    `;
}

function detailRow(title, value, color = '', note = '') {
    return `
        <div class="activity-item">

            <div class="activity-info">

                <strong>${escapeHTML(title)}</strong>

                ${note ? `<p>${escapeHTML(note)}</p>` : ''}

            </div>

            <strong class="amount ${color}">
                ${value}
            </strong>

        </div>
    `;
}

function renderDetails(day, reserve) {
    let warning = '';

    if (day.lowest < 0) {
        warning = `
            <div class="alert alert-danger">
                You may run out of money on this day.
            </div>
        `;
    } else if (day.lowest < reserve) {
        warning = `
            <div class="alert alert-warning">
                Your balance may fall below your reserve.
            </div>
        `;
    }

    return `
        <div class="card">

            <div class="card-header">
                <div>
                    <h3>${dateLabel(day.date)}</h3>
                    <p>Expected payments and balance</p>
                </div>
            </div>

            ${warning}

            <div class="activity-list">

                ${detailRow(
                    'Opening balance',
                    money(day.opening)
                )}

                ${day.events.map(event => detailRow(
                    event.title,
                    money(event.type === 'income'
                        ? event.amount
                        : -event.amount),
                    event.type === 'income'
                        ? 'positive'
                        : 'negative',
                    event.category +
                        (event.overdue ? ' (overdue)' : '')
                )).join('')}

                ${detailRow(
                    'Estimated daily spending',
                    money(-day.dailyExpense),
                    'negative'
                )}

                ${detailRow(
                    'Lowest balance',
                    money(day.lowest),
                    day.lowest < 0 ? 'negative' : ''
                )}

                ${detailRow(
                    'Closing balance',
                    money(day.closing),
                    day.closing < 0 ? 'negative' : ''
                )}

            </div>

            <p class="small muted" style="margin-top: 15px">
                The forecast counts expenses before income if they fall on the same day.
            </p>

        </div>
    `;
}

export function renderCalendar(state) {
    syncCalendar(state);

    const plan = state.plan;

    const month = getCalendarMonth(
        plan,
        currentMonth,
        options(state)
    );

    let selected = month.monthDays.find(
        day => day.date === selectedDate
    );

    if (!selected) {
        selected = month.monthDays[0];
        selectedDate = selected.date;
    }

    const label = parseDate(currentMonth).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC'
    });

    const jumpLabel = defaultDate(plan) === today()
        ? 'Today'
        : 'Plan start';

    const first = month.monthDays[0];
    const last = month.monthDays[month.monthDays.length - 1];

    const period = dateLabel(first.date) +
        ' to ' + dateLabel(last.date);

    return `
        ${pageHeader(
            'Payments',
            'Financial calendar',
            'See your upcoming payments and daily projected balances.',
            '<a href="#transactions" class="btn btn-secondary">View transactions</a>'
        )}

        <div class="card">

            <div class="calendar-header">

                <h2>${label}</h2>

                <div class="page-actions">

                    <button type="button"
                            class="btn btn-secondary btn-small"
                            data-calendar-move="home">
                        ${jumpLabel}
                    </button>

                    <button type="button"
                            class="icon-btn"
                            data-calendar-move="-1"
                            aria-label="Previous month"
                            ${month.canGoBack ? '' : 'disabled'}>
                        &lsaquo;
                    </button>

                    <button type="button"
                            class="icon-btn"
                            data-calendar-move="1"
                            aria-label="Next month"
                            ${month.canGoNext ? '' : 'disabled'}>
                        &rsaquo;
                    </button>

                </div>

            </div>

            <div class="calendar-grid">

                ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
                    .map(day => `
                        <div class="calendar-weekday">
                            ${day}
                        </div>
                    `).join('')}

                ${month.cells.map(cell =>
                    renderDay(
                        cell,
                        plan.reserve,
                        state.settings.privateMode
                    )
                ).join('')}

            </div>

            <div class="chart-legend">

                <span class="legend-item">
                    <i class="calendar-dot income"></i>
                    Scheduled income
                </span>

                <span class="legend-item">
                    <i class="calendar-dot expense"></i>
                    Scheduled expense
                </span>

                <span class="legend-item">
                    Select a day to see its closing balance and payments.
                </span>

            </div>

        </div>

        <div class="calendar-summary">
            <span>${dateLabel(selected.date)}</span>
            <strong>Closing balance: ${money(selected.closing)}</strong>
            <a href="#selected-day" data-day-details>View details</a>
        </div>

        <div class="stats-grid">

            ${stat(
                'Projected income',
                money(month.income),
                period,
                'positive'
            )}

            ${stat(
                'Projected expenses',
                money(month.expenses),
                period
            )}

            ${stat(
                'Lowest balance',
                money(month.lowest),
                period,
                month.lowest < 0 ? 'negative' : ''
            )}

            ${stat(
                'Closing balance',
                money(month.closing),
                dateLabel(last.date),
                month.closing < 0 ? 'negative' : ''
            )}

        </div>

        <div class="section-title" id="selected-day" tabindex="-1">
            <h2>Selected day</h2>
        </div>

        ${renderDetails(selected, plan.reserve)}

        <p class="small muted" style="margin-top: 15px">

            The calendar shows up to 365 days from your plan start date. It does not show past balances.

        </p>
    `;
}

export function bindCalendar(render) {
    document.addEventListener('click', event => {
        if (event.target.closest('[data-day-details]')) {
            event.preventDefault();
            document.getElementById('selected-day').focus();
            document.getElementById('selected-day').scrollIntoView();
            return;
        }
        const button = event.target.closest(
            '[data-calendar-date], [data-calendar-move]'
        );

        if (!button || button.disabled) return;

        const state = getState();

        syncCalendar(state);

        if (button.dataset.calendarDate) {
            selectedDate = button.dataset.calendarDate;
        } else if (button.dataset.calendarMove === 'home') {
            selectedDate = defaultDate(state.plan);
            currentMonth = monthStart(selectedDate);
        } else {
            currentMonth = addMonths(
                currentMonth,
                Number(button.dataset.calendarMove)
            );

            selectedDate = null;
        }

        render();

        const selected = document.querySelector(
            '[data-calendar-date][aria-pressed="true"]'
        );

        selected?.focus({ preventScroll: true });
    });
}
