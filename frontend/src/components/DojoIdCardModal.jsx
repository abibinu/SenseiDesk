import { useEffect, useState } from 'react';
import { AlertCircle, Phone, Printer, QrCode, X } from 'lucide-react';
import api from '../api/axios';

export default function DojoIdCardModal({ student, onClose }) {
  const [qrUrl, setQrUrl] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    async function loadQr() {
      try {
        const response = await api.get(`/api/students/${student.id}/qr`, {
          responseType: 'blob',
        });
        objectUrl = URL.createObjectURL(response.data);
        if (active) {
          setQrUrl(objectUrl);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load QR code.'
          );
        }
      }
    }

    loadQr();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [student.id]);

  function handlePrint() {
    window.print();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dojo-id-modal-title"
    >
      <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2 text-dojo-brass">
            <QrCode className="w-5 h-5 shrink-0" />
            <h3 id="dojo-id-modal-title" className="text-base font-semibold text-dojo-text">
              Digital Dojo ID Card
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* ID Card Surface */}
          <div className="bg-dojo-bg border border-dojo-border rounded-lg p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-dojo-border pb-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-dojo-brass">
                  SenseiDesk – Karate School &amp; Tournament System
                </p>
                <h4 className="text-lg font-bold text-dojo-text mt-1">
                  {student.fullName}
                </h4>
                <p className="text-sm font-mono text-dojo-brass mt-0.5">
                  {student.dojoIdCode}
                </p>
              </div>
              <span
                className="w-3 h-10 rounded-sm border border-dojo-border shrink-0"
                style={{ backgroundColor: student.currentBeltColorHex }}
                title={student.currentBeltName}
              />
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-36 h-36 bg-dojo-text rounded-md p-2 flex items-center justify-center shrink-0 border border-dojo-border">
                {error ? (
                  <div className="flex flex-col items-center text-center text-xs text-dojo-crimson gap-1">
                    <AlertCircle className="w-5 h-5" />
                    <span>{error}</span>
                  </div>
                ) : qrUrl ? (
                  <img
                    src={qrUrl}
                    alt={`QR code for ${student.dojoIdCode}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-dojo-bg font-mono">Loading QR...</span>
                )}
              </div>

              <div className="flex-1 w-full space-y-2 text-sm">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-dojo-muted">
                    Branch
                  </p>
                  <p className="font-medium text-dojo-text">{student.branchName}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-dojo-muted">
                    Current Belt Rank
                  </p>
                  <p className="font-medium text-dojo-brass">{student.currentBeltName}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-dojo-muted">
                    Emergency Contact
                  </p>
                  <p className="font-mono text-dojo-text inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-dojo-brass" />
                    <span>{student.emergencyContact || 'On file'}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1 print:hidden">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print ID Card</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
