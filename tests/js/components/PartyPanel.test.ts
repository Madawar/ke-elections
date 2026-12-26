import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PartyPanel from '@/components/map/PartyPanel.vue';
import { OTHER, SEAT_COLOURS } from '@/lib/map/theme';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Unit, UnitIndex } from '@/lib/units';
import type { PartyScope } from '@/lib/map/urls';
import { NOMINATIONS } from '../fixtures/elections';
import { RECORDS } from '../fixtures/parties';
import { PARTY_SEATS } from '../party/partyFixtures';

const index = UnitIndex.fromRows(
    JSON.parse(
        readFileSync(resolve(import.meta.dirname, '../../../public/boundaries/units.json'), 'utf8'),
    ) as Unit[],
);
const NAIROBI = { level: 'county', code: 47 } as const;
const MATHARE = { level: 'constituency', code: 290 } as const;
const mountScoped = (abbrev: string, scope: PartyScope, focus = scope as never) =>
    mount(PartyPanel, { props: { seats: PARTY_SEATS, abbrev, index, scope, focus } });

const mountParty = (abbrev: string, seats = PARTY_SEATS) =>
    mount(PartyPanel, { props: { seats, abbrev } });
const row = (w: ReturnType<typeof mountParty>, seat: string) =>
    w.get(`[data-seat-row="${seat}"]`);

describe('PartyPanel', () => {
    it('shows one row per seat, "20 of 47 (43%)", then the total of the elected seats', () => {
        const w = mountParty('UDA');
        const rows = w.findAll('[data-seat-row]');
        expect(rows.map((r) => r.attributes('data-seat-row'))).toEqual([
            'governor',
            'senator',
            'woman_rep',
            'mp',
            'mca',
            'nominated_mp',
            'nominated_senator',
            'elected',
        ]);
        expect(row(w, 'governor').text()).toContain('Governors');
        expect(row(w, 'governor').text()).toContain('20 of 47 (43%)');
        expect(row(w, 'mca').text()).toContain('517 of 1,450 (36%)');
        expect(row(w, 'nominated_mp').text()).toContain('Nominated MPs');
        // a count only: no "of N", no percentage, no bar
        expect(row(w, 'nominated_mp').text()).toContain('5');
        expect(row(w, 'nominated_mp').text()).not.toContain(' of ');
        expect(row(w, 'nominated_mp').text()).not.toContain('%');
        expect(row(w, 'nominated_senator').text()).not.toContain('%');
        expect(row(w, 'nominated_mp').find('[data-bar]').exists()).toBe(false);
        expect(row(w, 'nominated_mp').find('[data-track]').exists()).toBe(false);
        expect(row(w, 'elected').text()).toContain('Total elected seats');
        expect(row(w, 'elected').text()).toContain('699 of 1,881 (37%)');
    });

    it('draws each bar in the party colour, as wide as its share of that seat', () => {
        const w = mountParty('UDA');
        const bar = row(w, 'governor').get('[data-bar]');
        expect(bar.attributes('style')?.toLowerCase()).toContain('background: #e8c547');
        // 20 of 47 = 42.6%
        expect(bar.attributes('style')).toContain('width: 42.6%');
        const track = row(w, 'governor').get('[data-track]');
        expect(track.attributes('style')).toBeUndefined();
    });

    it('marks each elected seat with its ballot colour', () => {
        const w = mountParty('ODM');
        expect(
            row(w, 'mp').get('[data-seat-colour]').attributes('style'),
        ).toContain(SEAT_COLOURS.mp);
    });

    it('has a "Show on map" button on each elected seat that emits that seat', async () => {
        const w = mountParty('UDA');
        const buttons = w.findAll('button[data-show-on-map]');
        expect(buttons.map((b) => b.attributes('data-show-on-map'))).toEqual([
            'governor',
            'senator',
            'woman_rep',
            'mp',
            'mca',
        ]);
        expect(buttons[3].text()).toBe('Show on map');
        expect(buttons[3].attributes('aria-label')).toBe('Show UDA MPs on the map');
        await buttons[3].trigger('click');
        expect(w.emitted('show')).toEqual([['mp']]);
    });

    it('has no map button on the nominated seats or the total, and says why', () => {
        const w = mountParty('UDA');
        expect(row(w, 'nominated_mp').find('button').exists()).toBe(false);
        expect(row(w, 'nominated_senator').find('button').exists()).toBe(false);
        expect(row(w, 'elected').find('button').exists()).toBe(false);
        expect(w.text()).toContain('party lists');
    });

    it('skips the map button for a seat the party does not hold', () => {
        // DP holds no governors
        const w = mountParty('DP');
        expect(row(w, 'governor').text()).toContain('0 of 47 (0%)');
        expect(row(w, 'governor').find('button').exists()).toBe(false);
        expect(row(w, 'senator').find('button').exists()).toBe(true);
    });

    it('gives its 2022 coalition, former names and registration with its source', () => {
        const w = mountParty('WDM-K');
        const text = w.text();
        expect(text).toContain('2022 coalition');
        expect(text).toContain('Azimio');
        expect(text).toContain('Formerly');
        expect(text).toContain('WDM');
        expect(text).toContain('1 August 2025');
        expect(text).toContain('Fully registered');
        const link = w.get('a[href="https://orpp.or.ke/register.pdf"]');
        expect(link.text()).toContain('orpp.or.ke');
        expect(link.attributes('target')).toBe('_blank');
        expect(link.attributes('rel')).toContain('noopener');
    });

    it('renders no coalition line for a party with a coalition but no source, and words the attribution without claiming the register', () => {
        const w = mountParty('UNS', {
            ...PARTY_SEATS,
            parties: [
                { abbrev: 'UNS', name: 'Unsourced', coalition_2022: 'Some Coalition', colour: null },
            ],
            holders: [],
        });
        expect(w.text()).not.toContain('2022 coalition');
        expect(w.text()).not.toContain('Some Coalition');
        const sourced = mountParty('UDA').text();
        expect(sourced).toContain('Coalition: ORPP (2022)');
        // the register is the source of the registration, not of the coalition
        expect(sourced).not.toContain('Registration and coalition');
        expect(sourced).toContain('Registration: ORPP register, orpp.or.ke');
    });

    it('shows no coalition line and no coalition footer for a "none" coalition, but still shows a named one', () => {
        const dp = mountParty('DP').text();
        expect(dp).not.toContain('2022 coalition');
        expect(dp).not.toContain('Coalition:');
        expect(dp).not.toContain('None');
        const uda = mountParty('UDA').text();
        expect(uda).toContain('2022 coalition');
        expect(uda).toContain('Kenya Kwanza');
        expect(uda).toContain('Coalition: ORPP (2022)');
    });

    it('leaves out what the data does not have', () => {
        const bare = mountParty('BARE', {
            ...PARTY_SEATS,
            parties: [
                { abbrev: 'BARE', name: 'Bare Party', coalition_2022: null, colour: null },
            ],
            holders: [],
        });
        expect(bare.text()).not.toContain('2022 coalition');
        expect(bare.text()).not.toContain('Formerly');
        expect(bare.text()).not.toContain('Registration');
    });

    it('says "No current seats" for a party with none, and still shows its registration', () => {
        const w = mountParty('NOSEAT');
        expect(w.text()).toContain('No current seats');
        expect(w.findAll('[data-seat-row]')).toHaveLength(0);
        expect(w.find('button[data-show-on-map]').exists()).toBe(false);
        expect(w.find('[data-share-card]').exists()).toBe(false);
        expect(w.text()).toContain('Fully registered');
        expect(w.find('a[href="https://orpp.or.ke/register.pdf"]').exists()).toBe(true);
    });

    it('shows the sources and the "as of" date', () => {
        const text = mountParty('UDA').text();
        expect(text).toContain('IEBC gazette notices');
        expect(text).toContain('16 July 2026');
    });

    it('offers the party card and a link, and emits share', async () => {
        const w = mountParty('UDA');
        await w.get('[data-share-card]').trigger('click');
        expect(w.emitted('share')).toHaveLength(1);
        expect(w.get('[data-share-card]').text()).toBe('Share party card');
        expect(w.findAll('button').some((b) => b.text() === 'Copy link')).toBe(true);
    });

    it('makes every button at least 44px tall', () => {
        const w = mountParty('UDA');
        for (const b of w.findAll('button'))
            expect(b.classes().join(' '), b.text()).toMatch(/(^|\s)(min-h-11|h-11)(\s|$)/);
    });

    it('renders nothing for an abbreviation the data does not have', () => {
        expect(mountParty('NOPE').find('[data-seat-row]').exists()).toBe(false);
        const known = mount(PartyPanel, {
            props: { seats: PARTY_SEATS, abbrev: 'NOPE', records: RECORDS },
        });
        expect(known.text()).toContain('not in the data');
    });

    describe('scope', () => {
        it('offers Across Kenya, the county and the constituency of the focus, and emits the one pressed', async () => {
            const w = mountScoped('UDA', MATHARE);
            const buttons = w.findAll('[data-scope]');
            expect(buttons.map((b) => b.text())).toEqual(['Across Kenya', 'In Nairobi City', 'In Mathare']);
            expect(buttons.map((b) => b.attributes('aria-pressed'))).toEqual(['false', 'false', 'true']);
            expect(buttons.every((b) => b.classes().includes('min-h-11'))).toBe(true);
            await buttons[1].trigger('click');
            await buttons[0].trigger('click');
            expect(w.emitted('scope')).toEqual([[NAIROBI], [null]]);
        });

        it('has no switch without the units, or with nowhere narrower than Kenya to go', () => {
            expect(mountParty('UDA').find('[data-scope-switch]').exists()).toBe(false);
            const kenya = mount(PartyPanel, {
                props: { seats: PARTY_SEATS, abbrev: 'UDA', index, scope: null, focus: null },
            });
            expect(kenya.find('[data-scope-switch]').exists()).toBe(false);
        });

        it('inside a county: one seat each for governor, senator and woman rep, then MPs and MCAs, no nominated rows', () => {
            const w = mountScoped('ODM', NAIROBI);
            expect(w.findAll('[data-seat-row]').map((r) => r.attributes('data-seat-row'))).toEqual([
                'governor', 'senator', 'woman_rep', 'mp', 'mca', 'elected',
            ]);
            expect(row(w, 'governor').text()).toMatch(/Governor\s*(Held|Not held by ODM)/);
            expect(row(w, 'mp').text()).toMatch(/MPs\s*\d+ of 17 constituencies \(\d+%\)/);
            expect(row(w, 'mca').text()).toMatch(/MCAs\s*\d+ of 85 wards/);
            expect(w.text()).toContain('In Nairobi City');
            expect(w.text()).not.toContain('Nominated');
        });

        it('inside a constituency: the MP seat and its wards', () => {
            const w = mountScoped('UDA', MATHARE);
            expect(w.findAll('[data-seat-row]').map((r) => r.attributes('data-seat-row'))).toEqual([
                'mp', 'mca', 'elected',
            ]);
        });

        it('shows the rows, not an empty state, for a scope where the party holds nothing', () => {
            const w = mountScoped('WDM-K', NAIROBI);
            expect(w.text()).not.toContain('No current seats');
            expect(row(w, 'governor').text()).toContain('Not held by WDM-K');
            expect(w.find('[data-show-on-map]').exists()).toBe(false);
            // It holds seats elsewhere in Kenya, so the card is still on offer.
            expect(w.find('[data-share-card]').exists()).toBe(true);
        });

        it('lists the top counties across Kenya, with "of N wards", and not inside a county', () => {
            const national = mountScoped('UDA', null);
            const items = national.findAll('[data-top-counties] li');
            expect(items.length).toBeGreaterThan(0);
            expect(items.length).toBeLessThanOrEqual(5);
            expect(items[0].text()).toMatch(/of \d+ wards$/);
            expect(national.text()).toContain('Where it holds the most MCA seats');
            expect(mountScoped('UDA', NAIROBI).find('[data-top-counties]').exists()).toBe(false);
        });
    });
});

describe('the record of a party', () => {
    const nominations = {
        ...NOMINATIONS,
        nominations: NOMINATIONS.nominations.map((n) => ({
            ...n,
            party: n.name === 'Sample Kamau' ? 'UDA' : null,
        })),
    };
    const mountRecord = (
        abbrev: string,
        scope: PartyScope = null,
        records = RECORDS,
    ) =>
        mount(PartyPanel, {
            attachTo: document.body,
            props: {
                seats: PARTY_SEATS,
                abbrev,
                index,
                scope,
                focus: scope as never,
                records,
                nominations,
            },
        });
    const words = (w: { text: () => string }) => w.text().replace(/\s+/g, ' ');
    /** The sections in the order they are read. */
    const order = (w: ReturnType<typeof mountRecord>) =>
        w
            .findAll(
                '[data-unsettled], [data-for-president], [data-officials], [data-disputes], [data-history], [data-alliances], [data-seats-now]',
            )
            .map((e) => Object.keys(e.attributes()).find((a) => a.startsWith('data-')));

    it('says first what is not settled, then the candidate, the officials and what came before', () => {
        const w = mountRecord('UDA');
        expect(order(w)).toEqual([
            'data-unsettled',
            'data-for-president',
            'data-officials',
            'data-seats-now',
            'data-disputes',
            'data-history',
            'data-alliances',
        ]);
        expect(words(w.get('[data-unsettled]'))).toContain(
            'Not settled: “Sample dispute pending”. Last step: Sample tribunal, 4 March 2026.',
        );
        const president = words(w.get('[data-for-president]'));
        expect(president).toMatch(/Sample Kamau, withdrew on \d+ \w+ 2026/);
        expect(president).toContain(
            'Running mate: Sample Atieno, named by the party on 2 December 2026. The candidate has not said so.',
        );
        const officials = words(w.get('[data-officials]'));
        expect(officials).toContain('Sample Leader Party Leader'.replace(' Party', 'Party'));
        expect(officials).toContain('since Dec 2026');
        expect(officials).toContain('Secretary General, not yet confirmed');
        expect(words(w.get('[data-before]'))).toContain(
            'Sample Former, Treasurer, until Jun 2026',
        );
        expect(words(w.get('[data-history]'))).toContain('as Old Sample Party');
        w.unmount();
    });
    it('gives both sides of a dispute alike, each step with its source', async () => {
        const w = mountRecord('UDA');
        const pending = w.get<HTMLDetailsElement>('[data-dispute="pending"]');
        expect(pending.element.open).toBe(false);
        await w.get('[data-unsettled] button').trigger('click');
        expect(pending.element.open).toBe(true);
        expect(pending.findAll('[data-side]')).toHaveLength(2);
        const text = words(pending);
        expect(text).toContain('Under appeal. Last step 4 March 2026');
        expect(text).toContain('Sample side oneSays one thing.');
        expect(text).toContain('Sample Times, 1 December 2026 (one report)');
        expect(text).toContain('Nothing in this sample is known.');
        expect(text).toContain('Last checked 25 December 2026.');
        for (const s of pending.findAll('[data-side], [data-step]'))
            expect(s.find('a[href^="https://"]').exists()).toBe(true);
        // The other party's page has the very same record.
        const other = mountRecord('ODM');
        expect(words(other.get('[data-dispute="pending"]'))).toBe(text);
        other.unmount();
        w.unmount();
    });
    it('finds a dispute as it was left when the page is opened again', async () => {
        const w = mountRecord('UDA');
        const first = () => w.get('[data-dispute]').element as HTMLDetailsElement;
        const again = () =>
            mountRecord('UDA').get('[data-dispute]').element as HTMLDetailsElement;
        const set = async (open: boolean) => {
            first().open = open;
            await w.get('[data-dispute]').trigger('toggle');
        };
        await set(true);
        expect(again().open).toBe(true);
        await set(false);
        expect(again().open).toBe(false);
    });

    it('says once that nobody on the list is confirmed', () => {
        const officials = RECORDS.officials.UDA.filter(
            (o) => o.standing === 'designate',
        );
        const list = mountRecord('UDA', null, {
            ...RECORDS,
            officials: { UDA: officials },
        }).get('[data-officials]');
        expect(words(list)).toContain('Named, and not confirmed yet.');
        expect(words(list.get('[data-office]'))).toBe(
            'Sample SecretarySecretary General',
        );
    });

    it('puts the numbers of a place before the record, which is all of Kenya’s', () => {
        const w = mountRecord('UDA', NAIROBI);
        expect(order(w).slice(0, 4)).toEqual([
            'data-unsettled',
            'data-for-president',
            'data-seats-now',
            'data-officials',
        ]);
        expect(w.find('[data-running-mate]').exists()).toBe(false);
        expect(words(w.get('[data-history]'))).toContain(
            'Earlier elections, across Kenya',
        );
        w.unmount();
    });
    it('says what is not known, and leaves out what does not apply', () => {
        const w = mountRecord('DP');
        expect(words(w.get('[data-for-president]'))).toContain(
            'No candidate recorded yet, as of 25 December 2026.',
        );
        expect(words(w.get('[data-officials]'))).toContain(
            'None confirmed yet, as of 25 December 2026.',
        );
        expect(order(w)).toEqual([
            'data-for-president',
            'data-officials',
            'data-seats-now',
        ]);
        w.unmount();
        // With a question still open about who they are, it says that instead.
        const odm = mountRecord('ODM');
        expect(words(odm.get('[data-officials]'))).toContain(
            'Not recorded while the dispute below is open.',
        );
        odm.unmount();
    });
    it('shows a party of past elections, and goes to its alliances', async () => {
        const w = mountRecord('TNA');
        expect(words(w.get('[data-past-party]'))).toContain(
            'It holds no seat now.',
        );
        expect(order(w)).toEqual(['data-history', 'data-alliances']);
        await w.get('[data-alliances]').trigger('click');
        expect(w.emitted('alliances')).toEqual([['TNA']]);
        w.unmount();
    });
    it('keeps the seats when the record has not loaded, and says so', () => {
        const w = mount(PartyPanel, {
            props: { seats: PARTY_SEATS, abbrev: 'UDA', recordsFailed: true },
        });
        expect(w.find('[data-seats-now]').exists()).toBe(true);
        expect(w.get('[data-records-failed]').text()).toContain(
            'Connect to the internet',
        );
        const unknown = mount(PartyPanel, {
            props: { seats: PARTY_SEATS, abbrev: 'TNA', records: null },
        });
        expect(unknown.text()).toContain('Loading the party’s record');
    });
});
