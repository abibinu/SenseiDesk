import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';

const DEFAULT_BASE_FEE = 300;

const DEFAULT_BELTS = [
  { id: 'yellow', name: 'Yellow belt', color: '#e8c547', fee: 1500 },
  { id: 'orange', name: 'Orange belt', color: '#dd7a2e', fee: 1500 },
  { id: 'green', name: 'Green belt', color: '#3f7d4a', fee: 2000 },
  { id: 'blue', name: 'Blue belt', color: '#2f6fa8', fee: 2000 },
  { id: 'purple', name: 'Purple belt', color: '#7c4f95', fee: 2500 },
  { id: 'brown3', name: 'Brown belt III', color: '#8a5a35', fee: 2500 },
  { id: 'brown2', name: 'Brown belt II', color: '#6e4526', fee: 3000 },
  { id: 'brown1', name: 'Brown belt I', color: '#4a2c18', fee: 3500 },
];

function createInitialRows() {
  return DEFAULT_BELTS.map((belt) => ({
    ...belt,
    fee: String(belt.fee),
    count: '0',
  }));
}

function formatInr(amount) {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export default function BeltFeeCalculator() {
  const [baseFee, setBaseFee] = useState(String(DEFAULT_BASE_FEE));
  const [rows, setRows] = useState(createInitialRows);

  const parsedBaseFee = Math.max(0, parseFloat(baseFee) || 0);

  const summary = useMemo(() => {
    const computedRows = rows.map((row) => {
      const fee = Math.max(0, parseFloat(row.fee) || 0);
      const count = Math.max(0, parseInt(row.count, 10) || 0);
      const remaining = Math.max(fee - parsedBaseFee, 0);
      const payablePerStudent = parsedBaseFee + remaining / 2;

      return {
        ...row,
        parsedCount: count,
        rowPayable: payablePerStudent * count,
        rowCollected: fee * count,
      };
    });

    const totals = computedRows.reduce(
      (acc, row) => ({
        totalStudents: acc.totalStudents + row.parsedCount,
        totalCollected: acc.totalCollected + row.rowCollected,
        totalPayable: acc.totalPayable + row.rowPayable,
      }),
      { totalStudents: 0, totalCollected: 0, totalPayable: 0 }
    );

    return {
      computedRows,
      ...totals,
      totalRetained: totals.totalCollected - totals.totalPayable,
    };
  }, [rows, parsedBaseFee]);

  function updateRow(id, field, value) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  }

  function handleReset() {
    setBaseFee(String(DEFAULT_BASE_FEE));
    setRows(createInitialRows());
  }

  return (
    <div className="max-w-3xl space-y-5">
      {/* 8-belt color stripe */}
      <div className="flex gap-1.5" aria-hidden="true">
        {DEFAULT_BELTS.map((belt) => (
          <span
            key={belt.id}
            className="flex-1 h-1.5 rounded-sm opacity-90"
            style={{ backgroundColor: belt.color }}
          />
        ))}
      </div>

      {/* Base Fee Card */}
      <section className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-dojo-text">Base Fee</h2>
          <p className="text-xs text-dojo-muted mt-1 leading-relaxed">
            Kept aside per student before the rest is split. Payable to chief = base fee + half
            of what&apos;s left of the test fee.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label htmlFor="calc-base-fee" className="text-sm font-medium text-dojo-text">
            Base fee per student
          </label>
          <div className="inline-flex items-center bg-dojo-elevated border border-dojo-border rounded-md overflow-hidden focus-within:border-dojo-brass">
            <span className="px-3 min-h-11 inline-flex items-center text-sm font-mono font-semibold text-dojo-brass border-r border-dojo-border">
              ₹
            </span>
            <input
              id="calc-base-fee"
              type="number"
              min="0"
              step="50"
              inputMode="numeric"
              value={baseFee}
              onChange={(e) => setBaseFee(e.target.value)}
              className="w-28 min-h-11 px-3 bg-transparent text-sm font-mono tabular-nums font-semibold text-dojo-text focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Belts Tested Card */}
      <section className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-dojo-text">Belts Tested</h2>
          <p className="text-xs text-dojo-muted mt-1 leading-relaxed">
            Enter how many students are taking each belt test. Test fees are prefilled — edit any
            of them if they&apos;ve changed.
          </p>
        </div>

        <div className="space-y-2.5">
          {summary.computedRows.map((row) => (
            <div
              key={row.id}
              className="bg-dojo-elevated border border-dojo-border rounded-md p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-dojo-brass/50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-3 h-9 rounded-sm shrink-0 border border-white/10"
                  style={{ backgroundColor: row.color }}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-dojo-text">{row.name}</span>
              </div>

              <div className="flex flex-wrap items-end justify-between sm:justify-end gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor={`fee-${row.id}`}
                    className="block text-[11px] font-medium text-dojo-muted"
                  >
                    Test fee
                  </label>
                  <div className="inline-flex items-center bg-dojo-surface border border-dojo-border rounded-md overflow-hidden focus-within:border-dojo-brass">
                    <span className="px-2 min-h-11 inline-flex items-center text-xs font-mono font-semibold text-dojo-brass border-r border-dojo-border">
                      ₹
                    </span>
                    <input
                      id={`fee-${row.id}`}
                      type="number"
                      min="0"
                      step="50"
                      inputMode="numeric"
                      value={row.fee}
                      onChange={(e) => updateRow(row.id, 'fee', e.target.value)}
                      className="w-20 min-h-11 px-2.5 bg-transparent text-sm font-mono tabular-nums font-semibold text-dojo-text focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={`count-${row.id}`}
                    className="block text-[11px] font-medium text-dojo-muted"
                  >
                    Students
                  </label>
                  <input
                    id={`count-${row.id}`}
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={row.count}
                    onChange={(e) => updateRow(row.id, 'count', e.target.value)}
                    className="w-16 min-h-11 px-2.5 bg-dojo-surface border border-dojo-border rounded-md text-sm font-mono tabular-nums font-semibold text-dojo-text focus:outline-none focus:border-dojo-brass"
                  />
                </div>

                <div className="min-w-24 text-right">
                  <div className="text-base font-mono tabular-nums font-bold text-dojo-brass">
                    {formatInr(row.rowPayable)}
                  </div>
                  <div className="text-[11px] text-dojo-muted">payable</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Summary Card */}
      <section className="bg-dojo-surface border border-dojo-crimson/40 rounded-lg p-5 space-y-4">
        <h2 className="text-base font-semibold text-dojo-text">Summary</h2>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-dojo-muted">Students tested</p>
            <p className="text-xl font-mono tabular-nums font-semibold text-dojo-text mt-0.5">
              {summary.totalStudents}
            </p>
          </div>
          <div>
            <p className="text-xs text-dojo-muted">Total collected</p>
            <p className="text-xl font-mono tabular-nums font-semibold text-dojo-text mt-0.5">
              {formatInr(summary.totalCollected)}
            </p>
          </div>
          <div>
            <p className="text-xs text-dojo-muted">Retained by school</p>
            <p className="text-xl font-mono tabular-nums font-semibold text-dojo-crimson mt-0.5">
              {formatInr(summary.totalRetained)}
            </p>
          </div>
          <div>
            <p className="text-xs text-dojo-muted">Payable to chief</p>
            <p className="text-xl font-mono tabular-nums font-semibold text-dojo-brass mt-0.5">
              {formatInr(summary.totalPayable)}
            </p>
          </div>
        </div>

        <div className="border-t border-dojo-border pt-4 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm font-medium text-dojo-text">
            Total payable to chief instructor
          </span>
          <span className="text-2xl sm:text-3xl font-mono tabular-nums font-bold text-dojo-brass">
            {formatInr(summary.totalPayable)}
          </span>
        </div>

        <div>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-muted hover:text-dojo-text hover:border-dojo-crimson cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset to defaults</span>
          </button>
        </div>
      </section>
    </div>
  );
}
