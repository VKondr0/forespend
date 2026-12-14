import { getMode } from '../store.js';
import { $ } from './helpers.js';
import { icon } from './icons.js';

const pages = [
    ['overview', 'Overview'],
    ['transactions', 'Transactions'],
    ['forecast', 'Forecast'],
    ['simulator', 'Simulator'],
    ['calendar', 'Calendar'],
    ['goals', 'Goals']
];

export function getPage() {
    const name = location.hash.slice(1);

    if (name === 'settings') return name;

    if (pages.some(page => page[0] === name)) {
        return name;
    }

    return 'overview';
}

export function navigate(name) {
    if (getPage() === name) {
        window.dispatchEvent(new Event('hashchange'));
    } else {
        location.hash = name;
    }
}

export function navLink(name, label) {
    const active = getPage() === name;

    return `
        <a class="nav-link ${active ? 'active' : ''}"
           href="#${name}" ${active ? 'aria-current="page"' : ''}>
            ${icon(name)}
            <span>${label}</span>
        </a>
    `;
}

export function renderNavigation() {
    const links = pages.map(page => navLink(page[0], page[1])).join('');

    $('desktop-nav').innerHTML = links;
    $('mobile-nav').innerHTML = pages.map(([name, label]) =>
        navLink(name, name === 'transactions' ? 'Activity' : label)
    ).join('');
    $('secondary-nav').innerHTML = navLink('settings', 'Settings');

    const current = pages.find(page => page[0] === getPage());

    $('current-page').textContent = current ? current[1] : 'Settings';
}

export function applyTheme(state) {
    const dark = state.settings.theme === 'dark' ||
        (state.settings.theme === 'system' &&
            matchMedia('(prefers-color-scheme: dark)').matches);

    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('theme-button').setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    $('theme-button').innerHTML = icon(dark ? 'sun' : 'moon');

    $('privacy-button').innerHTML = icon(
        state.settings.privateMode ? 'eyeOff' : 'eye'
    );

    $('privacy-button').setAttribute(
        'aria-pressed',
        String(state.settings.privateMode)
    );

    $('settings-button').innerHTML = icon('settings');

    $('demo-indicator').hidden = getMode() !== 'demo';
}
