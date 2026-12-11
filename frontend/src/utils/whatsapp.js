export function formatIndianPhone(rawPhone) {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return '';

  // Strip leading 0 for local 11-digit Indian format (e.g. 09876543210 -> 9876543210).
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  // Prepend India country code 91 for 10-digit mobile numbers.
  if (digits.length === 10) {
    digits = `91${digits}`;
  }

  return digits;
}

export function buildWhatsAppUrl(phone, message) {
  const formattedPhone = formatIndianPhone(phone);
  if (!formattedPhone) return null;
  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
}

export function absenteeAlertTemplate(studentName, missedCount, branchName) {
  return `Namaste! This is from SenseiDesk (${branchName}). We noticed ${studentName} has missed ${missedCount} consecutive Karate classes. Please let us know if everything is alright and when they will resume training. Oss!`;
}

export function feeReminderTemplate(studentName, amount, feeLabel, dueDate, branchName) {
  const formattedAmount = `₹${Number(amount ?? 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  return `Namaste! Reminder from SenseiDesk (${branchName}): ${feeLabel} of ${formattedAmount} for ${studentName} is due on ${dueDate}. Kindly clear the fee at the dojo office or via UPI. Oss!`;
}

export function feeReceiptTemplate(studentName, receiptNumber, amount, feeLabel, branchName) {
  const formattedAmount = `₹${Number(amount ?? 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  return `Namaste! Payment received at SenseiDesk (${branchName}) for ${studentName}. Receipt No: ${receiptNumber} | ${feeLabel} | Amount: ${formattedAmount}. Thank you! Oss!`;
}

export function beltExamTemplate(studentName, targetBelt, branchName) {
  return `Namaste! Congratulations from SenseiDesk (${branchName})! ${studentName} is eligible for the ${targetBelt} belt grading examination. Please contact your branch instructor for exam registration details. Oss!`;
}

/**
 * Opens the pre-filled WhatsApp wa.me link synchronously (to avoid mobile popup blockers)
 * and logs the notification dispatch to the backend audit log.
 */
export async function dispatchWhatsAppNotification(api, { studentId, phone, category, message }) {
  const url = buildWhatsAppUrl(phone, message);
  if (!url) return false;

  window.open(url, '_blank', 'noopener,noreferrer');

  try {
    await api.post('/api/notifications/log', {
      studentId,
      category,
      recipientPhone: formatIndianPhone(phone),
      messagePreview: message,
      channel: 'WhatsApp',
    });
  } catch {
    // Non-blocking audit log write so the WhatsApp flow is never interrupted.
  }

  return true;
}
