/**
 * SheetJS Matrix Excel/CSV Marks Ingestion Engine & Progressive Table Renderer
 * Supports: ct1, cat1, as1, ct2, cat2, as2, total
 */

// Supported Test Types Metadata & Formatting Labels
export const TEST_TYPES = {
    ct1: { label: 'CT 1', fullName: 'Concept Test I', cssClass: 'phase-ct1' },
    cat1: { label: 'CAT 1', fullName: 'Continuous Assessment Test I', cssClass: 'phase-cat1' },
    as1: { label: 'AS 1', fullName: 'Assignment I', cssClass: 'phase-as1' },
    ct2: { label: 'CT 2', fullName: 'Concept Test II', cssClass: 'phase-ct2' },
    cat2: { label: 'CAT 2', fullName: 'Continuous Assessment Test II', cssClass: 'phase-cat2' },
    as2: { label: 'AS 2', fullName: 'Assignment II', cssClass: 'phase-as2' },
    total: { label: 'Total', fullName: 'Overall Total Marks', cssClass: 'phase-total' },
};

// Metadata column names to exclude when identifying subject columns
const METADATA_HEADERS = new Set([
    'regno', 'registerno', 'reg_no', 'register_no', 'reg no',
    'rollno', 'roll_no', 'roll no',
    'fullname', 'full_name', 'name', 'studentname', 'student_name',
    'dob', 'dateofbirth', 'date_of_birth',
    'cgpa', 'attendance', 'accommodation', 'address',
    'parentname', 'parentnumber', 'phonenumber', 'photourl',
    'sno', 'slno', 's_no', 'sl_no', 'id'
]);

/**
 * Reads an Excel/CSV file using SheetJS (XLSX), extracts subject scores,
 * and writes/upserts them directly into Firebase Firestore and localStorage.
 */
export async function parseAndUpsertMatrixExcel(file, testType, db, buildRegNoMap, formatRegNoFn, setDocFn, docFn) {
    if (!file) throw new Error('No file provided.');
    if (!testType) throw new Error('Please select a test type (e.g. CT1, CAT1, AS1).');
    if (typeof XLSX === 'undefined') throw new Error('SheetJS library (XLSX) is not loaded.');

    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    
    // Parse sheet to JSON rows with header array
    const rawJson = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    if (!rawJson || rawJson.length < 2) {
        throw new Error('The uploaded sheet is empty or missing data rows.');
    }

    const headers = rawJson[0].map(h => String(h).trim());
    
    // Locate student key header (regNo, rollNo, etc.)
    const keyHeader = headers.find(h => {
        const norm = h.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        return norm === 'regno' || norm === 'registerno' || norm === 'rollno';
    });

    if (!keyHeader) {
        throw new Error('CSV/Excel must contain a "regNo" or "rollNo" column header.');
    }

    // Identify Subject columns (every non-empty header that isn't a metadata column)
    const subjects = headers.filter(h => {
        const norm = h.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        return h.trim() !== '' && !METADATA_HEADERS.has(norm);
    });

    if (subjects.length === 0) {
        throw new Error('No subject columns found in sheet (e.g. MATHS, PHYSICS, CS).');
    }

    // Build key index from Firestore
    const regNoMap = await buildRegNoMap();

    const stats = { ok: 0, skipped: 0, errors: 0, total: rawJson.length - 1 };
    const rejectedList = [];
    const promises = [];

    // Parse data rows
    for (let i = 1; i < rawJson.length; i++) {
        const rowArray = rawJson[i];
        if (!rowArray || rowArray.every(cell => String(cell).trim() === '')) continue;

        // Build row object
        const row = {};
        headers.forEach((h, idx) => { row[h] = rowArray[idx] ?? ''; });

        const rawVal = String(row[keyHeader] || '').trim();
        if (!rawVal) {
            stats.skipped++;
            rejectedList.push(`Row ${i + 1}: Missing student identifier (${keyHeader})`);
            continue;
        }

        const rawUpper = rawVal.toUpperCase();
        const fmtVal = formatRegNoFn ? formatRegNoFn(rawVal) : rawVal;
        const resolvedId = regNoMap[rawVal] || regNoMap[rawUpper] || regNoMap[fmtVal];

        const rollNo = resolvedId || (rawVal.length <= 10 && !/^\d{12}$/.test(rawVal) ? rawUpper : null);

        if (!rollNo) {
            const reason = `Student ID "${rawVal}" not found in database. Ensure student profile exists.`;
            stats.skipped++;
            rejectedList.push(`Row ${i + 1}: ${reason}`);
            continue;
        }

        // Build subject -> score map for this testType
        const phaseScores = {};
        for (const subj of subjects) {
            const valStr = String(row[subj] ?? '').trim();
            if (valStr !== '') {
                const num = parseFloat(valStr);
                if (!isNaN(num)) {
                    phaseScores[subj] = num;
                }
            }
        }

        if (Object.keys(phaseScores).length === 0) {
            stats.skipped++;
            rejectedList.push(`Row ${i + 1} (${rollNo}): No score entries found for subjects`);
            continue;
        }

        // 1. Write directly to Firestore: marks.{testType}
        promises.push(
            setDocFn(docFn(db, 'students', rollNo), {
                marks: { [testType]: phaseScores }
            }, { merge: true })
                .then(() => {
                    stats.ok++;
                    // 2. Sync to localStorage for client-side caching
                    syncToLocalStorage(rollNo, testType, phaseScores);
                })
                .catch(err => {
                    console.error(`[Matrix Engine] Row ${i + 1} (${rollNo}) write failed:`, err);
                    stats.errors++;
                    rejectedList.push(`Row ${i + 1} (${rollNo}): Firestore write error (${err.message})`);
                })
        );
    }

    await Promise.all(promises);
    return { stats, rejectedList, subjects, testType };
}

/**
 * LocalStorage cache helper
 */
function syncToLocalStorage(rollNo, testType, phaseScores) {
    try {
        const raw = localStorage.getItem('studentMarksDB');
        const dbMap = raw ? JSON.parse(raw) : {};
        if (!dbMap[rollNo]) dbMap[rollNo] = {};
        if (!dbMap[rollNo][testType]) dbMap[rollNo][testType] = {};
        Object.assign(dbMap[rollNo][testType], phaseScores);
        localStorage.setItem('studentMarksDB', JSON.stringify(dbMap));
    } catch (e) { }
}

/**
 * Dynamically inspects all marks data for a student and renders a progressive matrix table
 * showing ONLY test columns that contain uploaded score data.
 *
 * @param {HTMLElement|string} container - Target DOM element or element ID
 * @param {Object} marksMap - Nested marks object from Firestore or localStorage
 */
export function renderProgressiveMarksTable(container, marksMap) {
    const el = typeof container === 'string' ? document.getElementById(container) : container;
    if (!el) return;

    if (!marksMap || typeof marksMap !== 'object' || Object.keys(marksMap).length === 0) {
        el.innerHTML = `
            <div class="empty-state">
                <p style="font-size:32px;margin-bottom:12px;">📋</p>
                <p>No academic marks published yet.</p>
                <p style="margin-top:8px;font-size:13px;color:var(--text-muted);">
                    Evaluation scores will automatically appear here once published by administration.
                </p>
            </div>
        `;
        return;
    }

    // Standard ordered test keys
    const CANONICAL_ORDER = ['ct1', 'cat1', 'as1', 'ct2', 'cat2', 'as2', 'total'];

    // 1. Discover all active test types that have actual score entries
    const activeTestKeys = [];
    const allFoundKeys = Object.keys(marksMap);

    // Add canonical keys in order if present
    for (const key of CANONICAL_ORDER) {
        const matchingKey = allFoundKeys.find(k => k.toLowerCase() === key);
        if (matchingKey && marksMap[matchingKey] && typeof marksMap[matchingKey] === 'object') {
            if (Object.keys(marksMap[matchingKey]).length > 0) {
                activeTestKeys.push(matchingKey);
            }
        }
    }

    // Add any non-canonical custom phase maps
    for (const key of allFoundKeys) {
        if (!activeTestKeys.includes(key) && typeof marksMap[key] === 'object' && marksMap[key] !== null) {
            if (Object.keys(marksMap[key]).length > 0) {
                activeTestKeys.push(key);
            }
        }
    }

    if (activeTestKeys.length === 0) {
        el.innerHTML = `
            <div class="empty-state">
                <p style="font-size:32px;margin-bottom:12px;">📋</p>
                <p>No evaluation test scores available.</p>
            </div>
        `;
        return;
    }

    // 2. Discover all unique subject names across all active test types
    const subjectsSet = new Set();
    for (const testKey of activeTestKeys) {
        const scores = marksMap[testKey];
        if (scores && typeof scores === 'object') {
            Object.keys(scores).forEach(subj => subjectsSet.add(subj));
        }
    }
    const subjectsList = Array.from(subjectsSet).sort();

    // 3. Build Progressive Matrix Table HTML
    let tableHtml = `
        <div class="matrix-table-wrapper">
            <table class="matrix-table">
                <thead>
                    <tr>
                        <th class="subj-col">Subject</th>
                        ${activeTestKeys.map(k => {
                            const keyLower = String(k).toLowerCase();
                            const meta = TEST_TYPES[keyLower] || {
                                label: String(k).replace(/([a-zA-Z])(\d)/g, '$1 $2').replace(/(\d)([a-zA-Z])/g, '$1 $2').replace(/[-_]/g, ' ').toUpperCase().trim(),
                                cssClass: 'phase-custom'
                            };
                            return `
                                <th class="score-col">
                                    <span class="test-badge ${meta.cssClass}">${meta.label}</span>
                                </th>
                            `;
                        }).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${subjectsList.map(subj => {
                        return `
                            <tr>
                                <td class="subj-name"><strong>${subj}</strong></td>
                                ${activeTestKeys.map(testKey => {
                                    const phaseScores = marksMap[testKey] || {};
                                    const score = phaseScores[subj];
                                    if (score !== undefined && score !== null && score !== '') {
                                        const pLower = String(testKey).toLowerCase();
                                        const num = parseFloat(score);
                                        const isFail = ((pLower === 'ct1' || pLower === 'ct2') && num < 15) ||
                                                       ((pLower === 'cat1' || pLower === 'cat2') && num < 30);
                                        const failClass = isFail ? 'score-fail' : '';
                                        return `<td class="score-val ${failClass}">${score}</td>`;
                                    } else {
                                        return `<td class="score-empty">—</td>`;
                                    }
                                }).join('')}
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;

    el.innerHTML = tableHtml;
}
