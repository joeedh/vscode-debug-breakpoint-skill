---
name: debug-at-breakpoint
description: Start a VS Code debugger paused at a breakpoint the user names. Use when the user asks to debug a program in VS Code, or to break at a file, line or function. Covers JavaScript/TypeScript and C/C++.
---

# Start VS Code debugging at a breakpoint

VS Code has no command-line flag for breakpoints. The extension in `helper/` (next to this file)
sets them and starts the debugger. It is loaded for one new window and is never installed.

## Steps

1. **Resolve the breakpoint** to an absolute file path and a 1-based line.
   - For a function name, search for its definition and use the first executable line in the body.
   - Never pick a blank line, comment, lone brace or declaration without an initializer.
   - If several places match, ask the user which one.
2. **Work out how the program runs**: entry point, arguments, working directory, environment.
   Reuse a matching entry in `.vscode/launch.json` if there is one.
3. **Build** if needed (TypeScript, C/C++). Stop and report if the build fails.
4. **Create a fresh temp directory** and copy `helper/package.json` and `helper/extension.js` into it.
5. **Write `request.json`** into that directory (format below).
6. **Launch**: `code --new-window --extensionDevelopmentPath=<temp dir> <project dir>`
7. **Check `status.jsonl`** in the temp directory about once a second, for up to 60 seconds.
8. **Report** what happened. Say it is paused at the breakpoint only if a `stopped` event
   shows the requested file and line.

Do not edit the user's source (no added `debugger;` or `__debugbreak()`) or their `launch.json`.
Leave the window open: the user drives the debugger from there.

## request.json

```json
{
  "breakpoints": [{ "file": "C:/proj/src/app.js", "line": 12, "condition": "i > 3" }],
  "config": { "type": "node", "request": "launch", "name": "bp", "program": "C:/proj/src/app.js" }
}
```

- `condition` is optional.
- `config` is a `launch.json` entry, or the name of an existing one as a string.
- Use absolute paths, because `${workspaceFolder}` is only expanded if the project dir is the workspace.

## status.jsonl

One JSON object per line.

| event | meaning |
| --- | --- |
| `waiting-for-workspace-trust` | Ask the user to click "Trust" in the new window. Never do it for them. The helper then continues. |
| `started` | The debug session began. It is not yet proof of a pause. |
| `stopped` | Paused. Has `reason`, `file`, `line`. |
| `stderr` | Error output from the program or adapter. |
| `terminated` | The session ended. Without an earlier `stopped`, the breakpoint was never hit. |
| `start-failed`, `error` | Launch failed. Fix the cause and relaunch with a new temp directory. |

No file at all means the helper did not load. Check that `code` is on `PATH`.

## JavaScript and TypeScript

The debugger is built into VS Code.

- Node: the config shown above. Add `args`, `cwd`, `env` as needed.
- npm script: `"runtimeExecutable": "npm", "runtimeArgs": ["run", "<script>"]`
- TypeScript: break in the `.ts` file, set `program` to the built `.js`, and build with source maps
  (`"sourceMap": true`, `"outFiles": ["<out dir>/**/*.js"]`).
- Browser: `"type": "chrome"` (or `"msedge"`) with `"url"` and `"webRoot"`. Start the dev server first.

## C and C++

Needs an extension. Check `code --list-extensions`, and ask before installing one.

| Toolchain | Extension | `type` | Build with debug info |
| --- | --- | --- | --- |
| MSVC (Windows) | `ms-vscode.cpptools` | `cppvsdbg` | `cl /Zi /Od /EHsc main.cpp` |
| GCC / MinGW | `ms-vscode.cpptools` | `cppdbg` with `"MIMode": "gdb"` | `g++ -g -O0 main.cpp -o app` |
| Clang (macOS, Linux) | `vadimcn.vscode-lldb` | `lldb` | `clang++ -g -O0 main.cpp -o app` |

```json
{ "type": "cppvsdbg", "request": "launch", "name": "bp",
  "program": "C:/proj/build/app.exe", "args": [], "cwd": "C:/proj" }
```

- A Windows build from `clang++ -g` writes a PDB, so debug it with `cppvsdbg`.
- The LLVM bundled with Visual Studio is under `VC\Tools\Llvm\x64\bin` and is on `PATH` after
  `vcvars64.bat`. Its `lldb-dap` may fail to start because `liblldb.dll` is not shipped with it.
- Use the project's own build system when it has one (CMake: `-DCMAKE_BUILD_TYPE=Debug`).
- On Windows, `cl` is usually not on `PATH`. Find it with `vswhere` and run the build from
  `vcvars64.bat`.
- `cppdbg` needs `"miDebuggerPath"` when gdb is not on `PATH`.

## Limits

- Needs a desktop VS Code on the same machine as the files.
- Behavior is untested when a normal window already has the project open. If no `status.jsonl`
  appears, ask the user to close that window, then relaunch.
