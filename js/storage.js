import { validatePlan, validateAmount, validateHorizon } from './validation.js';
import { parseDate } from './utils.js';

const VERSION = 1;
const PREFIX = 'forespend-';
const MAX_LENGTH = 5000000;

export const currencies = [
    'USD', 'EUR', 'GBP', 'CAD',
    'AUD', 'CHF', 'PLN', 'UAH'
];

export function validateData(data) {
    if (!data || data.version !== VERSION) {
        throw new Error('Unsupported data version');
    }

    validatePlan(data.plan);

    const settings = data.settings;

    if (!settings || !currencies.includes(settings.currency)) {
        throw new Error('Invalid currency');
    }

    if (!['light', 'dark', 'system'].includes(settings.theme)) {
        throw new Error('Invalid theme');
    }

    validateHorizon(settings.horizon);

    if (
        typeof settings.includeExpected !== 'boolean' ||
        typeof settings.privateMode !== 'boolean' ||
        typeof data.initialized !== 'boolean'
    ) {
        throw new Error('Invalid settings');
    }

    if (!Array.isArray(data.goals) || data.goals.length > 100) {
        throw new Error('Invalid goals');
    }

    const goalIds = new Set();

    for (const goal of data.goals) {
        if (
            !goal ||
            typeof goal.id !== 'string' ||
            !goal.id ||
            goalIds.has(goal.id) ||
            typeof goal.title !== 'string' ||
            !goal.title.trim()
        ) {
            throw new Error('Invalid goal');
        }

        goalIds.add(goal.id);

        validateAmount(goal.target, 'goal amount');
        validateAmount(goal.saved, 'saved amount');

        if (goal.target === 0) {
            throw new Error('Goal amount must be positive');
        }

        if (goal.lastContribution != null) parseDate(goal.lastContribution);
        if (goal.date != null && goal.date !== '') {
            parseDate(goal.date);
        }
    }

    if (!Array.isArray(data.scenarios) || data.scenarios.length > 30) {
        throw new Error('Invalid scenarios');
    }

    const scenarioIds = new Set();

    for (const scenario of data.scenarios) {
        if (
            !scenario ||
            typeof scenario.id !== 'string' ||
            !scenario.id ||
            scenarioIds.has(scenario.id) ||
            typeof scenario.name !== 'string' ||
            !scenario.name.trim() ||
            typeof scenario.baseSignature !== 'string'
        ) {
            throw new Error('Invalid scenario');
        }

        scenarioIds.add(scenario.id);
        validatePlan(scenario.plan);
    }

    return data;
}

function getKey(mode) {
    if (!['real', 'demo'].includes(mode)) {
        throw new Error('Invalid mode');
    }

    return PREFIX + mode;
}

export function serializeData(data) {
    validateData(data);
    const text = JSON.stringify(data);
    if (text.length > MAX_LENGTH) throw new Error('This plan is too large. Remove old scenarios and try again.');
    return text;
}

export function parseBackup(text) {
    if (typeof text !== 'string' || text.length > MAX_LENGTH) {
        throw new Error('Backup file is too large or invalid');
    }

    let data;

    try {
        data = JSON.parse(text);
    } catch {
        throw new Error('Invalid JSON file');
    }

    validateData(data);
    return data;
}

export function loadData(mode = 'real') {
    try {
        const text = localStorage.getItem(getKey(mode));

        if (text === null) {
            return { data: null, error: null, blocked: false };
        }

        try {
            return {
                data: parseBackup(text),
                error: null,
                blocked: false
            };
        } catch {
            return {
                data: null,
                error: 'Saved data could not be read. Restore a backup or reset it.',
                blocked: true
            };
        }
    } catch {
        return {
            data: null,
            error: 'Local storage is unavailable.',
            blocked: false
        };
    }
}

export function saveData(text, mode = 'real') {
    try {
        localStorage.setItem(getKey(mode), text);
    } catch {
        throw new Error('Changes are only in this tab. Export a backup before closing or reloading.');
    }
}

export function downloadBackup(data) {
    const text = serializeData(data);
    const file = new Blob([text], {
        type: 'application/json'
    });

    downloadFile(file, 'forespend-backup.json');
}

export function downloadFile(file, name) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');

    link.href = url;
    link.download = name;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
