const icons = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',

    transactions: '<path d="M3 7h17l-4-4M21 17H4l4 4"/>',

    forecast: '<path d="M3 3v18h18M7 15l4-5 4 3 6-8"/>',

    simulator: '<path d="M9 3h6M10 3v7l-6 9a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 16h10"/>',

    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',

    goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',

    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="8"/>',

    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',

    moon: '<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>',

    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',

    eyeOff: '<path d="M3 3l18 18M10 5c7-1 12 7 12 7a16 16 0 0 1-4 4M6 6a16 16 0 0 0-4 6s4 7 10 7c2 0 4-1 5-2"/>',

    plus: '<path d="M12 5v14M5 12h14"/>',

    arrow: '<path d="M5 19L19 5M8 5h11v11"/>',

    wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M21 10h-6v5h6M16 12.5h1"/>',

    shield: '<path d="M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',

    alert: '<path d="M12 3L2 21h20L12 3ZM12 9v5M12 17v1"/>',

    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
};

export function icon(name) {
    return `<svg class="icon" viewBox="0 0 24 24"
                 aria-hidden="true">${icons[name] || icons.wallet}</svg>`;
}
