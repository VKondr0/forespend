const DAY = 86400000;

export function today() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export function parseDate(value) {
    if (typeof value !== 'string' || value.startsWith('0000') || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error('Invalid date');
    }

    const date = new Date(value + 'T00:00:00Z');

    if (isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        throw new Error('Invalid date');
    }

    return date;
}

export function addDays(date, count) {
    if (!Number.isSafeInteger(count)) {
        throw new Error('Invalid day count');
    }

    const d = parseDate(date);
    d.setUTCDate(d.getUTCDate() + count);

    const result = d.toISOString().slice(0, 10);
    parseDate(result);

    return result;
}

export function daysBetween(from, to) {
    return (parseDate(to) - parseDate(from)) / DAY;
}

export function addMonths(date, count) {
    if (!Number.isSafeInteger(count)) {
        throw new Error('Invalid month count');
    }

    const d = parseDate(date);
    const day = d.getUTCDate();

    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + count);

    const last = new Date(d);
    last.setUTCMonth(last.getUTCMonth() + 1, 0);

    d.setUTCDate(Math.min(day, last.getUTCDate()));

    const result = d.toISOString().slice(0, 10);
    parseDate(result);

    return result;
}

export function toCents(value) {
    const text = String(value).trim();
    const match = text.match(/^(-?)(?:(\d+)(?:\.(\d{0,2}))?|\.(\d{1,2}))$/);

    if (!match) {
        throw new Error('Enter a valid amount');
    }

    const dollars = Number(match[2] || 0);
    const cents = Number((match[3] || match[4] || '').padEnd(2, '0'));
    const amount = dollars * 100 + cents;

    if (!Number.isSafeInteger(amount)) {
        throw new Error('Amount is too large');
    }

    if (amount === 0) return 0;
    return match[1] === '-' ? -amount : amount;
}

const moneyFormats = new Map();

export function formatMoney(cents, currency = 'USD') {
    if (!moneyFormats.has(currency)) {
        moneyFormats.set(currency, new Intl.NumberFormat('en-US', {
            style: 'currency', currency,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }));
    }

    return moneyFormats.get(currency).format(cents === 0 ? 0 : cents / 100);
}
