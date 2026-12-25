/** Today in Kenya, whatever the device's own time zone (YYYY-MM-DD). */
export const todayInKenya = (now = new Date()): string =>
    new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Nairobi',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);
