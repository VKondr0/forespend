import { forecast } from '../forecast.js';
import { miniChart, balanceChart } from '../charts.js';

import {
    money,
    dateLabel,
    options,
    pageHeader,
    stat,
    horizonButtons
} from '../ui/helpers.js';

export function forecastTable(result) {
    return `
        <div class="table-wrap">
            <table class="data-table">

                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Income</th>
                        <th>Expenses</th>
                        <th>Lowest balance</th>
                        <th>Closing balance</th>
                    </tr>
                </thead>

                <tbody>

                    ${result.timeline.map(day => `
                        <tr>

                            <td>${dateLabel(day.date)}</td>

                            <td class="positive">
                                ${money(day.income)}
                            </td>

                            <td>${money(day.expenses)}</td>

                            <td class="${day.lowest < 0 ? 'negative' : ''}">
                                ${money(day.lowest)}
                            </td>

                            <td class="${day.closing < 0 ? 'negative' : ''}">
                                ${money(day.closing)}
                            </td>

                        </tr>
                    `).join('')}

                </tbody>

            </table>
        </div>
    `;
}

export function renderForecast(state) {
    const result = forecast(
        state.plan,
        state.settings.horizon,
        options(state)
    );

    return `
        ${pageHeader(
            'Forecast',
            'Cash flow forecast',
            'See how your balance could change over time.',
            horizonButtons(state.settings.horizon)
        )}

        <div class="balance-hero">

            <span class="hero-label">
                Projected ending balance
            </span>

            <div class="hero-balance">
                ${money(result.endingBalance)}
            </div>

            <div class="hero-chart">
                ${miniChart(result)}
            </div>

        </div>

        <div class="stats-grid">

            ${stat(
                'Total income',
                money(result.totalIncome),
                '',
                'positive'
            )}

            ${stat(
                'Total expenses',
                money(result.totalExpenses)
            )}

            ${stat(
                'Lowest balance',
                money(result.lowestBalance),
                dateLabel(result.lowestDate),
                result.lowestBalance < 0 ? 'negative' : ''
            )}

            ${stat(
                'Cash shortfall',
                money(result.shortfall),
                result.firstDeficit
                    ? dateLabel(result.firstDeficit)
                    : 'No projected deficit',
                result.shortfall > 0 ? 'negative' : ''
            )}

        </div>

        <div class="section-title">
            <h2>Balance over time</h2>
        </div>

        <div class="card chart-card">

            <div class="card-header">
                <div>
                    <h3>Cash flow projection</h3>
                    <p>Select a day to see your expected balance.</p>
                </div>
            </div>

            ${balanceChart(result)}

        </div>

        <div class="section-title">
            <h2>Daily breakdown</h2>
        </div>

        <div class="card">

            <p class="small muted">
                The forecast counts expenses before income if they fall on the same day.
                Forecasts depend on the information you enter.
            </p>

            ${forecastTable(result)}

        </div>
    `;
}