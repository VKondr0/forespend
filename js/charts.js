import { getSettings } from './store.js';
import { formatMoney, parseDate } from './utils.js';
import { escapeHTML } from './ui/helpers.js';

export function miniChart(result) {
    if (getSettings().privateMode) {
        return '<p class="hero-label">Chart hidden in private mode</p>';
    }

    const balances = [
        result.openingBalance,
        ...result.timeline.map(day => day.closing)
    ];

    const min = Math.min(...balances);
    const max = Math.max(...balances);
    const range = max - min || 1;

    const points = balances.map((balance, i) => {
        const x = 5 + i / (balances.length - 1) * 390;
        const y = 90 - (balance - min) / range * 80;

        return `${x},${y}`;
    });

    return `
        <svg viewBox="0 0 400 100" role="img"
             aria-label="Projected closing balance">

            <polygon points="5,100 ${points.join(' ')} 395,100"
                     fill="#ddef9c" opacity="0.08"/>

            <polyline points="${points.join(' ')}"
                      fill="none" stroke="#ddef9c"
                      stroke-width="2.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"/>

        </svg>
    `;
}

export function balanceChart(result, comparison = null) {
    const settings = getSettings();

    if (settings.privateMode) {
        return '<p class="muted">Chart hidden in private mode.</p>';
    }

    const width = 760;
    const height = 260;

    const left = 92;
    const right = width - 18;
    const top = 20;
    const bottom = height - 40;

    const days = result.timeline;
    const other = comparison?.timeline;

    const values = [0, result.reserve, result.openingBalance];

    for (const day of days) {
        values.push(day.closing, day.lowest);
    }

    if (comparison) {
        values.push(comparison.openingBalance, comparison.reserve);

        for (const day of other) {
            values.push(day.closing, day.lowest);
        }
    }

    const min = Math.min(...values);
    const max = Math.max(...values);
    const padding = Math.max(100, (max - min) * 0.08);

    const low = min - padding;
    const high = max + padding;

    function x(index) {
        return left + index / days.length * (right - left);
    }

    function y(amount) {
        return bottom - (amount - low) / (high - low) * (bottom - top);
    }

    function money(amount) {
        return formatMoney(amount, settings.currency);
    }

    const dates = new Intl.DateTimeFormat('en-US', {
        month: 'short', day: 'numeric', timeZone: 'UTC'
    });
    const shortDate = date => dates.format(parseDate(date));

    let grid = '';

    const axisFormat = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: settings.currency,
        notation: 'compact',
        maximumFractionDigits: 1
    });

    for (let i = 0; i <= 4; i++) {
        const value = low + (high - low) * i / 4;
        const label = axisFormat.format(value / 100);

        grid += `
            <line class="chart-grid"
                  x1="${left}" x2="${right}"
                  y1="${y(value)}" y2="${y(value)}"/>

            <text class="chart-axis-label"
                  x="${left - 10}" y="${y(value) + 4}"
                  text-anchor="end">
                ${escapeHTML(label)}
            </text>
        `;
    }

    const indexes = days.length <= 3
        ? [days.length - 1]
        : [0, Math.floor((days.length - 1) / 2), days.length - 1];

    for (const index of indexes) {
        grid += `
            <text class="chart-axis-label"
                  x="${x(index + 1)}"
                  y="${height - 12}"
                  text-anchor="${index === days.length - 1 ? 'end' : 'middle'}">

                ${shortDate(days[index].date)}

            </text>
        `;
    }

    function getPoints(data, key, opening) {
        const points = [`${x(0)},${y(opening)}`];

        for (let i = 0; i < data.length; i++) {
            points.push(`${x(i + 1)},${y(data[i][key])}`);
        }

        return points.join(' ');
    }

    const mainKey = comparison ? 'lowest' : 'closing';

    const mainLine = getPoints(
        days,
        mainKey,
        result.openingBalance
    );

    const secondLine = comparison
        ? getPoints(other, 'lowest', comparison.openingBalance)
        : getPoints(days, 'lowest', result.openingBalance);

    const details = [];

    for (let i = 0; i < days.length; i++) {
        const day = days[i];

        let text = shortDate(day.date);

        if (comparison) {
            text += ` | Current low: ${money(day.lowest)}`;
            text += ` | Simulated low: ${money(other[i].lowest)}`;
        } else {
            text += ` | Closing: ${money(day.closing)}`;
            text += ` | Lowest: ${money(day.lowest)}`;
            text += ` | Income: ${money(day.income)}`;
            text += ` | Expenses: ${money(day.expenses)}`;
        }

        details.push({
            x: x(i + 1),
            y: y(day[mainKey]),
            secondY: y(comparison ? other[i].lowest : day.lowest),
            text
        });
    }

    const first = details[0];

    return `
        <div class="chart-explorer"
             data-chart="${escapeHTML(JSON.stringify(details))}">

            <div class="chart-container">

                <svg viewBox="0 0 ${width} ${height}"
                     role="img"
                     aria-label="${comparison
                         ? 'Comparison of daily lowest balances'
                         : 'Forecast of daily balances'}">

                    ${grid}

                    <line class="chart-zero"
                          x1="${left}" x2="${right}"
                          y1="${y(0)}" y2="${y(0)}"/>

                    ${result.reserve > 0 ? `
                        <line class="chart-reserve"
                              x1="${left}" x2="${right}"
                              y1="${y(result.reserve)}"
                              y2="${y(result.reserve)}"/>
                    ` : ''}

                    <polyline class="chart-line"
                              points="${mainLine}"/>

                    <polyline class="chart-secondary-line"
                              points="${secondLine}"
                              stroke-dasharray="${comparison ? 'none' : '5 4'}"/>

                    <line data-chart-cursor
                          x1="${first.x}" x2="${first.x}"
                          y1="${top}" y2="${bottom}"
                          stroke="var(--muted)"
                          stroke-dasharray="3 4"/>

                    <circle data-chart-point
                            cx="${first.x}" cy="${first.y}"
                            r="4.5" fill="var(--chart-line)"/>

                    <circle data-chart-second-point
                            cx="${first.x}" cy="${first.secondY}"
                            r="4.5" fill="var(--chart-secondary)"/>

                </svg>

            </div>

            <div class="chart-legend">

                <span class="legend-item">
                    <i class="legend-dot"></i>
                    ${comparison ? 'Current lowest balance' : 'Closing balance'}
                </span>

                <span class="legend-item">
                    <i class="legend-dot secondary"></i>
                    ${comparison ? 'Simulated lowest balance' : 'Lowest daily balance'}
                </span>

                ${result.reserve > 0 ? `
                    <span class="legend-item">
                        <i class="legend-dot reserve"></i>
                        Reserve
                    </span>
                ` : ''}

                <span class="legend-item">
                    <i class="legend-dot"
                       style="background:var(--red)"></i>
                    Zero balance
                </span>

            </div>

            <label class="chart-scrubber small muted">

                Select a day

                <input type="range" data-chart-slider
                       min="0" max="${days.length - 1}"
                       value="0" aria-valuetext="${escapeHTML(first.text)}"
                       ${days.length === 1 ? 'disabled' : ''}>

            </label>

            <output class="chart-readout" aria-live="polite">
                ${escapeHTML(first.text)}
            </output>

        </div>
    `;
}

export function bindCharts() {
    const cache = new WeakMap();
    function chartDays(chart) {
        if (!cache.has(chart)) cache.set(chart, JSON.parse(chart.dataset.chart));
        return cache.get(chart);
    }

    function selectDay(chart, index) {
        const details = chartDays(chart);
        const day = details[index];

        if (!day) return;

        const slider = chart.querySelector('[data-chart-slider]');
        const cursor = chart.querySelector('[data-chart-cursor]');
        const point = chart.querySelector('[data-chart-point]');
        const second = chart.querySelector('[data-chart-second-point]');

        slider.value = index;
        slider.setAttribute('aria-valuetext', day.text);

        cursor.setAttribute('x1', day.x);
        cursor.setAttribute('x2', day.x);

        point.setAttribute('cx', day.x);
        point.setAttribute('cy', day.y);

        second.setAttribute('cx', day.x);
        second.setAttribute('cy', day.secondY);

        chart.querySelector('output').textContent = day.text;
    }

    document.addEventListener('input', event => {
        if (!event.target.matches('[data-chart-slider]')) return;

        selectDay(
            event.target.closest('.chart-explorer'),
            Number(event.target.value)
        );
    });

    document.addEventListener('click', event => {
        const svg = event.target.closest('.chart-explorer svg');

        if (!svg) return;

        const chart = svg.closest('.chart-explorer');
        const matrix = svg.getScreenCTM();

        if (!matrix) return;

        const point = svg.createSVGPoint();

        point.x = event.clientX;
        point.y = event.clientY;

        const position = point.matrixTransform(matrix.inverse());
        const details = chartDays(chart);

        let closest = 0;

        for (let i = 1; i < details.length; i++) {
            const distance = Math.abs(details[i].x - position.x);
            const previous = Math.abs(details[closest].x - position.x);

            if (distance < previous) {
                closest = i;
            }
        }

        selectDay(chart, closest);
    });
}
