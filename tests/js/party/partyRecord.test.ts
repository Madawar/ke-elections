import { describe, expect, it } from 'vitest';
import {
    candidacyText,
    disputesOf,
    electionTitle,
    officeText,
    officialsOf,
    otherParty,
    runningMateText,
    seatsWon,
    shortDate,
    sourceOf,
} from '@/lib/partyRecord';
import { partsText } from '@/lib/sources';
import { RECORDS } from '../fixtures/parties';

const cite = (source_url: string, second_source_url: string | null = null) =>
    partsText(
        sourceOf({
            source_ref: 'Sample, 1 May',
            source_url,
            second_source_url,
        }),
    );

describe('the source of a row', () => {
    it('says when it rests on one report or one newsroom, unless the document is official', () => {
        expect(cite('https://one.example/a')).toBe(
            'Sample, 1 May (one report)',
        );
        expect(cite('https://one.example/a', 'https://www.two.example/b')).toBe(
            'Sample, 1 May and two.example',
        );
        expect(cite('https://one.example/a', 'https://one.example/b')).toBe(
            'Sample, 1 May and another of its reports (one newsroom)',
        );
        for (const host of ['orpp.or.ke', 'www.iebc.or.ke', 'parliament.go.ke'])
            expect(cite(`https://${host}/a.pdf`)).toBe('Sample, 1 May');
        // Not a site of the Registrar's: the name only ends the same way.
        expect(cite('https://notorpp.or.ke/a')).toContain('(one report)');
    });
});

describe('officials', () => {
    const { now, before, notes, sources } = officialsOf(RECORDS, 'UDA');
    it('keeps who has left apart, and says what is not confirmed', () => {
        expect(now.map((o) => o.name)).toEqual([
            'Sample Leader',
            'Sample Secretary',
        ]);
        expect(before.map((o) => o.name)).toEqual(['Sample Former']);
        expect(now.map(officeText)).toEqual([
            'Party Leader',
            'Secretary General, not yet confirmed',
        ]);
        expect(officeText({ ...now[0], standing: 'contested' })).toBe(
            'Party Leader, disputed',
        );
        expect(notes).toEqual([
            {
                who: 'Sample Secretary',
                text: 'Named, and not yet confirmed by the delegates.',
            },
        ]);
    });
    it('names each document once, with what it is the source for', () => {
        expect(partsText(sources)).toBe(
            'Source: Sample Times, 1 December 2026 and two.example (leader); Sample party website (secretary general).',
        );
    });
    it('is empty for a party with none', () => {
        expect(officialsOf(RECORDS, 'ODM')).toMatchObject({
            now: [],
            before: [],
            sources: [],
        });
    });
    it('shortens a date to the month', () => {
        expect(['2026-12-01', '2026-06', '2026', null].map(shortDate)).toEqual([
            'Dec 2026',
            'Jun 2026',
            '2026',
            '',
        ]);
    });
});

describe('disputes', () => {
    it('lists a party’s own, those still open first', () => {
        expect(disputesOf(RECORDS, 'UDA').map((d) => d.id)).toEqual([
            'pending',
            'settled',
        ]);
        // The same record on the page of every party in it.
        expect(disputesOf(RECORDS, 'ODM')[0]).toBe(
            disputesOf(RECORDS, 'UDA')[0],
        );
    });
});

describe('candidates and seats', () => {
    it('names the running mate and who said so, or says that nobody has', () => {
        expect(
            runningMateText(RECORDS, { name: 'Sample Kamau' }, '2027-08-10'),
        ).toBe(
            'Running mate: Sample Atieno, named by the party on 2 December 2026.',
        );
        expect(
            runningMateText(RECORDS, { name: 'Sample Njeri' }, '2027-08-10'),
        ).toBe('Running mate: not recorded yet.');
    });
    it('puts the court’s decision beside a share it annulled', () => {
        const [repeat, august] = RECORDS.history.UDA;
        expect(candidacyText(RECORDS, august)).toBe(
            'For president: Sample One, with Sample Mate. 44.7% of the votes. The Supreme Court annulled this result.',
        );
        expect(electionTitle(repeat.date)).toBe(
            '26 October 2017, the repeat for president',
        );
        // The August ticket is not copied to the repeat election.
        expect(candidacyText(RECORDS, repeat)).toBe(
            'For president: Sample One. 12.3% of the votes.',
        );
    });
    it('counts the seats in words', () => {
        expect(seatsWon(RECORDS.history.UDA[1])).toBe(
            '1 governor, 2 MPs and 1,450 MCAs',
        );
        expect(seatsWon(RECORDS.history.TNA[0])).toBe('1 MP');
        expect(seatsWon(RECORDS.history.UDA[0])).toBe('');
    });
});

it('finds a party that is only in past results, in any case', () => {
    expect(otherParty(RECORDS, 'tna')).toEqual({
        abbrev: 'TNA',
        name: 'Sample Party of 2013',
    });
    expect(otherParty(RECORDS, 'uda')).toBeNull();
    expect(otherParty(null, 'tna')).toBeNull();
});
