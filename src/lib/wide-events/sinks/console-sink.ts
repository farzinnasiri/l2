// =============================================================================
// Console Sink - Pretty-prints wide events for development
// =============================================================================

import { WideEvent, WideEventSink } from '../types';

/**
 * Color codes for console output (ANSI escape sequences)
 */
const COLORS = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    dim: '\x1b[2m',
    cyan: '\x1b[36m',
    yellow: '\x1b[33m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    magenta: '\x1b[35m',
    blue: '\x1b[34m',
};

/**
 * Group event fields by category for organized display.
 */
function categorizeFields(event: WideEvent): Record<string, Record<string, unknown>> {
    const categories: Record<string, Record<string, unknown>> = {
        '📋 Event': {},
        '🌐 Service': {},
        '👤 User': {},
        '📊 Business': {},
        '⏱️ Timing': {},
        '✅ Outcome': {},
    };

    for (const [key, value] of Object.entries(event)) {
        if (value === undefined) continue;

        if (key.startsWith('event.')) {
            categories['📋 Event'][key.replace('event.', '')] = value;
        } else if (key.startsWith('service.')) {
            categories['🌐 Service'][key.replace('service.', '')] = value;
        } else if (key.startsWith('user.')) {
            categories['👤 User'][key.replace('user.', '')] = value;
        } else if (key.startsWith('timing.') || key === 'duration_ms') {
            categories['⏱️ Timing'][key.replace('timing.', '')] = value;
        } else if (key === 'success' || key === 'error' || key.startsWith('error.')) {
            categories['✅ Outcome'][key.replace('error.', '')] = value;
        } else {
            categories['📊 Business'][key] = value;
        }
    }

    // Remove empty categories
    for (const key of Object.keys(categories)) {
        if (Object.keys(categories[key]).length === 0) {
            delete categories[key];
        }
    }

    return categories;
}

/**
 * Format a value for display.
 */
function formatValue(value: unknown): string {
    if (Array.isArray(value)) {
        return `[${value.join(', ')}]`;
    }
    if (typeof value === 'number') {
        return value.toString();
    }
    if (typeof value === 'boolean') {
        return value ? '✓' : '✗';
    }
    return String(value);
}

/**
 * ConsoleSink - Pretty-prints wide events to the console.
 * 
 * Output format:
 * ```
 * ══════════════════════════════════════════════════════════
 * 📦 WIDE EVENT: content_generation
 * ══════════════════════════════════════════════════════════
 * 📋 Event
 *    type: content_generation
 *    id: 1704480000000-abc123
 *    timestamp: 2025-01-05T18:00:00.000Z
 * 
 * 👤 User
 *    id: user123
 *    proficiency: 4
 * ...
 * ══════════════════════════════════════════════════════════
 * ```
 */
export class ConsoleSink implements WideEventSink {
    private useColors: boolean;

    constructor(options?: { useColors?: boolean }) {
        // Default to colors in Node.js environments
        this.useColors = options?.useColors ?? (typeof process !== 'undefined');
    }

    send(event: WideEvent): void {
        const categories = categorizeFields(event);
        const eventType = event['event.type'];
        const success = event['success'];
        const duration = event['duration_ms'];

        // Build output
        const lines: string[] = [];
        const separator = '═'.repeat(60);

        // Header
        const statusIcon = success === false ? '❌' : success === true ? '✅' : '📦';
        lines.push('');
        lines.push(this.color(separator, 'dim'));
        lines.push(this.color(`${statusIcon} WIDE EVENT: `, 'bright') + this.color(eventType, 'cyan'));
        if (duration !== undefined) {
            lines.push(this.color(`   Duration: ${duration}ms`, 'dim'));
        }
        lines.push(this.color(separator, 'dim'));

        // Categories
        for (const [category, fields] of Object.entries(categories)) {
            lines.push('');
            lines.push(this.color(category, 'bright'));
            for (const [key, value] of Object.entries(fields)) {
                const formattedValue = formatValue(value);
                const valueColor = key.includes('error') ? 'red' :
                    key.includes('success') && value ? 'green' :
                        'reset';
                lines.push(`   ${this.color(key, 'dim')}: ${this.color(formattedValue, valueColor)}`);
            }
        }

        lines.push(this.color(separator, 'dim'));
        lines.push('');

        // Output
        console.log(lines.join('\n'));
    }

    private color(text: string, color: keyof typeof COLORS): string {
        if (!this.useColors) return text;
        return `${COLORS[color]}${text}${COLORS.reset}`;
    }
}
