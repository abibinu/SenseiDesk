export function buildStudentAlerts(dashboard) {
  if (!dashboard) return [];

  const alerts = [];
  const { attendanceSummary, fees = [], eligibility } = dashboard;

  if ((attendanceSummary?.consecutiveAbsences ?? 0) >= 3) {
    alerts.push({
      id: 'consecutive-absences',
      severity: 'danger',
      title: `Consecutive Absence Alert (${attendanceSummary.consecutiveAbsences} Classes)`,
      message: `You have missed ${attendanceSummary.consecutiveAbsences} consecutive classes. Please contact your dojo instructor.`,
    });
  }

  const overdueFees = fees.filter((f) => f.status === 'Overdue');
  const pendingFees = fees.filter((f) => f.status === 'Pending');

  if (overdueFees.length > 0) {
    const total = overdueFees.reduce((sum, f) => sum + Number(f.amount || 0), 0);
    alerts.push({
      id: 'overdue-fees',
      severity: 'danger',
      title: `Overdue Fee Reminder (${overdueFees.length} item${overdueFees.length === 1 ? '' : 's'})`,
      message: `₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} overdue. Please clear your pending dojo dues.`,
    });
  } else if (pendingFees.length > 0) {
    const total = pendingFees.reduce((sum, f) => sum + Number(f.amount || 0), 0);
    const earliestDue = pendingFees
      .map((f) => f.dueDate)
      .filter(Boolean)
      .sort()[0];
    alerts.push({
      id: 'pending-fees',
      severity: 'warning',
      title: `Fee Due Reminder (${pendingFees.length} item${pendingFees.length === 1 ? '' : 's'})`,
      message: `₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} pending${earliestDue ? ` · Due by ${earliestDue}` : ''}.`,
    });
  }

  if (eligibility?.isEligible && eligibility?.nextBeltName) {
    alerts.push({
      id: 'belt-eligible',
      severity: 'success',
      title: `Belt Grading Eligible (${eligibility.nextBeltName})`,
      message: `You have completed ${eligibility.classesAttended}/${eligibility.minClassesRequired} classes and ${eligibility.monthsCompleted}/${eligibility.minMonthsRequired} months for your next grading.`,
    });
  }

  return alerts;
}
