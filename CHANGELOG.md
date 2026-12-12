# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.8.0] - 2026-12-12

### Added

- ThreadX's threads in the Live view, beside Zephyr's and FreeRTOS's (Eclipse ThreadX,
  once Azure RTOS): each with what it is doing, its priority, its stack now and at its
  high-water mark from the kernel's 0xEF fill, and its share of the CPU with
  `TX_EXECUTION_PROFILE_ENABLE` and the execution profile kit. They are read from the
  kernel's ring of created threads, laid out as the ELF file's debug information says.
  ThreadX runs no thread when none is ready: an Idle row stands for that time, in the
  table, in the CPU's load and in the timeline, sampled or traced over SWO. To trace
  over SWO, build ThreadX with `TX_ENABLE_WFI`: without it, its idle loop writes the
  running thread's pointer without pause, more than SWO carries.

## [1.7.9] - 2026-12-02

### Added

- Copying from the Log view with the mouse, as from the terminal: drag over text in a
  line, or over several lines to take them whole, and it is copied, as Settings says;
  Ctrl+C and a right-click copy what is selected, and Ctrl+A selects every line shown.
  The list stays where it is while text is selected: Latest goes back to the newest line.

### Changed

- Log comes before Hex in the toolbar and in the View menu.

## [1.7.8] - 2026-11-29

### Fixed

- The RTOS timeline is lighter while it follows what is recorded: a frame that would
  move it less than half a pixel, with nothing new to show, is not drawn, as when a
  long time is shown. Each stretch of a task's runs is found by galloping from where
  it is, so a drawing costs about a third less.

## [1.7.7] - 2026-11-29

### Fixed

- The RTOS timeline is quick zoomed out. Each task's runs less than a pixel
  apart are drawn as one stretch, found by binary search, so a long time
  costs about as much as the pixels across: a million switches in sight draw
  in about 8 ms, where each drawing took over a second. The page's
  colours are read once a drawing, and a variable with more samples than
  pixels draws its least and most in each pixel.

## [1.7.6] - 2026-11-25

### Fixed

- Clear empties the hex view for good. It was drawn again from the bytes kept
  for it as soon as it was opened or its layout changed.

## [1.7.5] - 2026-11-25

### Changed

- Clear, in the toolbar, the Log view or the Plot view, and Ctrl+Shift+K,
  clears the terminal, the hex view, the Log view and the plot together.
- The Welcome tab stays first in the tab bar while tabs are open, and a click
  brings it to the front again. It has no close button.
- The Donate card's QR codes are 240 pixels on screen, as in the other apps,
  whatever the menu text size zooms the window to.

## [1.7.4] - 2026-11-25

### Added

- The welcome tab has a Donate card at the right, beside its text: PayPal and
  Ko-fi, each with a QR code for a phone and a link that opens in the
  browser. It is not shown where the window is too narrow for it to stand
  clear of the text.

## [1.7.3] - 2026-11-24

### Fixed

- An RTT tab no longer shows a channel named with a piece of the firmware's
  flash, such as an assert's text, nor misses what the firmware prints as it
  starts, such as its boot banner. Found moments after a reset or a new
  firmware, the control block can still hold the last run's names and
  buffers. The tab now sees at once when the firmware sets it up again, and
  reads it again, still connected, before taking anything from the old
  buffers. A name that cannot be one is not shown, and a long one no longer
  stretches the toolbar.

## [1.7.2] - 2026-11-23

### Changed

- The tasks' CPU column draws each one's share over the last minute, read
  every second, with the share now and the most since connected or Reset
  min/max beside it, where the Min and Max columns were; Load over the
  table keeps its own. A stack's bar is wider, and its text tells how full
  it is now and at its high-water mark, as ` 36%  max  48%  of   1 KB`, in
  fields that line up from row to row; pointed at, it tells the bytes. The
  running task's stack shows as the others' do, as it last left the CPU,
  where it was left out.

### Fixed

- Firmware built anew and flashed with its tab open gave the timeline every
  task twice: more in RAM, as SystemView's buffer, had moved them all, and
  the old ones kept their lanes beside the new. A task gone from the
  kernel's list where one of its name came, new to the timeline, is now
  that one moved: one lane, with what it ran before.

## [1.7.1] - 2026-11-22

### Added

- The Live view's tasks show their high-water marks. Each stack's bar fills
  to what is in use now, and a line marks the most the task has ever used,
  yellow and then red as it nears the size. The kernel's fill of the stacks
  tells it: `CONFIG_INIT_STACKS=y` in Zephyr,
  `INCLUDE_uxTaskGetStackHighWaterMark 1` in FreeRTOS, which the table asks
  for where no stack holds it. The CPU column has a bar too, its line at the
  most share the task has had in a second, and Min and Max beside it: the
  least and the most since connected, or since Reset min/max. Over the
  table, Load is the CPU's own: all but the idle task's share, with its
  least and most.

### Changed

- A pause takes no time in the timeline, as none passes for the halted
  chip: while it is halted, the timeline holds still, and after Resume it
  goes on from the very time it stopped. A mark stands where it was, with
  how long the chip was halted; the clock's times after it count the pause.
  Resume shows the newest again, however far out the timeline is zoomed.
- The last places that still said Watch say Live: View > Live beside the
  terminal, and OpenOCD's Tcl port in the TCP dialog.

### Fixed

- A sampled timeline was tinted Lost every few hundred ms where a task ran
  on with no switch, as an idle thread does: a batch of samples whose first
  switch came more than 50 ms in was taken for a gap. Only a new connection
  leaves one now, besides where the session itself does not know what ran.
  And while the tasks' stacks were read, for 40 to 60 ms every five
  seconds, no sample was taken: the running task is now sampled on between
  the blocks of that read.

## [1.7.0] - 2026-11-21

### Added

- The RTOS's tasks in the Live view, over the variables: Zephyr's threads
  and FreeRTOS's tasks, each with what it is doing, its priority, the most
  of its stack it has used of its size, and its share of the CPU. The
  running one stands out. FreeRTOS's heap shows too. They are read every
  second as the chip runs, without stopping it, through the kernel's own
  lists, laid out as the ELF file's debug information says, so no RTT is
  needed. What the firmware leaves out that would show more is named, as
  `CONFIG_THREAD_NAME=y`. Example `tasks` reads them from the command line.
- A timeline at the top of the Live view: a lane for each task, showing
  where it ran, and one for each watched variable, over the same time. The
  running task is sampled through the probe as fast as it answers, about
  2,700 times a second with an ST-Link V3, so a task that runs for less
  than that misses some samples. It records from when the Live view is
  first shown, in every view after that. Pause halts the chip, in a tab
  with a probe of its own, and holds the whole Live view still, the tasks
  and values too; Resume runs it again, and the timeline shows where it was
  halted, missing nothing. Ending the tab runs it again too. Through a
  debugger's server, whose debugger has the chip, Pause holds the view
  still while the recording goes on. The wheel zooms, down to a
  microsecond across; Shift with the wheel, a drag and the scrollbar under
  it move along the time; pointing at a run of a task or an interrupt
  tells how long it lasted. Where what ran is not known, as where SWO lost
  some of the trace, it is tinted and says Lost. Save and Open keep it in
  a file to look at later.
- Detect beside an SWO tab's core clock: it reads the firmware's own
  `SystemCoreClock`, when the ELF file has one, checked against the core's
  cycle counter, or else counts the cycles alone; and takes the fastest SWO
  baud rate the probe takes that divides the clock. A connected tab
  measures through its own probe.
- In an SWO tab, the timeline has every task switch and every interrupt,
  timed by the chip to the clock cycle and kept to the nanosecond: a DWT
  comparator sends each value written to the kernel's pointer to the
  running task, the exception trace each interrupt entered and left, and
  the ITM's timestamps say when. Many switches in a millisecond show apart,
  and nothing in the firmware changes. Where the chip has more to send than
  SWO carries, as switches microseconds apart with the interrupts traced,
  it drops some and holds back the timestamps: the timeline leaves a gap
  there rather than guess, and says so. An ST-Link loses some of SWO's
  bytes through some of its reads of the tasks: each read is checked
  against the computer's clock, and only where time was lost does it leave
  a gap, the chip's time set on by as much. While the switches are traced,
  the stacks are looked through at one read of the tasks in thirty, as that
  read is the longest. It needs a Cortex-M3, M4, M7 or M33 with its SWO
  pin; checked on a Cortex-M33. Example `trace` does it from the command
  line.
- In an RTT tab, firmware built with SEGGER SystemView gives the timeline
  every task switch and interrupt too, timed by its clock, with no SWO pin:
  terNIMA finds its SysView channel, stops it, reads away what it held,
  and starts it, then reads its packets, with the terminal's channel in
  the same go, and between the blocks of each read of the tasks and their
  stacks too, so the firmware's buffer does not fill meanwhile.
  Zephyr sends it with `CONFIG_TRACING=y`, `CONFIG_SEGGER_SYSTEMVIEW=y` and
  `CONFIG_SEGGER_SYSVIEW_RTT_CHANNEL=1`; tracing only threads and ISRs,
  as with `CONFIG_TRACING_SEMAPHORE=n` and the like, leaves RTT room for
  every switch. Each event costs the firmware some time. Switches
  microseconds apart can take more than half of what a probe reads, about
  600 KB a second for an ST-Link V3 at 24 MHz: set the tab's SWD speed that
  high. The probe also stalls for 10 to 20 ms now and then, so give
  SystemView a buffer of 16 KB where the RAM allows, as with
  `CONFIG_SEGGER_SYSVIEW_RTT_BUFFER_SIZE=16384`: with 8 KB, at 360 KB a
  second, some was lost every 20 to 60 seconds; with 16 KB, none in 150
  seconds. Where it dropped packets, its buffer full, the timeline says
  Lost. Checked on a NUCLEO-H503RB with Zephyr 4.3.
- The timeline has a lane for each interrupt, under the tasks, named as
  the firmware names it, TIM7 rather than IRQ 50, from the enumeration of
  them in the ELF file's debug information: CMSIS's `IRQn_Type`, or a Rust
  PAC's `Interrupt`. A line runs between the tasks, the interrupts and the
  variables. Its Variables and Interrupts switches show them or leave them
  out, and are kept with the tab. Without the interrupts SWO has room for
  switches a few microseconds apart, as at 24 MHz with an ST-Link V3, which
  the list of baud rates now has.

### Changed

- The Watch view is called Live, as it shows the tasks too, and the Zephyr
  view is called Log.
- The Live view's columns have widths of their own, so nothing moves as
  the values change, and a read that finds no tasks leaves the last ones on
  screen, dimmed, instead of the table going away.
- The ELF file is read again at each connection, and when it is built anew
  while connected, so the Live view always shows the newest firmware.
- The Live view reads several times faster: in words, not bytes, with the
  probe's core taken once for many reads. The stacks are looked through at
  one read of the tasks in five, as the most they used changes seldom.
- An SWO tab traces the exceptions only while its timeline shows the
  interrupts, which leaves SWO more room for what the firmware prints.

### Fixed

- An STM32 whose firmware sleeps, as an RTOS's idle thread does, read as
  zeros: watched variables, tasks that vanished, RTT not found. The probe
  cannot reach its RAM while the bus matrix's clock is stopped, so terNIMA
  turns on the clock of the first DMA controller, as Zephyr does for RTT,
  halting the chip for a moment to do it, and again after a reset. The
  firmware still sleeps; the clock costs a little current. It covers the
  C0, F0 to F7, G0, G4, H5, L0 to L5, U0, U5, WB, WBA and WL lines; the H7
  keeps its debug clocks on through probe-rs.
- SWO's decoder gets back in step at the next sync packet when a byte was
  lost on the way, instead of reading what follows wrong.

## [1.6.1] - 2026-11-17

### Added

- Detect names every STM32 line probe-rs knows: the C0, L1, U0, U3, WBA and
  H7R/S lines are new, with the F750, F768, F778, L081, L471 and the WB1M and
  WL5M modules.
- Detect names a Nordic chip of any revision: by its part and the first two
  letters of its variant, which give its memory, as AA in nRF52840_xxAA.
  probe-rs's own tables list only some revisions.
- Detect finds the RP2040, through a probe that reaches its multi-drop bus,
  such as a CMSIS-DAP probe. An ST-Link does not.
- When no one knows the chip, Detect says who made it, from its ROM table.

### Fixed

- Detect finds a chip whose firmware keeps the probe out, by sleeping deeply
  or by taking the debug pins: when the chip does not answer, it is read again
  with its reset line held, which starts the firmware again, and Connect under
  reset is turned on for the tab. An STM32G431 was found so.
- Detect finds the nRF54L15 by its part number. probe-rs knows only one early
  sample of it, so other revisions were not found. The nRF54L10 and nRF54L05
  are named too, though probe-rs cannot connect to them yet.
- Detect reads the maker in the chip's ROM table first, so a chip by another
  maker is no longer taken for an STM32 terNIMA does not know.
- Detect picks an STM32's part by its flash size too, and on the STM32H7 and
  G4 by its package and its cores: a NUCLEO-H743ZI is found as STM32H743ZI,
  not as the first of the 60 parts that share its DEV_ID, STM32H742AG. The
  parts that answer the same stay in the list to pick from.

## [1.6.0] - 2026-11-16

### Added

- The Zephyr view names its columns in a row over the list: Time, Level,
  Module and Message.
- Its columns can be made wider or narrower: drag the edge between two names,
  so a long module name shows in full. A double-click on an edge makes the
  column just wide enough for its longest text. Each tab keeps its widths.
- Clear and Scroll lock for the Zephyr view, in the toolbar where the
  terminal and the hex view have them. Clear forgets the lines kept, as
  Ctrl+Shift+K there already did, so the plot of the lines starts again too.
  Scroll lock keeps the list where it is while lines keep coming, at the
  bottom too. The Scroll Lock key works there too, and Latest or sending a
  line turns it off, as in the terminal.
- A Series list in the Plot view, as the Zephyr view's Modules: a check box
  for each series, all on at first, with All and None. It shows and hides
  them as the check boxes in the table under the chart do.
- A New session button on the welcome tab, under its text, as bleNIMA's,
  libNIMA's and netNIMA's welcome pages have one. It opens the same list as
  the + button.

### Changed

- In the Zephyr view, a module's name has the color of its line's level: red
  for errors, yellow for warnings, green for information and grey for debug.
  Each module had a color of its own.
- The menu text size starts at 13 pixels again, as before 1.5.0, where
  nothing is zoomed, and View > Normal menu text size goes to 13. A size
  chosen in Settings stays as it is.
- RTT without an ELF file connects much sooner. RAM is read a block at a
  time from its start, and the search stops at the first control block, as
  most firmware has it near the start of RAM. probe-rs's own search read all
  of RAM before anything was shown: an nRF54L15, with 256 KiB of RAM, took 10
  to 20 seconds through a J-Link, which probe-rs runs at 400 kHz unless a
  speed is chosen. On an STM32H503 through an ST-LINK V3 at 200 kHz, a
  control block at 0x20000c00 is found and its first text shown in 0.27 s,
  where the old search alone took 1.05 s; at 8 MHz, in 0.1 s.
- RTT looks for its control block again within moments after a reset, or
  while the firmware starts: first after 25 ms, then twice as long each time,
  up to once a second as before. While the waits are short, it looks only
  where the control block was, so a reset does not wait for a search of all
  of RAM.

### Fixed

- An RTT tab set to connect under reset left the chip stopped at its first
  instruction, so the firmware never started and RTT was never found, until
  Reset target. The firmware now runs once the probe has attached.

## [1.5.0] - 2026-11-09

### Added

- A menu text size, apart from the text size: the menus, tabs, buttons and
  dialogs grow with it, and the terminals' text stays at the text size. It is
  in Settings and in the View menu (Bigger menu text, Smaller menu text,
  Normal menu text size), from 10 to 26 pixels. It is the same in terNIMA,
  bleNIMA and libNIMA.

### Changed

- The menus, tabs, buttons and dialogs are a quarter bigger than before: the
  menu text size starts at 16 pixels, where it was 13. Set it to 13 in
  Settings to have the old size.
- PNG... in the Plot view saves the table under the chart too, with its
  numbers as they are on screen, and A and B's table when they are placed.
  Only the series the chart draws are in it.

## [1.4.0] - 2026-11-01

### Added

- Crash decoding. In a tab with the firmware's ELF file, a code address in the
  output, as in a Zephyr fatal error, a HardFault or an ESP32 backtrace, gets
  its function, file and line under its line in the terminal, and at the end
  of the line in the Lines view. Only addresses inside the ELF file's functions
  count. It needs no probe: serial tabs have an ELF file now too, in their
  settings. Settings > Crashes turns it off.
- Help > terNIMA help opens the help pages on the website. The welcome text,
  the About box and the README link to them too.
- SSH, under + and in File > New session: a shell on a Linux board or a
  server, in a real terminal, so `vim`, `htop` and colors work and the size
  follows the tab. Log in with a key file, OpenSSH's or PuTTY's, with the
  SSH agent, OpenSSH's or Pageant on Windows, or with a password, also when
  the server asks for it itself. A password or a passphrase is asked each
  time and never saved. Old boards' servers work too, and only then with
  their old algorithms.
- The server's key is checked against `known_hosts` in your `.ssh` folder,
  the file `ssh` itself uses. A new key is shown and asked about first. A
  changed key is refused, with both fingerprints and the command that takes
  the old one out, for when you know why, as with a board flashed again.
- Log, record and replay, macros, sequences, the send box, find and split
  view work on SSH tabs as on the others. A tab is saved with its host, user
  and how it logs in, and connects again by itself when the connection
  breaks. `exit` ends the session.
- While a full-screen program such as `vim` or `htop` has the screen of any
  tab, it gets the function keys, Alt with a key, and Ctrl+V. Ctrl+Shift
  with a key and Ctrl+Tab stay terNIMA's.

### Fixed

- The time connected in the status bar no longer shows -1:-1:-1 for a moment
  right after a reconnect.

## [1.3.0] - 2026-10-31

### Added

- Watch on more tabs. SWO tabs read the variables through their probe as
  they trace. With OpenOCD, RTT through a debugger's server reads them
  through OpenOCD's Tcl port, 6666 unless set otherwise, while a debugger
  has the probe: the chip runs on and the debugger keeps working. J-Link's
  server gives no way to read them. SWO and server tabs take the ELF file
  in their settings or in the Watch view.
- Read RTT, in an RTT tab's settings. Off, the tab reads only the watched
  variables, for firmware without RTT: it shows Watch and Plot, and says
  it is watching rather than looking for RTT.
- Watch beside the terminal: View > Watch beside the terminal, or the
  Watch view's button, shows the watched variables at the right of the
  terminal, its hex view and its Zephyr log, so what the firmware prints
  and its variables are in view together.

### Changed

- RTT through J-Link or OpenOCD is called RTT through a debugger's server,
  under + and in File > New session.

## [1.2.0] - 2026-10-30

### Added

- Watch, a view of RTT tabs: the firmware's variables, read through the
  probe as the chip runs, without stopping it. They are picked from a list
  of those in the firmware's ELF file, from its debug information, or found
  by typing part of a name: globals and statics, the members of structs as
  `sensor.temp` and the first elements of arrays as `buf[2]`, each with its
  type and address. Statics of one name in two source files are named as
  GDB names them, `'uart.c'::state`. The table has each one's value, min
  and max, read 1 to 100 times a second, and the Plot view's Read:
  Variables draws them over time. They are found again in the ELF file
  when new firmware is found, and read also from firmware without RTT.

### Fixed

- Closing terNIMA while it read RTT could leave an ST-LINK that would not
  open again on Windows until it was unplugged. terNIMA now closes every
  session as it closes, letting go of each port and probe. When a probe
  does not open, the message says why, as `USB error: ...`.

## [1.1.0] - 2026-10-29

### Added

- Copying and pasting as in PuTTY: selecting text in the terminal or the
  hex view copies it, and a right-click pastes. Ctrl+C copies while text is
  selected, and goes to the device as Ctrl+C when nothing is; Ctrl+V and
  Shift+Insert paste. Settings can turn off either mouse action.
- Clear and Scroll lock in the toolbar of the terminal and the hex view.
  With Scroll lock on, the screen stays where it is while lines keep coming
  below it, to be scrolled down to; off, or as you type, it follows the
  newest line again. The Scroll Lock key and Edit > Scroll lock turn it on
  and off too.
- The Zephyr log view shows the tab's own lines too, as the terminal does:
  connected, disconnected, reconnected, logging to a file and the like.
- A right axis in the time chart: R by a series in the table puts it on
  an axis of its own on the right, named after it, with its own scale, for
  values far from the others, as a count beside a voltage. It stays in step
  with the others in time.
- Sequences of macros, in Tools > Macros: macros sent one after another
  with a wait after each, a number of times or until stopped. Each has a
  button next to the macros under the terminal, which shows the round it is
  in and stops it; the terminal says how it ended. Macros need names of
  their own now, as sequences find them by name.
- Closed tabs are kept: File > Closed tabs opens one again as it was,
  connected if it was. A new serial session for a device seen before gets
  the settings its tab had, found by the device's USB serial number even if
  its COM number changed. The 20 latest are kept in workspace.toml, with the
  tabs that do not come back at start.
- The RTT dialog says what to do while a debugger has the probe, with a link
  to RTT through J-Link or OpenOCD, which reads RTT from the debugger's own
  server; the README says how to start that server in J-Link and OpenOCD.
- terNIMA looks on GitHub for a new version when it starts, and says when
  there is one, with a link to its downloads; a version can be skipped.
  Help > Check for updates looks at any time, and Settings can turn the
  look at startup off.

### Changed

- File > New session lists the same six kinds of tab as the + button, in the
  same words, RTT through J-Link or OpenOCD and playing a recording among
  them.
- The Lines view is called the Zephyr log view, and Zephyr on its button.
- A right-click no longer opens the web view's own menu, with its emoji and
  writing direction, except in a text box.

### Fixed

- With Echo on, ↑ and ↓ in a Linux shell wrote over the lines above: the
  arrow keys' codes went to the screen too, and moved its cursor. Echo shows
  only what is typed now, with Enter and Backspace.

## [1.0.0] - 2026-10-26

The first release, for Windows, macOS and Linux. The apps are not signed
yet; the README says how to open them.

### Changed

- The project is called ternima now. It started as ternimal, a name another
  project already had.
- The welcome logo reads terNIMA: a small "ter" in teal and "NIMA" in big
  orange block letters, each with its shadow.
- The app shows its name as terNIMA: the window title, the About box, the
  menus, the status bar and its messages. It installs as terNIMA on
  Windows and macOS; on Linux, where package and program names are
  lowercase, it stays ternima.

### Added

- The project plan in `docs/PLAN.md`: what ternima does, what it is built
  with, and the order it is built in.
- README, Apache 2.0 licence and NOTICE files.
- The app skeleton: a Rust workspace with `ternima-core` and the Tauri 2 app,
  and a Svelte UI with a tab bar, an xterm.js terminal and a status bar.
- A welcome text in the terminal that shows the logo, the version, and every
  kind of color and style the terminal draws: 16, 256 and 24-bit color, bold,
  dim, italic, underline, inverse and strikethrough. The logo is TERNIMA in
  block letters with a shadow edge and NIMA in orange, in colors picked for
  the dark or the light theme.
- JetBrains Mono and Inter fonts shipped with the app, and dark and light
  themes that follow the OS.
- CI on Windows, macOS and Linux: UI type check and build, `cargo fmt`,
  `cargo clippy` and the tests.
- A release workflow that builds the installers for every OS from a tag.
- A menu bar inside the window, the same on every OS: File, Edit, View,
  Connection, Tools and Help. Alt+F, Alt+E and so on open it from the
  keyboard on Windows and Linux. Items that later phases bring are listed
  already, greyed out with their phase.
- Copy, paste, select all and clear screen, on Ctrl+Shift+C, V, A and K
  (Cmd+C, V, A and K on macOS), so Ctrl+C still reaches the device.
- Bigger and smaller text (Ctrl+=, Ctrl+-, Ctrl+0) and a theme choice:
  follow the OS, dark or light. The window frame follows the theme too.
- `settings.toml` in the OS's config folder keeps the theme and text size.
  It is saved on every change, through a temporary file so it is never left
  half written. A broken file is kept as `settings.bad.toml` and the
  defaults are used.
- An About box with the version and licence.
- Serial sessions, each in its own tab. The New serial session dialog (the +
  button, File menu or Ctrl+Shift+N) lists every port with its product,
  maker, USB VID:PID and serial number, updates as devices are plugged in
  and out, and says which ports another tab has open.
- Serial settings: any baud rate, 5 to 8 data bits, no, odd or even parity,
  1 or 2 stop bits, and no, RTS/CTS or XON/XOFF flow control. Port settings
  change on an open port, which is opened again at once.
- A toolbar per tab: Connect and Disconnect, the port and its settings, DTR
  and RTS, Break, CTS, DSR, DCD and RI lights, what Enter sends (CR, LF or
  CR LF) and local echo.
- A port is found again by its USB serial number, so it still connects when
  Windows gives it another COM number. Adapters without a serial number are
  found by their USB socket, their old name, or as the only one of their
  kind. A missing device is waited for, and an unplugged one is connected
  again when it comes back, with a marker line in the terminal for each
  connect, disconnect and reconnect.
- Plain messages when a port cannot be opened: in use by another program,
  open in another tab of ternima, or, on Linux, missing dialout rights.
- `workspace.toml` keeps the open tabs, each with its port and settings.
  Tabs that were connected when ternima closed connect again when it starts.
- A status bar with the state of the tab in front, how long it has been
  connected, and the bytes received and sent.
- Ctrl+Tab and Ctrl+Shift+Tab move between tabs; Ctrl+Shift+W closes one.
- RTT sessions through a debug probe, using probe-rs: CMSIS-DAP, J-Link,
  ST-Link and the other probes it supports, with no vendor software. The +
  button and File > New RTT session (Ctrl+Shift+R) open a dialog with a live
  probe list, a chip search over probe-rs's thousands of chips, and the
  firmware's ELF file to find the control block from its `_SEGGER_RTT`
  symbol. Without one, RAM is searched; a fixed address works too.
- RTT options: up and down channel, SWD speed, and connect under reset for
  firmware that sleeps or turns the debug pins off.
- An RTT session attaches without halting or resetting the chip. It waits
  for firmware that sets up RTT late, finds the control block again after a
  reset or new firmware, and attaches again when the probe comes back.
- The RTT toolbar: the chip, the channel shown, and a Reset target button.
- RTT tabs are kept in `workspace.toml` with the serial ones, and connect
  again at start.
- SWO sessions through a debug probe: what the firmware writes to the ITM
  stimulus ports, read from the trace pin. The + button and File > New SWO
  session open the same probe dialog, with the core clock, the SWO baud rate
  (checked to divide the clock exactly), and one stimulus port or all. The
  toolbar has a port picker and Reset target; overflows of the chip's trace
  FIFO are noted in the terminal.
- On STM32H5 chips ternima turns the trace pin on itself, at DBGMCU_CR
  0x44024004, as probe-rs looks for it where the U5 and L5 have it.
- A shared probe module for RTT and SWO: the probe list, the chip search and
  attaching.
- Log files. Each tab turns its log on or off with the Log button in the
  toolbar, File > Log this tab to a file, or Ctrl+Shift+L. A text log has
  the colors and other escape codes removed and the date and time at the
  start of every line; a raw log keeps every byte. Connects, disconnects
  and reconnects get a marker line. Every log starts a new file named after
  the tab and the time, and the status bar shows it; a click shows it in
  its folder. A failed write turns the log off and says why.
- A Settings window (File > Settings, Ctrl+,) with the theme, the text size
  and the logging options: log new tabs, the folder ("ternima logs" in
  Documents unless set), the format, and the date and time on each line.
- File > Save output as (Ctrl+Shift+S) saves what the terminal shows,
  scrollback and all, as text. File > Open log folder shows the logs.
- The window opens where it was and at the size it had, maximized if it
  was, and goes back to its earlier size when un-maximized. If the screen it
  was on has been unplugged, it opens in the middle of the main screen. It
  starts hidden until it is in place, so it never jumps.
- Example programs in `crates/ternima-core/examples`: `probes` lists probes
  and reads an STM32's ID register, `rtt` and `swo` run a session from the
  command line, `flash` writes an ELF file to a chip, and `detect` finds out
  which chip is on the probe.
- The probe dialog finds out the chip by itself: the Detect button, or at
  once when a probe is picked and the chip is still empty. STM32 chips are
  told apart by their DBGMCU ID register, which probe-rs does not read, and
  the dialog lists the chips of the family when the package is not known
  (STM32H503CB, EB, KB or RB). Other chips use probe-rs's own detection.
  It does not halt or reset the chip.
- Find in the terminal output: Edit > Find (Ctrl+Shift+F) opens a search bar
  over the terminal with match case, whole word and regex, the number of
  matches, and every match marked. Enter and F3 go to the next match;
  Shift+Enter and Shift+F3 to the one before.
- Split view: View > Split right (Ctrl+Shift+E) or Split down (Ctrl+Shift+D)
  shows the next tab next to the one in front, each with its own toolbar.
  Drag the line between them to share the room, or double-click it for
  halves. A click or F6 gives the keyboard to the other pane, and a tab
  picked in the tab bar takes the place of the pane that has the keyboard.
  The split is kept in `workspace.toml`.
- Startup settings: whether ternima reopens the tabs from last time,
  connects the ones that were connected, and opens the window where it was.
  All three are on unless turned off in Settings.
- TCP sessions (File > New TCP session, Ctrl+Shift+T, or the + button), to
  a host and port: plain bytes both ways for a device or a serial bridge on
  the network, or Telnet, whose option talk is answered and kept out of the
  terminal. A session waits for the other end and connects again when it
  comes back, with a marker line, the same as a serial port.
- RTT through J-Link or OpenOCD, from the + button: ternima reads RTT from
  the server J-Link's software (port 19021) or OpenOCD (`rtt server
  start`) opens, so a debugger can keep the probe. J-Link is asked for
  another RTT channel when one is chosen. When a debugger has the probe,
  the RTT dialog's message points here.
- `ternima-core` has a `net` module for these sessions, tested against
  servers on the same machine.
- A send box under each terminal (View > Send box): type a whole line and
  send it at once, as text or as hex bytes such as `AA 55 01`. Text can
  hold `\r`, `\n`, `\t`, `\e`, `\0` and `\xHH`. Enter sends the tab's line
  ending after it. ↑ and ↓ bring back what was sent; each tab keeps its
  last 100 lines in `workspace.toml`.
- Macros (Tools > Macros): named commands, text or hex, shown as buttons
  under the send box and sent with Alt+1 to Alt+9 (Cmd+1 to Cmd+9 on
  macOS). They are kept in `settings.toml`.
- Tools > Send file sends a file through the tab, in pieces paced for the
  link (the baud rate for a serial port), with its progress and a Stop
  button in the status bar.
- A hex view (View > Hex, Ctrl+Shift+H, or the Hex button): every byte
  sent (TX) and received (RX), with offsets and the bytes as characters.
  A line holds 8, 16 or 32 bytes, and a new one starts when the direction
  changes or after a chosen byte such as `0A`. The terminal keeps
  everything while the hex view is shown.
- A Lines view (View > Lines, Ctrl+Shift+J, or Terminal · Hex · Lines in
  the toolbar): every received line in a list, with Zephyr's log lines read
  into time, level and module. Level chips and a module list with counts
  show or hide lines, a search marks matches or keeps only them, highlight
  rules (Tools > Highlight rules) color the lines that match, and bookmarks
  (Ctrl+F2, then F2 and Shift+F2) mark lines to come back to. The list
  keeps up with the newest line until scrolled up, where a "Latest ↓"
  button takes it back. It holds 100,000 lines, its counts keep their
  width as they grow, and
  Copy, Select all, Find and Save output as work on it. Its filters are
  kept per tab in `workspace.toml`, and the rules in `settings.toml`.
- A command palette (View > Command palette, Ctrl+Shift+P or Cmd+Shift+P):
  a few letters find any menu command that can be used now, a tab to go
  to, or a macro to send, such as "sf" for Send file. The matched letters
  are marked, a check shows what is on, and the commands used lately come
  first when nothing is typed.
- A Modbus view on serial tabs (View > Modbus, Ctrl+Shift+M, or Modbus in
  the toolbar): Modbus RTU or ASCII on the tab's own port, in two pages.
  The terminal's Enter, Echo, New line after and the send box are hidden
  while it is shown.
  - Tester: as a master, a list of requests (functions 1 to 6, 15 and 16,
    each with its unit, address and count or values to write) is sent one
    by one or polled every 100 ms to 5 s; each shows what came back, in
    its time and how long it took, as unsigned, signed, hex or 32 bit
    floats either word first, or the exception and its name, or that no
    answer came in the timeout. Scan units asks 1 to 247 and lists those
    that answer. As a slave, it answers a master for its unit from tables
    of holding and input registers, coils and discrete inputs that can be
    edited, and that a master's writes change, with exceptions for what it
    cannot do. Both keep a log of every message, in words and in hex, and
    counts of what was sent, answered, timed out and wrong.
  - Traffic: every frame on the line, what terNIMA sends and what it
    receives, or what a master and its slaves say on a bus it only listens
    to. Each request is a row with its response under it and the time it
    took to answer, the unit, the function, the addresses and the values
    in words; exceptions, requests nothing answered, and broken frames
    with why (a wrong CRC or LRC, cut short) are marked, and the echo
    RS-485 adapters give of what was sent is left out. Filters by unit and
    function, and Only bad; the frame picked shows its bytes colored by
    unit, function, address, count, values and check, and each value with
    its address; CSV... saves the frames shown.
  - The Plot view's Read: Modbus plots the values read on the line, named
    hr0, ir5, c3, whether terNIMA polls them or only listens to a bus.
- Record and replay. Rec in the toolbar, or File > Record this tab,
  records every byte a tab receives and sends, with when, to a `.trec`
  file in the log folder, named after the tab and the time. It is a text
  file that can be read: a line for each piece, with its time, `<` or `>`,
  and the bytes in quotes, escaped where they are not text. File > Play a
  recording (Ctrl+Shift+O, or "A recording" under the + of the tab bar)
  plays one in a tab of its own, with its timing: Play and Pause, Restart,
  0.25× to 100×, and a slider to go to any point. The terminal, hex,
  Lines and Plot views show it as they showed the session, sent bytes
  included, and lines keep the time they were recorded at, so the plot
  shows the real timing at any speed. A replay tab comes back paused the
  next time terNIMA opens.
- A Plot view (View > Plot, Ctrl+Shift+G, or Plot in the toolbar): the
  numbers in the received lines, drawn over time. It reads `temp=21.5
  hum=40`, the Arduino Serial Plotter's `temp:21.5,hum:40`, plain
  `21.5,40` or `21.5 40`, and JSON lines such as `{"temp": 21.5}`, also
  inside Zephyr log lines; or, for any other line, a regex with a capture
  group for each value. It follows the newest values over 5 s to 5 min, or
  shows them all. Drag or the wheel zooms, Shift+wheel moves, Space pauses
  and a double-click follows again. Clicks place the cursors A and B,
  which show the time between them as a period and a frequency, and each
  series' value at A and B. A table under the chart shows each series'
  value under the mouse, and its min, max and mean between A and B or in
  view; its boxes show or hide a series. CSV... saves every value with its
  time, and PNG... the chart as shown, with the series' names. Up to 24
  series, in colors that color blind eyes tell apart too. It keeps what the
  Lines view keeps, so it can show what came before it was opened; Clear
  starts it again. How it reads and what it hides are kept per tab in
  `workspace.toml`.
- The Plot view draws four charts, picked next to Read: Time, XY,
  Histogram and FFT. The others work on the time the time chart shows, or
  between A and B, and keep up with the values a few times a second.
  - XY: one series along x, the others against it as points.
  - Histogram: the shown series' values counted in shared bins, Auto or
    10 to 100; whole numbers get a bin each, centered on them.
  - FFT: each shown series' amplitude spectrum, in dB or as amplitudes, a
    sine of amplitude 1 being 0 dB, with a Hann, Hamming, Blackman or no
    window. Lines are taken as evenly spaced at the measured rate, or at
    one typed in. The table has each series' peak, found between bins.
  - CSV... saves what the chart shows: values, bins or the spectrum.
- A scope's trigger on the time chart: when a series crosses a level,
  rising, falling or either way, the time around the crossing is shown
  with the crossing in the middle, marked T. Single holds the first
  crossing until Arm.
- Spans of 100 ms to 2 s, besides 5 s to 5 min and all, and a standard
  deviation for each series in the table.
- Received lines are timed as their bytes are read, so the plot and the
  Lines view have the time they came, not when the window drew them.
  Lines read at once are spread over the time since the read before, up
  to 200 ms, so a fast stream draws as a curve rather than in steps.
- UI unit tests, run by `npm test` and in CI.
- "New line after" in the toolbar: data that comes after a pause of 50 ms
  to 2 s starts on a new line, in the terminal and in the hex view, for
  devices that send messages without line endings. Not after what was just
  typed or sent, so a shell's echo stays on its line. Only the view
  changes; logs keep the bytes as they came.
- Help in the middle of the Plot view's chart: what the chart is, and a
  line of C that sends what it needs, with the line it prints; for Regex
  and Modbus, how they read. It shows while there are no values, and ? in
  the bar shows it over them.
- The time chart glides with the clock while it follows the newest
  values, a frame at a time rather than a step at each line, and stands
  still when no values come.
- A drag with the right mouse button moves a chart along, as a hand would.
- RMS and peak to peak in the plot's table, which is for the time shown,
  its columns and each series' decimals kept as values come so the digits
  stay still. With A and B placed on the time chart, a second table under
  it, with the same columns so its values line up, has the time between
  them and its points: each series' value at A and at B with the change,
  and its min, max, peak to peak, mean, RMS and deviation there.
- Dots in the time chart's bar: a dot on each sample where there is room
  for it, or only the lines.
- The histogram counts one series at a time, picked in Series or in the
  table, as series far apart, such as 2048 and 1 to 6, would share bins too
  wide for either.
- Another way of reading the lines, or another regex, starts the plot
  again: the cursors and a trigger's last crossing belonged to the values
  before.
- Log, Rec and the view buttons keep their place at the top right of the
  toolbar, whatever the view leaves out of it.

### Removed

- Flash programming is no longer planned, and its menu item is gone.
- The dashboard is no longer planned: the Plot view's table shows the
  numbers, and macros send commands.
- The HardFault decoder and semihosting are no longer planned: they belong
  in a debugger more than in a terminal.

### Fixed

- The toolbar no longer hides some of its views when the window is
  narrow, as it did with Lines on a serial tab: what does not fit goes to
  a second row on the right.
- A serial port no longer seems unplugged when a long write takes more
  than its short timeout, as on Windows: a long paste or a file went out
  as one piece and the port was opened again. A port that takes no bytes
  at all for 2 s, as when flow control holds it, drops the rest and stays
  open.

[Unreleased]: https://github.com/nimaltd/ternima/compare/v1.8.0...HEAD
[1.8.0]: https://github.com/nimaltd/ternima/releases/tag/v1.8.0
[1.7.9]: https://github.com/nimaltd/ternima/releases/tag/v1.7.9
[1.7.8]: https://github.com/nimaltd/ternima/releases/tag/v1.7.8
[1.7.7]: https://github.com/nimaltd/ternima/releases/tag/v1.7.7
[1.7.6]: https://github.com/nimaltd/ternima/releases/tag/v1.7.6
[1.7.5]: https://github.com/nimaltd/ternima/releases/tag/v1.7.5
[1.7.4]: https://github.com/nimaltd/ternima/releases/tag/v1.7.4
[1.7.3]: https://github.com/nimaltd/ternima/releases/tag/v1.7.3
[1.7.2]: https://github.com/nimaltd/ternima/releases/tag/v1.7.2
[1.7.1]: https://github.com/nimaltd/ternima/releases/tag/v1.7.1
[1.7.0]: https://github.com/nimaltd/ternima/releases/tag/v1.7.0
[1.6.1]: https://github.com/nimaltd/ternima/releases/tag/v1.6.1
[1.6.0]: https://github.com/nimaltd/ternima/releases/tag/v1.6.0
[1.5.0]: https://github.com/nimaltd/ternima/releases/tag/v1.5.0
[1.4.0]: https://github.com/nimaltd/ternima/releases/tag/v1.4.0
[1.3.0]: https://github.com/nimaltd/ternima/releases/tag/v1.3.0
[1.2.0]: https://github.com/nimaltd/ternima/releases/tag/v1.2.0
[1.1.0]: https://github.com/nimaltd/ternima/releases/tag/v1.1.0
[1.0.0]: https://github.com/nimaltd/ternima/releases/tag/v1.0.0
