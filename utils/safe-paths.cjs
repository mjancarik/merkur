'use strict';

const excludedNamePatterns = [
  /^\.env/i,
  /^(?:\.git|\.history|backup)(?:[-_.]|$)/i,
  /(?:credential|secret-store|secretstore|private-key|privatekey|authentication|auth-config)/i,
  /(?:^|[._-])(?:secret|secrets|auth)(?:[._-]|$)/i,
  /(?:^|[._-])(?:db|database)[._-]?(?:dump|dumps)(?:[._-]|$)/i,
  /(?:^|[._-])(?:prod|production)[._-]?(?:log|logs)(?:[._-]|$)/i,
  /\.(?:bak|log|pem|key|p12|pfx|sql|dump|sqlite|sqlite3|db)$/i,
  /~$/,
];

function excludedNameReason(name) {
  const pattern = excludedNamePatterns.find((candidate) =>
    candidate.test(name),
  );
  return pattern ? 'sensitive-path-excluded' : null;
}

module.exports = { excludedNameReason };
