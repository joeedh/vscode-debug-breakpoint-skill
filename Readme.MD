# debug-at-breakpoint

A skill that lets an LLM start a VS Code debugger paused at a breakpoint you name, for JavaScript
and C/C++. For example: "debug `examples/app.js` and break on line 3".

## How it works

VS Code has no command-line flag for breakpoints. The extension in `helper/` is loaded into one
new window, sets the breakpoint, starts the debugger and reports where it paused. It is never
installed, and your source and `launch.json` are not edited.

## Install

For Claude Code, copy these into `~/.claude/skills/debug-at-breakpoint/`:

- `CLAUDE.md`, renamed to `SKILL.md`
- the `helper/` folder

Other LLM tools can be pointed at `CLAUDE.md` directly, with `helper/` next to it.

## Requirements

- Desktop VS Code, with `code` on `PATH`, on the same machine as the files
- JavaScript: nothing else
- C/C++: a compiler and a debugger extension (see the table in `CLAUDE.md`)

VS Code asks you to trust a folder the first time it is debugged.

## Tested

Windows 11, VS Code 1.151.1:

| Setup | Result |
| --- | --- |
| Node.js | Pauses at the breakpoint |
| MSVC build, `cppvsdbg` | Pauses at the breakpoint |
| `clang++` build, `cppvsdbg` | Pauses at the breakpoint |
| `clang++` build, CodeLLDB | Pauses at the breakpoint |
| `clang++` build, Visual Studio's `lldb-dap` | Does not start: `liblldb.dll` is missing |

Untested: GCC/MinGW, macOS, Linux, TypeScript, npm scripts and browser debugging.

The clangd extension has no debugger, so use one of the debuggers above alongside it.

## Examples

`examples/app.js` and `examples/main.cpp` are small programs for trying the skill.

## License

MIT. See `LICENSE`.
