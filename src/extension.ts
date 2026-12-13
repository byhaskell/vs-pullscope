import * as vscode from 'vscode';
import { execFile } from 'child_process';
import * as path from 'path';
import { promisify } from 'util';
import { t } from './i18n';

const exec = promisify(execFile);

// Subset of the built-in vscode.git extension API that we use.
interface Repository {
  rootUri: vscode.Uri;
  state: {
    HEAD?: { name?: string; commit?: string };
    onDidChange: vscode.Event<void>;
  };
}

interface GitAPI {
  git: { path: string };
  repositories: Repository[];
  onDidOpenRepository: vscode.Event<Repository>;
  toGitUri(uri: vscode.Uri, ref: string): vscode.Uri;
}

interface FileChange {
  path: string;
  added?: number; // undefined for binary files
  deleted?: number;
}

interface Pull {
  repo: Repository;
  from: string;
  to: string;
  commits: number;
  files: FileChange[];
}

export async function activate(context: vscode.ExtensionContext) {
  const gitExtension = vscode.extensions.getExtension('vscode.git')!;
  const git: GitAPI = (await gitExtension.activate()).getAPI(1);

  const view = new LastPullView(git);
  const treeView = vscode.window.createTreeView('pullscope.lastPull', { treeDataProvider: view });
  const showView = () => vscode.commands.executeCommand('pullscope.lastPull.focus');

  const onPull = async (pull: Pull) => {
    const text = t();
    const repoName = path.basename(pull.repo.rootUri.fsPath);
    view.show(pull);
    treeView.title = `Pullscope: ${text.lastPull}`;
    treeView.message = summary(pull);
    treeView.description = repoName;
    await vscode.commands.executeCommand('setContext', 'pullscope.hasPull', true);

    const answer = await vscode.window.showInformationMessage(
      text.pulled(repoName, summary(pull)),
      text.showChanges,
    );
    if (answer) showView();
  };

  const watch = (repo: Repository) =>
    context.subscriptions.push(watchRepository(git, repo, onPull));

  git.repositories.forEach(watch);
  context.subscriptions.push(
    treeView,
    git.onDidOpenRepository(watch),
    vscode.commands.registerCommand('pullscope.showLastPull', showView),
    vscode.commands.registerCommand('pullscope.openAllChanges', () => view.openAll()),
  );
}

function watchRepository(git: GitAPI, repo: Repository, onPull: (pull: Pull) => void) {
  let head = repo.state.HEAD?.commit;

  return repo.state.onDidChange(async () => {
    const current = repo.state.HEAD;
    // Skip detached states, e.g. the intermediate steps of `pull --rebase`.
    if (!current?.name || !current.commit || current.commit === head) return;

    const from = head;
    const to = current.commit;
    head = to;
    if (!from) return;

    const cwd = repo.rootUri.fsPath;
    const run = async (...args: string[]) => (await exec(git.git.path, args, { cwd })).stdout;

    // Reflog tells a pull apart from a commit, checkout, reset, etc.
    const reflog = await run('reflog', '-1', '--format=%gs');
    if (!reflog.startsWith('pull')) return;

    const [count, numstat] = await Promise.all([
      run('rev-list', '--count', `${from}..${to}`),
      run('diff', '--numstat', '-z', '--no-renames', from, to),
    ]);
    onPull({ repo, from, to, commits: Number(count), files: parseNumstat(numstat) });
  });
}

// `-z` output: "<added>\t<deleted>\t<path>\0", with "-" counts for binary files.
function parseNumstat(output: string): FileChange[] {
  return output
    .split('\0')
    .filter(Boolean)
    .map((line) => {
      const [added, deleted, ...rest] = line.split('\t');
      return {
        path: rest.join('\t'),
        added: added === '-' ? undefined : Number(added),
        deleted: deleted === '-' ? undefined : Number(deleted),
      };
    });
}

function summary(pull: Pull) {
  const added = pull.files.reduce((sum, f) => sum + (f.added ?? 0), 0);
  const deleted = pull.files.reduce((sum, f) => sum + (f.deleted ?? 0), 0);
  const text = t();
  return [text.commits(pull.commits), text.files(pull.files.length), `+${added} −${deleted}`].join(
    ' · ',
  );
}

function stat(file: FileChange) {
  return file.added === undefined ? t().binary : `+${file.added} −${file.deleted}`;
}

class LastPullView implements vscode.TreeDataProvider<FileChange> {
  private pull?: Pull;
  private changed = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changed.event;

  constructor(private git: GitAPI) {}

  show(pull: Pull) {
    this.pull = pull;
    this.changed.fire();
  }

  getChildren(element?: FileChange) {
    return element ? [] : this.pull?.files ?? [];
  }

  getTreeItem(file: FileChange) {
    const [uri, before, after] = this.diffUris(file);
    const dir = path.dirname(file.path);

    const item = new vscode.TreeItem(uri);
    item.description = dir === '.' ? stat(file) : `${stat(file)}  ${dir}`;
    item.tooltip = `${file.path}\n${stat(file)}`;
    item.command = {
      title: 'Open Diff',
      command: 'vscode.diff',
      arguments: [before, after, `${path.basename(file.path)} (${this.range()})`],
    };
    return item;
  }

  openAll() {
    const { repo, files } = this.pull!;
    return vscode.commands.executeCommand(
      'vscode.changes',
      `${path.basename(repo.rootUri.fsPath)}: ${t().lastPull} (${this.range()})`,
      files.map((file) => this.diffUris(file)),
    );
  }

  private diffUris(file: FileChange) {
    const { repo, from, to } = this.pull!;
    const uri = vscode.Uri.joinPath(repo.rootUri, file.path);
    return [uri, this.git.toGitUri(uri, from), this.git.toGitUri(uri, to)];
  }

  private range() {
    return `${this.pull!.from.slice(0, 7)} ↔ ${this.pull!.to.slice(0, 7)}`;
  }
}

export function deactivate() {}
