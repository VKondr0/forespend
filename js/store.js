import {
    loadData,
    saveData,
    serializeData,
    parseBackup
} from './storage.js';

import { createEmptyData, createDemoData } from './demo.js';

let mode = 'real';

try {
    if (sessionStorage.getItem('forespend-mode') === 'demo') mode = 'demo';
} catch {
    // The app also runs when browser storage is unavailable.
}

const states = {};
const warnings = {};
const blocked = {};
const stale = new Set();

function loadMode(name) {
    const result = loadData(name);
    states[name] = result.data ?? (name === 'demo' ? createDemoData() : createEmptyData());
    warnings[name] = result.error;
    blocked[name] = result.blocked;
}

loadMode(mode);

const listeners = new Set();

export function newId() {
    if (globalThis.crypto?.randomUUID) {
        return crypto.randomUUID();
    }

    return Date.now().toString(36) +
        '-' + Math.random().toString(36).slice(2);
}

export function getState() {
    return structuredClone(states[mode]);
}

export function getSettings() {
    return { ...states[mode].settings };
}

export function getMode() {
    return mode;
}

export function getStorageError() {
    return warnings[mode] ?? null;
}

function notify() {
    for (const listener of listeners) {
        listener();
    }
}

export function subscribe(listener) {
    listeners.add(listener);

    return () => listeners.delete(listener);
}

function commit(next, replacing = false, target = mode) {
    if (stale.has(target)) throw new Error(warnings[target]);

    const text = serializeData(next);
    try {
        saveData(text, target);
        warnings[target] = null;
    } catch (error) {
        // Never discard the existing workspace after a failed restore or reset.
        if (replacing) throw new Error('Could not save the replacement. Your previous plan is unchanged.');
        warnings[target] = error.message;
    }

    states[target] = next;
    blocked[target] = false;
    if (target === mode) notify();
    else setMode(target);
}

export function updateState(change) {
    if (blocked[mode]) {
        throw new Error(warnings[mode] || 'Restore a backup or reset your saved data first.');
    }

    const next = getState();

    change(next);
    commit(next);
}

export function updatePlan(changes) {
    return updateState(state => {
        state.plan = {
            ...state.plan,
            ...changes
        };
    });
}

export function updateSettings(changes) {
    return updateState(state => {
        state.settings = {
            ...state.settings,
            ...changes
        };
    });
}

export function saveTransaction(transaction) {
    const t = {
        ...transaction,
        id: transaction.id || newId()
    };

    updateState(state => {
        const list = state.plan.transactions;
        const index = list.findIndex(item => item.id === t.id);

        if (index === -1) {
            list.push(t);
        } else {
            list[index] = t;
        }
    });

    return t.id;
}

export function deleteTransaction(id) {
    return updateState(state => {
        state.plan.transactions = state.plan.transactions
            .filter(t => t.id !== id);
    });
}

export function setMode(nextMode) {
    if (!['real', 'demo'].includes(nextMode)) {
        throw new Error('Invalid mode');
    }

    if (!states[nextMode]) loadMode(nextMode);
    try {
        sessionStorage.setItem('forespend-mode', nextMode);
    } catch {
        // Keep the selection in memory for this page.
    }

    mode = nextMode;

    notify();
}

export function resetData() {
    commit(mode === 'demo' ? createDemoData() : createEmptyData(), true);
}

export function importData(text, target = mode) {
    const next = parseBackup(text);
    if (!next.initialized) throw new Error('This backup has no active plan.');
    commit(next, true, target);
}

// Changes in another tab should not be overwritten by an older copy.
if (typeof window !== 'undefined') {
    window.addEventListener('storage', event => {
        if (event.storageArea !== localStorage) return;

        for (const name of ['real', 'demo']) {
            if (!states[name]) continue;
            if (event.key !== null && event.key !== 'forespend-' + name) continue;

            stale.add(name);
            blocked[name] = true;
            warnings[name] = 'Saved data changed in another tab. Reload this page before editing.';
        }

        if (blocked[mode]) notify();
    });
}
