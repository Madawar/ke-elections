// Made-up party records in the shape of /data/parties.json: the people, parties and events are
// samples. UDA and ODM are only the names of the parties in the seats fixtures.
import type { Dispute, Official, PartyRecords } from '@/lib/partyRecord';

const paper = {
    source_ref: 'Sample Times, 1 December 2026',
    source_url: 'https://one.example/a',
    second_source_url: 'https://two.example/b',
};
const official = (
    o: Partial<Official> & Pick<Official, 'office' | 'name'>,
): Official => ({
    title: 'Party Leader',
    standing: 'current',
    from: null,
    until: null,
    notes: null,
    ...paper,
    ...o,
});
const dispute = (d: Partial<Dispute> & Pick<Dispute, 'id'>): Dispute => ({
    title: `Sample dispute ${d.id}`,
    parties: ['UDA'],
    state: 'decided',
    question: 'Who is right in this sample?',
    not_decided: 'Nothing in this sample is known.',
    as_of: '2026-12-25',
    sides: [
        { side: 'Sample side one', position: 'Says one thing.', ...paper },
        {
            side: 'Sample side two',
            position: 'Says another.',
            ...paper,
            second_source_url: null,
        },
    ],
    steps: [
        {
            date: '2026-02',
            body: 'Sample party',
            text: 'Did something.',
            ...paper,
        },
        {
            date: '2026-03-04',
            body: 'Sample tribunal',
            text: 'Decided something.',
            ...paper,
            source_url: 'https://orpp.or.ke/sample.pdf',
            second_source_url: null,
        },
    ],
    ...d,
});

export const RECORDS: PartyRecords = {
    checked_on: '2026-12-25',
    officials: {
        UDA: [
            official({
                office: 'party_leader',
                name: 'Sample Leader',
                from: '2026-12-01',
            }),
            official({
                office: 'secretary_general',
                title: 'Secretary General',
                name: 'Sample Secretary',
                standing: 'designate',
                notes: 'Named, and not yet confirmed by the delegates.',
                source_ref: 'Sample party website',
                source_url: 'https://party.example/officials',
                second_source_url: null,
            }),
            official({
                office: 'treasurer',
                title: 'Treasurer',
                name: 'Sample Former',
                standing: 'former',
                until: '2026-06',
            }),
        ],
    },
    tickets: [
        {
            date: '2017-08-08',
            candidate: 'Sample One',
            running_mate: 'Sample Mate',
            status: 'stood',
            on: null,
            notes: null,
            ...paper,
        },
        {
            date: '2027-08-10',
            candidate: 'Sample Kamau',
            running_mate: 'Sample Atieno',
            status: 'named_by_party',
            on: '2026-12-02',
            notes: 'The candidate has not said so.',
            ...paper,
        },
    ],
    history: {
        UDA: [
            {
                date: '2017-10-26',
                name: 'Old Sample Party',
                candidate: 'Sample One',
                votes: 10,
                share: 12.3,
                seats: {},
            },
            {
                date: '2017-08-08',
                name: 'Old Sample Party',
                candidate: 'Sample One',
                votes: 10,
                share: 44.71,
                seats: { governor: 1, mp: 2, mca: 1450 },
            },
        ],
        TNA: [
            {
                date: '2013-03-04',
                name: 'Sample Party of 2013',
                seats: { mp: 1 },
            },
        ],
    },
    disputes: [
        dispute({ id: 'settled' }),
        dispute({ id: 'pending', state: 'appeal', parties: ['UDA', 'ODM'] }),
        dispute({ id: 'other', parties: ['WDM-K'] }),
    ],
    others: { TNA: 'Sample Party of 2013' },
    allied: ['UDA', 'TNA'],
};
