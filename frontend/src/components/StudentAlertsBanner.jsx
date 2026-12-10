import { AlertTriangle, Award, CreditCard } from 'lucide-react';

function alertStyle(severity) {
  switch (severity) {
    case 'danger':
      return {
        box: 'border-dojo-crimson bg-dojo-crimson/15',
        title: 'text-dojo-crimson',
        icon: 'text-dojo-crimson',
      };
    case 'success':
      return {
        box: 'border-emerald-500/60 bg-emerald-500/10',
        title: 'text-emerald-400',
        icon: 'text-emerald-400',
      };
    default:
      return {
        box: 'border-dojo-brass/60 bg-dojo-elevated',
        title: 'text-dojo-brass',
        icon: 'text-dojo-brass',
      };
  }
}

export default function StudentAlertsBanner({ alerts }) {
  if (!alerts || alerts.length === 0) return null;

  return (
    <div className="space-y-2.5" role="region" aria-label="Student alerts">
      {alerts.map((alert) => {
        const style = alertStyle(alert.severity);
        const Icon =
          alert.id === 'belt-eligible'
            ? Award
            : alert.id.includes('fee')
            ? CreditCard
            : AlertTriangle;

        return (
          <div
            key={alert.id}
            role="status"
            className={`flex items-start gap-2.5 p-3.5 rounded-md border text-sm text-dojo-text ${style.box}`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${style.icon}`} />
            <div className="min-w-0">
              <p className={`font-semibold ${style.title}`}>{alert.title}</p>
              <p className="text-xs text-dojo-muted mt-0.5">{alert.message}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
