import {
    DAY_ORDER,
    buildCsvContent,
    compareSchedules,
    computeStatistics,
    filterSchedules,
    getWeekdayLabel,
    parseMECData
} from './schedule-utils.js';

const JSON_FILE_PATH = './analyzed_result.json';
const PAGE_SIZE = 15;

const state = {
    rawSchedules: [],
    filteredSchedules: [],
    currentPage: 1,
    sortColumn: 'thu',
    sortAsc: true
};

const dom = {};

document.addEventListener('DOMContentLoaded', () => {
    cacheDomElements();
    initDayFilterDefault();
    bindEvents();
    registerServiceWorker();
    loadScheduleData({ isInitialLoad: true });
});

function cacheDomElements() {
    dom.loadBadge = document.getElementById('loadBadge');
    dom.errorAlert = document.getElementById('errorAlert');
    dom.errorMessage = document.getElementById('errorMessage');

    dom.statTotalSessions = document.getElementById('statTotalSessions');
    dom.statTotalTeachers = document.getElementById('statTotalTeachers');
    dom.statTotalStudents = document.getElementById('statTotalStudents');
    dom.statMaxDensity = document.getElementById('statMaxDensity');

    dom.filterTeacher = document.getElementById('filterTeacher');
    dom.filterDay = document.getElementById('filterDay');
    dom.filterKeyword = document.getElementById('filterKeyword');

    dom.recordCount = document.getElementById('recordCount');
    dom.scheduleTableBody = document.getElementById('scheduleTableBody');
    dom.scheduleCardList = document.getElementById('scheduleCardList');
    dom.mobileSortColumn = document.getElementById('mobileSortColumn');
    dom.btnMobileSortDir = document.getElementById('btnMobileSortDir');
    dom.currentPageNum = document.getElementById('currentPageNum');
    dom.totalPagesNum = document.getElementById('totalPagesNum');
    dom.btnPrevPage = document.getElementById('btnPrevPage');
    dom.btnNextPage = document.getElementById('btnNextPage');

    dom.btnReload = document.getElementById('btnReload');
    dom.btnExportCsv = document.getElementById('btnExportCsv');
    dom.btnResetFilters = document.getElementById('btnResetFilters');
    dom.sortHeaders = document.querySelectorAll('th[data-sort]');
}

function initDayFilterDefault() {
    fillSelect(dom.filterDay, DAY_ORDER, '-- Tất cả các Thứ --');
    dom.filterDay.value = getWeekdayLabel();
}

function bindEvents() {
    dom.btnReload.addEventListener('click', () => loadScheduleData({ isInitialLoad: false }));
    dom.btnExportCsv.addEventListener('click', exportCSV);
    dom.btnResetFilters.addEventListener('click', resetFilters);

    dom.filterTeacher.addEventListener('change', applyFiltersAndRender);
    dom.filterDay.addEventListener('change', applyFiltersAndRender);
    dom.filterKeyword.addEventListener('input', applyFiltersAndRender);

    dom.sortHeaders.forEach(th => {
        th.addEventListener('click', () => sortTable(th.dataset.sort));
    });

    dom.mobileSortColumn.addEventListener('change', () => {
        state.sortColumn = dom.mobileSortColumn.value;
        state.sortAsc = true;
        sortAndRenderTable();
    });

    dom.btnMobileSortDir.addEventListener('click', () => {
        state.sortAsc = !state.sortAsc;
        sortAndRenderTable();
    });

    dom.btnPrevPage.addEventListener('click', () => changePage(-1));
    dom.btnNextPage.addEventListener('click', () => changePage(1));
}

function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(err => {
            console.warn('Không thể đăng ký Service Worker:', err);
        });
    });
}

async function loadScheduleData({ isInitialLoad = false } = {}) {
    dom.errorAlert.classList.add('hidden');
    setBadge('loading', 'Đang tải analyzed_result.json...');

    try {
        const response = await fetch(`${JSON_FILE_PATH}?_t=${Date.now()}`, { cache: 'no-cache' });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status} (${response.statusText})`);
        }

        const jsonData = await response.json();
        state.rawSchedules = parseMECData(jsonData);

        populateFilters({ defaultDayToToday: isInitialLoad });
        applyFiltersAndRender();

        setBadge('success', `Đã tải ${state.rawSchedules.length} buổi học`);
    } catch (err) {
        console.error('Lỗi nạp dữ liệu:', err);
        setBadge('error', 'Lỗi nạp file');

        dom.errorMessage.innerHTML = '';
        const title = document.createElement('b');
        title.textContent = `Không thể nạp analyzed_result.json: ${err.message}`;
        const br = document.createElement('br');
        const hint = document.createElement('span');
        hint.className = 'text-slate-500 mt-1 inline-block';
        hint.textContent = 'Hãy kiểm tra kết nối mạng hoặc đảm bảo file analyzed_result.json đặt cùng thư mục với index.html và đang chạy qua Web Server (HTTPS/localhost).';

        dom.errorMessage.append(title, br, hint);
        dom.errorAlert.classList.remove('hidden');

        if (state.rawSchedules.length === 0) {
            renderEmptyState('Không thể tải dữ liệu lịch học.');
        }
    }
}

function setBadge(status, text) {
    const icon = document.createElement('i');

    if (status === 'loading') {
        icon.className = 'fa-solid fa-spinner fa-spin text-xs';
        dom.loadBadge.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-indigo-800/80 text-indigo-200 border border-indigo-500/30';
    } else if (status === 'success') {
        icon.className = 'fa-solid fa-check text-emerald-400';
        dom.loadBadge.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-900/60 text-emerald-200 border border-emerald-500/40';
    } else {
        icon.className = 'fa-solid fa-xmark text-rose-300';
        dom.loadBadge.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-rose-900/60 text-rose-200 border border-rose-500/40';
    }

    dom.loadBadge.replaceChildren(icon, document.createTextNode(` ${text}`));
}

function populateFilters({ defaultDayToToday = false } = {}) {
    const teachers = [...new Set(state.rawSchedules.map(s => s.giang_vien))].sort((a, b) => a.localeCompare(b, 'vi'));
    fillSelect(dom.filterTeacher, teachers, '-- Tất cả Giảng viên --');

    // Luôn hiển thị đủ 7 thứ trong tuần; nếu nạp lại thì giữ nguyên thứ đang chọn
    fillSelect(dom.filterDay, DAY_ORDER, '-- Tất cả các Thứ --');
    if (defaultDayToToday) {
        dom.filterDay.value = getWeekdayLabel();
    }
}

function fillSelect(select, items, placeholder) {
    const currentVal = select.value;
    select.innerHTML = '';

    const defaultOpt = document.createElement('option');
    defaultOpt.value = 'ALL';
    defaultOpt.textContent = placeholder;
    select.appendChild(defaultOpt);

    items.forEach(val => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = val;
        select.appendChild(opt);
    });

    if (items.includes(currentVal)) {
        select.value = currentVal;
    }
}

function resetFilters() {
    dom.filterTeacher.value = 'ALL';
    dom.filterDay.value = 'ALL';
    dom.filterKeyword.value = '';
    applyFiltersAndRender();
}

function applyFiltersAndRender() {
    state.filteredSchedules = filterSchedules(state.rawSchedules, {
        teacher: dom.filterTeacher.value,
        day: dom.filterDay.value,
        keyword: dom.filterKeyword.value
    });

    state.currentPage = 1;
    updateStatistics();
    sortAndRenderTable();
}

function updateStatistics() {
    const stats = computeStatistics(state.filteredSchedules);
    dom.statTotalSessions.textContent = stats.totalSessions;
    dom.statTotalTeachers.textContent = stats.totalTeachers;
    dom.statTotalStudents.textContent = stats.totalStudents;
    dom.statMaxDensity.textContent = stats.maxPair;
}

function sortTable(column) {
    if (state.sortColumn === column) {
        state.sortAsc = !state.sortAsc;
    } else {
        state.sortColumn = column;
        state.sortAsc = true;
    }
    sortAndRenderTable();
}

function sortAndRenderTable() {
    state.filteredSchedules.sort((a, b) => compareSchedules(a, b, state.sortColumn, state.sortAsc));
    updateSortIndicators();
    renderTable();
}

function updateSortIndicators() {
    dom.sortHeaders.forEach(th => {
        const icon = th.querySelector('i');
        if (!icon) return;

        if (th.dataset.sort === state.sortColumn) {
            icon.className = state.sortAsc
                ? 'fa-solid fa-sort-up text-indigo-600 ml-1'
                : 'fa-solid fa-sort-down text-indigo-600 ml-1';
        } else {
            icon.className = 'fa-solid fa-sort text-slate-400 ml-1';
        }
    });

    if (dom.mobileSortColumn) {
        dom.mobileSortColumn.value = state.sortColumn;
    }
    if (dom.btnMobileSortDir) {
        const icon = document.createElement('i');
        icon.className = state.sortAsc
            ? 'fa-solid fa-arrow-up-short-wide text-indigo-600'
            : 'fa-solid fa-arrow-down-wide-short text-indigo-600';
        const label = document.createElement('span');
        label.textContent = state.sortAsc ? 'Tăng' : 'Giảm';
        dom.btnMobileSortDir.replaceChildren(icon, label);
    }
}

function createIconLabel(iconClass, text, wrapperClass = 'inline-flex items-center gap-1.5') {
    const span = document.createElement('span');
    span.className = wrapperClass;
    const icon = document.createElement('i');
    icon.className = iconClass;
    span.append(icon, document.createTextNode(text));
    return span;
}

function renderEmptyState(message) {
    dom.recordCount.textContent = state.filteredSchedules.length;

    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.className = 'p-8 text-center text-slate-400';
    const tableIcon = document.createElement('i');
    tableIcon.className = 'fa-solid fa-inbox text-3xl mb-2';
    const tableMsg = document.createElement('p');
    tableMsg.textContent = message;
    td.append(tableIcon, tableMsg);
    tr.appendChild(td);
    dom.scheduleTableBody.replaceChildren(tr);

    const cardEmpty = document.createElement('div');
    cardEmpty.className = 'p-8 text-center text-slate-400 text-xs bg-white rounded-xl border border-dashed border-slate-200';
    const cardIcon = document.createElement('i');
    cardIcon.className = 'fa-solid fa-inbox text-3xl mb-2';
    const cardMsg = document.createElement('p');
    cardMsg.textContent = message;
    cardEmpty.append(cardIcon, cardMsg);
    dom.scheduleCardList.replaceChildren(cardEmpty);

    dom.currentPageNum.textContent = 0;
    dom.totalPagesNum.textContent = 0;
    dom.btnPrevPage.disabled = true;
    dom.btnNextPage.disabled = true;
}

function renderTable() {
    dom.recordCount.textContent = state.filteredSchedules.length;

    if (state.filteredSchedules.length === 0) {
        renderEmptyState('Không tìm thấy lịch học phù hợp với bộ lọc.');
        return;
    }

    const totalPages = Math.ceil(state.filteredSchedules.length / PAGE_SIZE);
    if (state.currentPage > totalPages) state.currentPage = totalPages;

    const startIdx = (state.currentPage - 1) * PAGE_SIZE;
    const pageData = state.filteredSchedules.slice(startIdx, startIdx + PAGE_SIZE);

    renderDesktopTable(pageData, startIdx);
    renderMobileCards(pageData, startIdx);

    dom.currentPageNum.textContent = state.currentPage;
    dom.totalPagesNum.textContent = totalPages;
    dom.btnPrevPage.disabled = state.currentPage === 1;
    dom.btnNextPage.disabled = state.currentPage === totalPages;
}

function renderDesktopTable(pageData, startIdx) {
    const fragment = document.createDocumentFragment();

    pageData.forEach((item, index) => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-indigo-50/50 transition border-b border-slate-100';

        const tdStt = document.createElement('td');
        tdStt.className = 'p-3 text-center text-slate-400 font-mono';
        tdStt.textContent = String(startIdx + index + 1);

        const tdTeacher = document.createElement('td');
        tdTeacher.className = 'p-3 font-semibold text-slate-800';
        tdTeacher.appendChild(
            createIconLabel('fa-solid fa-chalkboard-user text-indigo-500 text-xs', ` ${item.giang_vien}`)
        );

        const tdStudent = document.createElement('td');
        tdStudent.className = 'p-3 font-medium text-indigo-600';
        tdStudent.appendChild(
            createIconLabel('fa-solid fa-user-graduate text-emerald-500 text-xs', ` ${item.hoc_vien}`)
        );

        const tdDay = document.createElement('td');
        tdDay.className = 'p-3';
        const dayBadge = document.createElement('span');
        dayBadge.className = 'inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]';
        dayBadge.textContent = item.thu;
        tdDay.appendChild(dayBadge);

        const tdDate = document.createElement('td');
        tdDate.className = 'p-3 font-mono text-slate-600';
        tdDate.textContent = item.ngay_thang || '--';

        const tdShift = document.createElement('td');
        tdShift.className = 'p-3';
        tdShift.appendChild(
            createIconLabel(
                'fa-regular fa-clock text-amber-500',
                ` ${item.gio}`,
                'inline-flex items-center gap-1 text-slate-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[11px] font-mono'
            )
        );

        tr.append(tdStt, tdTeacher, tdStudent, tdDay, tdDate, tdShift);
        fragment.appendChild(tr);
    });

    dom.scheduleTableBody.replaceChildren(fragment);
}

function renderMobileCards(pageData, startIdx) {
    const fragment = document.createDocumentFragment();

    pageData.forEach((item, index) => {
        const card = document.createElement('article');
        card.className = 'bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex flex-col gap-2';

        // Hàng đầu: Khung giờ nổi bật + Thứ/Ngày + #STT
        const topRow = document.createElement('div');
        topRow.className = 'flex items-center justify-between gap-2 pb-2 border-b border-slate-100';

        const shiftBadge = createIconLabel(
            'fa-regular fa-clock text-amber-500',
            ` ${item.gio || '--'}`,
            'inline-flex items-center gap-1 text-slate-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[11px] font-mono font-semibold'
        );

        const metaWrap = document.createElement('div');
        metaWrap.className = 'flex items-center gap-1.5 shrink-0';

        const dayDateBadge = document.createElement('span');
        dayDateBadge.className = 'inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]';
        dayDateBadge.textContent = item.ngay_thang ? `${item.thu} • ${item.ngay_thang}` : item.thu;

        const sttBadge = document.createElement('span');
        sttBadge.className = 'text-[11px] font-mono text-slate-400';
        sttBadge.textContent = `#${startIdx + index + 1}`;

        metaWrap.append(dayDateBadge, sttBadge);
        topRow.append(shiftBadge, metaWrap);

        // Thân card: Giảng viên & Học viên
        const body = document.createElement('div');
        body.className = 'flex flex-col gap-1.5 text-xs';

        const teacherRow = createIconLabel(
            'fa-solid fa-chalkboard-user text-indigo-500 w-4 text-center shrink-0',
            item.giang_vien,
            'flex items-center gap-2 font-semibold text-slate-800'
        );

        const studentRow = createIconLabel(
            'fa-solid fa-user-graduate text-emerald-500 w-4 text-center shrink-0',
            item.hoc_vien,
            'flex items-center gap-2 font-medium text-indigo-600'
        );

        body.append(teacherRow, studentRow);
        card.append(topRow, body);
        fragment.appendChild(card);
    });

    dom.scheduleCardList.replaceChildren(fragment);
}

function changePage(delta) {
    state.currentPage += delta;
    renderTable();
}

function exportCSV() {
    if (state.filteredSchedules.length === 0) {
        alert('Không có dữ liệu để xuất!');
        return;
    }

    const csvText = buildCsvContent(state.filteredSchedules);
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = 'lich_day_MEC.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
