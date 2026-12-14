import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    DAY_ORDER,
    buildCsvContent,
    compareSchedules,
    computeStatistics,
    filterSchedules,
    getWeekdayLabel,
    parseMECData,
    parseTimeRangeToMinutes,
    parseTimeToMinutes
} from '../js/schedule-utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('getWeekdayLabel maps JS Date.getDay() 0..6 accurately to Vietnamese weekdays', () => {
    // 2026-12-13 is Sunday, 2026-12-14 is Monday ... 2026-12-19 is Saturday
    assert.equal(getWeekdayLabel(new Date('2026-12-13T10:00:00')), 'Chủ nhật');
    assert.equal(getWeekdayLabel(new Date('2026-12-14T10:00:00')), 'Thứ 2');
    assert.equal(getWeekdayLabel(new Date('2026-12-15T10:00:00')), 'Thứ 3');
    assert.equal(getWeekdayLabel(new Date('2026-12-16T10:00:00')), 'Thứ 4');
    assert.equal(getWeekdayLabel(new Date('2026-12-17T10:00:00')), 'Thứ 5');
    assert.equal(getWeekdayLabel(new Date('2026-12-18T10:00:00')), 'Thứ 6');
    assert.equal(getWeekdayLabel(new Date('2026-12-19T10:00:00')), 'Thứ 7');
});

test('parseTimeToMinutes and parseTimeRangeToMinutes order AM before PM accurately', () => {
    assert.equal(parseTimeToMinutes('12.00 AM'), 0);
    assert.equal(parseTimeToMinutes('7.30 AM'), 450);
    assert.equal(parseTimeToMinutes('12.00 PM'), 720);
    assert.equal(parseTimeToMinutes('2.00 PM'), 840);
    assert.equal(parseTimeToMinutes('8.00 PM'), 1200);

    const r1 = parseTimeRangeToMinutes('4.00 PM - 5.30 PM');
    const r2 = parseTimeRangeToMinutes('4.00 PM - 6.00 PM');
    assert.equal(r1.start, r2.start);
    assert.ok(r1.end < r2.end);
});

test('compareSchedules sorts by Thứ first and AM -> PM within the same Thứ', () => {
    const items = [
        { giang_vien: 'GV A', hoc_vien: 'HV 1', thu: 'Thứ 2', ngay_thang: '14/12', gio: '7.30 PM - 9.30 PM' },
        { giang_vien: 'GV B', hoc_vien: 'HV 2', thu: 'Thứ 2', ngay_thang: '14/12', gio: '7.30 AM - 9.30 AM' },
        { giang_vien: 'GV C', hoc_vien: 'HV 3', thu: 'Thứ 2', ngay_thang: '14/12', gio: '2.00 PM - 4.00 PM' },
        { giang_vien: 'GV D', hoc_vien: 'HV 4', thu: 'Thứ 2', ngay_thang: '14/12', gio: '8.00 AM - 10.00 AM' },
        { giang_vien: 'GV E', hoc_vien: 'HV 5', thu: 'Thứ 3', ngay_thang: '15/12', gio: '9.00 AM - 11.00 AM' }
    ];

    const sorted = [...items].sort((a, b) => compareSchedules(a, b, 'thu', true));
    assert.deepEqual(
        sorted.map(i => `${i.thu}|${i.gio}`),
        [
            'Thứ 2|7.30 AM - 9.30 AM',
            'Thứ 2|8.00 AM - 10.00 AM',
            'Thứ 2|2.00 PM - 4.00 PM',
            'Thứ 2|7.30 PM - 9.30 PM',
            'Thứ 3|9.00 AM - 11.00 AM'
        ]
    );
});

test('parseMECData, filterSchedules, computeStatistics work on analyzed_result.json', () => {
    const raw = JSON.parse(fs.readFileSync(path.join(rootDir, 'analyzed_result.json'), 'utf8'));
    const parsed = parseMECData(raw);
    assert.ok(parsed.length > 0);

    const monday = filterSchedules(parsed, { day: 'Thứ 2' }).sort((a, b) => compareSchedules(a, b, 'thu', true));
    assert.ok(monday.length > 0);
    for (let i = 1; i < monday.length; i++) {
        const prev = parseTimeRangeToMinutes(monday[i - 1].gio).start;
        const curr = parseTimeRangeToMinutes(monday[i].gio).start;
        assert.ok(prev <= curr, `Expected ${monday[i - 1].gio} <= ${monday[i].gio}`);
    }

    const stats = computeStatistics(monday);
    assert.equal(stats.totalSessions, monday.length);
    assert.ok(stats.totalTeachers > 0);
    assert.ok(stats.totalStudents > 0);

    const csv = buildCsvContent(monday.slice(0, 2));
    assert.ok(csv.startsWith('\uFEFFSTT,Giang Vien,Hoc Vien,Thu,Ngay Thang,Khung Gio'));
});

test('manifest.webmanifest and sw.js reference valid existing files', () => {
    const manifestPath = path.join(rootDir, 'manifest.webmanifest');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
    assert.ok(manifest.icons.some(i => i.sizes === '192x192'));
    assert.ok(manifest.icons.some(i => i.sizes === '512x512'));

    for (const icon of manifest.icons) {
        const iconFile = path.join(rootDir, icon.src.replace(/^\.\//, ''));
        assert.ok(fs.existsSync(iconFile), `Missing icon file: ${icon.src}`);
    }

    assert.ok(fs.existsSync(path.join(rootDir, 'sw.js')));
    assert.ok(fs.existsSync(path.join(rootDir, 'assets/icons/apple-touch-icon.png')));
    assert.equal(DAY_ORDER.length, 7);
});
