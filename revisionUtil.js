// revisionUtil.js
function getNextRevision(currentRev) {
  // First time → start with R0
  if (!currentRev) return 'R0';

  // Expect formats like "R0", "R1", "R2"...
  const numPart = parseInt(String(currentRev).replace(/^R/i, ''), 10);

  // If parse fails, reset to R0
  if (isNaN(numPart)) return 'R0';

  // Increment number and return e.g. R1, R2, R3...
  return `R${numPart + 1}`;
}

module.exports = { getNextRevision };

