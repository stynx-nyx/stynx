import { ChangeDetectorRef, Pipe, inject } from '@angular/core';
import type { PipeTransform } from '@angular/core';
import { StynxI18nService } from './i18n.service';

export type DateInput = Date | number | string | null | undefined;
export type NumberInput = number | string | null | undefined;

const CIVIL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

interface NormalizedDate {
  readonly date: Date;
  /** True when the input was a date-only ISO string (`YYYY-MM-DD`), i.e. a civil calendar day. */
  readonly civil: boolean;
}

/**
 * A date-only ISO string names a calendar day, not an instant. `new Date('YYYY-MM-DD')` parses it
 * as UTC midnight, which renders as the previous day in zones west of UTC (e.g. America/Manaus).
 * Civil dates are therefore anchored at UTC midnight and always formatted in UTC, so the rendered
 * day is the same whatever the process or requested time zone.
 */
function parseCivilDate(value: string): Date | null | undefined {
  const match = CIVIL_DATE_PATTERN.exec(value);
  if (!match) {
    return undefined;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  // An out-of-range month or day (at most 99) always rolls over into another month.
  if (date.getUTCMonth() !== month - 1) {
    return null;
  }
  return date;
}

function normalizeDate(value: DateInput): NormalizedDate | null {
  // An empty string falls through to `new Date('')`, which is invalid and yields null.
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'string') {
    const civilDate = parseCivilDate(value);
    if (civilDate !== undefined) {
      return civilDate ? { date: civilDate, civil: true } : null;
    }
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : { date, civil: false };
}

function normalizeNumber(value: NumberInput): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function formatterKey(locale: string, options: object): string {
  return `${locale}\u0000${JSON.stringify(options)}`;
}

abstract class LocaleAwarePipe {
  protected readonly i18n = inject(StynxI18nService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private lastLocale = this.i18n.locale();

  protected locale(): string {
    const currentLocale = this.i18n.locale();
    if (currentLocale !== this.lastLocale) {
      this.lastLocale = currentLocale;
      this.changeDetector.markForCheck();
    }
    return currentLocale;
  }
}

@Pipe({
  name: 'stynxIntlDate',
  standalone: true,
  pure: false,
})
export class StynxIntlDatePipe extends LocaleAwarePipe implements PipeTransform {
  private readonly formatterCache = new Map<string, Intl.DateTimeFormat>();

  transform(value: DateInput, options: Intl.DateTimeFormatOptions = {}): string {
    const normalized = normalizeDate(value);
    if (!normalized) {
      return '';
    }

    const locale = this.locale();
    const formatOptions: Intl.DateTimeFormatOptions = normalized.civil
      ? { ...options, timeZone: 'UTC' }
      : options;
    const key = formatterKey(locale, formatOptions);
    let formatter = this.formatterCache.get(key);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, formatOptions);
      this.formatterCache.set(key, formatter);
    }

    return formatter.format(normalized.date);
  }
}

@Pipe({
  name: 'stynxIntlNumber',
  standalone: true,
  pure: false,
})
export class StynxIntlNumberPipe extends LocaleAwarePipe implements PipeTransform {
  private readonly formatterCache = new Map<string, Intl.NumberFormat>();

  transform(value: NumberInput, options: Intl.NumberFormatOptions = {}): string {
    const number = normalizeNumber(value);
    if (number === null) {
      return '';
    }

    const locale = this.locale();
    const key = formatterKey(locale, options);
    let formatter = this.formatterCache.get(key);
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, options);
      this.formatterCache.set(key, formatter);
    }

    return formatter.format(number);
  }
}

@Pipe({
  name: 'stynxIntlCurrency',
  standalone: true,
  pure: false,
})
export class StynxIntlCurrencyPipe extends LocaleAwarePipe implements PipeTransform {
  private readonly formatterCache = new Map<string, Intl.NumberFormat>();

  transform(
    value: NumberInput,
    currency = 'USD',
    options: Omit<Intl.NumberFormatOptions, 'currency' | 'style'> = {},
  ): string {
    const number = normalizeNumber(value);
    if (number === null) {
      return '';
    }

    const locale = this.locale();
    const formatOptions: Intl.NumberFormatOptions = {
      ...options,
      currency,
      style: 'currency',
    };
    const key = formatterKey(locale, formatOptions);
    let formatter = this.formatterCache.get(key);
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, formatOptions);
      this.formatterCache.set(key, formatter);
    }

    return formatter.format(number);
  }
}
