# 📟 terNIMA

[![CI](https://github.com/nimaltd/ternima/actions/workflows/ci.yml/badge.svg)](https://github.com/nimaltd/ternima/actions/workflows/ci.yml)
[![Stars](https://img.shields.io/github/stars/nimaltd/ternima?style=social)](https://github.com/nimaltd/ternima)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE.md)

A serial, RTT, SWO, TCP and SSH terminal for embedded developers, the same on Windows, macOS and Linux.

The name is "terminal" with my name, Nima, in it: ter-NIMA.

![terNIMA showing Zephyr logs by level and module, with highlights](https://nimaltd.github.io/assets/ternima-logs.png)

More of it, feature by feature, is on [nimaltd.github.io](https://nimaltd.github.io/#ternima).

---

## ⬇️ Download

terNIMA for Windows, macOS and Linux is on the [Releases](https://github.com/nimaltd/ternima/releases/latest) page:

| OS | File |
|---|---|
| Windows 10 and 11, x64 | the `-setup.exe` installer, or the `.msi` |
| macOS, Apple Silicon and Intel | the `.dmg` |
| Linux, x64 | the `.AppImage`, or the `.deb` or `.rpm` |

The apps are not signed yet, so the first time:

- **Windows** may say "Windows protected your PC": click **More info**, then **Run anyway**.
- **macOS** may say the app is damaged or cannot be checked: move it to Applications, then run `xattr -cr /Applications/terNIMA.app` in Terminal.
- **Linux**: make the AppImage runnable with `chmod +x`, and to use serial ports, add yourself to the `dialout` group (`uucp` on Arch).

What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

---

## 📖 Help

How to use every part of terNIMA, step by step and with pictures, is in the **[help](https://nimaltd.github.io/ternima/help/)**. In the app, it is Help > terNIMA help.

---

## ✨ What it does

- Serial ports with every option: any baud rate, data bits, parity, stop bits, flow control, DTR, RTS and break
- SEGGER RTT through CMSIS-DAP, J-Link and ST-Link probes, with no vendor software needed
- SWO through the same probes: ITM output such as printf, from one stimulus port or all of them
- Live variables: watch and plot the firmware's globals, struct members and array elements by name from its ELF file, read as the chip runs: through the probe of an RTT or SWO tab, with or without RTT in the firmware, or through OpenOCD while you debug. Beside the terminal, or in a view of their own
- RTOS tasks: Zephyr's threads, FreeRTOS's tasks and ThreadX's threads in the Live view, each with what it is doing, its priority, its stack now and at its high-water mark, its share of the CPU over the last minute and the most it has had, and the CPU's load, read as the chip runs, with no RTT needed
- A timeline of which task ran when, with the watched variables over the same time: sampled through the probe thousands of times a second, or every switch and every interrupt, named as the firmware names it and timed by the chip: in an SWO tab, with nothing in the firmware, or in an RTT tab, from SEGGER SystemView. Zoom in to a microsecond, scroll back, pause the chip, save it and open it later
- Crash decoding: under a code address in the output, as in a Zephyr fatal error, a HardFault or an ESP32 backtrace, the function, file and line from the ELF file, on plain serial too
- RTT over TCP while your IDE is debugging, from J-Link or OpenOCD
- TCP and Telnet sessions, for devices and serial bridges on the network
- SSH sessions in a real terminal, for a shell on a Linux board or a server, with `vim` and `htop`: log in with a key file, the SSH agent or a password that is never saved, with the server's key checked against `known_hosts`
- A send box with history, macros on Alt+1 to Alt+9 and sequences of them, hex sending, and sending a file
- A full VT100 / xterm terminal with 256 and 24-bit color, so the Zephyr shell works as it should
- Copy by selecting, in the terminal, the hex view and the log, and paste with a right-click, as in PuTTY; Ctrl+C copies while text is selected
- Scroll lock keeps the screen where it is while you read, as lines keep coming below
- Zephyr logs you can filter by level and module
- Log, hex and plot views of the same data, side by side if you like
- A live plotter for the numbers in the lines, Arduino Serial Plotter format included: over time with cursors, stats and a scope trigger, XY, histogram and FFT
- Record a session and play it back later with its timing, faster or slower, from any point
- A Modbus RTU and ASCII tester on serial ports, as a master that polls and plots, or as a slave that answers
- Every Modbus frame on the bus in a table, each response under its request, checked, with the time it took
- Remembers everything when you close it, finds your device again even if its COM number changed, and reconnects when you plug it back in
- Tells you when a new version is out

---

## 🐞 RTT and variables while you debug

A probe has one owner: while your IDE debugs through it, terNIMA cannot open it too. Read RTT from the debugger's own RTT server instead, with **RTT through a debugger's server** under + or File > New session. The debugger keeps the probe, and both work at once.

- **J-Link**: its software serves RTT on port 19021 while it is connected to the chip: the GDB Server your IDE starts (Cortex-Debug with `"servertype": "jlink"`), Ozone, J-Link Commander or RTT Viewer. There is nothing to set up.
- **OpenOCD**: it serves RTT once it is told to, with its own commands, after the firmware has set RTT up. Type them in OpenOCD's telnet console, or after `monitor` in GDB's:

  ```
  rtt setup 0x20000000 0x10000 "SEGGER RTT"
  rtt start
  rtt server start 9090 0
  ```

  The address and size say where to look for RTT: your chip's RAM. Port 9090 then serves channel 0.

  The Live view of that tab reads the variables through OpenOCD's Tcl port, 6666 unless OpenOCD is told otherwise, as the chip runs. Nothing else is needed: a debugger attached to the same OpenOCD keeps working.

---

## 🔐 SSH

**SSH** under + or File > New session opens a shell on a Linux board or a server, in a real terminal: `vim`, `htop` and colors work, and the size follows the tab. Log, record and replay, macros, find and split view work as on any tab.

- **Logging in**: with a key file, OpenSSH's or PuTTY's, with the SSH agent, OpenSSH's or Pageant on Windows, or with a password. A password or a passphrase is asked each time, also when the tab connects again, and never saved.
- **The server's key** is checked against `known_hosts` in your `.ssh` folder, the file `ssh` itself uses. A new key is shown and asked about first. A changed key is refused. If you know why it changed, as with a board flashed again, take the old one out with the command the message shows, such as `ssh-keygen -R "[board]:2222"`, and connect again.
- **When it ends**: a connection that breaks is made again by itself, as on a TCP tab. `exit` ends the session, and Connect opens a new one.
- **Keys**: while a full-screen program such as `vim` or `htop` has the screen, it gets the function keys, Alt with a key, and Ctrl+V. Ctrl+Shift with a key and Ctrl+Tab stay terNIMA's.

---

## 🛠️ Building it

terNIMA is written in Rust and TypeScript with [Tauri](https://tauri.app). With Rust, Node.js and Tauri's prerequisites installed:

```bash
npm install
npm run tauri dev
```

[CONTRIBUTING.md](CONTRIBUTING.md) lists what to install on each OS, how to make the installers, and the checks CI runs.

---

## 🤝 Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Nothing to sign, just open a pull request.

---

## 💖 Support

I write these tools in my own time and give them away, because good tools should be easy to get. If this one saved you an afternoon, there are two things that genuinely help:

**⭐ Star the repo.** It costs you one click, it helps other engineers find the project, and it is the main reason I keep going.

**☕ [Buy me a coffee on Ko-fi](https://ko-fi.com/nimaltd).** Any amount is a real motivation to keep writing, documenting and maintaining this work.

[![GitHub](https://img.shields.io/badge/GitHub-Follow-black?style=for-the-badge&logo=github)](https://github.com/NimaLTD)
[![YouTube](https://img.shields.io/badge/YouTube-Subscribe-red?style=for-the-badge&logo=youtube)](https://youtube.com/@nimaltd)
[![Instagram](https://img.shields.io/badge/Instagram-Follow-purple?style=for-the-badge&logo=instagram)](https://instagram.com/github.nimaltd)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-blue?style=for-the-badge&logo=linkedin)](https://linkedin.com/in/nimaltd)
[![Email](https://img.shields.io/badge/Email-Contact-red?style=for-the-badge&logo=gmail)](mailto:nima.askari@gmail.com)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-Support-orange?style=for-the-badge&logo=ko-fi)](https://ko-fi.com/nimaltd)

---

## 🔏 Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by
[SignPath Foundation](https://signpath.org), for the Windows installers. Who builds, reviews
and approves each signing, and what terNIMA sends over the network, are in
[CODE_SIGNING.md](CODE_SIGNING.md).

---

## 📜 License

Apache License 2.0. See [LICENSE.md](LICENSE.md).

You are free to use this in commercial and closed source products. What the license asks in return is that you keep the copyright notice and pass along the [NOTICE](NOTICE) file, so the credit travels with the code.
