import * as vscode from 'vscode';

const ukPlural = new Intl.PluralRules('uk');

// Forms: [one, few, many], e.g. 1 коміт, 2 коміти, 5 комітів.
function uk(n: number, [one, few, many]: string[]) {
  const form = ukPlural.select(n);
  return `${n} ${form === 'one' ? one : form === 'few' ? few : many}`;
}

function en(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

const messages = {
  en: {
    pulled: (repo: string, summary: string) => `${repo}: pulled ${summary}`,
    showChanges: 'Show Changes',
    lastPull: 'Last Pull',
    binary: 'binary',
    commits: (n: number) => en(n, 'commit'),
    files: (n: number) => en(n, 'file'),
  },
  uk: {
    pulled: (repo: string, summary: string) => `${repo}: отримано ${summary}`,
    showChanges: 'Показати зміни',
    lastPull: 'Останній pull',
    binary: 'бінарний',
    commits: (n: number) => uk(n, ['коміт', 'коміти', 'комітів']),
    files: (n: number) => uk(n, ['файл', 'файли', 'файлів']),
  },
};

export function t() {
  const setting = vscode.workspace.getConfiguration('pullscope').get<string>('language');
  const auto = vscode.env.language.startsWith('uk') ? 'uk' : 'en';
  return messages[setting === 'en' || setting === 'uk' ? setting : auto];
}
