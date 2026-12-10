import React from 'react';
import { act, create } from 'react-test-renderer';
import { renderToStaticMarkup } from 'react-dom/server';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  BOOKING_WINDOW_DAYS,
  addDaysToDateKey,
  bookingDateWindow,
  daysBetweenDateKeys,
  googleCalendarUrl,
  isBookableDateKey,
  istDateKey,
  istToday,
  recentFixtureDate,
  safeFixtureDate,
} from '../src/lib/bookingDateSafety';
import { BookingModal } from '../src/components/BookingModal';
import { INITIAL_SALON_PROFILE } from '../src/mockData';
import { CATEGORY_TEMPLATES } from '../src/categoryTemplates';
import { supabase } from '../src/lib/supabase';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).window = {
  location: { href: 'https://fixture.example', origin: 'https://fixture.example' },
  addEventListener() {},
  removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  open() {},
  scrollY: 0,
};
(globalThis as any).document = {
  title: '',
  head: { appendChild() {}, querySelector: () => null },
  body: { style: {}, appendChild() {}, removeChild() {} },
  getElementById: () => null,
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {}, setAttribute() {}, click() {}, remove() {} }),
};

// ---------------------------------------------------------------------------
// 1. Date-key arithmetic must be timezone-proof, including month and year ends.
// ---------------------------------------------------------------------------
assert.equal(addDaysToDateKey('2026-12-31', 1), '2027-01-01', 'year rollover');
assert.equal(addDaysToDateKey('2027-01-01', -1), '2026-12-31', 'year rollback');
assert.equal(addDaysToDateKey('2028-02-28', 1), '2028-02-29', 'leap day');
assert.equal(addDaysToDateKey('2027-02-28', 1), '2027-03-01', 'non-leap February');
assert.equal(addDaysToDateKey('2026-12-09', 0), '2026-12-09', 'zero offset is stable');
assert.equal(daysBetweenDateKeys('2026-12-09', '2027-01-08'), 30, 'day difference across months');
assert.equal(daysBetweenDateKeys('2027-01-08', '2026-12-09'), -30, 'day difference is signed');
assert.equal(daysBetweenDateKeys('not-a-date', '2026-12-09'), Number.NaN);
assert.throws(() => addDaysToDateKey('09/12/2026', 1), /Invalid date key/);

const ist = istDateKey(new Date('2026-12-09T20:00:00Z'));
assert.equal(ist, '2026-12-10', 'IST calendar day is ahead of UTC in the evening');
assert.equal(istDateKey(new Date('2026-12-09T05:00:00Z')), '2026-12-09', 'early UTC is still the same IST day');
assert.equal(istDateKey(), istToday(), 'istToday mirrors istDateKey');

// ---------------------------------------------------------------------------
// 2. The bookable window must match the server rule exactly (today..today+90).
// ---------------------------------------------------------------------------
const window = bookingDateWindow('2026-12-09');
assert.deepEqual(window, { min: '2026-12-09', max: '2027-03-09' });
assert.equal(daysBetweenDateKeys(window.min, window.max), BOOKING_WINDOW_DAYS);
assert.equal(isBookableDateKey('2026-12-09', '2026-12-09'), true, 'today is bookable');
assert.equal(isBookableDateKey('2027-03-09', '2026-12-09'), true, 'last day of the window is bookable');
assert.equal(isBookableDateKey('2027-03-10', '2026-12-09'), false, 'one day past the window is rejected');
assert.equal(isBookableDateKey('2026-12-08', '2026-12-09'), false, 'yesterday is rejected');
assert.equal(isBookableDateKey('rubbish', '2026-12-09'), false, 'unparseable input is rejected');

// Fixtures must never generate an out-of-window date, no matter when they run.
for (const offset of [-5, 0, 1, 2, 89, 90, 91, 500]) {
  const fixture = safeFixtureDate(offset);
  assert.equal(isBookableDateKey(fixture), true, `safeFixtureDate(${offset}) = ${fixture} must be bookable`);
  assert.ok(daysBetweenDateKeys(istToday(), fixture) >= 1, 'safe fixtures stay in the future');
}
const past = recentFixtureDate(3);
assert.ok(isBookableDateKey(past) === false, 'recentFixtureDate is in the past');
assert.equal(daysBetweenDateKeys(istToday(), past), -3);

// ---------------------------------------------------------------------------
// 3. Calendar links quote IST explicitly and roll the end time across midnight.
// ---------------------------------------------------------------------------
const google = new URL(
  googleCalendarUrl({
    title: 'Butterfly Haircut · Ziya Women’s Hair Studio',
    date: '2026-12-15',
    time: '11:00',
    durationMinutes: 50,
    details: 'Reference ABC123',
    location: 'Bandra West, Mumbai',
  }),
);
assert.equal(google.hostname, 'calendar.google.com');
assert.equal(google.searchParams.get('action'), 'TEMPLATE');
assert.equal(google.searchParams.get('ctz'), 'Asia/Kolkata');
assert.equal(google.searchParams.get('text'), 'Butterfly Haircut · Ziya Women’s Hair Studio');
assert.equal(
  google.searchParams.get('dates'),
  '20261215T110000+05:30/20261215T115000+05:30',
  'start and end are both quoted in IST',
);
assert.equal(google.searchParams.get('details'), 'Reference ABC123');
assert.equal(google.searchParams.get('location'), 'Bandra West, Mumbai');

const overnight = new URL(
  googleCalendarUrl({ title: 'Late slot', date: '2026-12-15', time: '23:30', durationMinutes: 90 }),
);
assert.equal(
  overnight.searchParams.get('dates'),
  '20261215T233000+05:30/20261216T010000+05:30',
  'an appointment crossing midnight ends on the next calendar day',
);

// A missing or malformed date/time must fail loudly, not produce a silent link.
assert.throws(() => googleCalendarUrl({ title: 'x', date: '', time: '11:00' }), /valid date and time/);
assert.throws(() => googleCalendarUrl({ title: 'x', date: '2026-12-15', time: '' }), /valid date and time/);

// ---------------------------------------------------------------------------
// 4. The booking modal must use the shared window instead of a private copy.
// ---------------------------------------------------------------------------
const modalSource = readFileSync('src/components/BookingModal.tsx', 'utf8');
assert.ok(modalSource.includes("import { addDaysToDateKey, googleCalendarUrl, istToday } from '../lib/bookingDateSafety'"), 'modal imports the shared date helpers');
assert.ok(modalSource.includes('const maxDateStr = addDaysToDateKey(todayStr, 90);'), 'modal window is derived from the helper');
assert.ok(!modalSource.includes('+90*86400000'), 'no duplicated 90-day arithmetic remains');
assert.ok(modalSource.includes('Add to Calendar (IST)'), 'confirmation screen offers a calendar action');
assert.ok(modalSource.includes("serverStatus !== 'confirmed'"), 'calendar link is withheld until payment is verified');

// ---------------------------------------------------------------------------
// 5. Rendered confirmation screen: the calendar action is honest about state.
// ---------------------------------------------------------------------------
const oldRpc = supabase.rpc;
// The Supabase client keeps `invoke` on its prototype, so an own-property stub
// is never called. Patch the prototype exactly like the shipped suites do.
const functionsPrototype = Object.getPrototypeOf(supabase.functions);
const oldInvoke = functionsPrototype.invoke;
const services = [
  { ...CATEGORY_TEMPLATES.hair_salon.services[0], id: 'one', name: 'Layer Haircut', price: 950, durationMinutes: 50 },
];
const text = (node: any): string =>
  typeof node === 'string' ? node : Array.isArray(node) ? node.map(text).join(' ') : node?.children ? text(node.children) : '';
const buttons = (root: any) => root.findAll((node: any) => typeof node.type === 'string' && ['a', 'button'].includes(node.type));

let modal: any;
try {
  (supabase as any).rpc = async () => ({ data: [{ time: '11:00', label: '11:00 AM', available: true, stylistId: 'stylist' }], error: null });
  (functionsPrototype as any).invoke = async (_name: string, { body }: any) => ({
    data: body.action === 'status' ? { configured: true } : body.action === 'create'
      ? { keyId: 'rzp_test_fixture', orderId: 'order_fixture', amount: 23750, currency: 'INR' }
      : { booking: { id: 'cal-booking', status: 'confirmed', amountPaid: 237.5, paymentStatus: 'paid_deposit' } },
    error: null,
  });
  (globalThis as any).window.Razorpay = class {
    constructor(options: any) { this.options = options; }
    on() {}
    open() {
      void this.options.handler({
        razorpay_order_id: 'order_fixture',
        razorpay_payment_id: 'pay_fixture',
        razorpay_signature: 'signature',
      });
    }
  };

  await act(async () => {
    modal = create(
      <BookingModal
        isOpen
        onClose={() => {}}
        profile={{ ...INITIAL_SALON_PROFILE, subdomain: 'fixture-salon' }}
        initialService={services[0]}
        services={services}
        stylists={[{ ...CATEGORY_TEMPLATES.hair_salon.stylists[0], id: 'stylist' }]}
        onAddAppointment={async (apt) => ({ ...apt, id: 'cal-booking' })}
      />,
    );
  });

  // Advance from the service step the way a customer would.
  await act(async () =>
    buttons(modal.root)
      .find((node: any) => text(node).includes('Continue to Date & Slot'))
      .props.onClick(),
  );

  const dateInput = modal.root.findAll((node: any) => node.type === 'input' && node.props.type === 'date')[0];
  assert.ok(dateInput, 'date field is reachable from the service step');
  assert.equal(dateInput.props.min, istToday(), 'date input opens on the IST today');
  assert.equal(
    dateInput.props.max,
    addDaysToDateKey(istToday(), 90),
    'date input stops at the server window',
  );

  await act(async () => dateInput.props.onChange({ target: { value: safeFixtureDate(3) } }));
  await act(async () => buttons(modal.root).find((node: any) => text(node).includes('11:00 AM')).props.onClick());
  await act(async () => buttons(modal.root).find((node: any) => text(node).includes('Guest')).props.onClick());
  await act(async () => modal.root.findByProps({ placeholder: 'e.g. Aarti Sharma' }).props.onChange({ target: { value: 'Calendar Fixture' } }));
  const phone = modal.root.findAll((node: any) => node.type === 'input' && node.props.type === 'tel')[0];
  await act(async () => phone.props.onChange({ target: { value: '9876543210' } }));
  await act(async () => modal.root.findAll((node: any) => node.props.onSubmit)[0].props.onSubmit({ preventDefault() {} }));
  await act(async () => buttons(modal.root).find((node: any) => text(node).includes('& Book')).props.onClick());

  const confirmedText = text(modal.toJSON());
  assert.ok(confirmedText.includes("You're All Set!"), 'confirmation screen is shown');
  const calendarAction = buttons(modal.root).find((node: any) => text(node).includes('Add to Calendar'));
  assert.ok(calendarAction, 'calendar action is rendered after a verified booking');
  assert.ok(calendarAction.props.href?.startsWith('https://calendar.google.com/calendar/render?'), 'calendar action is a real link');
  assert.ok(calendarAction.props.href.includes('ctz=Asia%2FKolkata'), 'calendar link pins the IST timezone');
} finally {
  if (modal) await act(async () => modal.unmount());
  (supabase as any).rpc = oldRpc;
  functionsPrototype.invoke = oldInvoke;
  delete (globalThis as any).window.Razorpay;
}

// ---------------------------------------------------------------------------
// 6. No verification suite may depend on a literal bookable date again.
// ---------------------------------------------------------------------------
const expiredLiteral = /(?:date|futureDate|p_date|p_preferred_date|slotDate|preferredDate)\s*[:=]\s*'\d{4}-\d{2}-\d{2}'/;
for (const file of ['verify-ziya-hair-studio.mjs', 'verify-template15-interactions.tsx', 'verify-vogue-noir-template.tsx']) {
  const source = readFileSync(`scripts/${file}`, 'utf8');
  assert.ok(!expiredLiteral.test(source), `${file} must not pin a literal booking date`);
  assert.ok(/safeFixtureDate|academyBatchDate|addDaysToDateKey|istToday/.test(source), `${file} derives its dates`);
}

console.log(
  'Booking date safety: IST calendar arithmetic, server-matching 90-day window, non-expiring test fixtures, IST-pinned Google Calendar export and the confirmation-screen calendar action verified.',
);
