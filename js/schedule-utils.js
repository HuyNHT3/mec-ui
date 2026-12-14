export const DAY_MAP = {
    'T2': 'Thứ 2',
    'T3': 'Thứ 3',
    'T4': 'Thứ 4',
    'T5': 'Thứ 5',
    'T6': 'Thứ 6',
    'T7': 'Thứ 7',
    'CN': 'Chủ nhật'
};

export const DAY_ORDER = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

const JS_DAY_TO_LABEL = [
    'Chủ nhật', // 0 - Sunday
    'Thứ 2',    // 1 - Monday
    'Thứ 3',    // 2 - Tuesday
    'Thứ 4',    // 3 - Wednesday
    'Thứ 5',    // 4 - Thursday
    'Thứ 6',    // 5 - Friday
    'Thứ 7'     // 6 - Saturday
];

/**
 * Trả về nhãn Thứ tiếng Việt tương ứng với ngày truyền vào (mặc định là hôm nay).
 * @param {Date} [date]
 * @returns {string}
 */
export function getWeekdayLabel(date = new Date()) {
    return JS_DAY_TO_LABEL[date.getDay()] || 'Thứ 2';
}

/**
 * Chuẩn hóa dữ liệu JSON dạng { GV: { HV: [{ ngay, ngay_thang, gio }] } } thành danh sách phẳng.
 * @param {Record<string, Record<string, Array<object>>>} data
 * @returns {Array<object>}
 */
export function parseMECData(data) {
    const list = [];
    let counter = 1;

    if (!data || typeof data !== 'object') {
        throw new Error('Cấu trúc dữ liệu JSON không hợp lệ.');
    }

    for (const teacher in data) {
        const students = data[teacher];
        if (!students || typeof students !== 'object') continue;

        for (const student in students) {
            const sessions = students[student];
            if (!Array.isArray(sessions)) continue;

            sessions.forEach(item => {
                const rawDay = (item.ngay || '').toUpperCase().trim();
                const normalizedDay = DAY_MAP[rawDay] || rawDay || 'Chưa rõ';
                const timeSlot = (item.gio || '').trim();
                const dateStr = (item.ngay_thang || '').trim();

                list.push({
                    id: counter++,
                    giang_vien: teacher.trim(),
                    hoc_vien: student.trim(),
                    thu: normalizedDay,
                    raw_day: rawDay,
                    ngay_thang: dateStr,
                    gio: timeSlot,
                    raw: item
                });
            });
        }
    }

    if (list.length === 0) {
        throw new Error('Không có buổi học nào được tìm thấy trong cấu trúc JSON.');
    }

    return list;
}

/**
 * Quy đổi một mốc giờ dạng "9.00 AM" / "2:30 PM" sang số phút tính từ 00:00.
 * @param {string} timeStr
 * @returns {number}
 */
export function parseTimeToMinutes(timeStr) {
    if (!timeStr) return 9999;
    const match = timeStr.match(/(\d{1,2})[\.:](\d{2})\s*(AM|PM)/i);
    if (!match) return 9999;

    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const ampm = match[3].toUpperCase();

    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;

    return h * 60 + m;
}

/**
 * Tách khung giờ "9.00 AM - 11.00 AM" thành phút bắt đầu và kết thúc để sort ổn định.
 * @param {string} rangeStr
 * @returns {{ start: number, end: number }}
 */
export function parseTimeRangeToMinutes(rangeStr) {
    if (!rangeStr) return { start: 9999, end: 9999 };
    const matches = [...rangeStr.matchAll(/(\d{1,2})[\.:](\d{2})\s*(AM|PM)/gi)];
    if (matches.length === 0) return { start: 9999, end: 9999 };

    const start = parseTimeToMinutes(matches[0][0]);
    const end = matches.length > 1 ? parseTimeToMinutes(matches[1][0]) : start;
    return { start, end };
}

function parseDateRank(dateStr) {
    if (!dateStr) return Number.MAX_SAFE_INTEGER;
    const match = dateStr.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (!match) return Number.MAX_SAFE_INTEGER;
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    return month * 100 + day;
}

function getDayRank(dayLabel) {
    const idx = DAY_ORDER.indexOf(dayLabel);
    return idx === -1 ? 99 : idx;
}

/**
 * Lọc danh sách buổi học theo Giảng viên, Thứ trong tuần, và Từ khóa.
 * @param {Array<object>} schedules
 * @param {{ teacher?: string, day?: string, keyword?: string }} filters
 * @returns {Array<object>}
 */
export function filterSchedules(schedules, { teacher = 'ALL', day = 'ALL', keyword = '' } = {}) {
    const normalizedKeyword = keyword.trim().toLowerCase();

    return schedules.filter(item => {
        if (teacher !== 'ALL' && item.giang_vien !== teacher) return false;
        if (day !== 'ALL' && item.thu !== day) return false;

        if (normalizedKeyword) {
            const matchText = `${item.giang_vien} ${item.hoc_vien} ${item.thu} ${item.ngay_thang} ${item.gio}`.toLowerCase();
            if (!matchText.includes(normalizedKeyword)) return false;
        }
        return true;
    });
}

/**
 * So sánh 2 buổi học; khi cùng Thứ sẽ luôn ưu tiên sort phụ theo Khung giờ AM -> PM.
 * @param {object} a
 * @param {object} b
 * @param {string} sortColumn
 * @param {boolean} sortAsc
 * @returns {number}
 */
export function compareSchedules(a, b, sortColumn = 'thu', sortAsc = true) {
    const dir = sortAsc ? 1 : -1;
    const timeA = parseTimeRangeToMinutes(a.gio);
    const timeB = parseTimeRangeToMinutes(b.gio);

    let primary = 0;

    if (sortColumn === 'thu') {
        primary = getDayRank(a.thu) - getDayRank(b.thu);
    } else if (sortColumn === 'gio') {
        primary = timeA.start - timeB.start;
        if (primary === 0) primary = timeA.end - timeB.end;
    } else if (sortColumn === 'ngay_thang') {
        const rankA = parseDateRank(a.ngay_thang);
        const rankB = parseDateRank(b.ngay_thang);
        if (rankA !== rankB) {
            primary = rankA - rankB;
        } else {
            primary = (a.ngay_thang || '').localeCompare(b.ngay_thang || '', 'vi');
        }
    } else {
        primary = (a[sortColumn] || '').localeCompare(b[sortColumn] || '', 'vi');
    }

    if (primary !== 0) return primary * dir;

    // Tie-breaker: luôn giữ khung giờ tăng dần từ AM -> PM trong cùng Thứ
    const dayTie = getDayRank(a.thu) - getDayRank(b.thu);
    if (sortColumn !== 'thu' && dayTie !== 0) return dayTie;

    if (timeA.start !== timeB.start) return timeA.start - timeB.start;
    if (timeA.end !== timeB.end) return timeA.end - timeB.end;

    const teacherTie = a.giang_vien.localeCompare(b.giang_vien, 'vi');
    if (teacherTie !== 0) return teacherTie;

    return a.hoc_vien.localeCompare(b.hoc_vien, 'vi');
}

/**
 * Tính toán các chỉ số thống kê KPI cho danh sách đã lọc.
 * @param {Array<object>} schedules
 */
export function computeStatistics(schedules) {
    const teachers = new Set(schedules.map(s => s.giang_vien));
    const students = new Set(schedules.map(s => s.hoc_vien));

    const pairCount = {};
    schedules.forEach(s => {
        const pair = `${s.giang_vien} → ${s.hoc_vien}`;
        pairCount[pair] = (pairCount[pair] || 0) + 1;
    });

    let maxPair = '--';
    let maxCount = 0;
    for (const pair in pairCount) {
        if (pairCount[pair] > maxCount) {
            maxCount = pairCount[pair];
            maxPair = `${pair} (${maxCount} buổi)`;
        }
    }

    return {
        totalSessions: schedules.length,
        totalTeachers: teachers.size,
        totalStudents: students.size,
        maxPair
    };
}

/**
 * Tạo nội dung CSV có BOM UTF-8.
 * @param {Array<object>} schedules
 * @returns {string}
 */
export function buildCsvContent(schedules) {
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = 'STT,Giang Vien,Hoc Vien,Thu,Ngay Thang,Khung Gio';
    const rows = schedules.map((item, index) => [
        index + 1,
        escapeCell(item.giang_vien),
        escapeCell(item.hoc_vien),
        escapeCell(item.thu),
        escapeCell(item.ngay_thang),
        escapeCell(item.gio)
    ].join(','));

    return `\uFEFF${[header, ...rows].join('\n')}`;
}
