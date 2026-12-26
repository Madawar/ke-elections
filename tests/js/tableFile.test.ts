import { describe, expect, it } from 'vitest';
import { EMPTY_SEATS, type SeatsData } from '@/lib/seats';
import { tableFor, tableMeasures, tableRows } from '@/lib/table';
import { csvField, tableCsv, tableFilename } from '@/lib/tableFile';
import { REGISTER, realIndex as index } from './fixtures/register';

const SEATS: SeatsData = {
    ...EMPTY_SEATS,
    holders: [
        {
            seat: 'mp',
            level: 'constituency',
            code: 274,
            name: 'Sample "Holder", 274',
            party: 'IND',
            basis: 'elected',
            started_on: '2022-08-09',
            source_url: 'https://www.iebc.or.ke/',
        },
    ],
};

describe('the table as a file', () => {
    const start = tableFor({ index, stats: REGISTER }, 'mp', 'county', {
        level: 'county',
        code: 47,
    })!;
    const measures = tableMeasures(REGISTER, 'constituency', 'mp');
    const { rows } = tableRows(
        { index, seats: SEATS, stats: REGISTER },
        start.filter,
        start.seats,
        measures,
        { key: 'name', reversed: false },
    );
    const csv = tableCsv({
        index,
        level: 'constituency',
        seats: start.seats,
        measures,
        rows,
        notes: [
            [
                'Source: ',
                {
                    text: 'IEBC, voters’ register',
                    url: 'https://www.iebc.or.ke/x.pdf',
                },
                ', as of 8 December 2026.',
            ],
        ],
        site: 'https://example.org/',
    });
    const lines = csv.replace(/^\uFEFF/, '').split('\r\n');

    it('has one row a place in the order on screen, with its IEBC code and its county', () => {
        expect(lines[0]).toMatch(
            /^IEBC code,Constituency,County,MP,MP’s party,Registered voters,/,
        );
        expect(lines[1]).toMatch(/^\d+,Dagoretti North,Nairobi City,/);
        expect(
            lines.slice(1, 18).every((l) => l.includes(',Nairobi City,')),
        ).toBe(true);
        expect(lines[18]).toBe('');
    });

    it('writes figures as plain numbers, and says which are out of a hundred', () => {
        expect(lines[0]).toContain('Voters aged 18 to 35 (%)');
        const at = lines[0].split(',').indexOf('Registered voters');
        expect(lines[2].split(',')[at]).toMatch(/^\d+$/);
    });

    it('names who holds the seat, and leaves nobody’s party empty', () => {
        expect(csv).toContain('"Sample ""Holder"", 274",Independent,');
        expect(lines[1]).toContain('No approved data yet,,');
    });

    it('ends with where it all comes from, the link written out', () => {
        expect(lines.slice(19)).toEqual([
            '"Source: IEBC, voters’ register (https://www.iebc.or.ke/x.pdf), as of 8 December 2026."',
            '"From Kenya Electoral Map, https://example.org/"',
            '',
        ]);
        expect(csv.startsWith('\uFEFF')).toBe(true);
    });

    it('keeps text from running as a formula, and numbers as numbers', () => {
        expect(csvField('=SUM(A1)')).toBe("'=SUM(A1)");
        expect(csvField('-x')).toBe("'-x");
        expect(csvField(-46.5)).toBe('-46.5');
        expect(csvField(null)).toBe('');
        expect(csvField("Murang'a")).toBe("Murang'a");
    });

    it('is named after what is in it', () => {
        expect(tableFilename('constituencies', 'Nairobi City', ['mp'])).toBe(
            'kenya-electoral-map-constituencies-nairobi-city-mp.csv',
        );
        expect(tableFilename('counties', 'Kenya', ['woman_rep'])).toBe(
            'kenya-electoral-map-counties-kenya-woman-rep.csv',
        );
    });
});
