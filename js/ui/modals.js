import { $ } from './helpers.js';

export function openModal(title, content) {
    $('modal-title').textContent = title;
    $('modal-content').innerHTML = content;
    if (!$('modal').open) $('modal').showModal();
    $('modal').scrollTop = 0;
}

export function closeModal() {
    const dialog = $('modal');
    if (dialog.open) dialog.close();
}
