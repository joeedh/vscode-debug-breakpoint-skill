// Loaded with --extensionDevelopmentPath. Reads request.json from its own folder,
// sets the breakpoints, starts the debugger, and reports progress to status.jsonl.
const vscode = require('vscode');
const fs = require('fs');
const path = require('path');

exports.activate = async (context) => {
  const requestPath = path.join(context.extensionPath, 'request.json');
  if (!fs.existsSync(requestPath)) return;
  const statusPath = path.join(context.extensionPath, 'status.jsonl');
  const report = (event, data = {}) =>
    fs.appendFileSync(statusPath, JSON.stringify({ event, ...data }) + '\n');

  try {
    const request = JSON.parse(fs.readFileSync(requestPath, 'utf8'));

    if (!vscode.workspace.isTrusted) {
      report('waiting-for-workspace-trust');
      await new Promise((resolve) => vscode.workspace.onDidGrantWorkspaceTrust(resolve));
    }

    context.subscriptions.push(
      vscode.debug.registerDebugAdapterTrackerFactory('*', {
        createDebugAdapterTracker: (session) => ({
          onDidSendMessage: async (message) => {
            if (message.type !== 'event') return;
            if (message.event === 'output' && message.body.category === 'stderr') {
              report('stderr', { text: message.body.output });
            }
            if (message.event !== 'stopped') return;
            const { reason, threadId } = message.body;
            try {
              const { stackFrames } = await session.customRequest('stackTrace', {
                threadId, startFrame: 0, levels: 1,
              });
              const top = stackFrames[0];
              report('stopped', { reason, file: top?.source?.path, line: top?.line });
            } catch (error) {
              report('stopped', { reason, error: String(error) });
            }
          },
        }),
      }),
      vscode.debug.onDidTerminateDebugSession((s) => report('terminated', { name: s.name })),
    );

    const breakpoints = request.breakpoints.map(({ file, line, condition }) => {
      if (!fs.existsSync(file)) throw new Error('No such file: ' + file);
      const position = new vscode.Position(line - 1, 0);
      const location = new vscode.Location(vscode.Uri.file(file), position);
      return new vscode.SourceBreakpoint(location, true, condition);
    });
    // VS Code remembers breakpoints per workspace, so clear stale ones on the same lines.
    const key = (b) => b.location.uri.fsPath.toLowerCase() + ':' + b.location.range.start.line;
    const wanted = new Set(breakpoints.map(key));
    vscode.debug.removeBreakpoints(
      vscode.debug.breakpoints.filter((b) => b.location && wanted.has(key(b))),
    );
    vscode.debug.addBreakpoints(breakpoints);

    const first = request.breakpoints[0];
    await vscode.window.showTextDocument(vscode.Uri.file(first.file), {
      selection: new vscode.Range(first.line - 1, 0, first.line - 1, 0),
    });

    const folder = vscode.workspace.workspaceFolders?.[0];
    const started = await vscode.debug.startDebugging(folder, request.config);
    report(started ? 'started' : 'start-failed');
  } catch (error) {
    report('error', { message: String(error) });
  }
};
