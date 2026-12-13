# Pullscope

A VS Code extension that shows what a `git pull` actually brought in.

After every pull (from VS Code or from the terminal) you get a notification:

> my-project: pulled 3 commits · 12 files · +100 −10 &nbsp; **[Show Changes]**

- **Show Changes** opens the **Last Pull** view in Source Control. It lists every changed file with its `+added −deleted` lines.
- Click a file to see its diff from before the pull to after it.
- **Open All Changes** in the view title shows every file in one multi-diff editor.

Commits, checkouts and resets never trigger it. Merge, fast-forward and `--rebase` pulls all do.

## Install

1. Download [`pullscope.vsix`](https://github.com/byhaskell/vs-pullscope/releases/latest/download/pullscope.vsix) from the [latest release](https://github.com/byhaskell/vs-pullscope/releases/latest).
2. In VS Code run **Extensions: Install from VSIX…** and pick the file.

Website: https://byhaskell.github.io/vs-pullscope/ ([українською](https://byhaskell.github.io/vs-pullscope/uk/))

## Commands

- **Pullscope: Show Last Pull**: reopens the Last Pull view.
- **Pullscope: Open All Changes**: opens every file of the last pull in one multi-diff editor.

## Settings

- `pullscope.language`: language of notifications and the Last Pull view: `auto` (follows the VS Code display language), `en` or `uk`. Command and setting titles always follow the VS Code display language.

## Development

```sh
npm install
npm run compile   # or: npm run watch
```

Press `F5` in VS Code to start an Extension Development Host. To build a `.vsix`, run `npm run package`.

To release, bump `version` in `package.json` and `CHANGELOG.md`, then push a matching tag, e.g. `v0.2.0`. CI builds the `.vsix` and attaches it to a GitHub Release.

## License

MIT
