import { getSettings, getStorageError } from '../store.js';
import { today, daysBetween, parseDate, formatMoney } from '../utils.js';
import { icon } from './icons.js';
export const $ = id => document.getElementById(id);

export function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => {
        const chars = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };

        return chars[char];
    });
}

export function money(amount) {
    const settings = getSettings();

    if (settings.privateMode) {
        return '••••••';
    }

    return formatMoney(amount, settings.currency);
}

const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
});

export function dateLabel(value) {
    return value ? dateFormat.format(parseDate(value)) : 'Not scheduled';
}

export function relativeDate(date) {
    const days = daysBetween(today(), date);

    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    if (days === -1) return 'Yesterday';
    if (days < 0) return `${Math.abs(days)} days ago`;
    if (days <= 7) return `In ${days} days`;

    return dateLabel(date);
}

export function options(state) {
    return {
        includeExpected: state.settings.includeExpected
    };
}

export function saved(message) {
    toast(getStorageError() || message);
}

export function toast(message) {
    const element = document.createElement('div');

    element.className = 'toast';
    element.textContent = message;
    $('toasts').querySelector('.toast:not(:has(button))')?.remove();
    $('toasts').append(element);

    setTimeout(() => element.remove(), 4500);
}

export function pageHeader(label, title, description, action = '') {
    return `
        <div class="page-header">
            <div>
                <div class="eyebrow">${label}</div>
                <h1>${title}</h1>
                <p>${description}</p>
            </div>

            ${action}
        </div>
    `;
}

export function stat(label, value, caption = '', color = '') {
    return `
        <div class="card stat-card">
            <span class="stat-label">${label}</span>
            <strong class="stat-value ${color}">${value}</strong>
            <span class="stat-caption">${caption}</span>
        </div>
    `;
}

export function emptyState(title, description, action = '') {
    return `
        <div class="empty-state">
            <h3>${title}</h3>
            <p>${description}</p>
            ${action}
        </div>
    `;
}

export function horizonButtons(current) {
    return `
        <div class="segmented" aria-label="Forecast period">
            ${[7, 14, 30, 90, 180, 365].map(days => `
                <button type="button"
                        data-action="horizon"
                        data-days="${days}"
                        aria-pressed="${days === current}">
                    ${days}D
                </button>
            `).join('')}
        </div>
    `;
}

export function addButton() {
    return `
        <button class="btn btn-primary"
                data-action="add-transaction">
            ${icon('plus')} Add transaction
        </button>
    `;
}
